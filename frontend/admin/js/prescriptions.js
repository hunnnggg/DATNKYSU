// frontend/admin/js/prescriptions.js

const API_BASE = (() => {
  const host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return "http://localhost:3000";
  return "https://api.example.com";
})();

const API_RX = API_BASE + "/api/prescriptions";

const MED_TEMPLATE = {
  name: "",
  dosage: "",
  freq: "",
  days: ""
};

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

document.addEventListener("DOMContentLoaded", () => {
  fillWhoAmI();
  bindHandlers();
  prefillFromQuery();
  ensureDateToday();
  renderMedsFromStorage();
});

function fillWhoAmI() {
  const auth = getAuth();
  const name = auth?.user?.full_name || auth?.user?.name || "BS";
  const role = auth?.user?.role || "bác sĩ";

  const whoName = document.getElementById("whoName");
  const whoRole = document.getElementById("whoRole");
  const docEl = document.getElementById("doctor_name");

  if (whoName) whoName.textContent = name;
  if (whoRole) whoRole.textContent = role;
  if (docEl && !docEl.value) docEl.value = name;
}

function bindHandlers() {
  document.getElementById("addMedBtn")?.addEventListener("click", addMed);
  document.getElementById("clearMedsBtn")?.addEventListener("click", clearAllMeds);
  document.getElementById("saveBtn")?.addEventListener("click", savePrescription);
  document.getElementById("printBtn")?.addEventListener("click", printPrescription);
}

function ensureDateToday() {
  const dd = document.getElementById("pres_date");
  if (!dd) return;

  if (!dd.value) {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd2 = String(d.getDate()).padStart(2, "0");
    dd.value = `${yyyy}-${mm}-${dd2}`;
  }
}

function prefillFromQuery() {
  const params = new URLSearchParams(location.search);

  if (params.get("patient_name")) {
    document.getElementById("patient_name").value = params.get("patient_name");
  }

  if (params.get("patient_code")) {
    document.getElementById("patient_code").value = params.get("patient_code");
  }

  if (params.get("code_bn")) {
    document.getElementById("patient_code").value = params.get("code_bn");
  }

  if (params.get("phone")) {
    document.getElementById("patient_phone").value = params.get("phone");
  }
}

function getMeds() {
  return JSON.parse(localStorage.getItem("rx_meds") || "[]");
}

function setMeds(arr) {
  localStorage.setItem("rx_meds", JSON.stringify(arr));
}

function renderMedsFromStorage() {
  const list = getMeds();
  const container = document.getElementById("medsTable");
  if (!container) return;

  container.innerHTML = "";

  if (list.length === 0) {
    addMed();
    return;
  }

  list.forEach((m, i) => {
    container.appendChild(makeMedRow(m, i));
  });
}

function makeMedRow(med, idx) {
  const row = document.createElement("div");
  row.className = "med-row";
  row.dataset.idx = idx;

  const name = document.createElement("input");
  name.className = "med-name";
  name.placeholder = "Tên thuốc";
  name.value = med.name || "";
  name.addEventListener("input", onMedChange);

  const dosage = document.createElement("input");
  dosage.className = "med-dosage";
  dosage.placeholder = "Liều";
  dosage.value = med.dosage || "";
  dosage.addEventListener("input", onMedChange);

  const freq = document.createElement("input");
  freq.className = "med-freq";
  freq.placeholder = "Tần suất";
  freq.value = med.freq || "";
  freq.addEventListener("input", onMedChange);

  const days = document.createElement("input");
  days.className = "med-days";
  days.type = "number";
  days.min = 0;
  days.placeholder = "Số ngày";
  days.value = med.days || "";
  days.addEventListener("input", onMedChange);

  const actions = document.createElement("div");
  actions.className = "med-actions";

  const delBtn = document.createElement("button");
  delBtn.className = "btn-mini";
  delBtn.type = "button";
  delBtn.innerText = "X";
  delBtn.title = "Xóa";
  delBtn.addEventListener("click", () => removeMed(idx));

  actions.appendChild(delBtn);

  row.appendChild(name);
  row.appendChild(dosage);
  row.appendChild(freq);
  row.appendChild(days);
  row.appendChild(actions);

  return row;
}

function onMedChange() {
  const container = document.getElementById("medsTable");
  const rows = Array.from(container.querySelectorAll(".med-row"));

  const meds = rows.map(r => {
    const inputs = r.querySelectorAll("input");
    return {
      name: inputs[0]?.value.trim() || "",
      dosage: inputs[1]?.value.trim() || "",
      freq: inputs[2]?.value.trim() || "",
      days: inputs[3]?.value.trim() || ""
    };
  });

  setMeds(meds);
}

function addMed() {
  const meds = getMeds();
  meds.push({ ...MED_TEMPLATE });
  setMeds(meds);
  renderMedsFromStorage();

  const container = document.getElementById("medsTable");
  setTimeout(() => {
    const last = container.querySelector(".med-row:last-child input");
    if (last) last.focus();
  }, 40);
}

function removeMed(idx) {
  const meds = getMeds();
  meds.splice(idx, 1);
  setMeds(meds);
  renderMedsFromStorage();
}

