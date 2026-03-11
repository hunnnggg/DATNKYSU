// frontend/js/index.js

// underline menu
(function () {
  const menu = document.getElementById("navMenu");
  const underline = document.getElementById("navUnderline");
  if (!menu || !underline) return;

  const links = menu.querySelectorAll(".nav-link");

  function moveUnderline(el) {
    const menuRect = menu.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const left = elRect.left - menuRect.left;
    const width = elRect.width;

    underline.style.width = width + "px";
    underline.style.transform = `translateX(${left}px)`;
  }

  links.forEach((link) => {
    link.addEventListener("click", () => {
      links.forEach((l) => l.classList.remove("active"));
      link.classList.add("active");
      moveUnderline(link);
    });
  });

  const active = menu.querySelector(".nav-link.active") || links[0];
  if (active) moveUnderline(active);

  window.addEventListener("resize", () => {
    const current = menu.querySelector(".nav-link.active") || links[0];
    if (current) moveUnderline(current);
  });
})();

const API_BASE = (() => {
  const host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return "http://localhost:3000";
  return "https://api.example.com";
})();

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btnLookupGo")?.addEventListener("click", handleLookupPatient);

  const el = document.querySelector(".fab-auth");
  if (el) {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.assign("dkdn.html");
    });
  }
});

async function handleLookupPatient() {
  const code = document.getElementById("lookup_code")?.value.trim();
  const phone = document.getElementById("lookup_phone")?.value.trim();
  const resultBox = document.querySelector(".lookup-result");

  if (!code || !phone) {
    alert("Vui lòng nhập CẢ Mã hồ sơ/Mã bệnh nhân và Số điện thoại!");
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
      const message = data.message || `Không tìm thấy thông tin (${res.status})`;
      if (resultBox) {
        resultBox.innerHTML = `<div class="alert alert-danger mb-0">${message}</div>`;
      }
      return;
    }

    if (resultBox) {
      resultBox.innerHTML = `<div class="alert alert-success mb-0">Tra cứu thành công. Đang chuyển sang trang chi tiết...</div>`;
    }

    window.location.href =
      `tracuuhoso.html?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(phone)}`;
  } catch (err) {
    console.error("Lookup error:", err);
    if (resultBox) {
      resultBox.innerHTML = `<div class="alert alert-danger mb-0">Không thể kết nối tới máy chủ.</div>`;
    }
  }
}