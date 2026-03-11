print("🔥 SEED FILE IS RUNNING")

import os
import re
import hashlib
from uuid import uuid4
from typing import List, Tuple

from docx import Document as DocxDocument
from docx.opc.exceptions import PackageNotFoundError
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_milvus import Milvus
from langchain_ollama import OllamaEmbeddings


# =========================
# 0) Helpers
# =========================
def _norm_text(s: str) -> str:
    s = (s or "").replace("\u00a0", " ")
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def _hash_doc_id(text: str, filename: str) -> str:
    h = hashlib.sha1()
    h.update((filename + "\n" + (text[:5000] or "")).encode("utf-8", errors="ignore"))
    return h.hexdigest()[:16]


def read_docx_paras(path: str) -> List[str]:
    doc = DocxDocument(path)
    paras: List[str] = []
    for p in doc.paragraphs:
        t = (p.text or "").strip()
        if t:
            paras.append(t)
    return paras


def is_heading(line: str) -> bool:
    s = (line or "").strip()
    if len(s) <= 3:
        return False
    # 1) dạng "1.", "1.2", "I.", "II"
    if re.match(r"^(\d+(\.\d+)*|[IVX]+)\.?(\s+|$)", s, flags=re.IGNORECASE):
        return True
    # 2) dạng in hoa tiêu đề
    if re.match(r"^[A-ZĐ][A-ZĐ\s\-]{6,}$", s):
        return True
    # 3) dạng "Chẩn đoán:" kết thúc bằng :
    if len(s) <= 60 and s.endswith(":"):
        return True
    return False


def split_into_sections(paras: List[str]) -> List[Tuple[str, str]]:
    sections: List[Tuple[str, str]] = []
    cur_heading = "Tổng quan"
    cur_lines: List[str] = []

    for t in paras:
        if is_heading(t):
            if cur_lines:
                sections.append((cur_heading, "\n".join(cur_lines).strip()))
                cur_lines = []
            cur_heading = t.rstrip(":").strip()
        else:
            cur_lines.append(t)

    if cur_lines:
        sections.append((cur_heading, "\n".join(cur_lines).strip()))

    return sections if sections else [("Tổng quan", "\n".join(paras).strip())]


def load_docx_folder(folder_path: str) -> List[Document]:
    docs: List[Document] = []
    if not os.path.isdir(folder_path):
        raise ValueError(f"❌ Folder không tồn tại: {folder_path}")

    # ✅ sort để seed ổn định
    for fn in sorted(os.listdir(folder_path)):
        # ✅ 1) bỏ qua file Word tạm (~$...)
        if fn.startswith("~$"):
            continue
        # ✅ 2) chỉ nhận .docx
        if not fn.lower().endswith(".docx"):
            continue

        full_path = os.path.join(folder_path, fn)

        # ✅ 3) OneDrive sync/xóa tạm -> bỏ qua
        if not os.path.isfile(full_path):
            print(f"⚠️ Skip (không tồn tại): {fn}")
            continue

        # ✅ 4) file lỗi/đang khóa -> skip, không crash cả seed
        try:
            paras = read_docx_paras(full_path)
        except PackageNotFoundError as e:
            print(f"⚠️ Skip (PackageNotFound): {fn} | {e}")
            continue
        except PermissionError as e:
            print(f"⚠️ Skip (Permission - đang mở): {fn} | {e}")
            continue
        except Exception as e:
            print(f"⚠️ Skip (lỗi đọc): {fn} | {e}")
            continue

        if not paras:
            print(f"⚠️ Skip (rỗng): {fn}")
            continue

        disease = os.path.splitext(fn)[0].strip()  # metadata disease = tên file
        raw_text = _norm_text("\n".join(paras))
        doc_id = _hash_doc_id(raw_text, fn)

        for heading, content in split_into_sections(paras):
            content = _norm_text(content)
            if not content:
                continue

            docs.append(
                Document(
                    page_content=content,
                    metadata={
                        "source": fn,
                        "disease": disease,
                        "doc_id": doc_id,
                        "section": heading,
                        "doc_type": "disease_guide",
                        "lang": "vi",
                    },
                )
            )

    return docs


# =========================
# 1) Seed Milvus
# =========================
def seed_milvus_from_docx_folder(
    milvus_uri: str,
    collection_name: str,
    folder_path: str,
    ollama_base_url: str = "http://localhost:11434",
    embedding_model: str = "nomic-embed-text:latest",
    drop_old: bool = False,
):
    print(f"📂 Folder: {folder_path}")
    print(f"🔗 Milvus:  {milvus_uri} | collection={collection_name}")
    print(f"🧠 Embed:  {embedding_model} | Ollama={ollama_base_url}")

    raw_docs = load_docx_folder(folder_path)
    print(f"📄 Loaded docs (sections): {len(raw_docs)}")
    if not raw_docs:
        raise ValueError(f"❌ Không tìm thấy .docx hợp lệ trong thư mục: {folder_path}")

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=850,
        chunk_overlap=160,
        separators=["\n\n", "\n", ". ", "; ", ": ", " ", ""],
    )
    chunks = splitter.split_documents(raw_docs)
    print(f"🧩 Chunks: {len(chunks)}")

    for i, ch in enumerate(chunks):
        ch.metadata["chunk_id"] = i
        ch.metadata["chunk_len"] = len(ch.page_content or "")

    print("🔧 Init embeddings...")
    embeddings = OllamaEmbeddings(model=embedding_model, base_url=ollama_base_url)

    print("🧱 Connect Milvus...")
    vectorstore = Milvus(
        embedding_function=embeddings,
        connection_args={"uri": milvus_uri},
        collection_name=collection_name,
        drop_old=drop_old,
    )

    print("⬆️ Adding documents to Milvus (có thể mất vài phút)...")
    ids = [str(uuid4()) for _ in range(len(chunks))]
    vectorstore.add_documents(documents=chunks, ids=ids)

    print(f"✅ Seed xong {len(chunks)} chunks vào collection '{collection_name}'")
    return vectorstore


if __name__ == "__main__":
    MILVUS_URI = "http://localhost:19530"
    COLLECTION = "medical_kb"

    # ✅ ĐƯỜNG DẪN THEO MÁY CỦA BẠN (phamq)
    FOLDER = r"C:\Users\phamq\OneDrive\Desktop\ĐỒ ÁN KĨ SƯ\RAG\medical_docs"

    seed_milvus_from_docx_folder(
        milvus_uri=MILVUS_URI,
        collection_name=COLLECTION,
        folder_path=FOLDER,
        drop_old=True,  # lần đầu seed / muốn reset collection
    )
