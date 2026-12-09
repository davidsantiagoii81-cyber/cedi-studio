'use strict';
// =========================================================================
function switchNav(sec) {
  Session.instNav = sec;
  ['dashboard', 'groups', 'apprentices', 'orders', 'master'].forEach(s => {
    const el = $id(`inst-sec-${s}`);
    if (el) el.classList.toggle('hidden', s !== sec);
  });
  document.querySelectorAll('.inst-nav-btn').forEach(btn => {
    const act = btn.dataset.instNav === sec;
    const isMaster = btn.dataset.instNav === 'master';
    btn.className = act
      ? 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#1565c0] text-white font-semibold'
      : isMaster
      ? 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-amber-200 hover:bg-amber-400/20 border border-amber-400/30'
      : 'inst-nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sky-100 hover:bg-white/10';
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
  ['filter-apr-school'].forEach(id => {
    const el = $id(id);
    const cur = el.value || 'all';
    el.innerHTML = '<option value="all">Todos los Colegios</option>' + schools.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
    el.value = schools.some(s => s.id === cur) ? cur : 'all';
  });
  ['filter-apr-ficha'].forEach(id => {
    const el = $id(id);
    const scVal = $id('filter-apr-school').value;
    const filteredF = scVal === 'all' ? fichas : fichas.filter(f => f.schoolId === scVal);
    const cur = el.value || 'all';
    el.innerHTML = '<option value="all">Todas las Fichas</option>' + filteredF.map(f => `<option value="${esc(f.id)}">Ficha ${esc(f.code)} (${esc(f.shift)})</option>`).join('');
    el.value = filteredF.some(f => f.id === cur) ? cur : 'all';
  });
}

function renderDashboard() {
  if (typeof pintarEstadoRespaldo === 'function') pintarEstadoRespaldo();
  const schools = getVisibleSchools(), fichas = getVisibleFichas(), students = getVisibleStudents(), orders = getVisibleOrders();
  const pending = orders.filter(o => o.status === 'pendiente').length;
  // Avance en guías: trabajadas (práctica y repaso) sobre las habilitadas, de todos los aprendices visibles
  let hechas = 0, habil = 0;
  students.forEach(st => { const r = resumenGuias(st.id, DB.fichas.find(f => f.id === st.fichaId)); hechas += r.hechas; habil += r.habilitadas; });

  $id('kpi-dash-groups').textContent = `${schools.length} / ${fichas.length}`;
  $id('kpi-dash-students').textContent = students.length;
  $id('kpi-dash-orders').textContent = pending;
  $id('kpi-dash-avg').textContent = habil ? `${Math.round(hechas / habil * 100)} %` : '—';
  if (typeof renderDespachosGrupo === 'function') renderDespachosGrupo();
  if (typeof renderAtencion === 'function') renderAtencion();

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
          <div class="w-10 h-10 rounded-xl bg-[#e3f0fc] text-[#0b3c6e] flex items-center justify-center font-bold">👥</div>
          <div>
            <div class="font-extrabold text-sm text-slate-900">${esc(f.code)}</div>
            <div class="text-xs text-slate-600">${sc ? esc(sc.name) : ''} · Jornada: ${esc(f.shift)} · Cód: <strong class="font-mono text-[#0b3c6e]">${esc(f.inviteCode)}</strong></div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-full bg-sky-50 text-sky-800 text-xs font-bold">👥 ${count} estudiantes</span>
          <button data-act="exportarFichaExcel" data-a1="${esc(f.id)}" class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold" title="Descargar el seguimiento de la ficha en Excel: asistencia, guías, órdenes y hallazgos">📊 Excel</button>
          <button data-act="openGuiasFicha" data-a1="${esc(f.id)}" class="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs font-bold" title="Habilitar guías de aprendizaje y ver el avance de la ficha">📚 Guías</button>
          <button data-act="openZonesModal" data-a1="${esc(f.id)}" class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold" title="Activar Cuarto Frío y Equipos de Manutención para toda la ficha">❄️🚜 Zonas</button>
          <button data-act="viewFichaStudents" data-a1="${esc(f.id)}" class="px-3.5 py-1.5 rounded-xl bg-[#1565c0] hover:bg-[#0d47a1] text-white text-xs font-bold">👁 Ver detalle</button>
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
          <span class="flex items-center gap-3"><span class="text-xs font-mono font-bold text-[#0b3c6e]">${scFichas.length} Ficha(s)</span>${scFichas.length ? '' : `<button data-act="borrarColegio" data-a1="${esc(sc.id)}" class="text-[11px] font-bold text-red-600 hover:underline">🗑️ Eliminar colegio</button>`}</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          ${scFichas.map(f => {
            const cnt = students.filter(s => s.fichaId === f.id).length;
            return `
              <div class="bg-[#f8fafc] border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div class="flex justify-between items-center"><span class="font-mono font-extrabold text-sm text-slate-900">Ficha ${esc(f.code)}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200">${esc(f.shift)}</span></div>
                ${resumenGruposFicha(f, students)}
                <div class="flex items-center justify-between text-xs text-slate-600"><span>Aprendices: <strong>${cnt}</strong> · Guías: <strong>${fichaGuias(f).length}/${GUIAS.length}</strong></span><button data-act="openGuiasFicha" data-a1="${esc(f.id)}" class="text-[11px] font-bold text-violet-700 hover:underline">📚 Guías</button></div>
                <div class="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border ${inviteExpired(f) ? 'border-red-300' : 'border-[#b5d3f3]'}">
                  <span class="font-mono font-extrabold text-xs ${inviteExpired(f) ? 'text-red-600 line-through' : 'text-[#0b3c6e]'}">${esc(f.inviteCode)}</span>
                  <span class="flex gap-2">
                    ${inviteExpired(f) ? '' : `<button data-act="copyCode" data-a1="${esc(f.inviteCode)}" class="text-[11px] font-bold text-[#1565c0] hover:underline">Copiar</button>`}
                    <button data-act="renewInviteCode" data-a1="${esc(f.id)}" class="text-[11px] font-bold text-sky-700 hover:underline" title="Crear un código nuevo; el anterior deja de servir">🔄 Renovar</button>
                  </span>
                </div>
                <div class="text-[10px] ${inviteExpired(f) ? 'text-red-600 font-bold' : 'text-slate-500'}">${f.inviteExpiresAt ? (inviteExpired(f) ? '⛔ Código para unirse vencido el ' : 'Código para unirse válido hasta el ') + esc(new Date(f.inviteExpiresAt).toLocaleDateString('es-CO')) : 'Código para unirse sin vencimiento. Renuévalo solo si se compartió fuera del grupo.'}</div>
                <div class="flex justify-end pt-1 border-t border-slate-200"><button data-act="abrirBorrarFicha" data-a1="${esc(f.id)}" class="text-[11px] font-bold text-red-600 hover:underline" title="Eliminar la ficha con sus aprendices y todo su trabajo">🗑️ Eliminar ficha</button></div>
              </div>`;
          }).join('') || '<div class="text-xs text-slate-400">Sin fichas aún.</div>'}
        </div>
      </div>`;
  }).join('');
}

// Grupos de trabajo de una ficha (cada grupo comparte una bodega 3D)
function resumenGruposFicha(f, students) {
  const st = students.filter(s => s.fichaId === f.id); if (!st.length) return '';
  const g = {}; st.forEach(s => { const n = grupoDe(s); g[n || 0] = (g[n || 0] || 0) + 1; });
  const chips = Object.keys(g).filter(k => k !== '0').sort((a, b) => a - b).map(k => `<span class="px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 font-bold">G${k} · ${g[k]}</span>`).join(' ');
  return `<div class="text-[10px] text-slate-600 flex flex-wrap gap-1 items-center">👥 ${chips || '<span>Sin grupos de trabajo.</span>'}${g[0] ? ` <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">${g[0]} sin grupo</span>` : ''}<button data-act="viewFichaStudents" data-a1="${esc(f.id)}" class="text-violet-700 font-bold hover:underline ml-1">Asignar grupos</button></div>`;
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
    if (fStatus === 'pending' && stats.pendingCount === 0) return false;
    if (fStatus === 'free' && stats.pendingCount > 0) return false;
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
    const stats = getStudentStats(st.id), gu = resumenGuias(st.id, fc);
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3"><div class="font-bold text-slate-900">${esc(st.name)}</div><div class="font-mono text-[10px] text-slate-500">CC: ${esc(st.doc)}${st.needsReset ? ' <span class="px-1.5 rounded bg-red-100 text-red-700 font-bold" title="Su cuenta antigua no se pudo migrar: usa 🔑 Acceso">restablecer acceso</span>' : ''}</div></td>
        <td class="p-3"><div class="text-slate-700 truncate max-w-[160px]">${sc ? esc(sc.name) : '--'}</div><div class="font-mono text-[10px] text-[#0b3c6e] font-bold">Ficha ${fc ? esc(fc.code) : '--'}</div></td>
        <td class="p-3"><select data-grupo-de="${esc(st.id)}" class="border rounded-lg px-1.5 py-1 text-xs font-bold ${grupoDe(st) ? 'bg-violet-50 border-violet-300 text-violet-800' : 'bg-white text-slate-500'}" title="Los aprendices con el mismo número de grupo comparten la bodega 3D">
          <option value="">Sin grupo</option>${Array.from({ length: MAX_GRUPOS }, (_, i) => `<option value="${i + 1}" ${st.grupo === i + 1 ? 'selected' : ''}>Grupo ${i + 1}</option>`).join('')}</select>
          ${grupoDe(st) ? `<div class="text-[10px] text-slate-500 mt-0.5">${integrantesGrupo(st.fichaId, st.grupo).length} integrante(s)</div>` : ''}</td>
        <td class="p-3"><div class="font-semibold text-slate-800 truncate max-w-[150px]">${stats.wh.company.name ? esc(stats.wh.company.name) : '<span class="text-slate-400 italic font-normal">Sin empresa</span>'}</div><div class="text-[10px] font-mono text-[#1565c0]">${stats.wh.catalog.length} SKUs</div></td>
        <td class="p-3 font-mono font-bold text-slate-800">${stats.elements} <span class="text-[10px] font-sans font-normal text-slate-500">elementos</span>${stats.wh.teacherObs ? ' <span title="Tiene retroalimentación tuya">💬</span>' : ''}</td>
        <td class="p-3 font-mono font-bold ${stats.pendingCount ? 'text-amber-600' : 'text-slate-400'}">${stats.pendingCount}</td>
        <td class="p-3 font-mono font-bold text-[#0b3c6e]">${gu.habilitadas ? `${gu.hechas}/${gu.habilitadas}` : '—'}</td>
        <td class="p-3 text-right whitespace-nowrap space-x-1">
          <button data-act="inspectWarehouse" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-[#e3f0fc] hover:bg-[#1565c0] text-[#082c52] hover:text-white font-bold">🏗️ 3D</button>
          <button data-act="openStudentPassModal" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold" title="Restablecer acceso del aprendiz">🔑 Acceso</button>
          <button data-act="openOrderForStudent" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-400 text-amber-900 font-bold">📦 Orden</button>
          <button data-act="abrirReporteAprendiz" data-a1="${esc(st.id)}" class="px-2 py-1 rounded-lg bg-sky-100 hover:bg-sky-500 text-sky-900 hover:text-white font-bold" title="Reporte de seguimiento (imprimir o PDF)">📄 Reporte</button>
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
  const orders = getVisibleOrders().filter(o => (fSt === 'all' || o.status === fSt) && (fTp === 'all' || o.type === fTp)).sort((a, b) => b.createdAt - a.createdAt);
  $id('table-orders-body').innerHTML = orders.map(o => {
    const st = DB.users.find(u => u.id === o.studentId);
    const fc = DB.fichas.find(f => f.id === o.fichaId);
    const badge = { pendiente: 'bg-amber-100 text-amber-800', completada: 'bg-sky-50 text-sky-800', vencida: 'bg-red-100 text-red-800' }[o.status] || 'bg-slate-100 text-slate-700';
    const minL = Math.max(0, Math.round((o.deadlineAt - Date.now()) / 60000));
    const typeLbl = ORDER_TYPE_ES[o.type] || o.type;
    const statusLbl = ORDER_STATUS_ES[o.status] || o.status;
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3"><div class="font-mono font-bold text-slate-900">${esc(o.code)}</div><div class="text-[10px] text-slate-500 font-semibold">${typeLbl}</div></td>
        <td class="p-3"><div class="font-bold text-slate-800">${st ? esc(st.name) : '--'}</div><div class="font-mono text-[10px] text-[#0b3c6e]">Ficha ${fc ? esc(fc.code) : '--'}</div></td>
        <td class="p-3"><div class="font-mono font-semibold">${getOrderItemsSummary(o)}</div>${o.hasDamage ? '<span class="text-[10px] text-red-600 font-bold">⚠️ Con avería</span>' : ''}${o.vehicle ? `<div class="text-[10px] text-sky-700 font-semibold">🚚 ${esc(o.vehicle)}</div>` : ''}</td>
        <td class="p-3 font-mono">${o.status === 'pendiente' ? `${minL} min` : 'Cerrada'}</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${badge}">${statusLbl}</span>${o.feedback && o.status !== 'pendiente' ? `<div class="text-[10px] text-slate-500 mt-0.5 max-w-[220px]">${esc(o.feedback)}</div>` : ''}${typeof practicaBadges === 'function' ? practicaBadges(o) : ''}</td>
        <td class="p-3 text-right">${o.status === 'vencida' ? `<button data-act="extendOrder" data-a1="${esc(o.id)}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#1565c0] hover:text-white font-bold text-[11px]">Prórroga +2h</button>` : '--'}</td>
      </tr>`;
  }).join('') + ordersHistoryFooter(orders.length);
}

