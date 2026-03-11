// js/trolyai.js

const API_BASE = "http://127.0.0.1:8000";
const CHAT_ENDPOINT = "/chat";
const STORAGE_KEY = "YTE_SO_AI_CHAT_V1";

function $(id) {
  return document.getElementById(id);
}

function nowTime() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function formatMessageText(text) {
  return escapeHtml(text).replace(/\n/g, "<br>");
}

function setNet(ok, text) {
  const dot = $("netDot");
  const t = $("netText");

  if (t) {
    t.textContent = text || (ok ? "Sẵn sàng" : "Mất kết nối");
  }

  if (dot) {
    dot.style.background = ok ? "#22c55e" : "#ef4444";
    dot.style.boxShadow = ok
      ? "0 0 0 5px rgba(34, 197, 94, 0.13)"
      : "0 0 0 5px rgba(239, 68, 68, 0.14)";
  }
}

function scrollToBottom(force = false) {
  const body = $("chatBody");
  if (!body) return;

  if (force) {
    body.scrollTop = body.scrollHeight;
    return;
  }

  requestAnimationFrame(() => {
    body.scrollTop = body.scrollHeight;
  });
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveHistory(messages) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages || []));
  } catch {
    // ignore
  }
}

function createMessageElement(msg) {
  const isMe = msg.role === "user";

  const wrap = document.createElement("div");
  wrap.className = `msg ${isMe ? "me" : "ai"}`;

  const avatar = document.createElement("div");
  avatar.className = `avatar ${isMe ? "me" : "ai"}`;
  avatar.innerHTML = isMe
    ? `<i class="fa-solid fa-user"></i>`
    : `<i class="fa-solid fa-robot"></i>`;

  const content = document.createElement("div");
  content.className = "msg-content";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = formatMessageText(msg.text);

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = isMe
    ? `Bạn • ${msg.time || nowTime()}`
    : `AI • ${msg.time || nowTime()}`;

  content.appendChild(bubble);
  content.appendChild(meta);

  wrap.appendChild(avatar);
  wrap.appendChild(content);

  return wrap;
}

function renderMessage(msg) {
  const body = $("chatBody");
  if (!body) return null;

  const el = createMessageElement(msg);
  body.appendChild(el);
  scrollToBottom();

  return el;
}

function renderAll(messages) {
  const body = $("chatBody");
  if (!body) return;

  body.innerHTML = "";
  messages.forEach((msg) => renderMessage(msg));
  scrollToBottom(true);
}

function addSystemWelcome(messages) {
  if (messages.length) return messages;

  messages.push({
    role: "assistant",
    time: nowTime(),
    text:
      "Xin chào! Mình là Trợ lí AI của Y tế số.\n" +
      "Bạn hãy mô tả triệu chứng như vị trí đau, thời gian xuất hiện, mức độ khó chịu, có sốt/ho/nôn/tiêu chảy/khó thở hay không để mình hỗ trợ tốt hơn.\n\n" +
      "⚠️ Nếu có dấu hiệu nặng như đau ngực, khó thở, ngất, yếu liệt, co giật hoặc chảy máu nhiều, hãy đi cấp cứu ngay."
  });

  return messages;
}

function setInputAutoGrow(el) {
  if (!el) return;

  const resize = () => {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 180) + "px";
  };

  el.addEventListener("input", resize);
  resize();
}

async function callApi(messages, userText) {
  const payload = {
    message: userText,
    history: messages.map((m) => ({
      role: m.role,
      content: m.text
    }))
  };

  const res = await fetch(`${API_BASE}${CHAT_ENDPOINT}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${txt}`.trim());
  }

  const data = await res.json();
  return data.reply || data.answer || data.text || "Mình chưa nhận được phản hồi từ máy chủ.";
}

