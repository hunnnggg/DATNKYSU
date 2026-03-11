const API_BASE =
  location.hostname === "127.0.0.1"
    ? "http://127.0.0.1:3000"
    : "http://localhost:3000";

const API = `${API_BASE}/api/appointments`;

let allAppointments = [];
let currentPage = 1;
const perPage = 8;

const tableBody = document.getElementById("appointmentsTable");
const paginationEl = document.getElementById("pagination");
const emptyState = document.getElementById("emptyState");
const summaryText = document.getElementById("summaryText");
const footerSummary = document.getElementById("footerSummary");
const searchInput = document.getElementById("search");
const addBtn = document.getElementById("addBtn");

const modal = document.getElementById("appointmentModal");
const modalTitle = document.getElementById("modalTitle");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");

const appointmentIdEl = document.getElementById("appointmentId");
const patientIdEl = document.getElementById("patient_id");
const patientNameEl = document.getElementById("patient_name");
const phoneEl = document.getElementById("phone");
const specialtyEl = document.getElementById("specialty");
const doctorIdEl = document.getElementById("doctor_id");
const doctorEl = document.getElementById("doctor");
const visitDateEl = document.getElementById("visit_date");
const timeSlotEl = document.getElementById("time_slot");
const statusEl = document.getElementById("status");

const SPECIALTIES = [
  "Trung tâm Cấp cứu A9",
  "Trung tâm Hồi sức tích cực",
  "Trung tâm Hô hấp",
  "Trung tâm Huyết học & Truyền máu",
  "Trung tâm Phẫu thuật tiêu hóa",
  "Nội tổng quát",
  "Tim mạch",
  "Nhi",
  "Sản",
  "Da liễu",
  "Răng hàm mặt",
  "Khác"
];

function getAuth() {
  try {
    return JSON.parse(localStorage.getItem("YTE_SO_AUTH_V1") || "null");
  } catch {
    return null;
  }
}

function getToken() {
  return getAuth()?.token || "";
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function normalizeStatus(status) {
  if (!status) return "pending";
  const s = String(status).trim().toLowerCase();
  if (s === "confirmed") return "approved";
  return s;
}

function fillWhoAmI() {
  const auth = getAuth();
  const name = auth?.user?.full_name || "Administrator";
  const role = auth?.user?.role || "admin";

  const whoName = document.getElementById("whoName");
  const whoRole = document.getElementById("whoRole");
  if (whoName) whoName.textContent = name;
  if (whoRole) whoRole.textContent = role;

  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    localStorage.removeItem("YTE_SO_AUTH_V1");
    window.location.href = "../dkdn.html";
  });
}

function initSpecialtySelect() {
  if (!specialtyEl) return;

  specialtyEl.innerHTML = `
    <option value="">-- Chọn chuyên khoa --</option>
    ${SPECIALTIES.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}
  `;
}

function toInputDate(dateTime) {
  if (!dateTime) return "";
  const s = String(dateTime).replace("T", " ");
  return s.slice(0, 10);
}

function toInputTime(dateTime, timeSlot) {
  if (timeSlot) return String(timeSlot).slice(0, 5);
  if (!dateTime) return "";
  const s = String(dateTime).replace("T", " ");
  return s.length >= 16 ? s.slice(11, 16) : "";
}

function buildAppointmentTime() {
  const d = visitDateEl?.value || "";
  const t = timeSlotEl?.value || "";

  if (!d || !t) return "";
  return `${d} ${t}:00`;
}

function formatDate(dateTime) {
  if (!dateTime) return "";
  const dt = new Date(String(dateTime).replace(" ", "T"));
  if (isNaN(dt.getTime())) return String(dateTime).slice(0, 10);
  return dt.toLocaleDateString("vi-VN");
}

