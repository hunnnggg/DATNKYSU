from __future__ import annotations

import sys
import asyncio
import argparse
import os
import re
import logging
import contextlib
import io
import concurrent.futures
from datetime import datetime
from typing import List

# ====== (1) Fix Windows event loop policy (giảm warning) ======
if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

try:
    asyncio.get_running_loop()
except RuntimeError:
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

# ====== (2) Tắt log gây nhiễu ======
for name in ["pymilvus", "langchain_milvus", "langchain", "grpc", "grpc.aio"]:
    logging.getLogger(name).setLevel(logging.CRITICAL)

# ====== (3) Import answer() ======
_import_buf = io.StringIO()
with contextlib.redirect_stdout(_import_buf), contextlib.redirect_stderr(_import_buf):
    try:
        from medical_agent_ollama import answer
    except Exception:
        from backend.medical_agent_ollama import answer


def read_questions(path: str) -> List[str]:
    with open(path, "r", encoding="utf-8") as f:
        lines = [ln.strip() for ln in f.readlines()]

    qs: List[str] = []
    for ln in lines:
        if not ln:
            continue
        if ln.upper().startswith("TEST") or re.match(r"^=+$", ln):
            continue

        m = re.match(r"^\s*\d{1,3}\s*[\.\)\-:]\s*(.+)$", ln)
        if m:
            qs.append(m.group(1).strip())
            continue

        m2 = re.match(r"^\s*[-•]\s*(.+)$", ln)
        if m2:
            qs.append(m2.group(1).strip())
            continue

        qs.append(ln)

    # remove duplicates keep order
    seen = set()
    out: List[str] = []
    for q in qs:
        q = q.strip()
        if q and q not in seen:
            seen.add(q)
            out.append(q)
    return out


def call_answer_safely(question: str, k: int, timeout_s: int) -> str:
    """
    Chạy answer() trong thread để tránh treo vô hạn.
    Nếu timeout -> trả về chuỗi timeout.
    Đồng thời dập stdout/stderr của Milvus warning trong lúc gọi.
    """
    def _run():
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            return answer(question, k)

    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
        fut = ex.submit(_run)
        try:
            result = fut.result(timeout=timeout_s)
            return (result.get("answer") or "").strip()
        except concurrent.futures.TimeoutError:
            return f"⏱️ Timeout {timeout_s}s (câu này bị bỏ qua để chạy câu tiếp theo)."
        except Exception as e:
            return f"❌ Lỗi khi gọi answer(): {e}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--questions_file", default="test_50_cau_hoi_y_te.txt")
    ap.add_argument("--results_file", default="outputs/answers_50_only.txt")
    ap.add_argument("--k", type=int, default=12)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--timeout", type=int, default=200, help="Timeout mỗi câu (giây).")
    args = ap.parse_args()

    qfile = os.path.abspath(args.questions_file)
    if not os.path.isfile(qfile):
        raise SystemExit(f"❌ Không thấy file câu hỏi: {qfile}")

    questions = read_questions(qfile)
    if args.limit and args.limit > 0:
        questions = questions[: args.limit]

    if not questions:
        raise SystemExit("❌ Không đọc được câu hỏi nào trong file.")

    out_txt = os.path.abspath(args.results_file)
    os.makedirs(os.path.dirname(out_txt) or ".", exist_ok=True)

    # ✅ tạo file ngay lập tức (không còn 0KB)
    with open(out_txt, "w", encoding="utf-8") as f:
        f.write(f"RAG ANSWERS ONLY | {datetime.now().isoformat(timespec='seconds')}\n")
        f.write("=" * 90 + "\n\n")
        f.flush()

    print(f"📥 Questions: {qfile}")
    print(f"🧾 Total:     {len(questions)}")
    print(f"🧠 k:         {args.k}")
    print(f"⏱️ Timeout:   {args.timeout}s/câu")
    print(f"📤 TXT:       {out_txt}\n")

    with open(out_txt, "a", encoding="utf-8") as f_txt:
        for idx, q in enumerate(questions, start=1):
            print(f"[{idx:02d}/{len(questions):02d}] {q}")

            ans = call_answer_safely(q, args.k, args.timeout)

            f_txt.write(f"Câu hỏi {idx}: {q}\n")
            f_txt.write(f"Đáp án:\n{ans}\n")
            f_txt.write("-" * 90 + "\n\n")

            # ✅ flush để bạn thấy file tăng dần ngay
            f_txt.flush()

    print("\n✅ Done! Đã ghi câu trả lời ra file txt.")


if __name__ == "__main__":
    main()