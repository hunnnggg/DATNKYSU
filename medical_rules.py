# medical_rules.py
from __future__ import annotations
from dataclasses import dataclass
from typing import List, Dict, Any, Tuple
import re

@dataclass
class TriageResult:
    level: str  # emergency|urgent|routine|self_care
    red_flags: List[str]
    action: str

_RED_FLAG_PATTERNS: List[Tuple[str, str]] = [
    # pattern, label
    (r"\bđau ngực\b|\bđau tức ngực\b", "Đau ngực"),
    (r"\bkhó thở\b|\bthở gấp\b|\bkhò khè nặng\b", "Khó thở/Thở gấp"),
    (r"\bngất\b|\bngất xỉu\b|\blơ mơ\b|\bhôn mê\b", "Rối loạn ý thức/Ngất"),
    (r"\byếu liệt\b|\bliệt\b|\bméo miệng\b|\bnói khó\b|\bđột quỵ\b", "Dấu hiệu thần kinh khu trú (nghi đột quỵ)"),
    (r"\bco giật\b", "Co giật"),
    (r"\bchảy máu nhiều\b|\bnôn ra máu\b|\bđi cầu phân đen\b|\btiểu ra máu\b", "Xuất huyết bất thường"),
    (r"\bđau bụng dữ dội\b", "Đau bụng dữ dội"),
    (r"\bsốt\b.*\b(40|41)\b|\b39\.5\b", "Sốt rất cao"),
    (r"\bSpO2\b.*\b(8\d|9[0-3])\b|\bspo2\b.*\b(8\d|9[0-3])\b", "SpO2 thấp (<94%)"),
]

_URGENT_PATTERNS: List[Tuple[str, str]] = [
    (r"\bsốt\b.*\b(39|39\.0|39\.1|39\.2|39\.3|39\.4)\b", "Sốt cao (>=39°C)"),
    (r"\btiêu chảy\b.*\b(>?\s*6|6 lần|7 lần|8 lần)\b", "Tiêu chảy nhiều lần/nguy cơ mất nước"),
    (r"\bnôn\b.*\bnhiều\b|\bnôn liên tục\b", "Nôn nhiều"),
    (r"\bđau đầu dữ dội\b", "Đau đầu dữ dội"),
]

def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())

def triage_from_text(user_text: str) -> TriageResult:
    """
    Rule-based triage: phát hiện dấu hiệu nguy hiểm (red flags) & mức độ ưu tiên.
    """
    t = _norm(user_text)

    red_flags: List[str] = []
    for pat, label in _RED_FLAG_PATTERNS:
        if re.search(pat, t, flags=re.IGNORECASE):
            red_flags.append(label)

    if red_flags:
        return TriageResult(
            level="emergency",
            red_flags=sorted(set(red_flags)),
            action="Có dấu hiệu nguy hiểm. Khuyến cáo đi CẤP CỨU/đến cơ sở y tế gần nhất ngay hoặc gọi cấp cứu."
        )

    urgent_hits: List[str] = []
    for pat, label in _URGENT_PATTERNS:
        if re.search(pat, t, flags=re.IGNORECASE):
            urgent_hits.append(label)

    if urgent_hits:
        return TriageResult(
            level="urgent",
            red_flags=sorted(set(urgent_hits)),
            action="Có dấu hiệu cần khám sớm. Khuyến cáo đi khám trong 24–48 giờ hoặc sớm hơn nếu nặng lên."
        )

    # mặc định
    return TriageResult(
        level="routine",
        red_flags=[],
        action="Chưa thấy dấu hiệu nguy hiểm rõ ràng. Có thể theo dõi và đi khám nếu triệu chứng kéo dài/nặng lên."
    )

def triage_result_to_dict(r: TriageResult) -> Dict[str, Any]:
    return {"level": r.level, "red_flags": r.red_flags, "action": r.action}
