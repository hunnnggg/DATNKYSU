// frontend/admin/js/records.js

const API_BASE = (() => {
  const host = window.location.hostname;
  if (host === "127.0.0.1" || host === "localhost") return "http://localhost:3000";
  return "https://api.example.com";
})();

const API = API_BASE + "/api/records";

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

const REFER_OPTIONS = [
  "",
  "Nội tổng quát",
  "Tim mạch",
  "Nhi",
  "Sản",
  "Phẫu thuật",
  "Hồi sức",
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

document.addEventListener("DOMContentLoaded", () => {
  fillWhoAmI();
  populateSpecialties();
  populateReferTo();
  styleFancySelects();
  bindHandlers();

  const params = new URLSearchParams(location.search);
  const id = params.get("id");

  if (id) {
    loadRecord(id);
  } else {
    const pn = params.get("patient_name");
    if (pn) safeEl("full_name").value = pn;

    const cb = params.get("code_bn");
    if (cb) safeEl("code_bn").value = cb;
  }
});

function safeEl(id) {
  return document.getElementById(id) || {
    value: "",
    textContent: "",
    dataset: {},
    addEventListener() {},
    focus() {},
    innerHTML: ""
  };
}

function fillWhoAmI() {
  const auth = getAuth();
  const name = auth?.user?.full_name || auth?.user?.name || "BS";
  const role = auth?.user?.role || "bác sĩ";

  const elName = document.getElementById("whoName");
  const elRole = document.getElementById("whoRole");

  if (elName) elName.textContent = name;
  if (elRole) elRole.textContent = role;
}

function populateSpecialties() {
  const sel = document.getElementById("department");
  if (!sel) return;

  sel.innerHTML = '<option value="" disabled selected hidden>— Chọn chuyên khoa —</option>';
  SPECIALTIES.forEach(s => {
    const o = document.createElement("option");
    o.value = s;
    o.textContent = s;
    sel.appendChild(o);
  });
}

function populateReferTo() {
  const sel = document.getElementById("refer_to");
  if (!sel) return;

  sel.innerHTML = '<option value="" disabled selected hidden>Không</option>';
  REFER_OPTIONS.forEach(s => {
    if (!s) return;
    const o = document.createElement("option");
    o.value = s;
    o.textContent = s;
    sel.appendChild(o);
  });
}

function styleFancySelects() {
  document.querySelectorAll(".fancy-select").forEach(sel => {
    if (!sel.hasAttribute("required")) sel.setAttribute("required", "");
    sel.addEventListener("change", () => {
      sel.classList.remove("force-refresh");
      void sel.offsetWidth;
      sel.classList.add("force-refresh");
    });
  });
}

function tryAutofillByCode() {
  const code = (safeEl("code_bn").value || "").trim();
  if (!code) return;

  if (code.toUpperCase().startsWith("BN")) {
    if (!safeEl("full_name").value) safeEl("full_name").value = "Nguyễn Văn A";
    if (!safeEl("phone").value) safeEl("phone").value = "0987654321";
    if (!safeEl("age").value) safeEl("age").value = 32;
    if (!safeEl("gender").value) safeEl("gender").value = "male";
    if (!safeEl("department").value) safeEl("department").value = "Nội tổng quát";
  }
}

async function safeReadResponse(res) {
  try {
    return await res.text();
  } catch {
    return "";
  }
}

async function loadRecord(id) {
  const token = getToken();

  try {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;

    const res = await fetch(`${API}/${encodeURIComponent(id)}`, { headers });

    if (!res.ok) {
      if (res.status === 404) {
        throw new Error("notfound");
      }
      const txt = await safeReadResponse(res);
      throw new Error(`API lỗi ${res.status} ${txt}`);
    }

    const data = await res.json();
    fillForm(data);

    const serverId = data.visit_id || data.id || data.visitId || null;
    if (serverId) {
      document.body.dataset.recordId = String(serverId);
      document.body.dataset.recordSource = "server";
    } else {
      document.body.dataset.recordSource = "server";
    }

    console.info("Loaded record from API", data);
  } catch (err) {
    console.warn("Không thể load record từ API (fallback local).", err);

    const local = JSON.parse(localStorage.getItem("localRecords") || "[]");
    const found = local.find(r => String(r.id) === String(id));

    if (found) {
      fillForm(found);
      document.body.dataset.recordId = String(found.id);
      document.body.dataset.recordSource = "local";
    }
  }
}

function fillForm(data) {
  if (!data) return;

  safeEl("code_bn").value = data.code_bn || data.patient_code || "";
  safeEl("code_visit").value = data.code_visit || data.visit_code || "";

  const vd = data.visit_date || data.visitDate || data.visit || "";
  if (vd) {
    const d = new Date(vd);
    if (!isNaN(d)) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      safeEl("visit_date").value = `${yyyy}-${mm}-${dd}`;
    } else {
      safeEl("visit_date").value = (vd.split && vd.split("T")[0]) || vd;
    }
  } else {
    safeEl("visit_date").value = "";
  }

  safeEl("full_name").value = data.full_name || data.patient_name || "";
  safeEl("age").value = data.age || "";
  safeEl("gender").value = data.gender || "";
  safeEl("department").value = data.department || "";
  safeEl("phone").value = data.phone || "";
  safeEl("doctor").value = data.doctor || "";
  safeEl("assessment").value = data.assessment || data.diagnosis || "";
  safeEl("triage").value = data.triage || "";
  safeEl("refer_to").value = data.refer_to || "";
  safeEl("plan").value = data.plan || "";
  safeEl("advice").value = data.advice || "";
  safeEl("notes").value = data.notes || data.note || "";

  if (data.id) {
    document.body.dataset.recordId = String(data.id);
    document.body.dataset.recordSource = "server";
  }
}

