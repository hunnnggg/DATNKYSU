# backend/medical_agent_ollama.py
from __future__ import annotations

import re
from collections import defaultdict
from typing import List, Dict, Any, Optional, Tuple

from langchain_ollama import ChatOllama, OllamaEmbeddings
from langchain_milvus import Milvus
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate


MILVUS_URI = "http://localhost:19530"
COLLECTION = "medical_kb"
OLLAMA_BASE_URL = "http://localhost:11434"

LLM_MODEL = "llama3:latest"
EMBED_MODEL = "nomic-embed-text:latest"


# -----------------------------
# 0) Utils
# -----------------------------
def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "").strip().lower())


def _tokenize_vi(text: str) -> List[str]:
    t = _norm(text)
    toks = re.findall(
        r"[a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ0-9]+",
        t,
        flags=re.IGNORECASE,
    )
    return [x for x in toks if len(x) >= 2]


def _lexical_score(query: str, doc_text: str) -> float:
    q = set(_tokenize_vi(query))
    if not q:
        return 0.0
    d = _norm(doc_text)
    hit = sum(1 for w in q if w in d)
    return hit / max(1, len(q))


def _section_boost(section: str) -> float:
    s = _norm(section)
    priority = [
        ("khi nào", 0.95), ("cấp cứu", 0.95),
        ("tổng quan", 0.90), ("là gì", 0.90),
        ("triệu chứng", 0.85), ("dấu hiệu", 0.85),
        ("lây", 0.80), ("lây truyền", 0.80),
        ("nguyên nhân", 0.75), ("yếu tố nguy cơ", 0.75),
        ("biến chứng", 0.75), ("hậu quả", 0.75),
        ("chẩn đoán", 0.65),
        ("điều trị", 0.60), ("phòng ngừa", 0.60),
        ("lưu ý", 0.45),
        ("mẹo", 0.20), ("gừng", 0.20), ("tỏi", 0.20),
    ]
    for k, w in priority:
        if k in s:
            return w
    return 0.35


def _guess_disease_from_question(question: str) -> Optional[str]:
    """
    Trả về disease key (đúng theo metadata disease bạn seed = tên file).
    Lưu ý: chỉ guess để filter khi câu hỏi dạng "bệnh X là gì" (không phải symptom).
    """
    t = _norm(question)

    map_kw = [
        # --- Hô hấp / tai mũi họng ---
        ("covid_19", ["covid", "covid-19", "covid 19", "sars-cov-2", "sars cov 2", "sarscov2"]),
        ("cam_cum", ["cảm cúm", "cam cum", "cúm", "cum", "flu", "influenza"]),
        ("viem_phoi", ["viêm phổi", "viem phoi", "pneumonia"]),
        ("viem_phe_quan_tre_em", ["viêm phế quản trẻ em", "viem phe quan tre em", "phế quản trẻ em", "phe quan tre em"]),
        ("viem_phe_quan", ["viêm phế quản", "viem phe quan", "bronchitis"]),
        ("viem_hong_lien_cau_khuan", ["viêm họng liên cầu khuẩn", "viem hong lien cau khuan", "liên cầu", "lien cau", "strep throat", "streptococcus"]),
        ("viem_mui_di_ung", ["viêm mũi dị ứng", "viem mui di ung", "dị ứng mũi", "di ung mui", "allergic rhinitis"]),
        ("viem_mui_xoang", ["viêm mũi xoang", "viem mui xoang", "viêm xoang", "viem xoang", "sinusitis"]),

        # --- Tiêu hoá ---
        ("tieu_chay", ["tiêu chảy", "tieu chay", "đi ngoài", "di ngoai", "diarrhea", "diarrhoea"]),
        ("viem_da_day_ruot", ["viêm dạ dày ruột", "viem da day ruot", "gastroenteritis"]),

        # --- Truyền nhiễm / sốt ---
        ("sot_xuat_huyet", ["sốt xuất huyết", "sot xuat huyet", "dengue", "dengue fever", "sốt dengue", "sot dengue"]),

        # --- Tim mạch ---
        ("tang_huyet_ap", ["tăng huyết áp", "tang huyet ap", "huyết áp cao", "huyet ap cao", "cao huyết áp", "cao huyet ap", "hypertension"]),

        # --- Tiết niệu ---
        ("soi_than", ["sỏi thận", "soi than", "kidney stone", "renal stone"]),

        # --- Thần kinh / tâm lý ---
        ("dong_kinh", ["động kinh", "dong kinh", "epilepsy", "co giật", "co giat"]),
        ("tram_cam", ["trầm cảm", "tram cam", "depression"]),

        # --- Cơ xương khớp ---
        ("benh_khop", ["bệnh khớp", "benh khop", "đau khớp", "dau khop", "viêm khớp", "viem khop", "thoái hóa khớp", "thoai hoa khop"]),

        # --- Phụ khoa ---
        ("u_xo_co_tu_cung", ["u xơ cơ tử cung", "u xo co tu cung", "u xơ tử cung", "u xo tu cung", "uterine fibroid", "fibroid"]),

        # --- Ung thư ---
        ("ung_thu_vu_di_can", ["ung thư vú di căn", "ung thu vu di can", "di căn vú", "di can vu", "metastatic breast cancer"]),
        ("ung_thu_vu", ["ung thư vú", "ung thu vu", "breast cancer"]),
        ("ung_thu_da_day", ["ung thư dạ dày", "ung thu da day", "stomach cancer", "gastric cancer"]),
        ("ung_thu_phoi", ["ung thư phổi", "ung thu phoi", "lung cancer"]),
        ("ung_thu_mau", ["ung thư máu", "ung thu mau", "leukemia", "blood cancer"]),
    ]

    for disease, kws in map_kw:
        if any(k in t for k in kws):
            return disease
    return None


