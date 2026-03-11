// frontend/admin/js/api.js
export const BASE = (window.__API_BASE__ = window.__API_BASE__ || "http://localhost:3000/api");

function getToken() {
  try {
    const raw = localStorage.getItem("YTE_SO_AUTH_V1");
    if (!raw) return null;
    const auth = JSON.parse(raw);
    return auth.token;
  } catch {
    return null;
  }
}

export async function request(path, { method = "GET", body = null, headers = {} } = {}) {
  const opts = { method, headers: { ...headers } };
  const token = getToken();
  if (token) opts.headers["Authorization"] = `Bearer ${token}`;
  if (body) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}