function gatherForm() {
  return {
    code_bn: (safeEl("code_bn").value || "").trim(),
    code_visit: (safeEl("code_visit").value || "").trim(),
    visit_date: safeEl("visit_date").value || null,
    full_name: (safeEl("full_name").value || "").trim(),
    age: safeEl("age").value ? parseInt(safeEl("age").value, 10) : null,
    gender: safeEl("gender").value || "",
    department: safeEl("department").value || "",
    phone: (safeEl("phone").value || "").trim(),
    doctor: (safeEl("doctor").value || "").trim(),
    assessment: (safeEl("assessment").value || "").trim(),
    triage: safeEl("triage").value || "",
    refer_to: safeEl("refer_to").value || "",
    plan: (safeEl("plan").value || "").trim(),
    advice: (safeEl("advice").value || "").trim(),
    notes: (safeEl("notes").value || "").trim()
  };
}

function validate(form) {
  if (!form.code_bn) {
    alert("Vui lòng nhập mã bệnh nhân");
    return false;
  }
  if (!form.code_visit) {
    alert("Vui lòng nhập mã lượt khám");
    return false;
  }
  if (!form.full_name) {
    alert("Vui lòng nhập họ tên bệnh nhân");
    return false;
  }
  return true;
}

async function saveRecord() {
  const token = getToken();
  const recordId = document.body.dataset.recordId;
  const recordSource = document.body.dataset.recordSource;
  const payload = gatherForm();

  if (!validate(payload)) return;

  try {
    let res;
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;

    const backendPayload = {
      patient_code: payload.code_bn,
      visit_code: payload.code_visit,
      visit_date: payload.visit_date,
      full_name: payload.full_name,
      age: payload.age,
      gender: payload.gender,
      department: payload.department,
      phone: payload.phone,
      doctor: payload.doctor,
      assessment: payload.assessment,
      triage: payload.triage,
      refer_to: payload.refer_to,
      plan: payload.plan,
      advice: payload.advice,
      notes: payload.notes
    };

    if (recordId && recordSource === "server") {
      res = await fetch(`${API}/${encodeURIComponent(recordId)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(backendPayload)
      });
    } else {
      res = await fetch(API, {
        method: "POST",
        headers,
        body: JSON.stringify(backendPayload)
      });
    }

    if (!res.ok) {
      const text = await safeReadResponse(res);
      throw new Error(`API lỗi ${res.status} ${text}`);
    }

    const data = await res.json();
    const newServerId = data.visit_id || data.id || data.visitId || null;

    if (newServerId) {
      document.body.dataset.recordId = String(newServerId);
      document.body.dataset.recordSource = "server";
    } else {
      document.body.dataset.recordSource = "server";
    }

    alert("Lưu hồ sơ thành công");
    console.info("Saved record via API", data);
  } catch (err) {
    console.error("Lưu hồ sơ lỗi (fallback local):", err);

    const local = JSON.parse(localStorage.getItem("localRecords") || "[]");

    if (document.body.dataset.recordId && document.body.dataset.recordSource === "local") {
      const recordIdLocal = document.body.dataset.recordId;
      const idx = local.findIndex(r => String(r.id) === String(recordIdLocal));
      if (idx >= 0) {
        local[idx] = { ...local[idx], ...payload };
      } else {
        local.push({ id: recordIdLocal, ...payload });
      }
    } else {
      const newId = Date.now();
      local.push({ id: newId, ...payload });
      document.body.dataset.recordId = String(newId);
      document.body.dataset.recordSource = "local";
    }

    localStorage.setItem("localRecords", JSON.stringify(local));
    alert("Lưu (cục bộ) thành công — backend không phản hồi.");
  }
}

function printRecord() {
  const style = `
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#000}
      .h1{font-size:20px;font-weight:700;margin-bottom:8px}
      .row{margin-bottom:6px}
      label{font-weight:700;margin-right:8px}
    </style>
  `;

  const content = `
    <div>
      <div class="h1">Hồ sơ khám</div>
      <div class="row"><label>Họ tên:</label> ${escapeHtml(safeEl("full_name").value)}</div>
      <div class="row"><label>Mã BN:</label> ${escapeHtml(safeEl("code_bn").value)} &nbsp; <label>Mã lượt:</label> ${escapeHtml(safeEl("code_visit").value)}</div>
      <div class="row"><label>Ngày khám:</label> ${escapeHtml(safeEl("visit_date").value)}</div>
      <hr/>
      <div class="row"><label>Đánh giá:</label> ${escapeHtml(safeEl("assessment").value)}</div>
      <div class="row"><label>Kế hoạch:</label> ${escapeHtml(safeEl("plan").value)}</div>
      <div class="row"><label>Dặn dò:</label> ${escapeHtml(safeEl("advice").value)}</div>
      <div style="margin-top:12px">Bác sĩ: ${escapeHtml(safeEl("doctor").value)}</div>
    </div>
  `;

  const win = window.open("", "_blank");
  win.document.write(`<html><head><title>In hồ sơ</title>${style}</head><body>${content}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function bindHandlers() {
  document.getElementById("saveRecordBtn")?.addEventListener("click", saveRecord);
  document.getElementById("printBtn")?.addEventListener("click", printRecord);
  document.getElementById("code_bn")?.addEventListener("change", tryAutofillByCode);
}