def _is_symptom_question(q: str) -> bool:
    t = _norm(q)
    keys = [
        "tôi bị", "em bị", "mình bị", "đau", "sốt", "ho",
        "sổ mũi", "nghẹt mũi", "hắt hơi", "khó thở",
        "tiêu chảy", "buồn nôn", "phát ban", "nổi ban",
        "ngứa", "rát", "mụn", "bong tróc", "nứt nẻ",
        "đau hốc mắt", "đau cơ", "đau khớp"
    ]
    return any(k in t for k in keys) and ("là gì" not in t)


def triage_red_flags(user_text: str) -> Dict[str, Any]:
    t = _norm(user_text)
    red = []
    if any(x in t for x in ["đau ngực", "khó thở", "tím tái", "ngất", "choáng"]):
        red.append("Đau ngực/khó thở/tím tái/choáng/ngất.")
    if any(x in t for x in ["liệt", "nói khó", "méo miệng", "đột quỵ"]):
        red.append("Dấu hiệu thần kinh cấp (nghi đột quỵ).")
    if any(x in t for x in ["nôn ra máu", "đi ngoài ra máu", "phân đen", "chảy máu nhiều"]):
        red.append("Dấu hiệu xuất huyết tiêu hoá/ra máu.")
    if any(x in t for x in ["sốt cao liên tục", "cứng gáy", "lú lẫn"]):
        red.append("Sốt cao kèm dấu hiệu nặng (lú lẫn/cứng gáy).")
    return {"is_emergency": len(red) > 0, "reasons": red}


# -----------------------------
# 1) Vectorstore / Retriever
# -----------------------------
def get_vectorstore() -> Milvus:
    embeddings = OllamaEmbeddings(model=EMBED_MODEL, base_url=OLLAMA_BASE_URL)
    return Milvus(
        embedding_function=embeddings,
        connection_args={"uri": MILVUS_URI},
        collection_name=COLLECTION,
    )


def get_retriever(
    k: int = 12,
    fetch_k: int = 60,
    disease_filter: Optional[str] = None
):
    """
    Chạy ổn định nhiều version:
    - Ưu tiên mmr (nếu hỗ trợ fetch_k/lambda_mult/expr)
    - Nếu mmr lỗi -> fallback similarity
    - Nếu expr lỗi -> bỏ expr
    """
    vs = get_vectorstore()

    # 1) build kwargs an toàn
    base_kwargs: Dict[str, Any] = {"k": k}

    # các tham số mmr có thể không support tùy version
    mmr_kwargs: Dict[str, Any] = {"k": k}
    if fetch_k:
        mmr_kwargs["fetch_k"] = fetch_k
    mmr_kwargs["lambda_mult"] = 0.55

    # expr filter: có thể fail nếu schema/field khác
    if disease_filter:
        # like "covid_19%"
        mmr_kwargs["expr"] = f'disease like "{disease_filter}%"'

    # 2) try mmr fully
    try:
        return vs.as_retriever(search_type="mmr", search_kwargs=mmr_kwargs)
    except Exception:
        # 3) try mmr without expr
        try:
            mmr_kwargs.pop("expr", None)
            return vs.as_retriever(search_type="mmr", search_kwargs=mmr_kwargs)
        except Exception:
            # 4) fallback similarity
            try:
                # nếu muốn filter trong similarity (cũng có thể fail) -> thử rồi bỏ
                sim_kwargs = dict(base_kwargs)
                if disease_filter:
                    sim_kwargs["expr"] = f'disease like "{disease_filter}%"'
                return vs.as_retriever(search_type="similarity", search_kwargs=sim_kwargs)
            except Exception:
                # bỏ expr luôn cho chắc
                return vs.as_retriever(search_type="similarity", search_kwargs=base_kwargs)