function clearAllMeds() {
  if (!confirm("Xóa toàn bộ thuốc trong đơn?")) return;
  localStorage.removeItem("rx_meds");
  renderMedsFromStorage();
}

function gatherPrescription() {
  const patientCode = document.getElementById("patient_code")?.value.trim() || "";
  const date = document.getElementById("pres_date")?.value || "";
  const code = `RX-${patientCode || "BN"}-${date || Date.now()}`;

  return {
    prescription_code: code,
    patient_code: patientCode,
    prescription_date: date,
    patient_name: document.getElementById("patient_name")?.value.trim() || "",
    patient_age: document.getElementById("patient_age")?.value || "",
    patient_phone: document.getElementById("patient_phone")?.value.trim() || "",
    doctor_name: document.getElementById("doctor_name")?.value.trim() || "",
    meds: getMeds().filter(m => m.name || m.dosage || m.freq || m.days),
    rx_notes: document.getElementById("rx_notes")?.value.trim() || "",
    pharmacy_name: document.getElementById("pharmacy_name")?.value.trim() || "",
    dispense_days: document.getElementById("dispense_days")?.value || "",
    pharm_notes: document.getElementById("pharm_notes")?.value.trim() || ""
  };
}

function validatePrescription(p) {
  if (!p.patient_code) {
    alert("Vui lòng nhập mã bệnh nhân");
    return false;
  }

  if (!p.patient_name) {
    alert("Vui lòng nhập tên bệnh nhân");
    return false;
  }

  if (p.meds.length === 0) {
    alert("Vui lòng nhập ít nhất 1 thuốc");
    return false;
  }

  return true;
}

async function safeReadResponse(res) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

async function savePrescription() {
  const payload = gatherPrescription();
  if (!validatePrescription(payload)) return;

  try {
    const token = getToken();

    const headers = {
      "Content-Type": "application/json"
    };

    if (token) {
      headers.Authorization = "Bearer " + token;
    }

    const res = await fetch(API_RX, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const txt = await safeReadResponse(res);
      throw new Error(`API lỗi ${res.status}: ${txt}`);
    }

    const data = await res.json();
    alert("Lưu đơn thành công");
    console.info("Saved prescription:", data);
  } catch (err) {
    console.warn("Lưu lên server thất bại — lưu cục bộ", err);

    const existing = JSON.parse(localStorage.getItem("localPrescriptions") || "[]");
    existing.push({
      id: Date.now(),
      ...payload
    });
    localStorage.setItem("localPrescriptions", JSON.stringify(existing));

    alert("Lưu đơn (cục bộ) thành công — backend không phản hồi.");
  }
}

function printPrescription() {
  const p = gatherPrescription();

  const medsHtml = p.meds.map((m, i) => `
    <tr>
      <td style="padding:6px 8px">${i + 1}</td>
      <td style="padding:6px 8px">${escapeHtml(m.name)}</td>
      <td style="padding:6px 8px">${escapeHtml(m.dosage)}</td>
      <td style="padding:6px 8px">${escapeHtml(m.freq)}</td>
      <td style="padding:6px 8px">${escapeHtml(m.days)}</td>
    </tr>
  `).join("");

  const style = `
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:20px}
      .hdr{display:flex;justify-content:space-between;align-items:center}
      .title{font-size:18px;font-weight:700}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}
      .small{font-size:13px;color:#444}
    </style>
  `;

  const content = `
    <div>
      <div class="hdr">
        <div>
          <div class="title">ĐƠN THUỐC</div>
          <div class="small">Mã: ${escapeHtml(p.prescription_code)} — Ngày: ${escapeHtml(p.prescription_date)}</div>
        </div>
        <div style="text-align:right">
          <div class="small">Bác sĩ: ${escapeHtml(p.doctor_name)}</div>
          <div class="small">SĐT BN: ${escapeHtml(p.patient_phone)}</div>
        </div>
      </div>

      <div style="margin-top:8px">
        <div><strong>Bệnh nhân:</strong> ${escapeHtml(p.patient_name)} — Tuổi: ${escapeHtml(p.patient_age)}</div>
        <div><strong>Mã bệnh nhân:</strong> ${escapeHtml(p.patient_code)}</div>
      </div>

      <table>
        <thead>
          <tr>
            <th>STT</th>
            <th>Thuốc</th>
            <th>Liều</th>
            <th>Tần suất</th>
            <th>Số ngày</th>
          </tr>
        </thead>
        <tbody>
          ${medsHtml || '<tr><td colspan="5" style="text-align:center">Không có thuốc</td></tr>'}
        </tbody>
      </table>

      <div style="margin-top:10px"><strong>Ghi chú:</strong> ${escapeHtml(p.rx_notes)}</div>
      <div style="margin-top:8px"><strong>Nhà thuốc:</strong> ${escapeHtml(p.pharmacy_name)} — Số ngày cấp: ${escapeHtml(p.dispense_days)}</div>
      <div style="margin-top:8px"><strong>Ghi chú phát thuốc:</strong> ${escapeHtml(p.pharm_notes)}</div>

      <div style="margin-top:24px; text-align:right">Ký tên: ______________________</div>
    </div>
  `;

  const win = window.open("", "_blank");
  win.document.write(`<html><head><title>In đơn thuốc</title>${style}</head><body>${content}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}