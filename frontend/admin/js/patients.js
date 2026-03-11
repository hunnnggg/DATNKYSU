/* patients.js
 -expects: localStorage "YTE_SO_AUTH_V1" contains {token, user} for auth (optional)
 -API base: adjust API_BASE if needed
 -Provides: loadPatients, renderTable, add/edit/delete, search, pagination
*/

const API_BASE = "http://localhost:3000"; // chỉnh nếu backend khác
const API = API_BASE + "/api/patients";

let allPatients = [];
let currentPage = 1;
const perPage = 8;

// DOM refs
const patientsTable = document.getElementById("patientsTable");
const paginationEl = document.getElementById("pagination");
const emptyState = document.getElementById("emptyState");
const summaryText = document.getElementById("summaryText");
const searchInput = document.getElementById("search");
const addBtn = document.getElementById("addBtn");
const modal = document.getElementById("patientModal");
const modalTitle = document.getElementById("modalTitle");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");

const patientIdEl = document.getElementById("patientId");
const fullNameEl = document.getElementById("full_name");
const dobEl = document.getElementById("dob");
const genderEl = document.getElementById("gender");
const phoneEl = document.getElementById("phone");
const addressEl = document.getElementById("address");

function getAuth(){
  try { return JSON.parse(localStorage.getItem("YTE_SO_AUTH_V1") || "null"); }
  catch { return null; }
}
function getToken(){ return getAuth()?.token || ""; }
function setText(id, val){ const el = document.getElementById(id); if(el) el.textContent = val; }

// Whoami + logout
document.addEventListener("DOMContentLoaded", () => {
  fillWhoAmI();
  setupHandlers();
  loadPatients();
});

function fillWhoAmI(){
  const auth = getAuth();
  const name = auth?.user?.full_name || auth?.user?.name || "Administrator";
  const role = auth?.user?.role || "admin";
  const elName = document.getElementById("whoName");
  const elRole = document.getElementById("whoRole");
  if(elName) elName.textContent = name;
  if(elRole) elRole.textContent = role;
  const logoutBtn = document.getElementById("logoutBtn");
  if(logoutBtn) logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("YTE_SO_AUTH_V1");
    window.location.href = "dkdn.html";
  });
}

// LOAD
async function loadPatients(){
  const token = getToken();
  // nếu muốn test UI offline, comment phần redirect:
  // if(!token) { alert("Bạn chưa đăng nhập!"); window.location.href = "dkdn.html"; return; }

  try{
    const headers = token ? { Authorization: "Bearer " + token } : {};
    const res = await fetch(API, { headers });
    if(!res.ok){
      // nếu back chưa bật, fallback: giữ mảng rỗng (UI vẫn hoạt động)
      console.warn("Fetch patients failed:", res.status);
      allPatients = []; renderTable(); updatePatientSidebar();
      return;
    }
    const data = await res.json();
    allPatients = Array.isArray(data) ? data : (data.data || data.patients || []);
    // expose globally so sidebar script can use it
    window.allPatients = allPatients;
    currentPage = 1;
    renderTable();
    updatePatientSidebar();
  }catch(err){
    console.error("Lỗi tải bệnh nhân:", err);
    // fallback: empty list but allow adding locally
    allPatients = [];
    window.allPatients = allPatients;
    renderTable();
    updatePatientSidebar();
  }
}

