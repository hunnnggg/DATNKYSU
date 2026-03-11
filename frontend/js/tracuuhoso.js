// frontend/js/tracuuhoso.js

const API_BASE = (() => {
  const host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return "http://localhost:3000";
  return "https://api.example.com";
})();

document.addEventListener("DOMContentLoaded", () => {
  loadLookupDetail();
});

async function loadLookupDetail() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code") || "";
  const phone = params.get("phone") || "";

  const statusEl = document.getElementById("lookupStatus");
  const contentEl = document.getElementById("lookupContent");

  if (!code || !phone) {
    statusEl.className = "alert alert-danger";
    statusEl.textContent = "Thiếu mã tra cứu hoặc số điện thoại.";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/lookup/patient`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ code, phone })
    });

    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }

    if (!res.ok || !data.ok) {
      statusEl.className = "alert alert-danger";
      statusEl.textContent = data.message || "Không tìm thấy dữ liệu.";
      return;
    }

    renderData(data);

    statusEl.style.display = "none";
    contentEl.style.display = "block";
  } catch (err) {
    console.error("loadLookupDetail error:", err);
    statusEl.className = "alert alert-danger";
    statusEl.textContent = "Không thể kết nối tới máy chủ.";
  }
}

function renderData(data) {
  const patient = data.patient || {};
  const visit = data.visit || {};
  const prescriptions = Array.isArray(data.prescriptions) ? data.prescriptions : [];

  setText("patientCode", patient.patient_code);
  setText("patientName", patient.full_name);
  setText("patientPhone", patient.phone);

  setText("visitCode", visit.visit_code);
  setText("visitDate", formatDate(visit.visit_date));
  setText("visitDoctor", visit.doctor);
  setText("visitDepartment", visit.department);
  setText("visitAssessment", visit.assessment);
  setText("visitPlan", visit.plan);
  setText("visitAdvice", visit.advice);

  const wrap = document.getElementById("prescriptionsWrap");
  if (!wrap) return;

  if (!prescriptions.length) {
    wrap.innerHTML = `<div class="alert alert-warning mb-0">Chưa có đơn thuốc nào.</div>`;
    return;
  }

  wrap.innerHTML = prescriptions.map((p, index) => {
    const items = Array.isArray(p.items) ? p.items : [];
    const rows = items.length
      ? items.map((item, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${escapeHtml(item.name || "")}</td>
            <td>${escapeHtml(item.dosage || "")}</td>
            <td>${escapeHtml(item.freq || "")}</td>
            <td>${escapeHtml(item.days || "")}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="5" class="text-center text-muted">Không có thuốc</td></tr>`;

    return `
      <div class="border rounded p-3 mb-3">
        <div class="row g-3 mb-3">
          <div class="col-md-4">
            <label class="form-label fw-semibold">Mã đơn</label>
            <div class="form-control bg-light">${escapeHtml(p.prescription_code || "")}</div>
          </div>
          <div class="col-md-4">
            <label class="form-label fw-semibold">Ngày kê</label>
            <div class="form-control bg-light">${escapeHtml(formatDate(p.prescription_date))}</div>
          </div>
          <div class="col-md-4">
            <label class="form-label fw-semibold">Bác sĩ</label>
            <div class="form-control bg-light">${escapeHtml(p.doctor_name || "")}</div>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table table-bordered align-middle">
            <thead class="table-light">
              <tr>
                <th style="width:70px;">STT</th>
                <th>Thuốc</th>
                <th>Liều</th>
                <th>Tần suất</th>
                <th>Số ngày</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>

        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label fw-semibold">Ghi chú đơn thuốc</label>
            <div class="form-control bg-light area-box">${escapeHtml(p.rx_notes || "")}</div>
          </div>
          <div class="col-md-3">
            <label class="form-label fw-semibold">Nhà thuốc</label>
            <div class="form-control bg-light">${escapeHtml(p.pharmacy_name || "")}</div>
          </div>
          <div class="col-md-3">
            <label class="form-label fw-semibold">Số ngày cấp</label>
            <div class="form-control bg-light">${escapeHtml(p.dispense_days ?? "")}</div>
          </div>
          <div class="col-12">
            <label class="form-label fw-semibold">Ghi chú phát thuốc</label>
            <div class="form-control bg-light area-box">${escapeHtml(p.pharm_notes || "")}</div>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value || "";
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d)) return String(value);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}