# -----------------------------
# 2) Citations + context building
# -----------------------------
def build_citations(docs: List[Document], max_snip: int = 260) -> List[Dict[str, Any]]:
    cites: List[Dict[str, Any]] = []
    for d in docs:
        cites.append({
            "source": d.metadata.get("source", "unknown"),
            "disease": d.metadata.get("disease", ""),
            "section": d.metadata.get("section", ""),
            "snippet": ((d.page_content or "")[:max_snip]).replace("\n", " ").strip(),
        })
    return cites


def _build_context_with_numbers(docs: List[Document], max_each: int = 900) -> str:
    blocks = []
    for i, d in enumerate(docs, start=1):
        src = d.metadata.get("source", "unknown")
        sec = d.metadata.get("section", "")
        dis = d.metadata.get("disease", "")
        text = (d.page_content or "")[:max_each]
        blocks.append(f"[{i}] ({dis}) {src} — {sec}\n{text}")
    return "\n\n".join(blocks)


def _build_sources_map(docs: List[Document]) -> str:
    lines = []
    for i, d in enumerate(docs, start=1):
        src = d.metadata.get("source", "unknown")
        sec = d.metadata.get("section", "")
        dis = d.metadata.get("disease", "")
        lines.append(f"[{i}] {src} — {sec} (disease={dis})")
    return "\n".join(lines)


# -----------------------------
# 2.5) Image block parsing + dual-query retrieval
# -----------------------------
def _extract_image_observation(question: str) -> Tuple[str, str]:
    q = question or ""
    m = re.search(r"\[IMAGE_OBSERVATION\]\s*:\s*(.+)$", q, flags=re.IGNORECASE | re.DOTALL)
    if not m:
        return q.strip(), ""
    img = (m.group(1) or "").strip()
    cleaned = re.sub(r"\[IMAGE_OBSERVATION\]\s*:\s*.+$", "", q, flags=re.IGNORECASE | re.DOTALL).strip()
    return cleaned, img


def _compact_image_query(img_obs: str) -> str:
    t = _norm(img_obs)
    if not t:
        return ""

    keep_lines = []
    for line in (img_obs or "").splitlines():
        s = line.strip()
        if not s:
            continue
        if any(s.lower().startswith(x) for x in [
            "vị trí", "hình thái", "màu sắc", "bờ viền", "bề mặt", "số lượng", "phân bố", "dấu hiệu nguy hiểm"
        ]):
            keep_lines.append(s)

    compact = " ; ".join(keep_lines) if keep_lines else img_obs.strip()

    add = []
    low = _norm(compact)
    if any(k in low for k in ["ban", "xuất huyết", "chấm đỏ", "bầm", "tím", "chảy máu"]):
        add.append("ban xuất huyết chấm đỏ bầm tím")
    if any(k in low for k in ["vảy", "bong", "nứt", "mụn nước", "rỉ dịch", "mủ"]):
        add.append("vảy bong tróc nứt mụn nước rỉ dịch")

    if add:
        compact = compact + " ; " + " ; ".join(add)

    return compact[:600]


def _merge_unique_docs(a: List[Document], b: List[Document], limit: int = 120) -> List[Document]:
    seen = set()
    out: List[Document] = []
    for d in a + b:
        key = (
            d.metadata.get("doc_id"),
            d.metadata.get("chunk_id"),
            d.metadata.get("source"),
            d.metadata.get("section"),
            (d.page_content or "")[:80],
        )
        if key in seen:
            continue
        seen.add(key)
        out.append(d)
        if len(out) >= limit:
            break
    return out


# -----------------------------
# 2.6) Rerank (text + image)
# -----------------------------
def _doc_score_dual(q_text: str, q_img: str, d: Document) -> float:
    sec = _section_boost(d.metadata.get("section", ""))
    text_match = _lexical_score(q_text, d.page_content or "")
    img_match = _lexical_score(q_img, d.page_content or "") if q_img else 0.0
    return (1.00 * text_match) + (0.75 * img_match) + (0.35 * sec)