// RENDER
function renderTable(){
  if(!patientsTable) return;
  patientsTable.innerHTML = "";
  const filtered = filterAllBySearch(allPatients);
  const total = filtered.length;
  if(total === 0){
    emptyState.hidden = false;
    summaryText.textContent = "0 bệnh nhân";
    paginationEl.innerHTML = "";
    return;
  } else {
    emptyState.hidden = true;
  }

  const start = (currentPage - 1) * perPage;
  const slice = filtered.slice(start, start + perPage);

  for(const p of slice){
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${p.id ?? ""}</td>
      <td style="max-width:240px">${escapeHtml(p.full_name ?? "")}</td>
      <td>${formatDateShort(p.dob)}</td>
      <td>${p.gender ?? ""}</td>
      <td>${p.phone ?? ""}</td>
      <td>${escapeHtml(p.address ?? "")}</td>
      <td>
        <div class="actions">
          <button class="btn" data-action="edit" data-id="${p.id}">Sửa</button>
          <button class="btn" data-action="view" data-id="${p.id}">Xem</button>
          <button class="btn danger" data-action="del" data-id="${p.id}">Xóa</button>
        </div>
      </td>
    `;
    patientsTable.appendChild(tr);
  }

  // attach handlers
  patientsTable.querySelectorAll("button[data-action]").forEach(b => {
    const id = +b.dataset.id;
    const act = b.dataset.action;
    b.addEventListener("click", () => {
      if(act === "edit") openEditModal(id);
      if(act === "view") openViewModal(id);
      if(act === "del") confirmDelete(id);
    });
  });

  renderPagination(filtered.length);
  summaryText.textContent = `${filtered.length} bệnh nhân`;
}

function renderPagination(totalItems){
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  paginationEl.innerHTML = "";
  if(totalPages <= 1) return;
  for(let i=1;i<=totalPages;i++){
    const btn = document.createElement("button");
    btn.className = "page-btn" + (i===currentPage ? " active":"");
    btn.textContent = i;
    btn.addEventListener("click", ()=>{ currentPage = i; renderTable(); });
    paginationEl.appendChild(btn);
  }
}

function filterAllBySearch(arr){
  const q = (searchInput.value || "").trim().toLowerCase();
  if(!q) return arr;
  return arr.filter(p => {
    return (p.full_name || "").toLowerCase().includes(q)
      || (p.phone || "").toLowerCase().includes(q)
      || String(p.id || "").includes(q);
  });
}

// UI helpers
function formatDateShort(d){
  if(!d) return "";
  const t = new Date(d);
  if(isNaN(t)) return d;
  return t.toLocaleDateString("vi-VN");
}
function escapeHtml(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

// MODAL
function openAddModal(){
  modal.setAttribute("aria-hidden","false");
  modalTitle.textContent = "Thêm bệnh nhân";
  patientIdEl.value = "";
  fullNameEl.value = dobEl.value = phoneEl.value = addressEl.value = "";
  genderEl.value = "";
}
function openEditModal(id){
  const p = allPatients.find(x => x.id === id);
  if(!p){ alert("Không tìm bệnh nhân"); return; }
  modal.setAttribute("aria-hidden","false");
  modalTitle.textContent = "Sửa bệnh nhân";
  patientIdEl.value = p.id || "";
  fullNameEl.value = p.full_name || "";
  dobEl.value = (p.dob || "").split("T")[0] || "";
  genderEl.value = p.gender || "";
  phoneEl.value = p.phone || "";
  addressEl.value = p.address || "";
}
function openViewModal(id){
  openEditModal(id);
  modalTitle.textContent = "Xem bệnh nhân";
  [fullNameEl,dobEl,genderEl,phoneEl,addressEl].forEach(i=>i.setAttribute("disabled","true"));
  saveBtn.style.display = "none";
}
function closeModal(){
  modal.setAttribute("aria-hidden","true");
  [fullNameEl,dobEl,genderEl,phoneEl,addressEl].forEach(i=>i.removeAttribute("disabled"));
  saveBtn.style.display = "";
}

// CRUD
async function savePatient(){
  const token = getToken();
  // if(!token) { alert("Bạn chưa đăng nhập"); return; }

  const id = patientIdEl.value;
  const payload = {
    full_name: fullNameEl.value.trim(),
    dob: dobEl.value || null,
    gender: genderEl.value || null,
    phone: phoneEl.value.trim(),
    address: addressEl.value.trim()
  };

  try{
    let res;
    if(id){
      res = await fetch(API + "/" + id, {
        method: "PUT",
        headers: { "Content-Type":"application/json", Authorization: token ? "Bearer " + token : "" },
        body: JSON.stringify(payload)
      });
    } else {
      res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type":"application/json", Authorization: token ? "Bearer " + token : "" },
        body: JSON.stringify(payload)
      });
    }

    if(!res.ok){
      const msg = await res.text();
      throw new Error(msg || res.status);
    }
    // reload
    await loadPatients();
    closeModal();
  }catch(err){
    console.error(err);
    // nếu backend không có, cho phép lưu local để test UI:
    if(err) {
      if(!id){
        // local create
        const newId = (allPatients.length ? Math.max(...allPatients.map(x=>x.id||0)) + 1 : 1);
        const newItem = Object.assign({ id: newId }, payload);
        allPatients.push(newItem);
        window.allPatients = allPatients;
      } else {
        const idx = allPatients.findIndex(x=>String(x.id) === String(id));
        if(idx>=0) Object.assign(allPatients[idx], payload);
      }
      renderTable();
      updatePatientSidebar();
      closeModal();
      return;
    }
    alert("Lỗi lưu: " + err.message);
  }
}

async function confirmDelete(id){
  if(!confirm("Bạn có chắc muốn xoá?")) return;
  await deletePatient(id);
}
async function deletePatient(id){
  const token = getToken();
  try{
    const res = await fetch(API + "/" + id, { method: "DELETE", headers: { Authorization: token ? "Bearer " + token : "" }});
    if(!res.ok) throw new Error("Delete failed: " + res.status);
    await loadPatients();
  }catch(err){
    console.error(err);
    // nếu backend chưa bật, xóa local để test UI:
    allPatients = allPatients.filter(p => String(p.id) !== String(id));
    window.allPatients = allPatients;
    renderTable();
    updatePatientSidebar();
  }
}

// Setup event handlers
function setupHandlers(){
  addBtn?.addEventListener("click", openAddModal);
  saveBtn?.addEventListener("click", savePatient);
  cancelBtn?.addEventListener("click", closeModal);
  searchInput?.addEventListener("input", () => { currentPage = 1; renderTable(); });

  modal?.addEventListener("click", (e) => {
    if(e.target === modal) closeModal();
  });

  document.getElementById('exportBtn')?.addEventListener('click', exportCSV);
  document.getElementById('quickAddBtn')?.addEventListener('click', openAddModal);
  document.getElementById('importCsvInput')?.addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if(f) handleImportCSV(f);
    e.target.value = '';
  });

  // nav highlight
  (function(){ const navItems = document.querySelectorAll('.nav-item'); navItems.forEach(n=>n.classList.remove('active')); document.querySelector('.nav-item[href="patients.html"]')?.classList.add('active'); })();
}

// Export CSV
function exportCSV(){
  if(!allPatients || allPatients.length===0){ alert('Không có dữ liệu để xuất'); return; }
  const rows = allPatients.map(p => [p.id, p.full_name, p.dob || '', p.gender || '', p.phone || '', p.address || '']);
  let csv = 'ID,Họ tên,Ngày sinh,Giới,Điện thoại,Địa chỉ\n' + rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'patients_export.csv'; a.click();
  URL.revokeObjectURL(url);
}

// Import CSV (simple)
function handleImportCSV(file){
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(e){
    const text = e.target.result;
    const lines = text.split(/\r?\n/).filter(l=>l.trim());
    if(lines.length<=1) { alert('CSV rỗng hoặc chỉ header'); return; }
    const headers = lines[0].split(',').map(h=>h.trim().replace(/^"|"$/g,'').toLowerCase());
    const rows = lines.slice(1).map(l=>{
      const cols = l.split(',').map(c=>c.trim().replace(/^"|"$/g,''));
      const obj = {};
      headers.forEach((h,i)=> obj[h] = cols[i] ?? '');
      return obj;
    });
    rows.forEach(r=>{
      const newItem = {
        id: (allPatients.length ? Math.max(...allPatients.map(x=>x.id||0)) + 1 : 1),
        full_name: r.full_name || r.name || '—',
        dob: r.dob || null,
        gender: r.gender || null,
        phone: r.phone || null,
        address: r.address || null
      };
      allPatients.push(newItem);
    });
    window.allPatients = allPatients;
    renderTable();
    updatePatientSidebar();
    alert('Nhập CSV xong — ' + rows.length + ' dòng.');
  };
  reader.readAsText(file, 'utf-8');
}

/* Sidebar patient-specific widgets */
function parseDate(d){
  if(!d) return null;
  const t = new Date(d);
  if(isNaN(t)) return null;
  return t;
}
function getAge(dob){
  const dt = parseDate(dob);
  if(!dt) return null;
  const diff = Date.now() - dt.getTime();
  return Math.floor(diff / (365.25*24*60*60*1000));
}

function renderGenderStats(list, mount){
  const total = list.length || 0;
  const counts = { male:0, female:0, other:0, unknown:0 };
  list.forEach(p=>{
    const g = (p.gender||'').toLowerCase();
    if(g==='male' || g==='nam') counts.male++;
    else if(g==='female' || g==='nữ' || g==='nu') counts.female++;
    else if(g) counts.other++;
    else counts.unknown++;
  });
  mount.innerHTML = '';
  const items = [
    {label:'Nam', key:'male', color:'#60a5fa'},
    {label:'Nữ', key:'female', color:'#f472b6'},
    {label:'Khác', key:'other', color:'#34d399'},
    {label:'Không rõ', key:'unknown', color:'#94a3b8'}
  ];
  items.forEach(it=>{
    const cnt = counts[it.key];
    const pct = total ? Math.round(cnt/total*100) : 0;
    const el = document.createElement('div');
    el.style.display='flex';
    el.style.alignItems='center';
    el.style.gap='8px';
    el.style.fontSize='13px';
    el.innerHTML = `
      <div style="width:8px;height:8px;border-radius:3px;background:${it.color}"></div>
      <div style="min-width:60px">${it.label}</div>
      <div style="flex:1;height:8px;background:rgba(255,255,255,0.04);border-radius:6px;position:relative">
        <div style="height:100%;width:${pct}%;background:${it.color};border-radius:6px"></div>
      </div>
      <div style="min-width:36px;text-align:right">${cnt}</div>
    `;
    mount.appendChild(el);
  });
}

function renderAgeStats(list, mount){
  const buckets = { '0-17':0, '18-35':0, '36-60':0, '61+':0, unknown:0 };
  list.forEach(p=>{
    const age = getAge(p.dob);
    if(age===null) buckets.unknown++;
    else if(age<=17) buckets['0-17']++;
    else if(age<=35) buckets['18-35']++;
    else if(age<=60) buckets['36-60']++;
    else buckets['61+']++;
  });
  mount.innerHTML = '';
  const order = ['0-17','18-35','36-60','61+','unknown'];
  order.forEach(k=>{
    const cnt = buckets[k];
    const row = document.createElement('div');
    row.style.display='flex';
    row.style.justifyContent='space-between';
    row.style.fontSize='13px';
    row.innerHTML = `<div>${k === 'unknown' ? 'Không rõ' : k}</div><div>${cnt}</div>`;
    mount.appendChild(row);
  });
}

function renderRecentPatients(list, mount, n=5){
  mount.innerHTML = '';
  const sorted = list.slice().sort((a,b)=>{
    const da = parseDate(a.created_at), db = parseDate(b.created_at);
    if(da && db) return db - da;
    return (b.id||0) - (a.id||0);
  }).slice(0,n);

  if(sorted.length===0){
    mount.innerHTML = '<li class="muted">Không có bệnh nhân</li>';
    return;
  }

  sorted.forEach(p=>{
    const li = document.createElement('li');
    li.style.padding='6px 0';
    li.style.borderBottom='1px dashed rgba(255,255,255,0.02)';
    li.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px">
      <div style="flex:1;min-width:0"><strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(p.full_name||'—')}</strong>
        <div class="muted" style="font-size:12px">${p.phone || ''} • ${p.address || ''}</div>
      </div>
      <div style="min-width:60px;text-align:right;font-size:12px;color:var(--muted)">${getAge(p.dob) || '—'}</div>
    </div>`;
    li.style.cursor='pointer';
    li.addEventListener('click', ()=> {
      if(typeof openEditModal === 'function') openEditModal(p.id);
      else alert('Xem: ' + (p.full_name||''));
    });
    mount.appendChild(li);
  });
}

