'use strict';
// =========================================================================
function switchNav(sec) {
  Session.instNav = sec;
  ['dashboard', 'groups', 'apprentices', 'orders', 'grades', 'master'].forEach(s => {
    const el = $id(`inst-sec-${s}`);
    if (el) el.classList.toggle('hidden', s !== sec);
  });
  document.querySelectorAll('.inst-nav-btn').forEach(btn => {
    const act = btn.dataset.instNav === sec;
    const isMaster = btn.dataset.instNav === 'master';
    btn.className = act
      ? 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#39a900] text-white font-semibold'
      : isMaster
      ? 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-amber-200 hover:bg-amber-400/20 border border-amber-400/30'
      : 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-emerald-100 hover:bg-white/10';
  });
  populateCascadingFilters();
  renderActiveInstructorView();
}
document.querySelectorAll('.inst-nav-btn').forEach(b => b.addEventListener('click', () => switchNav(b.dataset.instNav)));

function renderActiveInstructorView() {
  const s = Session.instNav;
  if (s === 'dashboard') renderDashboard();
  else if (s === 'groups') renderGroups();
  else if (s === 'apprentices') renderApprentices();
  else if (s === 'orders') renderOrders();
  else if (s === 'grades') renderGrades();
  else if (s === 'master' && isSuperAdmin()) renderMaster();
}

function populateCascadingFilters() {
  const schools = getVisibleSchools();
  const fichas = getVisibleFichas();
  if (isSuperAdmin()) {
    const insts = DB.users.filter(u => u.role === 'instructor');
    const selI = $id('filter-apr-inst');
    const curI = selI.value || 'all';
    selI.innerHTML = '<option value="all">Todos los Instructores</option>' + insts.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
    selI.value = insts.some(i => i.id === curI) ? curI : 'all';
  }
  ['filter-apr-school', 'filter-grade-school'].forEach(id => {
    const el = $id(id);
    const cur = el.value || 'all';
    el.innerHTML = '<option value="all">Todos los Colegios</option>' + schools.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    el.value = schools.some(s => s.id === cur) ? cur : 'all';
  });
  ['filter-apr-ficha', 'filter-grade-ficha'].forEach(id => {
    const el = $id(id);
    const scVal = id === 'filter-apr-ficha' ? $id('filter-apr-school').value : $id('filter-grade-school').value;
    const filteredF = scVal === 'all' ? fichas : fichas.filter(f => f.schoolId === scVal);
    const cur = el.value || 'all';
    el.innerHTML = '<option value="all">Todas las Fichas</option>' + filteredF.map(f => `<option value="${esc(f.id)}">Ficha ${esc(f.code)} (${esc(f.shift)})</option>`).join('');
    el.value = filteredF.some(f => f.id === cur) ? cur : 'all';
  });
}

