'use strict';
// =========================================================================
function renderApprenticePortal() {
  const u = Session.currentUser;
  if (!u || u.role !== 'apprentice') return;
  evaluateOverdueOrders(true);
  const sc = DB.schools.find(s => s.id === u.schoolId), fc = DB.fichas.find(f => f.id === u.fichaId);
  const stats = getStudentStats(u.id), comp = stats.wh.company;

  $id('apr-header-name').textContent = u.name;
  const gr = grupoDe(u);
  $id('apr-header-meta').textContent = `${sc ? sc.name : ''} • Ficha ${fc ? fc.code : ''} • ${gr ? `👥 Grupo ${gr} (bodega compartida)` : 'Sin grupo asignado'}`;
  const gn = $id('apr-group-notice');
  if (gn) {
    gn.className = gr ? 'mt-3 p-3 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-900' : 'mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900';
    gn.innerHTML = gr
      ? `👥 Trabajas en la <strong>bodega del Grupo ${gr}</strong>: el diseño, la empresa, el catálogo y la flota son de todo el grupo y cualquier integrante puede modificarlos. Pónganse de acuerdo: si dos guardan al mismo tiempo, queda el último cambio.${stats.wh.lastBy ? ` <span class="text-violet-700">Último cambio: ${esc(stats.wh.lastBy)}${stats.wh.lastAt ? ' (' + esc(new Date(stats.wh.lastAt).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' })) + ')' : ''}.</span>` : ''}`
      : '⏳ Tu instructor aún no te asigna un grupo de trabajo. Mientras tanto trabajas en una bodega individual; cuando te asigne grupo, pasarás a la bodega compartida de tu grupo.';
  }
  $id('apr-header-logo').innerHTML = comp.logoDataUrl ? `<img src="${esc(comp.logoDataUrl)}" class="w-full h-full object-contain bg-white"/>` : '🏢';
  $id('apr-company-hero-title').textContent = `🏢 ${comp.name} (${comp.sector})`;
  $id('apr-company-hero-sub').textContent = `Misión: ${comp.mission}`;
  $id('apr-company-hero-vision').textContent = `Visión: ${comp.vision}`;
  // Aviso de zonas especiales habilitadas por el instructor
  const zn = $id('apr-zones-notice');
  if (zn) {
    const on = Object.keys(SPECIAL_ZONES).filter(r => zoneUnlocked(stats.wh, r));
    zn.className = on.length ? 'mt-3 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900' : 'mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600';
    zn.innerHTML = on.length
      ? `✅ Tu instructor habilitó: <strong>${on.map(r => SPECIAL_ZONES[r].icon + ' ' + esc(SPECIAL_ZONES[r].label)).join(' y ')}</strong>. Ya aparecen en el catálogo de <em>Diseñar mi Bodega 3D</em>: tú decides dónde ubicarlas, su tamaño y su color.`
      : '🔒 El Cuarto Frío y el Cuarto de Equipos de Manutención se desbloquearán en tu catálogo cuando tu instructor los active.';
  }

  $id('apr-card-company-name').textContent = comp.name;
  $id('apr-card-catalog-count').textContent = `${stats.wh.catalog.length} productos propios`;
  $id('apr-card-layout-grade').textContent = `${stats.elements} elementos`;
  $id('apr-card-teacher-obs').textContent = stats.wh.teacherObs || 'Sin observaciones del instructor.';
  $id('apr-card-pending').textContent = stats.pendingCount;
  const gu = typeof resumenGuias === 'function' ? resumenGuias(u.id, fc) : { hechas: 0, habilitadas: 0 };
  $id('apr-card-avg').textContent = `${gu.hechas} / ${gu.habilitadas}`;
  // Historial: las últimas órdenes cerradas se piden una vez por sesión (las pendientes llegan en vivo)
  if (!OrderHist.tried) loadOrderHistory();

  const typeEs = { inbound: 'Recepción', outbound: 'Despacho', integral: 'Integral + 2do Nivel' };
  const myOrders = DB.orders.filter(o => o.studentId === u.id).sort((a, b) => b.createdAt - a.createdAt);
  $id('apr-orders-list').innerHTML = myOrders.map(o => {
    const prodSummary = (Array.isArray(o.items) && o.items.length)
      ? o.items.map(it => `${esc(it.skuCode)} · ${esc(it.skuName)} × ${esc(it.qty)}`).join(' | ')
      : `${esc(o.skuCode)} (${esc(o.skuName)} × ${esc(o.skuQty)})`;
    return `
    <div class="bg-[#f8fafc] border ${o.status === 'pendiente' ? 'border-amber-400' : 'border-slate-200'} rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-0.5">
        <div class="flex items-center gap-2"><span class="font-mono font-extrabold text-xs text-slate-900">${esc(o.code)}</span><span class="text-xs font-bold text-[#0b3c6e] uppercase">${typeEs[o.type] || o.type}</span></div>
        <div class="text-xs text-slate-700">${esc(o.partner)} · <strong>${prodSummary}</strong></div>
        <div class="text-[11px] text-slate-500">${esc(o.feedback || 'Listo para ejecutar en bodega 3D')}</div>${typeof practicaBadges === 'function' ? practicaBadges(o) : ''}
      </div>
      <div class="flex items-center gap-3 shrink-0">
        ${o.status === 'pendiente'
          ? `<div class="text-right"><div class="text-[10px] text-slate-500 uppercase">Tiempo restante</div><div data-sla-deadline="${o.deadlineAt}" class="font-mono text-sm font-extrabold text-amber-600">--:--</div></div>
             <button data-act="startOrderSim" data-a1="${esc(o.id)}" class="px-4 py-2.5 rounded-xl bg-[#1565c0] hover:bg-[#0d47a1] text-white text-xs font-extrabold shadow">▶ Ejecutar en 3D</button>`
          : `<div class="text-right"><span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded ${o.status === 'completada' ? 'bg-sky-50 text-sky-800' : 'bg-red-100 text-red-800'}">${o.status === 'completada' ? 'Completada' : 'Vencida'}</span>${o.vehicle ? `<div class="text-[10px] text-sky-700 font-semibold mt-0.5">🚚 ${esc(o.vehicle)}</div>` : ''}</div>`}
      </div>
    </div>`;
  }).join('') + (OrderHist.loaded && !OrderHist.done
    ? '<div class="text-center"><button data-act="loadOrderHistory" data-a1="true" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold">Ver órdenes más antiguas</button></div>'
    : '') || '<div class="text-center py-6 text-xs text-slate-400">No tienes órdenes asignadas.</div>';

  renderApprenticeAttendance(u, fc);
  if (typeof renderApprenticeGuias === 'function') renderApprenticeGuias(u, fc);
  if (typeof renderSecuenciaCEDI === 'function') renderSecuenciaCEDI();
  if (typeof intvRenderPortal === 'function') intvRenderPortal();
  updateLiveSLATimers();
}

// Tarjeta "Mi Registro de Asistencia": lee ficha.attendance[fecha][idAprendiz] desde lms_fichas
function renderApprenticeAttendance(u, fc) {
  const box = $id('apr-attendance-list'), sum = $id('apr-attendance-summary');
  if (!box) return;
  const LBL = { presente: ['✅ Presente', 'bg-sky-50 text-sky-800'], ausente: ['❌ Ausente', 'bg-red-100 text-red-800'], tarde: ['⏰ Llegada tarde', 'bg-amber-100 text-amber-900'], excusa: ['📄 Excusa', 'bg-sky-100 text-sky-900'] };
  const rows = Object.entries((fc && fc.attendance) || {})
    .filter(([, day]) => day && day[u.id])
    .map(([date, day]) => ({ date, ...day[u.id] }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const present = rows.filter(r => r.status === 'presente' || r.status === 'tarde').length;
  if (sum) sum.textContent = rows.length ? `${present}/${rows.length} asistencias (${Math.round((present / rows.length) * 100)}%)` : 'Sin registros';
  box.innerHTML = rows.length ? rows.slice(0, 30).map(r => {
    const [txt, cls] = LBL[r.status] || [esc(r.status || '--'), 'bg-slate-100 text-slate-700'];
    return `<div class="flex items-center justify-between gap-3 bg-[#f8fafc] border border-slate-200 rounded-lg px-3 py-2"><span class="font-mono font-bold text-slate-700">${esc(r.date)}</span><span class="flex-1 text-slate-500 truncate">${esc(r.obs || '')}</span><span class="px-2 py-0.5 rounded text-[10px] font-bold ${cls}">${txt}</span></div>`;
  }).join('') : '<div class="text-center py-4 text-slate-400">Tu instructor aún no ha registrado asistencias para tu ficha.</div>';
}

function updateLiveSLATimers() {
  document.querySelectorAll('[data-sla-deadline]').forEach(el => {
    const ms = Math.max(0, Number(el.dataset.slaDeadline) - Date.now());
    const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    el.textContent = `${m}m ${String(s).padStart(2, '0')}s`;
  });
}
$on('btn-apr-company-modal', 'click', () => openCompanyModal(Session.currentUser.id, false));
$on('btn-apr-open-architect', 'click', () => open3DStudio('architect', Session.currentUser.id, null));
$on('btn-apr-practicar-ruta', 'click', () => practicarRuta());
$on('btn-apr-export-inv', 'click', () => exportWarehouseInventoryCSV(Session.currentUser.id));
