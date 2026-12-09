'use strict';
// =========================================================================
// REPORTE DE SEGUIMIENTO POR APRENDIZ (imprimible / «Guardar como PDF»)
// Junta lo que ya está en la plataforma: asistencia, guías, órdenes y su práctica,
// equipos de manutención, bodega 3D e interventoría. Sin notas: es evidencia para
// los juicios evaluativos, con espacio para las observaciones y firmas.
// =========================================================================
const fechaCO = t => t ? new Date(t.toMillis ? t.toMillis() : t).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

async function ordenesDelAprendiz(studentId) {
  const me = Session.currentUser;
  const filtros = [FB.where('studentId', '==', studentId)];
  if (me.role === 'instructor' && !isSuperAdmin()) filtros.unshift(FB.where('instructorId', '==', me.id));
  const snap = await FB.getDocs(FB.query(colRef('lms_orders'), ...filtros, FB.limit(300)));
  const out = []; snap.forEach(d => out.push({ ...d.data(), id: d.data().id || d.id }));
  return out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function datosReporte(st, ordenes) {
  const fc = DB.fichas.find(f => f.id === st.fichaId), sc = DB.schools.find(s => s.id === st.schoolId);
  const inst = DB.users.find(u => u.id === st.instructorId) || (Session.currentUser.role === 'instructor' ? Session.currentUser : null);
  // Asistencia (dentro de la ficha)
  const asis = { presente: 0, ausente: 0, tarde: 0, excusa: 0, dias: 0 };
  Object.values((fc && fc.attendance) || {}).forEach(dia => { const r = dia && dia[st.id]; if (r) { asis.dias++; asis[r.status] = (asis[r.status] || 0) + 1; } });
  // Guías habilitadas y avance
  const prog = progresoDe(st.id);
  const guias = fichaGuias(fc).map(id => { const g = GUIAS.find(x => x.id === id), r = prog[id]; return { num: g.num, icon: g.icon, titulo: g.titulo, practica: hizoPractica(r), repaso: hizoRepaso(r) }; });
  // Órdenes
  const ord = { total: ordenes.length, aTiempo: 0, vencidas: 0, pendientes: 0, errores: 0, vehOk: 0, vehN: 0, eqOk: 0, eqN: 0, multas: 0, docs1: 0, docsN: 0 };
  ordenes.forEach(o => {
    if (o.status === 'completada') ord.aTiempo++; else if (o.status === 'vencida') ord.vencidas++; else ord.pendientes++;
    const p = o.practica; if (!p) return;
    ord.errores += p.err || 0;
    if ('vehOk' in p) { ord.vehN++; if (p.vehOk) ord.vehOk++; }
    if (p.eqN) { ord.eqN += p.eqN; ord.eqOk += p.eqOk || 0; }
    ord.multas += ['c29', 'd04', 'c06', 'c14'].reduce((a, k) => a + (p[k] || 0), 0);
    if ('docs1' in p) { ord.docsN++; if (p.docs1 === 4) ord.docs1++; }
  });
  // Bodega e interventoría
  const whId = typeof bodegaIdDe === 'function' ? bodegaIdDe(st) : st.id;
  const wh = DB.warehouses.find(w => w.id === whId);
  const hall = (DB.hallazgos || []).filter(h => h.whId === whId).sort((a, b) => (a.num || 0) - (b.num || 0));
  return { st, fc, sc, inst, asis, guias, ordenes, ord, wh, hall, grupo: st.grupo || null };
}

function htmlReporte(R) {
  const fila = (k, v) => `<tr><td class="py-1 pr-3 text-slate-500 whitespace-nowrap">${k}</td><td class="py-1 font-semibold">${v}</td></tr>`;
  const si = b => b ? '<span class="text-emerald-700 font-bold">✓</span>' : '<span class="text-slate-400">—</span>';
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const ESTADO = { completada: 'A tiempo', vencida: 'Vencida', pendiente: 'Pendiente' };
  const TIPO = { inbound: 'Recepción', outbound: 'Despacho' };
  const titulo = t => `<h3 class="text-[13px] font-extrabold text-[#1b5e20] border-b border-[#1b5e20]/30 pb-1 mt-5 mb-2">${t}</h3>`;
  return `
  <header class="flex justify-between items-start border-b-2 border-[#1b5e20] pb-3">
    <div><div class="text-[10px] font-bold uppercase tracking-wider text-[#2e7d32]">CEDI Studio · Formación logística</div>
      <h2 class="text-xl font-extrabold text-slate-900">Reporte de seguimiento del aprendiz</h2></div>
    <div class="text-right text-[10px] text-slate-500">Generado el<br><strong class="text-slate-800">${esc(new Date().toLocaleString('es-CO'))}</strong></div>
  </header>
  <table class="mt-3 text-[12px]">
    ${fila('Aprendiz', esc(R.st.name || ''))}${fila('Documento', esc(R.st.doc || '—'))}
    ${fila('Ficha', esc(R.fc ? R.fc.code + (R.fc.shift ? ' · ' + R.fc.shift : '') : '—'))}${fila('Institución', esc(R.sc ? R.sc.name + (R.sc.city ? ' · ' + R.sc.city : '') : '—'))}
    ${fila('Instructor', esc(R.inst ? R.inst.name : '—'))}${R.grupo ? fila('Grupo de trabajo', 'Grupo ' + R.grupo) : ''}
  </table>

  ${titulo('1. Asistencia')}
  <p class="text-[12px]">${R.asis.dias ? `${R.asis.dias} sesiones registradas: <strong>${R.asis.presente || 0}</strong> presente · <strong>${R.asis.tarde || 0}</strong> tarde · <strong>${R.asis.excusa || 0}</strong> con excusa · <strong>${R.asis.ausente || 0}</strong> ausente. Asistencia: <strong>${pct((R.asis.presente || 0) + (R.asis.tarde || 0), R.asis.dias)}</strong>.` : 'Sin registros de asistencia.'}</p>

  ${titulo('2. Guías de aprendizaje')}
  ${R.guias.length ? `<table class="w-full text-[11px] border-collapse"><thead><tr class="bg-slate-100 text-left"><th class="p-1.5">Guía</th><th class="p-1.5 text-center">Práctica</th><th class="p-1.5 text-center">Repaso</th></tr></thead><tbody>
    ${R.guias.map(g => `<tr class="border-b border-slate-100"><td class="p-1.5">${g.icon} ${esc(g.num)} · ${esc(g.titulo)}</td><td class="p-1.5 text-center">${si(g.practica)}</td><td class="p-1.5 text-center">${si(g.repaso)}</td></tr>`).join('')}
  </tbody></table><p class="text-[11px] text-slate-500 mt-1">Trabajadas completas (práctica y repaso): <strong>${R.guias.filter(g => g.practica && g.repaso).length} de ${R.guias.length}</strong>.</p>` : '<p class="text-[12px]">La ficha aún no tiene guías habilitadas.</p>'}

  ${titulo('3. Órdenes de práctica en el CEDI 3D')}
  <div class="grid grid-cols-4 gap-2 text-center text-[11px]">
    ${[['Órdenes', R.ord.total], ['A tiempo', R.ord.aTiempo], ['Vencidas', R.ord.vencidas], ['Pendientes', R.ord.pendientes]].map(([k, v]) => `<div class="border rounded-lg p-1.5"><div class="text-lg font-extrabold">${v}</div>${k}</div>`).join('')}
  </div>
  <ul class="text-[11px] mt-2 space-y-0.5 list-disc pl-5">
    <li>Errores en la terminal WMS: <strong>${R.ord.errores}</strong></li>
    <li>Vehículo adecuado para la carga: <strong>${R.ord.vehN ? `${R.ord.vehOk} de ${R.ord.vehN}` : '—'}</strong></li>
    <li>Documentos correctos al primer intento: <strong>${R.ord.docsN ? `${R.ord.docs1} de ${R.ord.docsN}` : '—'}</strong></li>
    <li>Comparendos en ruta: <strong>${R.ord.multas}</strong></li>
    <li>Uso de equipos de manutención adecuado a la tarea: <strong>${R.ord.eqN ? `${R.ord.eqOk} de ${R.ord.eqN} tareas (${pct(R.ord.eqOk, R.ord.eqN)})` : '—'}</strong></li>
  </ul>
  ${R.ordenes.length ? `<table class="w-full text-[10.5px] border-collapse mt-2"><thead><tr class="bg-slate-100 text-left"><th class="p-1">Orden</th><th class="p-1">Tipo</th><th class="p-1">Cliente / proveedor</th><th class="p-1">Fecha</th><th class="p-1">Estado</th><th class="p-1">Errores</th></tr></thead><tbody>
    ${R.ordenes.slice(0, 25).map(o => `<tr class="border-b border-slate-100"><td class="p-1 font-mono">${esc(o.code || '')}</td><td class="p-1">${TIPO[o.type] || esc(o.type || '')}</td><td class="p-1">${esc(o.partner || '—')}</td><td class="p-1">${fechaCO(o.createdAt)}</td><td class="p-1">${ESTADO[o.status] || esc(o.status || '')}</td><td class="p-1 text-center">${o.practica ? (o.practica.err || 0) : '—'}</td></tr>`).join('')}
  </tbody></table>${R.ordenes.length > 25 ? `<p class="text-[10px] text-slate-500">Se muestran las 25 más recientes de ${R.ordenes.length}.</p>` : ''}` : ''}

  ${titulo('4. Bodega 3D e interventoría')}
  <p class="text-[12px]">${R.wh ? `Diseño con <strong>${(R.wh.items || []).length}</strong> elementos y <strong>${(R.wh.catalog || []).length}</strong> referencias en el catálogo.` : 'Sin bodega registrada.'}</p>
  ${R.wh && R.wh.teacherObs ? `<p class="text-[11px] mt-1 p-2 bg-slate-50 border rounded"><strong>Retroalimentación sobre la bodega:</strong> ${esc(R.wh.teacherObs)}</p>` : ''}
  <p class="text-[12px] mt-1">Hallazgos de interventoría: <strong>${R.hall.length}</strong> · cerrados <strong>${R.hall.filter(h => h.estado === 'cerrado').length}</strong> · corregidos por verificar <strong>${R.hall.filter(h => h.estado === 'corregido').length}</strong> · abiertos <strong>${R.hall.filter(h => h.estado === 'abierto').length}</strong>.</p>
  ${R.hall.length ? `<ul class="text-[10.5px] mt-1 space-y-0.5 list-disc pl-5">${R.hall.slice(0, 12).map(h => `<li>#${h.num || ''} ${esc(INTV_TIPOS[h.tipo] || h.tipo)} (${esc((INTV_GRAV[h.gravedad] || {}).t || h.gravedad)}) — ${esc(String(h.texto || '').slice(0, 140))} · <em>${esc((INTV_EST[h.estado] || {}).t || h.estado)}</em></li>`).join('')}</ul>` : ''}

  ${titulo('5. Observaciones y juicio evaluativo')}
  <div class="border rounded-lg h-28"></div>
  <div class="grid grid-cols-2 gap-10 mt-12 text-[11px] text-center">
    <div class="border-t border-slate-500 pt-1">Firma del instructor<br><span class="text-slate-500">${esc(R.inst ? R.inst.name : '')}</span></div>
    <div class="border-t border-slate-500 pt-1">Firma del aprendiz<br><span class="text-slate-500">${esc(R.st.name || '')}</span></div>
  </div>
  <p class="text-[9px] text-slate-400 mt-6">Documento con datos personales tratados según la Ley 1581 de 2012. Úsalo solo con fines de formación.</p>`;
}

async function abrirReporteAprendiz(studentId) {
  const me = Session.currentUser; if (!me) return;
  if (studentId === '__yo__') studentId = me.id;
  const st = studentId === me.id ? me : DB.users.find(u => u.id === studentId);
  if (!st) return showToast('No se encontró el aprendiz.', 'error');
  const modal = $id('modal-reporte'), hoja = $id('reporte-hoja');
  hoja.innerHTML = '<p class="text-center text-slate-500 py-10">Preparando el reporte…</p>';
  modal.classList.remove('hidden');
  let ordenes = [];
  try { ordenes = await ordenesDelAprendiz(st.id); }
  catch (e) { console.warn('reporte órdenes', e); showToast('No se pudieron traer las órdenes; el reporte sale sin ellas.', 'warn'); }
  hoja.innerHTML = htmlReporte(datosReporte(st, ordenes));
  hoja.dataset.nombre = String(st.name || 'aprendiz');
}
$on('btn-reporte-imprimir', 'click', () => {
  // El nombre del archivo PDF sale del título del documento
  const t = document.title; document.title = `Reporte CEDI - ${$id('reporte-hoja').dataset.nombre || ''}`;
  document.body.classList.add('imprimiendo-reporte');
  window.print();
  setTimeout(() => { document.body.classList.remove('imprimiendo-reporte'); document.title = t; }, 500);
});
$on('btn-reporte-cerrar', 'click', () => $id('modal-reporte').classList.add('hidden'));
window.CEDI.abrirReporteAprendiz = abrirReporteAprendiz;