function formatStatusBadge(status) {
  const s = normalizeStatus(status);
  if (s === "approved") return `<span class="badge-status badge-confirmed">Đã xác nhận</span>`;
  if (s === "cancelled") return `<span class="badge-status badge-cancelled">Đã huỷ</span>`;
  if (s === "completed") return `<span class="badge-status badge-completed">Hoàn tất</span>`;
  return `<span class="badge-status badge-pending">Chờ xác nhận</span>`;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadAppointments() {
  try {
    const res = await fetch(`${API}?limit=1000`, {
      headers: authHeaders()
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    allAppointments = Array.isArray(data?.data) ? data.data : [];
    currentPage = 1;
    renderTable();
  } catch (err) {
    console.error(err);
    allAppointments = [];
    renderTable();
  }
}

function getFilteredAppointments() {
  const q = (searchInput?.value || "").trim().toLowerCase();
  if (!q) return allAppointments;

  return allAppointments.filter((a) => {
    return (
      String(a.id || "").includes(q) ||
      String(a.patient_name || "").toLowerCase().includes(q) ||
      String(a.phone || "").toLowerCase().includes(q) ||
      String(a.doctor_name || "").toLowerCase().includes(q) ||
      String(a.specialty || "").toLowerCase().includes(q) ||
      String(a.time_slot || "").toLowerCase().includes(q)
    );
  });
}

function renderTable() {
  if (!tableBody) return;

  tableBody.innerHTML = "";
  const filtered = getFilteredAppointments();
  const total = filtered.length;

  document.getElementById("totalAppointments")?.replaceChildren(document.createTextNode(String(total)));

  const today = new Date().toISOString().slice(0, 10);
  const todayCount = filtered.filter((a) =>
    String(a.appointment_time || "").slice(0, 10) === today
  ).length;
  document.getElementById("todayCount")?.replaceChildren(document.createTextNode(String(todayCount)));

  const approvedCount = filtered.filter((a) => normalizeStatus(a.status) === "approved").length;
  document.getElementById("approvedCount")?.replaceChildren(document.createTextNode(String(approvedCount)));

  if (summaryText) summaryText.textContent = `${total} lịch`;
  if (footerSummary) footerSummary.textContent = `${total} lịch hẹn`;
  if (emptyState) emptyState.hidden = total !== 0;

  if (total === 0) {
    if (paginationEl) paginationEl.innerHTML = "";
    return;
  }

  const start = (currentPage - 1) * perPage;
  const pageRows = filtered.slice(start, start + perPage);

  for (const a of pageRows) {
    const status = normalizeStatus(a.status);

    const approveBtn =
      status === "pending"
        ? `<button class="btn-action btn-approve" data-action="approve" data-id="${a.id}">Xác nhận</button>`
        : "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.id ?? ""}</td>
      <td>${escapeHtml(a.patient_name || "")}</td>
      <td>${escapeHtml(a.phone || "")}</td>
      <td>${escapeHtml(a.doctor_name || "")}</td>
      <td>${escapeHtml(a.specialty || "")}</td>
      <td>${formatDate(a.appointment_time)}</td>
      <td>${escapeHtml(a.time_slot || "")}</td>
      <td>${formatStatusBadge(status)}</td>
      <td>
        <div class="row-actions">
          ${approveBtn}
          <button class="btn-action btn-edit" data-action="edit" data-id="${a.id}">Sửa</button>
          <button class="btn-action btn-delete" data-action="del" data-id="${a.id}">Huỷ</button>
        </div>
      </td>
    `;
    tableBody.appendChild(tr);
  }

  tableBody.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.id);
      const action = btn.dataset.action;

      if (action === "edit") openEditModal(id);
      if (action === "del") deleteAppointment(id);
      if (action === "approve") approveAppointment(id);
    });
  });

  renderPagination(total);
}

function renderPagination(totalItems) {
  if (!paginationEl) return;
  paginationEl.innerHTML = "";

  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  if (totalPages <= 1) return;

  for (let i = 1; i <= totalPages; i++) {
    const btn = document.createElement("button");
    btn.className = `page-btn${i === currentPage ? " active" : ""}`;
    btn.textContent = String(i);
    btn.addEventListener("click", () => {
      currentPage = i;
      renderTable();
    });
    paginationEl.appendChild(btn);
  }
}

function openAddModal() {
  if (!modal) return;
  modal.setAttribute("aria-hidden", "false");
  if (modalTitle) modalTitle.textContent = "Thêm lịch hẹn";

  if (appointmentIdEl) appointmentIdEl.value = "";
  if (patientIdEl) patientIdEl.value = "";
  if (patientNameEl) patientNameEl.value = "";
  if (phoneEl) phoneEl.value = "";
  if (specialtyEl) specialtyEl.value = "";
  if (doctorIdEl) doctorIdEl.value = "";
  if (doctorEl) doctorEl.value = "";
  if (visitDateEl) visitDateEl.value = "";
  if (timeSlotEl) timeSlotEl.value = "";
  if (statusEl) statusEl.value = "pending";
}

function openEditModal(id) {
  const a = allAppointments.find((x) => Number(x.id) === Number(id));
  if (!a || !modal) return;

  modal.setAttribute("aria-hidden", "false");
  if (modalTitle) modalTitle.textContent = "Sửa lịch hẹn";

  if (appointmentIdEl) appointmentIdEl.value = a.id || "";
  if (patientIdEl) appointmentIdEl.value = a.id || "";
  if (patientIdEl) patientIdEl.value = a.patient_id || "";
  if (patientNameEl) patientNameEl.value = a.patient_name || "";
  if (phoneEl) phoneEl.value = a.phone || "";
  if (specialtyEl) specialtyEl.value = a.specialty || "";
  if (doctorIdEl) doctorIdEl.value = a.doctor_id || "";
  if (doctorEl) doctorEl.value = a.doctor_name || "";
  if (visitDateEl) visitDateEl.value = toInputDate(a.appointment_time);
  if (timeSlotEl) timeSlotEl.value = toInputTime(a.appointment_time, a.time_slot);
  if (statusEl) statusEl.value = normalizeStatus(a.status);
}

function closeModal() {
  if (!modal) return;
  modal.setAttribute("aria-hidden", "true");
}

async function saveAppointment() {
  const id = appointmentIdEl?.value || "";
  const payload = {
    patient_id: patientIdEl?.value?.trim() || null,
    patient_name: patientNameEl?.value?.trim() || null,
    phone: phoneEl?.value?.trim() || null,
    specialty: specialtyEl?.value || null,
    doctor_id: doctorIdEl?.value?.trim() || null,
    doctor_name: doctorEl?.value?.trim() || null,
    appointment_time: buildAppointmentTime(),
    time_slot: timeSlotEl?.value || null,
    status: normalizeStatus(statusEl?.value || "pending")
  };

  if (!payload.patient_name || !payload.phone || !visitDateEl?.value || !timeSlotEl?.value || !payload.specialty) {
    alert("Vui lòng nhập đủ: Bệnh nhân, SĐT, Chuyên khoa, Ngày khám và Giờ khám.");
    return;
  }

  saveBtn.disabled = true;

  try {
    const res = await fetch(id ? `${API}/${id}` : API, {
      method: id ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders()
      },
      body: JSON.stringify(payload)
    });

    const raw = await res.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch {}

    if (!res.ok) {
      throw new Error(data?.message || raw || `HTTP ${res.status}`);
    }

    closeModal();
    await loadAppointments();
  } catch (err) {
    console.error(err);
    alert(err.message || "Lưu thất bại");
  } finally {
    saveBtn.disabled = false;
  }
}

async function approveAppointment(id) {
  try {
    const res = await fetch(`${API}/${id}/status`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders()
      },
      body: JSON.stringify({ status: "approved" })
    });

    const raw = await res.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch {}

    if (!res.ok) {
      throw new Error(data?.message || raw || `HTTP ${res.status}`);
    }

    await loadAppointments();
  } catch (err) {
    console.error(err);
    alert(err.message || "Xác nhận thất bại");
  }
}

async function deleteAppointment(id) {
  if (!confirm("Bạn có chắc muốn huỷ lịch này?")) return;

  try {
    const res = await fetch(`${API}/${id}`, {
      method: "DELETE",
      headers: authHeaders()
    });

    const raw = await res.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch {}

    if (!res.ok) {
      throw new Error(data?.message || raw || `HTTP ${res.status}`);
    }

    await loadAppointments();
  } catch (err) {
    console.error(err);
    alert(err.message || "Xoá thất bại");
  }
}

function setupHandlers() {
  addBtn?.addEventListener("click", openAddModal);
  saveBtn?.addEventListener("click", saveAppointment);
  cancelBtn?.addEventListener("click", closeModal);
  document.getElementById("modalCloseBtn")?.addEventListener("click", closeModal);

  searchInput?.addEventListener("input", () => {
    currentPage = 1;
    renderTable();
  });

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  fillWhoAmI();
  initSpecialtySelect();
  setupHandlers();
  loadAppointments();
});

window.closeModal = closeModal;