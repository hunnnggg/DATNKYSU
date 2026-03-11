// frontend/js/donthuoc.js
const API_BASE = "http://localhost:3000";

// ===== helpers =====
const $ = (id) => document.getElementById(id);

const fmtMoney = (n) => {
  const x = Number(n || 0);
  return x.toLocaleString("vi-VN");
};

const parseNumber = (v) => {
  if (v === null || v === undefined) return 0;
  const s = String(v).replace(/[^\d.-]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

// ===== state =====
let drugs = [];

function defaultRow() {
  return {
    name: "",
    strength: "",
    qty: 1,
    unit: "viên",
    price: 0,
    usage: "",
  };
}

function render() {
  const tbody = $("drugTbody");
  if (!tbody) return;

  tbody.innerHTML = drugs.map((d, idx) => {
    const lineTotal = parseNumber(d.qty) * parseNumber(d.price);

    return `
      <tr data-idx="${idx}">
        <td><input class="cell-input" data-k="name" placeholder="VD: Paracetamol" value="${escapeHtml(d.name)}"/></td>
        <td><input class="cell-input" data-k="strength" placeholder="500mg" value="${escapeHtml(d.strength)}"/></td>
        <td><input class="cell-input" data-k="qty" type="number" min="0" step="1" value="${escapeHtml(d.qty)}"/></td>
        <td><input class="cell-input" data-k="unit" placeholder="viên / gói..." value="${escapeHtml(d.unit)}"/></td>
        <td><input class="cell-input" data-k="price" inputmode="numeric" placeholder="VD: 2000" value="${escapeHtml(d.price)}"/></td>
        <td><input class="cell-input" data-k="usage" placeholder="VD: 1v x 2 lần/ngày" value="${escapeHtml(d.usage)}"/></td>
        <td class="money">${fmtMoney(lineTotal)}</td>
        <td>
          <button class="icon-btn" type="button" data-act="del" title="Xóa dòng">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  }).join("");

  updateTotal();
}

function updateTotal() {
  const sum = drugs.reduce((acc, d) => acc + (parseNumber(d.qty) * parseNumber(d.price)), 0);
  if ($("grandTotal")) $("grandTotal").textContent = fmtMoney(sum);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ===== events =====
function bindEvents() {
  $("btnAddDrug")?.addEventListener("click", () => {
    drugs.push(defaultRow());
    render();
  });

  $("btnReset")?.addEventListener("click", () => {
    if (!confirm("Làm mới toàn bộ đơn thuốc?")) return;
    resetForm();
  });

  $("btnPrint")?.addEventListener("click", () => window.print());

  // delegate input changes + delete
  $("drugTbody")?.addEventListener("input", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const idx = Number(tr.getAttribute("data-idx"));
    const k = e.target.getAttribute("data-k");
    if (!Number.isFinite(idx) || !k) return;

    let v = e.target.value;

    if (k === "qty") v = parseNumber(v);
    if (k === "price") v = parseNumber(v);

    drugs[idx][k] = v;
    updateTotal();

    // update line total immediately
    const tds = tr.querySelectorAll("td");
    const lineCell = tds[6];
    const lineTotal = parseNumber(drugs[idx].qty) * parseNumber(drugs[idx].price);
    if (lineCell) lineCell.textContent = fmtMoney(lineTotal);
  });

  $("drugTbody")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act='del']");
    if (!btn) return;
    const tr = btn.closest("tr");
    const idx = Number(tr?.getAttribute("data-idx"));
    if (!Number.isFinite(idx)) return;
    drugs.splice(idx, 1);
    render();
  });

  $("btnSavePrescription")?.addEventListener("click", savePrescription);
}

function resetForm() {
  $("patient_code").value = "";
  $("visit_code").value = "";
  $("issue_date").valueAsDate = new Date();
  $("doctor").value = "";
  $("diagnosis").value = "";
  $("orders").value = "";
  $("advice").value = "";

  drugs = [defaultRow()];
  render();
}

async function savePrescription() {
  const payload = {
    patient_code: $("patient_code")?.value.trim() || "",
    visit_code: $("visit_code")?.value.trim() || "",
    issue_date: $("issue_date")?.value || null,
    doctor: $("doctor")?.value.trim() || null,
    diagnosis: $("diagnosis")?.value.trim() || null,
    orders: $("orders")?.value.trim() || null,
    advice: $("advice")?.value.trim() || null,
    drugs: drugs.map(d => ({
      name: (d.name || "").trim(),
      strength: (d.strength || "").trim(),
      qty: parseNumber(d.qty),
      unit: (d.unit || "").trim(),
      price: parseNumber(d.price),
      usage: (d.usage || "").trim(),
    })),
    total: drugs.reduce((acc, d) => acc + parseNumber(d.qty) * parseNumber(d.price), 0),
    created_at: new Date().toISOString(),
  };

  if (!payload.patient_code || !payload.visit_code) {
    alert("Vui lòng nhập Mã BN và Mã lượt khám!");
    return;
  }

  // 1) luôn lưu localStorage để bạn xem lại ngay
  const key = `rx:${payload.visit_code}`;
  localStorage.setItem(key, JSON.stringify(payload));

  // 2) nếu bạn có API backend thì bật POST (tự động thử)
  try {
    // Gợi ý endpoint nếu sau này bạn muốn lưu DB:
    // POST /api/prescriptions
    const res = await fetch(`${API_BASE}/api/prescriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    // nếu backend chưa làm /api/prescriptions => có thể 404, mình fallback vẫn coi như lưu local ok
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      alert(data.message || "Lưu đơn thuốc thành công!");
      return;
    }

    // nếu 404 thì thông báo nhẹ (vì localStorage đã lưu)
    if (res.status === 404) {
      alert("Đã lưu vào trình duyệt (local). Backend chưa có /api/prescriptions.");
      return;
    }

    const data = await res.json().catch(() => ({}));
    alert(`Lỗi ${res.status}: ${data.message || "Lưu thất bại"}`);
  } catch (err) {
    // backend tắt => vẫn lưu local ok
    console.warn("Save to API failed, saved to localStorage only.", err);
    alert("Đã lưu vào trình duyệt (local). (Không kết nối được API)");
  }
}

// ===== init =====
document.addEventListener("DOMContentLoaded", () => {
  // set default date
  if ($("issue_date")) $("issue_date").valueAsDate = new Date();

  // init 1 row
  drugs = [defaultRow()];
  render();
  bindEvents();
});