function updatePatientSidebar(){
  const list = window.allPatients || allPatients || [];
  const genderMount = document.getElementById('genderStats');
  const ageMount = document.getElementById('ageStats');
  const recentMount = document.getElementById('recentPatients');
  const totalEl = document.getElementById('totalPatients');
  const summaryText = document.getElementById('summaryText');

  if(totalEl) totalEl.textContent = list.length || '—';
  if(summaryText) summaryText.textContent = (list.length || 0) + ' bệnh nhân';

  if(genderMount) renderGenderStats(list, genderMount);
  if(ageMount) renderAgeStats(list, ageMount);
  if(recentMount) renderRecentPatients(list, recentMount);

  const note = document.getElementById('sidebarNote');
  if(note) note.textContent = `Cập nhật: ${new Date().toLocaleString()}`;
}

// wait for data from loadPatients() and update periodically
(function waitForPatientsAndBind(){
  const interval = setInterval(()=>{
    if(typeof window.allPatients !== 'undefined'){
      // ensure local allPatients points to window.allPatients
      allPatients = window.allPatients;
      renderTable();
      updatePatientSidebar();
      setInterval(updatePatientSidebar, 5000);
      clearInterval(interval);
    }
  }, 300);

  // in case loadPatients already populated before this script
  setTimeout(()=>{ if(window.allPatients) { allPatients = window.allPatients; renderTable(); updatePatientSidebar(); } }, 600);
})();