def _rerank_docs_dual(q_text: str, q_img: str, docs: List[Document], top_n: int = 12) -> List[Document]:
    scored: List[Tuple[float, Document]] = [(_doc_score_dual(q_text, q_img, d), d) for d in docs]
    scored.sort(key=lambda x: x[0], reverse=True)

    picked: List[Document] = []
    seen_sections = set()

    for _, d in scored:
        sec_name = _norm(d.metadata.get("section", ""))
        if sec_name and sec_name not in seen_sections:
            picked.append(d)
            seen_sections.add(sec_name)
        if len(picked) >= top_n:
            break

    if len(picked) < top_n:
        for _, d in scored:
            if d in picked:
                continue
            picked.append(d)
            if len(picked) >= top_n:
                break

    return picked[:top_n]


# -----------------------------
# 2.7) Group-by-disease + top diseases (CHẶT)
# -----------------------------
def _pick_top_diseases_by_score_dual(
    q_text: str,
    q_img: str,
    docs: List[Document],
    top_m: int = 2,
    min_docs_per_dis: int = 2
) -> List[str]:
    by_dis: Dict[str, List[Document]] = defaultdict(list)
    for d in docs:
        dis = d.metadata.get("disease", "unknown") or "unknown"
        by_dis[dis].append(d)

    scored: List[Tuple[float, str]] = []
    for dis, ds in by_dis.items():
        if dis == "unknown":
            continue
        if len(ds) < min_docs_per_dis:
            continue
        best = max(_doc_score_dual(q_text, q_img, d) for d in ds) if ds else 0.0
        count_bonus = 0.05 * (len(ds) ** 0.5)
        scored.append((best + count_bonus, dis))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [dis for _, dis in scored[:max(1, int(top_m))]]


def _select_docs_from_top_diseases_dual(
    q_text: str,
    q_img: str,
    docs: List[Document],
    diseases: List[str],
    per_dis: int = 5,
    final_top_n: int = 12,
) -> List[Document]:
    by_dis: Dict[str, List[Document]] = defaultdict(list)
    for d in docs:
        dis = d.metadata.get("disease", "unknown") or "unknown"
        by_dis[dis].append(d)

    mixed: List[Document] = []
    for dis in diseases:
        ds = by_dis.get(dis, [])
        ds_top = _rerank_docs_dual(q_text, q_img, ds, top_n=min(per_dis, len(ds)))
        mixed.extend(ds_top)

    return _rerank_docs_dual(q_text, q_img, mixed, top_n=min(final_top_n, len(mixed)))


# -----------------------------
# 3) Prompt
# -----------------------------
SYSTEM_PROMPT = """
Bạn là trợ lý y tế số.
CHỈ được dùng thông tin trong RAG CONTEXT. Không được bịa, không được dùng kiến thức ngoài.

Cách viết:
- Viết như một bài hướng dẫn dễ đọc (đoạn ngắn + bullet).
- KHÔNG được chèn 'source=..., section=...' vào nội dung trả lời.
- Trích dẫn vừa phải: 4–8 trích dẫn [i] cho các ý quan trọng.
- Nếu thiếu thông tin: ghi đúng câu "Tài liệu RAG hiện chưa có mục này."

Nếu câu hỏi có mô tả ảnh (IMAGE_OBSERVATION):
- Ưu tiên nội dung tài liệu có liên quan tới dấu hiệu nhìn thấy trong ảnh + triệu chứng người dùng.
- Nếu tài liệu không đủ để kết luận: nói rõ đây là "khả năng liên quan theo tài liệu" và cần khám nếu có dấu hiệu nặng.

Nếu câu hỏi là mô tả triệu chứng:
- Có mục "Khả năng liên quan theo tài liệu (chẩn đoán phân biệt)".
- Chỉ nêu bệnh nào thực sự xuất hiện trong CONTEXT với mô tả tương ứng (không bịa).

Kết thúc bằng "Nguồn (RAG)" và liệt kê đúng theo DANH SÁCH NGUỒN.
""".strip()

PROMPT = ChatPromptTemplate.from_messages([
    ("system", SYSTEM_PROMPT),
    ("human", """Câu hỏi:
{question}

RAG CONTEXT:
{context}

DANH SÁCH NGUỒN (dùng nguyên văn ở phần "Nguồn (RAG)"):
{sources_map}
""")
])