function renderDashboard() {
  const schools = getVisibleSchools(), fichas = getVisibleFichas(), students = getVisibleStudents(), orders = getVisibleOrders();
  const pending = orders.filter(o => o.status === 'pendiente').length;
  const overdue = orders.filter(o => o.status === 'vencida').length;
  const avgs = students.map(s => getStudentStats(s.id).finalAvg).filter(v => v > 0);
  const avg = avgs.length ? (avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(2) : '0.00';

  $id('kpi-dash-groups').textContent = `${schools.length} / ${fichas.length}`;
  $id('kpi-dash-students').textContent = students.length;
  $id('kpi-dash-orders').textContent = `${pending} / ${overdue}`;
  $id('kpi-dash-avg').textContent = avg;

  const box = $id('dash-groups-list');
  if (!fichas.length) {
    box.innerHTML = '<div class="p-6 text-center text-xs text-slate-500">Sin grupos registrados. Crea un colegio y una ficha en "Mis Grupos y Colegios".</div>';
    return;
  }
  box.innerHTML = fichas.map(f => {
    const sc = DB.schools.find(s => s.id === f.schoolId);
    const count = students.filter(st => st.fichaId === f.id).length;
    return `
      <div class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-[#e7f7e1] text-[#1b5e20] flex items-center justify-center font-bold">👥</div>
          <div>
            <div class="font-extrabold text-sm text-slate-900">${esc(f.code)}</div>
            <div class="text-xs text-slate-600">${sc ? esc(sc.name) : ''} · Jornada: ${esc(f.shift)} · Cód: <strong class="font-mono text-[#1b5e20]">${esc(f.inviteCode)}</strong></div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-full bg-[#e7f7e1] text-[#144d14] text-xs font-bold">👥 ${count} estudiantes</span>
          <button data-act="openGuiasFicha" data-a1="${esc(f.id)}" class="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs font-bold" title="Habilitar guías de aprendizaje y ver el avance de la ficha">📚 Guías</button>
          <button data-act="openZonesModal" data-a1="${esc(f.id)}" class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold" title="Activar Cuarto Frío y Equipos de Manutención para toda la ficha">❄️🚜 Zonas</button>
          <button data-act="viewFichaStudents" data-a1="${esc(f.id)}" class="px-3.5 py-1.5 rounded-xl bg-[#39a900] hover:bg-[#2e7d32] text-white text-xs font-bold">👁 Ver detalle</button>
        </div>
      </div>`;
  }).join('');
}

function renderGroups() {
  const schools = getVisibleSchools(), fichas = getVisibleFichas(), students = getVisibleStudents();
  const box = $id('groups-container');
  if (!schools.length) { box.innerHTML = '<div class="bg-white border rounded-2xl p-8 text-center text-xs text-slate-500">Crea tu primer colegio para empezar.</div>'; return; }
  box.innerHTML = schools.map(sc => {
    const scFichas = fichas.filter(f => f.schoolId === sc.id);
    const owner = DB.users.find(u => u.id === sc.instructorId);
    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
        <div class="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
          <div>
            <h3 class="font-extrabold text-sm text-slate-900">🏫 ${esc(sc.name)}</h3>
            <p class="text-xs text-slate-500">${esc(sc.city)} ${isSuperAdmin() && owner ? '· Instructor: ' + esc(owner.name) : ''}</p>
          </div>
          <span class="text-xs font-mono font-bold text-[#1b5e20]">${scFichas.length} Ficha(s)</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          ${scFichas.map(f => {
            const cnt = students.filter(s => s.fichaId === f.id).length;
            return `
              <div class="bg-[#f8faf8] border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div class="flex justify-between items-center"><span class="font-mono font-extrabold text-sm text-slate-900">Ficha ${esc(f.code)}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200">${esc(f.shift)}</span></div>
                <div class="flex items-center justify-between text-xs text-slate-600"><span>Aprendices: <strong>${cnt}</strong> · Guías: <strong>${fichaGuias(f).length}/${GUIAS.length}</strong></span><button data-act="openGuiasFicha" data-a1="${esc(f.id)}" class="text-[11px] font-bold text-violet-700 hover:underline">📚 Guías</button></div>
                <div class="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border ${inviteExpired(f) ? 'border-red-300' : 'border-[#bce4b0]'}">
                  <span class="font-mono font-extrabold text-xs ${inviteExpired(f) ? 'text-red-600 line-through' : 'text-[#1b5e20]'}">${esc(f.inviteCode)}</span>
                  <span class="flex gap-2">
                    ${inviteExpired(f) ? '' : `<button data-act="copyCode" data-a1="${esc(f.inviteCode)}" class="text-[11px] font-bold text-[#39a900] hover:underline">Copiar</button>`}
                    <button data-act="renewInviteCode" data-a1="${esc(f.id)}" class="text-[11px] font-bold text-sky-700 hover:underline" title="Crear un código nuevo; el anterior deja de servir">🔄 Renovar</button>
                  </span>
                </div>
                <div class="text-[10px] ${inviteExpired(f) ? 'text-red-600 font-bold' : 'text-slate-500'}">${f.inviteExpiresAt ? (inviteExpired(f) ? '⛔ Código para unirse vencido el ' : 'Código para unirse válido hasta el ') + esc(new Date(f.inviteExpiresAt).toLocaleDateString('es-CO')) : 'Código para unirse sin vencimiento. Renuévalo solo si se compartió fuera del grupo.'}</div>
              </div>`;
          }).join('') || '<div class="text-xs text-slate-400">Sin fichas aún.</div>'}
        </div>
      </div>`;
  }).join('');
}

function renderApprentices() {
  const fInst = isSuperAdmin() ? $id('filter-apr-inst').value : 'all';
  const fSchool = $id('filter-apr-school').value;
  const fFicha = $id('filter-apr-ficha').value;
  const fStatus = $id('filter-apr-status').value;
  const q = $id('filter-apr-search').value.trim().toLowerCase();

  const list = getVisibleStudents().filter(st => {
    if (fInst !== 'all' && st.instructorId !== fInst) return false;
    if (fSchool !== 'all' && st.schoolId !== fSchool) return false;
    if (fFicha !== 'all' && st.fichaId !== fFicha) return false;
    const stats = getStudentStats(st.id);
    const compName = (stats.wh.company?.name || '').toLowerCase();
    if (q && !String(st.name || '').toLowerCase().includes(q) && !String(st.doc || '').includes(q) && !compName.includes(q)) return false;
    if (fStatus === 'ok' && !stats.passed) return false;
    if (fStatus === 'pending' && stats.pendingCount === 0) return false;
    if (fStatus === 'overdue' && stats.overdueCount === 0 && stats.passed) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(list.length / Session.aprPageSize));
  if (Session.aprPage > totalPages) Session.aprPage = totalPages;
  const start = (Session.aprPage - 1) * Session.aprPageSize;
  const items = list.slice(start, start + Session.aprPageSize);

  $id('apr-pagination-info').textContent = `Mostrando ${items.length} de ${list.length} aprendices`;
  $id('apr-page-num').textContent = `${Session.aprPage} / ${totalPages}`;
  $id('btn-apr-prev').disabled = Session.aprPage <= 1;
  $id('btn-apr-next').disabled = Session.aprPage >= totalPages;

  $id('table-apprentices-body').innerHTML = items.map(st => {
    const sc = DB.schools.find(s => s.id === st.schoolId);
    const fc = DB.fichas.find(f => f.id === st.fichaId);
    const stats = getStudentStats(st.id);
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3"><div class="font-bold text-slate-900">${esc(st.name)}</div><div class="font-mono text-[10px] text-slate-500">CC: ${esc(st.doc)}${st.needsReset ? ' <span class="px-1.5 rounded bg-red-100 text-red-700 font-bold" title="Su cuenta antigua no se pudo migrar: usa 🔑 Acceso">restablecer acceso</span>' : ''}</div></td>
        <td class="p-3"><div class="text-slate-700 truncate max-w-[160px]">${sc ? esc(sc.name) : '--'}</div><div class="font-mono text-[10px] text-[#1b5e20] font-bold">Ficha ${fc ? esc(fc.code) : '--'}</div></td>
        <td class="p-3"><div class="font-semibold text-slate-800 truncate max-w-[150px]">${esc(stats.wh.company.name)}</div><div class="text-[10px] font-mono text-[#39a900]">${stats.wh.catalog.length} SKUs</div></td>
        <td class="p-3 font-mono font-bold text-slate-800">${stats.layoutGrade.toFixed(1)}</td>
        <td class="p-3 font-mono"><span class="text-emerald-700 font-bold">${stats.completedCount}</span>/<span class="text-amber-600 font-bold">${stats.pendingCount}</span>/<span class="text-red-600 font-bold">${stats.overdueCount}</span></td>
        <td class="p-3 font-mono font-extrabold ${stats.passed ? 'text-[#1b5e20]' : 'text-red-600'}">${stats.finalAvg.toFixed(1)}</td>
        <td class="p-3 text-right whitespace-nowrap space-x-1">
          <button data-act="inspectWarehouse" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-[#e7f7e1] hover:bg-[#39a900] text-[#144d14] hover:text-white font-bold">🏗️ 3D</button>
          <button data-act="openStudentPassModal" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold" title="Restablecer acceso del aprendiz">🔑 Acceso</button>
          <button data-act="openOrderForStudent" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-400 text-amber-900 font-bold">📦 Orden</button>
        </td>
      </tr>`;
  }).join('');
}

// Módulo Asistencias (guardado dentro de lms_fichas)
const ORDER_TYPE_ES = {
  inbound: 'Llegada de mercancía (recepción, calidad y almacenamiento)',
  outbound: 'Despacho de pedido (alistamiento, empaque y salida)',
  integral: 'Integral + auditoría en 2.º nivel'
};
const ORDER_STATUS_ES = {
  pendiente: 'Pendiente',
  completada: 'Completada',
  vencida: 'Vencida'
};

function getOrderItemsSummary(o) {
  if (Array.isArray(o.items) && o.items.length) {
    return o.items.map(it => `${esc(it.skuName || it.skuCode)} (${esc(it.qty)})`).join(' · ');
  }
  return `${esc(o.skuCode || 'SKU')} · ${esc(o.skuName || 'Mercancía')} (${esc(o.skuQty || 1)})`;
}

function renderOrders() {
  const fSt = $id('filter-ord-status').value, fTp = $id('filter-ord-type').value;
  const orders = getVisibleOrders().filter(o => (fSt === 'all' || o.status === fSt) && (fTp === 'all' || o.type === fTp)).sort((a, b) => b.createdAt - a.createdAt).slice(0, 80);
  $id('table-orders-body').innerHTML = orders.map(o => {
    const st = DB.users.find(u => u.id === o.studentId);
    const fc = DB.fichas.find(f => f.id === o.fichaId);
    const badge = { pendiente: 'bg-amber-100 text-amber-800', completada: 'bg-[#e7f7e1] text-[#144d14]', vencida: 'bg-red-100 text-red-800' }[o.status] || 'bg-slate-100 text-slate-700';
    const minL = Math.max(0, Math.round((o.deadlineAt - Date.now()) / 60000));
    const typeLbl = ORDER_TYPE_ES[o.type] || o.type;
    const statusLbl = ORDER_STATUS_ES[o.status] || o.status;
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3"><div class="font-mono font-bold text-slate-900">${esc(o.code)}</div><div class="text-[10px] text-slate-500 font-semibold">${typeLbl}</div></td>
        <td class="p-3"><div class="font-bold text-slate-800">${st ? esc(st.name) : '--'}</div><div class="font-mono text-[10px] text-[#1b5e20]">Ficha ${fc ? esc(fc.code) : '--'}</div></td>
        <td class="p-3"><div class="font-mono font-semibold">${getOrderItemsSummary(o)}</div>${o.hasDamage ? '<span class="text-[10px] text-red-600 font-bold">⚠️ Con avería</span>' : ''}${o.vehicle ? `<div class="text-[10px] text-sky-700 font-semibold">🚚 ${esc(o.vehicle)}</div>` : ''}</td>
        <td class="p-3 font-mono">${o.status === 'pendiente' ? `${minL} min` : 'Cerrada'}</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${badge}">${statusLbl}</span> ${typeof o.grade === 'number' ? `<strong class="font-mono ml-1">${o.grade.toFixed(1)}</strong>` : ''}</td>
        <td class="p-3 text-right">${o.status === 'vencida' ? `<button data-act="extendOrder" data-a1="${esc(o.id)}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#39a900] hover:text-white font-bold text-[11px]">Prórroga +2h</button>` : '--'}</td>
      </tr>`;
  }).join('');
}

function renderGrades() {
  const fSc = $id('filter-grade-school').value, fFc = $id('filter-grade-ficha').value;
  const students = getVisibleStudents().filter(st => (fSc === 'all' || st.schoolId === fSc) && (fFc === 'all' || st.fichaId === fFc));
  $id('table-grades-body').innerHTML = students.map(st => {
    const sc = DB.schools.find(s => s.id === st.schoolId), fc = DB.fichas.find(f => f.id === st.fichaId);
    const s = getStudentStats(st.id);
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3 font-mono text-slate-500">${esc(st.doc)}</td>
        <td class="p-3 font-bold text-slate-900">${esc(st.name)}</td>
        <td class="p-3 text-slate-600">${sc ? esc(sc.name) : ''} • F${fc ? esc(fc.code) : ''}</td>
        <td class="p-3 text-center font-mono">${s.layoutGrade.toFixed(1)}</td>
        <td class="p-3 text-center font-mono">${s.ordersAvg.toFixed(1)}</td>
        <td class="p-3 text-center font-mono text-red-600 font-bold">${s.overdueCount}</td>
        <td class="p-3 text-center font-mono font-extrabold ${s.passed ? 'text-[#1b5e20]' : 'text-red-600'}">${s.finalAvg.toFixed(2)}</td>
        <td class="p-3 text-center"><span class="px-2 py-0.5 rounded text-[10px] font-bold ${s.passed ? 'bg-[#e7f7e1] text-[#144d14]' : 'bg-red-100 text-red-800'}">${s.passed ? 'APROBADO' : 'REPROBADO'}</span></td>
      </tr>`;
  }).join('');
}

function renderMaster() {
  const insts = DB.users.filter(u => u.role === 'instructor');
  $id('table-master-instructors').innerHTML = insts.map(i => {
    const colC = DB.schools.filter(s => s.instructorId === i.id).length;
    const ficC = DB.fichas.filter(f => f.instructorId === i.id).length;
    const aprC = DB.users.filter(u => u.role === 'apprentice' && u.instructorId === i.id).length;
    return `
      <tr>
        <td class="p-3 font-bold text-slate-900">${esc(i.name)}</td>
        <td class="p-3 font-mono text-slate-600">${esc(i.email)}</td>
        <td class="p-3">${isCreatorEmail(i.email) ? '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">👑 Creador</span>' : i.approved ? 'Instructor ✔' : '<span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">⏳ Pendiente</span>'}${i.pass && !i.authUid ? ' <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-bold" title="Aún usa el sistema antiguo">sin migrar</span>' : ''}</td>
        <td class="p-3 text-center font-mono font-bold">${colC} / ${ficC} / ${aprC}</td>
        <td class="p-3 text-right"><button data-act="openMasterInstModal" data-a1="${esc(i.id)}" class="px-3 py-1 rounded-lg bg-slate-100 hover:bg-[#39a900] hover:text-white font-bold">✏️ Editar / Aprobar</button></td>
      </tr>`;
  }).join('');
  $id('master-reassign-school').innerHTML = DB.schools.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $id('master-reassign-school-inst').innerHTML = insts.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  $id('master-reassign-ficha').innerHTML = DB.fichas.map(f => `<option value="${esc(f.id)}">Ficha ${esc(f.code)}</option>`).join('');
  $id('master-reassign-ficha-inst').innerHTML = insts.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
}

function downloadCSV(csv, filename) {
  // BOM UTF-8 para que Excel muestre bien tildes y eñes
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$on('btn-export-grades-csv', 'click', () => {
  let csv = 'Documento,Aprendiz,Colegio,Ficha,Diseno,Ordenes,Vencidas,Definitiva,Estado\n';
  getVisibleStudents().forEach(st => {
    const sc = DB.schools.find(s => s.id === st.schoolId), fc = DB.fichas.find(f => f.id === st.fichaId), s = getStudentStats(st.id);
    csv += `${csvCell(st.doc)},${csvCell(st.name)},${csvCell(sc ? sc.name : '')},${csvCell(fc ? fc.code : '')},${s.layoutGrade},${s.ordersAvg},${s.overdueCount},${s.finalAvg},"${s.passed ? 'APROBADO' : 'REPROBADO'}"\n`;
  });
  downloadCSV(csv, `Planilla_CEDI_Studio_${todayISO()}.csv`);
});

// Listeners filtros instructor
['filter-apr-inst', 'filter-apr-school', 'filter-apr-ficha', 'filter-apr-status', 'filter-apr-search'].forEach(id => {
  $on(id, 'input', () => {
    if (id === 'filter-apr-school') populateCascadingFilters();
    Session.aprPage = 1;
    renderApprentices();
  });
});
$on('btn-apr-prev', 'click', () => { if (Session.aprPage > 1) { Session.aprPage--; renderApprentices(); } });
$on('btn-apr-next', 'click', () => { Session.aprPage++; renderApprentices(); });
['filter-ord-status', 'filter-ord-type'].forEach(id => $on(id, 'change', renderOrders));
['filter-grade-school', 'filter-grade-ficha'].forEach(id => $on(id, 'change', () => { if (id === 'filter-grade-school') populateCascadingFilters(); renderGrades(); }));

// =========================================================================
// MODALES: COLEGIO, FICHA, INVITACIÓN, CLAVE APRENDIZ, SUPER ADMIN, ORDEN
