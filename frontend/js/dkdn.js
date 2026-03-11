// frontend/js/dkdn.js (fixed & compatible)
// ====== CONFIG ======
const API_BASE = "http://localhost:3000"; // <--- CHỈNH NẾU BACKEND CHẠY Ở ĐỊA CHỈ/PORT KHÁC
const LOGIN_ENDPOINT = "/api/auth/login";
const REGISTER_ENDPOINT = "/api/auth/register";

// ====== STORAGE KEY ======
const AUTH_KEY = "YTE_SO_AUTH_V1";

function $(id) { return document.getElementById(id); }

// ====== ROLE / ROUTE ======
function normalizeRole(role) {
  const r = String(role || "").trim().toLowerCase();
  if (r === "admin") return "admin";
  if (r === "doctor") return "doctor";
  if (r === "user" || r === "patient") return "user";
  return "user";
}

function redirectByRole(role) {
  const r = normalizeRole(role);
  if (r === "admin") return "admin/dashboard.html";
  if (r === "doctor") return "doctor/dashboard.html";
  return "index.html";
}

// ====== ALERT ======
function showAlert(type, text) {
  const box = $("alertBox");
  if (!box) return;
  box.classList.remove("d-none", "ok", "err");
  box.classList.add(type === "ok" ? "ok" : "err");
  box.textContent = text;
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideAlert() {
  const box = $("alertBox");
  if (!box) return;
  box.classList.add("d-none");
  box.textContent = "";
  box.classList.remove("ok", "err");
}

// ====== VALIDATION ======
function isEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "").trim());
}
function minLen(s, n) {
  return String(s || "").trim().length >= n;
}
function onlyDigitsPhone(s) {
  const p = String(s || "").trim();
  return /^0\d{8,10}$/.test(p);
}

// ====== AUTH STORAGE ======
function getAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.token) return null;
    if (!data?.user) return null;
    data.user.role = normalizeRole(data.user.role);
    return data;
  } catch {
    return null;
  }
}

function saveAuth(token, user, remember = true) {
  const safeUser = {
    id: user?.id,
    email: user?.email || "",
    role: normalizeRole(user?.role),
    full_name: user?.full_name || user?.name || "User",
  };
  localStorage.setItem(AUTH_KEY, JSON.stringify({ token, user: safeUser }));
  // if you want session-only when remember=false, use sessionStorage instead
}

function getAuthHeader() {
  const auth = getAuth();
  if (auth?.token) return { Authorization: `Bearer ${auth.token}` };
  return {};
}

// ====== API HELPERS ======
async function apiPost(url, payload = {}, opts = {}) {
  // opts.withAuth -> add Authorization
  const headers = { "Content-Type": "application/json" };
  if (opts.withAuth) Object.assign(headers, getAuthHeader());

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
  } catch (fetchErr) {
    throw new Error(`Không thể kết nối tới server: ${fetchErr.message}`);
  }

  const rawText = await res.text();
  let data = null;
  try { data = rawText ? JSON.parse(rawText) : null; } catch { data = null; }

  // Normalize common response shapes to an object that contains token/user if present
  // backend might return:
  // { success: true, data: { token, user } }
  // or { ok: true, token: '...', user: {...} }
  // or { token: '...', user: {...} }
  const normalized = { raw: data, token: null, user: null, message: null };

  if (data) {
    if (data.token) normalized.token = data.token;
    if (data.user) normalized.user = data.user;
    if (data.data) {
      if (data.data.token) normalized.token = data.data.token;
      if (data.data.user) normalized.user = data.data.user;
      // sometimes data.data is just the user
      if (!normalized.user && typeof data.data === "object" && data.data.id) normalized.user = data.data;
    }
    if (data.ok === true || data.success === true) {
      // some servers return ok:true + message, token elsewhere
    }
    // fallback if payload contains token inside nested keys
    if (!normalized.token && data?.result?.token) normalized.token = data.result.token;
    // message detection
    normalized.message = data?.message || data?.error || null;
  }

  if (!res.ok) {
    const msg =
      normalized.message ||
      (rawText && rawText.length < 400 ? rawText : `HTTP ${res.status}`);
    throw new Error(msg);
  }

  // return both normalized and the raw for maximum compatibility
  return { ...normalized, raw: data };
}

// ====== UI helpers ======
function setLoading(btn, isLoading, textLoading = "Đang xử lý...") {
  if (!btn) return;
  btn.disabled = isLoading;
  btn.dataset._old = btn.dataset._old || btn.innerHTML;
  btn.innerHTML = isLoading
    ? `<i class="fa-solid fa-spinner fa-spin"></i> ${textLoading}`
    : btn.dataset._old;
}

function bindPasswordToggles() {
  document.querySelectorAll(".pw-toggle[data-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle");
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPw = input.type === "password";
      input.type = isPw ? "text" : "password";
      const icon = btn.querySelector("i");
      if (icon) icon.className = isPw ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
    });
  });
}

