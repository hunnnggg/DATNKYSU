# backend/ai_api.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, List, Dict, Optional
import asyncio

from backend.medical_agent_ollama import answer

app = FastAPI(title="Medical AI API")

# ✅ CORS: thêm vài origin phổ biến (Live Server / Vite / Node)
ALLOWED_ORIGINS = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:3000",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatReq(BaseModel):
    message: str
    history: Optional[List[Dict[str, Any]]] = None

@app.get("/")
def health():
    return {"status": "ok"}

@app.post("/chat")
async def chat(req: ChatReq):
    msg = (req.message or "").strip()
    if not msg:
        return {
            "reply": "Bạn hãy nhập câu hỏi.",
            "citations": [],
            "triage": {"is_emergency": False, "reasons": []},
            "debug": {"empty": True},
        }

    try:
        # answer() blocking (Milvus/Ollama) -> chạy thread để không block event loop
        result = await asyncio.wait_for(
            asyncio.to_thread(answer, msg, 12),
            timeout=1000,  # bạn đang để 100s
        )

        return {
            "reply": result.get("answer", ""),
            "citations": result.get("citations", []),
            "triage": result.get("triage", {"is_emergency": False, "reasons": []}),
            "debug": result.get("debug", {}),
        }

    except asyncio.TimeoutError:
        return {
            "reply": "⏱️ AI xử lý quá lâu (timeout 100s). Kiểm tra Milvus/Ollama hoặc giảm k/fetch_k.",
            "citations": [],
            "triage": {"is_emergency": False, "reasons": []},
            "debug": {"timeout": True},
        }

    except Exception as e:
        # ✅ không để crash API, vẫn trả JSON cho frontend
        return {
            "reply": f"❌ Lỗi AI API: {type(e).__name__}: {e}",
            "citations": [],
            "triage": {"is_emergency": False, "reasons": []},
            "debug": {"error": True},
        }