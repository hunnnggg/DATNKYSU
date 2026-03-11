// frontend/js/capnhathoso.js
const API_BASE = "http://localhost:3000";

function $(id) {
  return document.getElementById(id);
}
function getVal(id) {
  return $(id) ? $(id).value.trim() : "";
}

document.addEventListener("DOMContentLoaded", () => {
  // =========================================================
  // A) TRANG CẬP NHẬT THÔNG TIN BỆNH NHÂN (nếu có btnSaveProfile)
  // id cần có: profile_code, full_name, dob, gender, phone, cccd, address, medical_history, allergies, note
  // nút: btnSaveProfile
  // =========================================================
  const btnSaveProfile = $("btnSaveProfile");
  if (btnSaveProfile) {
    btnSaveProfile.addEventListener("click", async () => {
      const payload = {
        profile_code: getVal("profile_code"),
        full_name: getVal("full_name"),
        dob: $("dob")?.value || null,
        gender: $("gender")?.value || null,
        phone: getVal("phone") || null,
        cccd: getVal("cccd") || null,
        address: getVal("address") || null,
        medical_history: getVal("medical_history") || null,
        allergies: getVal("allergies") || null,
        note: getVal("note") || null,
      };

      if (!payload.profile_code || !payload.full_name) {
        alert("Vui lòng nhập Mã hồ sơ và Họ tên!");
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/patients`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Lưu thất bại");

        alert(data.message || "Lưu hồ sơ bệnh nhân thành công!");
      } catch (err) {
        console.error(err);
        alert("Lỗi: " + (err?.message || err));
      }
    });
  }

  // =========================================================
  // B) TRANG CẬP NHẬT HỒ SƠ KHÁM (nếu có btnSave / btnLookup)
  // id cần có: patient_code, visit_code, visit_date, full_name, age, gender, department, phone, doctor_name, assessment, triage, plan, advice
  // nút: btnLookup, btnSave
  // endpoint gợi ý: POST /api/visits
  // =========================================================
  const btnSaveVisit = $("btnSave");
  if (btnSaveVisit) {
    btnSaveVisit.addEventListener("click", async () => {
      const payload = {
        patient_code: getVal("patient_code"),
        visit_code: getVal("visit_code"),
        visit_date: $("visit_date")?.value || null,
        full_name: getVal("full_name"),
        age: $("age")?.value || null,
        gender: $("gender")?.value || null,
        department: $("department")?.value || null,
        phone: getVal("phone") || null,
        doctor: getVal("doctor_name") || null,
        assessment: getVal("assessment") || null,
        triage: $("triage")?.value || null,
        plan: getVal("plan") || null,
        advice: getVal("advice") || null,
      };

      if (!payload.patient_code || !payload.visit_code || !payload.full_name) {
        alert("Vui lòng nhập Mã BN, Mã lượt khám và Họ tên!");
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/visits`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Lưu thất bại");

        alert(data.message || "Lưu hồ sơ khám thành công!");
      } catch (err) {
        console.error(err);
        alert("Lỗi: " + (err?.message || err));
      }
    });
  }

  const btnLookup = $("btnLookup");
  if (btnLookup) {
    btnLookup.addEventListener("click", async () => {
      const patient_code = getVal("patient_code");
      const visit_code = getVal("visit_code");

      if (!patient_code && !visit_code) {
        alert("Nhập Mã BN hoặc Mã lượt khám để tra!");
        return;
      }

      try {
        const qs = new URLSearchParams({ patient_code, visit_code }).toString();
        const res = await fetch(`${API_BASE}/api/visits/lookup?${qs}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Tra mã thất bại");

        // TODO: nếu backend trả về dữ liệu, bạn map vào input ở đây
        // Ví dụ:
        // if (data.full_name) $("full_name").value = data.full_name;

        console.log("Lookup result:", data);
        alert(data.message || "Tra mã thành công!");
      } catch (err) {
        console.error(err);
        alert("Lỗi: " + (err?.message || err));
      }
    });
  }
});
