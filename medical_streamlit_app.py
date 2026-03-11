import json
import streamlit as st

from medical_agent_ollama import answer

st.set_page_config(
    page_title="🩺 Medical RAG Assistant (Local)",
    page_icon="🩺",
    layout="wide",
)

st.title("🩺 Trợ lý y tế số (Local LLM + RAG + Milvus)")
st.caption("⚠️ Thông tin chỉ mang tính tham khảo, không thay thế bác sĩ. Nếu có dấu hiệu nguy hiểm, hãy đi cấp cứu/đến cơ sở y tế gần nhất.")


# ---------- Sidebar ----------
with st.sidebar:
    st.header("⚙️ Cấu hình")
    k = st.slider("Số tài liệu truy xuất (k)", min_value=2, max_value=12, value=8, step=1)
    show_debug = st.checkbox("Hiện debug (context & JSON)", value=False)

    st.divider()
    st.subheader("🧪 Test nhanh")
    if st.button("Test: Sốt xuất huyết là gì?"):
        st.session_state["__prefill__"] = "Sốt xuất huyết là gì?"
    if st.button("Test: Đau ngực khó thở choáng"):
        st.session_state["__prefill__"] = "Tôi đau ngực, khó thở, choáng."
    if st.button("Xoá cuộc hội thoại"):
        st.session_state.messages = []
        st.session_state.raw_results = []
        st.rerun()


# ---------- State ----------
if "messages" not in st.session_state:
    st.session_state.messages = []

if "raw_results" not in st.session_state:
    # lưu output trả về từ answer() để debug/citations
    st.session_state.raw_results = []


# ---------- Helper render ----------
def render_triage(triage: dict):
    if not triage:
        return
    if triage.get("is_emergency"):
        st.error("🚨 CẢNH BÁO: Có dấu hiệu nguy hiểm. Bạn nên đi khám/cấp cứu ngay.")
        reasons = triage.get("reasons", [])
        if reasons:
            st.write("**Lý do cảnh báo:**")
            for r in reasons:
                st.write(f"- {r}")
    else:
        st.success("✅ Không phát hiện dấu hiệu cấp cứu rõ ràng từ mô tả hiện tại (vẫn nên theo dõi và đi khám nếu nặng lên).")


def render_sources(sources_text: str, citations: list | None):
    with st.expander("📚 Nguồn (RAG) / Tài liệu tham khảo", expanded=False):
        if sources_text:
            st.markdown("**Danh sách nguồn:**")
            st.code(sources_text)
        if citations:
            st.markdown("**Trích đoạn liên quan:**")
            for i, c in enumerate(citations, start=1):
                src = c.get("source", "unknown")
                dis = c.get("disease", "")
                snip = c.get("snippet", "")
                st.write(f"**[{i}]** `{src}`  _(disease={dis})_")
                if snip:
                    st.write(f"> {snip}")
                st.write("")


# ---------- Chat history render ----------
for m in st.session_state.messages:
    st.chat_message(m["role"]).write(m["content"])


# ---------- Input ----------
prefill = st.session_state.pop("__prefill__", "")
prompt = st.chat_input("Nhập câu hỏi/triệu chứng của bạn…", key="chat_input")
if prefill and not prompt:
    prompt = prefill

if prompt:
    # show user
    st.session_state.messages.append({"role": "user", "content": prompt})
    st.chat_message("user").write(prompt)

    # run assistant
    with st.chat_message("assistant"):
        with st.spinner("Đang truy xuất RAG (Milvus) và suy luận bằng LLM (Ollama)…"):
            result = answer(prompt, k=k)

        # triage
        render_triage(result.get("triage", {}))

        # answer
        st.write(result.get("answer", ""))

        # sources + citations (nếu bạn đã thêm citations trong medical_agent_ollama.py)
        render_sources(result.get("sources", ""), result.get("citations"))

        if show_debug:
            st.divider()
            st.subheader("🪲 Debug output")
            st.write("Raw result dict:")
            st.code(json.dumps(result, ensure_ascii=False, indent=2))

    # store assistant message
    st.session_state.messages.append({"role": "assistant", "content": result.get("answer", "")})
    st.session_state.raw_results.append(result)
