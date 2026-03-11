const API_BASE =
  location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:3000"
    : "http://localhost:3000";

function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function showMsg(text, type = "success") {
  const box = document.getElementById("msg");
  if (!box) return;
  box.classList.remove("d-none", "msg-success", "msg-error");
  box.classList.add(type === "success" ? "msg-success" : "msg-error");
  box.textContent = text;
}

function clearMsg() {
  const box = document.getElementById("msg");
  if (!box) return;
  box.classList.add("d-none");
  box.textContent = "";
}

function getVal(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || "").trim() : "";
}

function setVal(id, v) {
  const el = document.getElementById(id);
  if (el) el.value = v ?? "";
}

function isPhoneVN(s) {
  return /^0\d{8,10}$/.test(String(s || "").trim());
}

function resetForm() {
  const form = document.getElementById("bookingForm");
  if (form) form.reset();
  clearMsg();
}

async function submitBooking(payload) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    throw new Error("Không thể kết nối tới backend (kiểm tra server Node đang chạy ở :3000).");
  }

  const rawText = await res.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new Error(data?.message || rawText || `HTTP ${res.status}`);
  }

  return data;
}

document.addEventListener("DOMContentLoaded", () => {
  const sp = qs("specialty");
  if (sp) setVal("specialty", sp);

  document.getElementById("btnReset")?.addEventListener("click", resetForm);

  document.getElementById("bookingForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMsg();

    const fullName = getVal("full_name");
    const phone = getVal("phone");
    const specialty = getVal("specialty");
    const doctorName = getVal("doctor");
    const visitDate = document.getElementById("visit_date")?.value || "";
    const timeSlot = getVal("time_slot");
    const note = getVal("note");

    if (!fullName || !phone || !specialty || !visitDate || !timeSlot) {
      showMsg("Vui lòng nhập đủ: Họ tên, SĐT, Chuyên khoa, Ngày khám, Khung giờ.", "error");
      return;
    }

    if (!isPhoneVN(phone)) {
      showMsg("Số điện thoại không hợp lệ.", "error");
      return;
    }

    const payload = {
      patient_name: fullName,
      phone,
      doctor_name: doctorName || null,
      doctor_id: null,
      specialty,
      time_slot: timeSlot,
      appointment_time: `${visitDate} ${timeSlot}:00`,
      status: "pending",
      note: note || null
    };

    try {
      const data = await submitBooking(payload);
      showMsg(data?.message || "Đặt lịch thành công!", "success");
    } catch (err) {
      console.error(err);
      showMsg(err?.message || "Lỗi kết nối API.", "error");
    }
  });
});