// ====== Tabs ======
function setupTabs() {
  const tabLogin = $("tabLogin");
  const tabRegister = $("tabRegister");
  const formLogin = $("formLogin");
  const formRegister = $("formRegister");
  const btnGoRegister = $("btnGoRegister");
  const btnGoLogin = $("btnGoLogin");

  function showLogin() {
    hideAlert();
    tabLogin?.classList.add("active");
    tabRegister?.classList.remove("active");
    formLogin?.classList.remove("d-none");
    formRegister?.classList.add("d-none");
  }

  function showRegister() {
    hideAlert();
    tabRegister?.classList.add("active");
    tabLogin?.classList.remove("active");
    formRegister?.classList.remove("d-none");
    formLogin?.classList.add("d-none");
  }

  tabLogin?.addEventListener("click", showLogin);
  tabRegister?.addEventListener("click", showRegister);
  btnGoRegister?.addEventListener("click", showRegister);
  btnGoLogin?.addEventListener("click", showLogin);

  return { showLogin, showRegister };
}

// ====== LOGIN ======
async function handleLogin(e) {
  e.preventDefault();
  hideAlert();

  const email = $("loginEmail")?.value.trim();
  const pw = $("loginPassword")?.value || "";
  const btn = $("btnLogin");
  const remember = $("rememberMe")?.checked ?? true;

  if (!isEmail(email)) return showAlert("err", "Email không hợp lệ.");
  if (!minLen(pw, 6)) return showAlert("err", "Mật khẩu phải tối thiểu 6 ký tự.");

  try {
    setLoading(btn, true, "Đang đăng nhập...");
    const result = await apiPost(`${API_BASE}${LOGIN_ENDPOINT}`, { email, password: pw });

    // result contains normalized fields: token, user if present
    const token = result.token || (result.raw && result.raw.data && result.raw.data.token) || (result.raw && result.raw.token);
    const user = result.user || (result.raw && result.raw.data && result.raw.data.user) || (result.raw && result.raw.user);

    if (!token || !user) {
      // try for alternative shapes
      throw new Error(result.message || "API login trả về thiếu token/user.");
    }

    saveAuth(token, user, remember);

    showAlert("ok", "Đăng nhập thành công! Đang chuyển trang...");
    setTimeout(() => {
      window.location.assign(redirectByRole(user.role));
    }, 300);
  } catch (err) {
    showAlert("err", `Đăng nhập thất bại: ${err.message}`);
  } finally {
    setLoading(btn, false);
  }
}

// ====== REGISTER ======
async function handleRegister(e) {
  e.preventDefault();
  hideAlert();

  const full_name = $("regName")?.value.trim();
  const phone = $("regPhone")?.value.trim();
  const email = $("regEmail")?.value.trim();
  const pw = $("regPassword")?.value || "";
  const pw2 = $("regPassword2")?.value || "";
  const agree = $("regAgree")?.checked;
  const btn = $("btnRegister");

  if (!full_name || full_name.length < 2) return showAlert("err", "Họ và tên tối thiểu 2 ký tự.");
  if (!onlyDigitsPhone(phone)) return showAlert("err", "Số điện thoại không hợp lệ (vd: 09xxxxxxxx).");
  if (!isEmail(email)) return showAlert("err", "Email không hợp lệ.");
  if (!minLen(pw, 6)) return showAlert("err", "Mật khẩu tối thiểu 6 ký tự.");
  if (pw !== pw2) return showAlert("err", "Mật khẩu nhập lại không khớp.");
  if (!agree) return showAlert("err", "Bạn cần đồng ý điều khoản để tiếp tục.");

  try {
    setLoading(btn, true, "Đang tạo tài khoản...");
    const result = await apiPost(`${API_BASE}${REGISTER_ENDPOINT}`, { full_name, phone, email, password: pw });

    // try to read friendly message
    const msg = result.raw?.message || result.raw?.data?.message || "Đăng ký thành công! Vui lòng đăng nhập.";
    showAlert("ok", msg);
    $("formRegister")?.reset();

    setTimeout(() => {
      $("tabLogin")?.click();
      if ($("loginEmail")) $("loginEmail").value = email;
      $("loginPassword")?.focus();
    }, 300);
  } catch (err) {
    showAlert("err", `Đăng ký thất bại: ${err.message}`);
  } finally {
    setLoading(btn, false);
  }
}

// ====== INIT ======
document.addEventListener("DOMContentLoaded", () => {
  bindPasswordToggles();
  setupTabs();

  $("formLogin")?.addEventListener("submit", handleLogin);
  $("formRegister")?.addEventListener("submit", handleRegister);

  // Auto redirect only when `next` param exists
  const url = new URL(window.location.href);
  const next = url.searchParams.get("next");
  if (next) {
    const auth = getAuth();
    if (auth?.token && auth?.user?.role) {
      window.location.assign(redirectByRole(auth.user.role));
    }
  }
});