# -----------------------------
# 4) Answer (Dual retrieve + tight top diseases)
# -----------------------------
def answer(question: str, k: int = 12) -> Dict[str, Any]:
    raw_q = (question or "").strip()
    if not raw_q:
        return {"answer": "Bạn hãy nhập câu hỏi.", "citations": [], "triage": {"is_emergency": False, "reasons": []}}

    # tách ảnh khỏi text
    q_text, img_obs = _extract_image_observation(raw_q)
    q_img = _compact_image_query(img_obs)

    triage = triage_red_flags(q_text or raw_q)

    k = int(k or 12)
    k_retrieve = min(max(10, k), 14)
    fetch_k = max(70, k_retrieve * 7)

    disease_guess = _guess_disease_from_question(q_text)
    is_symptom = _is_symptom_question(q_text) or bool(q_img)

    # rule filter:
    # - non-symptom + có disease_guess => filter để đi sâu
    # - symptom / có ảnh => không filter
    use_filter = (not is_symptom) and (disease_guess is not None)

    retriever = get_retriever(k=k_retrieve, fetch_k=fetch_k, disease_filter=(disease_guess if use_filter else None))

    # ✅ retrieve theo text
    try:
        cand_text = retriever.invoke(q_text if q_text else raw_q)
    except Exception:
        # fallback: similarity
        retriever_fallback = get_vectorstore().as_retriever(search_type="similarity", search_kwargs={"k": k_retrieve})
        cand_text = retriever_fallback.invoke(q_text if q_text else raw_q)

    # ✅ retrieve theo ảnh (nếu có)
    if q_img:
        try:
            retriever_img = get_retriever(k=k_retrieve, fetch_k=max(fetch_k, 110), disease_filter=None)
            cand_img = retriever_img.invoke(q_img)
        except Exception:
            retriever_img_fb = get_vectorstore().as_retriever(search_type="similarity", search_kwargs={"k": k_retrieve})
            cand_img = retriever_img_fb.invoke(q_img)
    else:
        cand_img = []

    candidates = _merge_unique_docs(cand_text, cand_img, limit=140)

    # rerank rộng (dual)
    wide_n = max(18, k_retrieve + 6)
    top_docs_wide = _rerank_docs_dual(q_text if q_text else raw_q, q_img, candidates, top_n=min(wide_n, len(candidates)))

    # fallback nếu quá ít
    if len(top_docs_wide) < 10:
        try:
            retriever2 = get_retriever(k=14, fetch_k=140, disease_filter=None)
            cand2 = retriever2.invoke(q_text if q_text else raw_q)
        except Exception:
            retriever2 = get_vectorstore().as_retriever(search_type="similarity", search_kwargs={"k": 14})
            cand2 = retriever2.invoke(q_text if q_text else raw_q)

        candidates = _merge_unique_docs(candidates, cand2, limit=170)
        top_docs_wide = _rerank_docs_dual(q_text if q_text else raw_q, q_img, candidates, top_n=min(22, len(candidates)))

    top_docs = top_docs_wide
    top_diseases: List[str] = []

    # ✅ symptom: CHẶT theo top diseases
    if is_symptom:
        top_diseases = _pick_top_diseases_by_score_dual(
            q_text=q_text if q_text else raw_q,
            q_img=q_img,
            docs=top_docs_wide,
            top_m=2,
            min_docs_per_dis=2
        )

        if top_diseases:
            top_docs = _select_docs_from_top_diseases_dual(
                q_text=q_text if q_text else raw_q,
                q_img=q_img,
                docs=top_docs_wide,
                diseases=top_diseases,
                per_dis=5,
                final_top_n=12
            )
        else:
            top_docs = _rerank_docs_dual(q_text if q_text else raw_q, q_img, top_docs_wide, top_n=min(12, len(top_docs_wide)))
    else:
        top_docs = _rerank_docs_dual(q_text if q_text else raw_q, q_img, top_docs_wide, top_n=min(k_retrieve, len(top_docs_wide)))

    context = _build_context_with_numbers(top_docs, max_each=900)
    sources_map = _build_sources_map(top_docs)

    # ChatOllama: num_predict có thể không support tùy version => dùng model_kwargs
    llm = ChatOllama(
        model=LLM_MODEL,
        temperature=0,
        base_url=OLLAMA_BASE_URL,
        model_kwargs={"num_predict": 680},
    )

    resp = llm.invoke(PROMPT.format_messages(
        question=(q_text if q_text else raw_q),
        context=context,
        sources_map=sources_map
    )).content

    return {
        "answer": resp,
        "citations": build_citations(top_docs),
        "triage": triage,
        "debug": {
            "mode": "symptom" if is_symptom else "disease",
            "disease_guess": disease_guess,
            "filter_used": use_filter,
            "candidates_text": len(cand_text),
            "candidates_img": len(cand_img),
            "candidates_merged": len(candidates),
            "used_docs": len(top_docs),
            "top_diseases": top_diseases if is_symptom else ([disease_guess] if use_filter else []),
            "has_image": bool(q_img),
        }
    }
