// guard.js
// Check localStorage token + role, redirect to ../index.html if not admin
(function () {
  try {
    const raw = localStorage.getItem("YTE_SO_AUTH_V1");
    if (!raw) {
      window.location.href = "../index.html";
      return;
    }
    const auth = JSON.parse(raw);
    const token = auth?.token;
    const user = auth?.user || auth; // support both shapes
    if (!token || !user) {
      window.location.href = "../index.html";
      return;
    }
    // Only allow admin to access this dashboard
    if (user.role !== "admin") {
      window.location.href = "../index.html";
      return;
    }

    // expose auth to dashboard.js
    window.__YTESO_AUTH__ = { token, user };
  } catch (e) {
    console.error("guard error", e);
    window.location.href = "../index.html";
  }
})();