// Pie de la tabla: las cerradas no llegan en vivo, se piden por páginas
function ordersHistoryFooter(n) {
  const btn = (txt, more) => `<button data-act="loadOrderHistory" data-a1="${more}" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-[#1565c0] hover:text-white font-bold text-[11px]">${txt}</button>`;
  const msg = !OrderHist.loaded
    ? `Se muestran las órdenes pendientes. ${btn('📜 Ver historial (últimas 50)', 'false')}`
    : OrderHist.done ? `Historial completo cargado (${OrderHist.items.length} cerradas).` : `${OrderHist.items.length} cerradas cargadas. ${btn('Cargar 50 más', 'true')}`;
  return `<tr><td colspan="6" class="p-3 text-center text-[11px] text-slate-500">${n ? '' : 'Sin órdenes para este filtro. '}${msg}</td></tr>`;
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
        <td class="p-3 text-right"><button data-act="openMasterInstModal" data-a1="${esc(i.id)}" class="px-3 py-1 rounded-lg bg-slate-100 hover:bg-[#1565c0] hover:text-white font-bold">✏️ Editar / Aprobar</button></td>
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

// =========================================================================
// MODALES: COLEGIO, FICHA, INVITACIÓN, CLAVE APRENDIZ, SUPER ADMIN, ORDEN

// El instructor asigna el número de grupo desde la tabla de aprendices
$on('table-apprentices-body', 'change', async e => {
  const sel = e.target.closest('select[data-grupo-de]'); if (!sel) return;
  const st = DB.users.find(u => u.id === sel.dataset.grupoDe); if (!st) return;
  const n = sel.value ? parseInt(sel.value, 10) : null;
  const doc = { ...st }; if (n) doc.grupo = n; else delete doc.grupo;
  sel.disabled = true;
  const ok = await saveDocCloud('lms_users', st.id, doc);
  sel.disabled = false;
  if (!ok) { renderApprentices(); return; }
  if (n) st.grupo = n; else delete st.grupo;
  showToast(n ? `${st.name} quedó en el Grupo ${n}: trabajará en la bodega compartida del grupo.` : `${st.name} quedó sin grupo: vuelve a su bodega individual.`, 'success');
  renderActiveInstructorView();
});