async function typeLikeAI(text, onChunk) {
  const parts = String(text || "").split("");
  let out = "";

  for (let i = 0; i < parts.length; i++) {
    out += parts[i];
    onChunk(out);
    await new Promise((r) => setTimeout(r, i < 120 ? 8 : 3));
  }
}

function getLastAssistantElements() {
  const body = $("chatBody");
  if (!body) return {};

  const bubbles = body.querySelectorAll(".msg.ai .bubble");
  const metas = body.querySelectorAll(".msg.ai .meta");

  return {
    bubble: bubbles[bubbles.length - 1] || null,
    meta: metas[metas.length - 1] || null
  };
}

function replaceLastAssistantBubble(partialText) {
  const { bubble } = getLastAssistantElements();
  if (!bubble) return;

  bubble.innerHTML = formatMessageText(partialText);
  scrollToBottom();
}

function updateLastAssistantMeta(timeText) {
  const { meta } = getLastAssistantElements();
  if (!meta) return;

  meta.textContent = `AI • ${timeText}`;
}

function setSendingState(isSending) {
  const btnSend = $("btnSend");
  const input = $("txtInput");

  if (btnSend) {
    btnSend.disabled = isSending;
    btnSend.style.opacity = isSending ? "0.75" : "1";
  }

  if (input) {
    input.disabled = isSending;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const input = $("txtInput");
  const btnSend = $("btnSend");
  const btnClear = $("btnClear");
  const chips = $("chips");

  setInputAutoGrow(input);

  let messages = addSystemWelcome(loadHistory());
  let sending = false;

  renderAll(messages);
  saveHistory(messages);

  chips?.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn || !input) return;

    const text = btn.getAttribute("data-text") || btn.textContent || "";
    input.value = text;
    input.dispatchEvent(new Event("input"));
    input.focus();
  });

  async function send() {
    if (sending) return;

    const userText = (input?.value || "").trim();
    if (!userText) return;

    sending = true;
    setSendingState(true);

    const userMsg = {
      role: "user",
      time: nowTime(),
      text: userText
    };

    messages.push(userMsg);
    renderMessage(userMsg);
    saveHistory(messages);

    if (input) {
      input.value = "";
      input.dispatchEvent(new Event("input"));
    }

    const aiMsg = {
      role: "assistant",
      time: nowTime(),
      text: "Đang phân tích triệu chứng..."
    };

    messages.push(aiMsg);
    renderMessage(aiMsg);
    saveHistory(messages);

    setNet(true, "Đang trả lời...");

    let reply = "";
    try {
      reply = await callApi(messages, userText);
      setNet(true, "Sẵn sàng");
    } catch (err) {
      setNet(false, "API lỗi");
      reply =
        "❌ Không gọi được AI API.\n" +
        "Hãy kiểm tra FastAPI tại 127.0.0.1:8000 và cấu hình CORS.\n\n" +
        "Chi tiết: " + (err?.message || err);
    }

    await typeLikeAI(reply, (partial) => {
      replaceLastAssistantBubble(partial);
    });

    const replyTime = nowTime();
    messages[messages.length - 1].text = reply;
    messages[messages.length - 1].time = replyTime;

    updateLastAssistantMeta(replyTime);
    saveHistory(messages);

    sending = false;
    setSendingState(false);
    setNet(true, "Sẵn sàng");

    input?.focus();
  }

  btnSend?.addEventListener("click", send);

  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  btnClear?.addEventListener("click", () => {
    if (sending) return;
    if (!confirm("Xoá toàn bộ hội thoại?")) return;

    messages = addSystemWelcome([]);
    renderAll(messages);
    saveHistory(messages);
    setNet(true, "Đã xoá hội thoại");

    input?.focus();
  });

  window.addEventListener("online", () => setNet(true, "Sẵn sàng"));
  window.addEventListener("offline", () => setNet(false, "Mất kết nối"));

  setNet(navigator.onLine, navigator.onLine ? "Sẵn sàng" : "Mất kết nối");
});