document.addEventListener("DOMContentLoaded", () => {
  loadSummary();
  setupLogout();
  setupRefresh();
  fillWhoAmI();
});

function getAuth() {
  try {
    return JSON.parse(localStorage.getItem("YTE_SO_AUTH_V1") || "null");
  } catch {
    return null;
  }
}

function fillWhoAmI() {
  const auth = getAuth();
  const name = auth?.user?.full_name || auth?.user?.name || "Admin";
  const role = auth?.user?.role || "admin";

  const elName = document.getElementById("whoName");
  const elRole = document.getElementById("whoRole");

  if (elName) elName.textContent = name;
  if (elRole) elRole.textContent = role;
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "0";
}

async function loadSummary() {
  const auth = getAuth();
  const token = auth?.token;

  if (!token) {
    alert("Bạn chưa đăng nhập!");
    window.location.href = "../dkdn.html?next=1";
    return;
  }

  const statusEl = document.getElementById("serverStatus");
  if (statusEl) statusEl.textContent = "● API: loading...";

  try {
    const res = await fetch("http://localhost:3000/api/admin/summary", {
      headers: { Authorization: "Bearer " + token }
    });

    const text = await res.text();
    let data = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data?.detail || data?.message || `HTTP ${res.status}`);
    }

    const payload = data?.data || {};
    const counts = payload.counts || {};

    setText("totalPatients", counts.patients);
    setText("totalDoctors", counts.doctors);
    setText("totalAppointments", counts.appointments);
    setText("todayAppointments", counts.todayAppointments);
    setText("totalVisits", counts.visits);
    setText("totalPrescriptions", counts.prescriptions);

    if (statusEl) statusEl.textContent = "● API: OK";
  } catch (err) {
    console.error(err);
    if (statusEl) statusEl.textContent = "● API: ERROR";
    alert("Không load được dashboard: " + err.message);
  }
}

function setupLogout() {
  const btn = document.getElementById("logoutBtn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    localStorage.removeItem("YTE_SO_AUTH_V1");
    window.location.href = "../dkdn.html";
  });
}

function setupRefresh() {
  const btn = document.getElementById("refreshBtn");
  if (!btn) return;
  btn.addEventListener("click", loadSummary);
}