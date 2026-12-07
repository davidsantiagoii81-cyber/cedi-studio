'use strict';
// =========================================================================
// REGISTRO DE LA PRÁCTICA: al cerrar una orden se guarda un resumen pequeño
// (ord.practica, validado en las reglas) que el instructor y el aprendiz ven en detalle.
// Sin notas: son datos para dar retroalimentación.
// =========================================================================
function construirPractica(ord, aTiempo) {
  const p = { t: !!aTiempo, err: S3D.wmsErrors | 0 };
  if (S3D.wmsVehicle) { p.veh = S3D.wmsVehicle; p.vehOk = evaluateVehicle(ord, S3D.wmsVehicle).penalty === 0; }
  const c = S3D.cargueLog;
  if (c) Object.assign(p, { est: c.total | 0, carg: c.placed | 0, lifo: !!c.lifo, huecos: c.huecos | 0, lr: !!c.lrOk, cg: !!c.cgOk, amarre: !!(c.amarre && c.amarre.ok) });
  const d = S3D.docsLog;
  if (d) Object.assign(p, { docs1: d.ok1 | 0, docs: d.okFin | 0, docsInt: d.intentos | 0 });
  const r = S3D.rutaLog;
  if (r) {
    const cnt = cod => r.infracciones.filter(x => x.cod === cod).length;
    Object.assign(p, {
      ent: r.entregadas.length, par: r.plan.length, c29: cnt('C.29'), d04: cnt('D.04'), c06: cnt('C.06'), c14: cnt('C.14'),
      choq: r.choques | 0, reac: r.reacomodos | 0, cuad: r.resumen ? r.resumen.plan : 0, opt: r.resumen ? r.resumen.opt : 0,
      km: Math.round(r.km * 100) / 100, gal: Math.round(r.gal * 1000) / 1000, costo: Math.round(r.costo), corr: r.corrida | 0, dev: r.dev | 0, rem: r.difRem | 0
    });
    if (r.nov) { p.nov = r.nov.tipo; p.novOk = r.nov.ok === true; }
    if (r.frio && r.frio.activo) { p.tmax = Math.round(r.frio.max * 10) / 10; p.frio = !r.frio.roto; }
  }
  const n = S3D.normaLog;
  if (n) { p.placa = String(n.placa || '').slice(0, 8); p.normaP = n.avisos.length; }
  if (S3D.salida) { p.dia = S3D.salida.dia; p.hora = S3D.salida.hora; }
  if (Array.isArray(S3D.eqLog) && S3D.eqLog.length) { p.eqN = S3D.eqLog.length; p.eqOk = S3D.eqLog.filter(x => x.nivel === 'ok').length; }
  if (typeof procParaGuardar === 'function') { const pr = procParaGuardar(); if (Object.keys(pr).length) p.proc = pr; }
  return p;
}

// ----------------------------------------------------------------- insignias y detalle
const COMPARENDOS = { c29: ['C.29', 'Exceso de velocidad'], d04: ['D.04', 'Semáforo en rojo'], c06: ['C.06', 'Sin cinturón'], c14: ['C.14', 'Horario o sitio restringido'] };
function practicaBadges(o) {
  const p = o.practica; if (!p) return '';
  const b = (ok, txt, title) => `<span title="${esc(title)}" class="px-1.5 py-0.5 rounded text-[9px] font-bold ${ok ? 'bg-[#e7f7e1] text-[#144d14]' : 'bg-red-100 text-red-800'}">${txt}</span>`;
  const multas = ['c29', 'd04', 'c06', 'c14'].reduce((a, k) => a + (p[k] || 0), 0);
  return `<div class="flex flex-wrap gap-1 mt-1">
    ${'lifo' in p ? b(p.lifo && !p.huecos, p.lifo ? '📦 LIFO' : '📦 LIFO ✘', 'Cargue') : ''}
    ${'docs' in p ? b(p.docs1 === 4, `🧾 ${p.docs1}/4`, 'Documentos correctos al primer intento') : ''}
    ${'ent' in p ? b(!multas, `🚓 ${multas}`, 'Comparendos') : ''}
    ${'choq' in p ? b(!p.choq, `💥 ${p.choq}`, 'Choques') : ''}
    ${'frio' in p ? b(p.frio, `🌡️ ${p.tmax}°`, 'Temperatura máxima del furgón') : ''}
    ${'nov' in p ? b(p.novOk || p.nov === 'cerrada', '⚠️ novedad', 'Manejo de la novedad') : ''}
  </div><button data-act="verPractica" data-a1="${esc(o.id)}" class="mt-1 text-[10px] font-bold text-sky-700 hover:underline">📊 Ver práctica</button>`;
}
// Procesos de las guías practicados en el CEDI 3D (ord.practica.proc)
function cardsProcesos(q, li, card) {
  const has = k => k in q, b = (k, t, f) => has(k) ? [li(!!q[k], q[k] ? t : f)] : [];
  const n = (k, ok, t) => has(k) ? [li(ok, t)] : [];
  return [
    card('📥 Recibo y almacenamiento (guías 02, 05, 09, 10)', [...b('cita', 'Cita de recibo bien manejada', 'Cita de recibo mal manejada'),
      ...b('docRec', 'Cotejo OC / remisión / factura', 'Cotejo documental con errores'),
      ...n('conteo', q.conteo === q.conteoN, `Conteo físico: ${q.conteo}/${q.conteoN} estibas bien contadas`), ...b('inspDec', 'Decisión de recibo correcta', 'Decisión de recibo equivocada'),
      ...b('cuarentena', 'Cuarentena y rótulo rojo', 'Cuarentena mal aplicada'), ...b('estiba', 'Tipo de estiba y capacidad', 'Estiba o capacidad mal elegida'),
      ...b('ubic', 'Ubicación por ABC, nivel y segregación', 'Ubicación mal elegida'), ...b('capac', 'Capacidad de la ubicación bien calculada', 'Capacidad mal calculada'),
      ...b('kardex', 'Kárdex promedio ponderado', 'Kárdex mal calculado'), ...b('ciclico', 'Conteo cíclico y exactitud', 'Conteo cíclico mal registrado')]),
    card('🧺 Alistamiento y empaque (guías 00, 04, 06, 07)', [...b('tipoCarga', 'Tipo de carga identificado', 'Tipo de carga mal identificado'),
      ...b('metodo', 'Método de picking adecuado', 'Método de picking inadecuado'), ...b('tecno', 'Tecnología de picking adecuada', 'Tecnología de picking inadecuada'),
      ...n('pickErr', !q.pickErr, `${q.pickErr || 0} error(es) en ${q.lineas || 0} línea(s) de picking`), ...b('fefo', 'Rotación FEFO / FIFO', 'No respetó FEFO / FIFO'),
      ...n('lph', null, `Productividad: ${q.lph} líneas por hora`), ...b('empaques', 'Niveles de empaque', 'Niveles de empaque equivocados'),
      ...b('pallet', 'Pallet armado (tendidos, peso y altura)', 'Pallet mal armado'), ...b('rotulo', 'Rotulado ISO 780 y protección', 'Rótulos o protección incompletos'),
      ...b('consol', 'Consolidación por destino', 'Consolidación equivocada'), ...b('contenedor', 'Contenedor adecuado', 'Contenedor inadecuado')]),
    card('🚚 Despacho físico (guías 01, 07, 08)', [...b('cubOk', 'Cubicaje: peso, volumen y limitante', 'Cubicaje con errores'),
      ...n('verifN', !!q.verifOk, q.verifOk ? 'Verificación: detectó la diferencia' : 'Verificación: no detectó la diferencia'),
      ...n('cargFis', q.cargFisLifo !== false, `Cargó ${q.cargFis} estiba(s) en el camión${q.cargFisLifo === false ? ' fuera de orden LIFO' : ' en orden LIFO'}`),
      ...n('manualKg', !q.manualKg, `${q.manualKg} kg levantados a mano sin equipo`), ...n('correas', q.correas > 0, `${q.correas} correa(s) de amarre`),
      ...b('precinto', 'Precinto registrado', 'Precinto mal registrado'), ...b('precRoto', 'Sabe qué hacer con un precinto roto', 'No sabe qué hacer con un precinto roto'),
      ...b('llamada', 'Llamada al cliente con el protocolo', 'Llamada sin el protocolo')]),
    card('🏭 Operación del CEDI (guías 02, 03, 09)', [...n('preopEqN', q.preopEqOk === q.preopEqN, `Preoperacional de equipos: ${q.preopEqOk || 0}/${q.preopEqN} bien decididos`),
      ...b('formT', 'Formato de control de temperatura', 'Formato de temperatura con errores'), ...b('frioEv', 'Evento de frío bien manejado', 'Evento de frío mal manejado'),
      ...b('frioMant', 'Mantenimiento del cuarto frío', 'Mantenimiento del cuarto frío equivocado'), ...n('frioPausa', false, `${q.frioPausa} vez/veces superó el tiempo de exposición al frío`),
      ...n('bpa', q.bpa === q.bpaN, `Auditoría BPA: ${q.bpa}/${q.bpaN} hallazgos bien resueltos`)]),
    card('📊 Cierre (guías 00, 01, 09, 10)', [...b('devOk', 'Devolución: causal y disposición final', 'Devolución mal clasificada'), ...b('devDoc', 'Documentos de la devolución', 'Devolución sin documentar'),
      ...b('pqrs', 'PQRS con protocolo y plazo legal', 'PQRS sin protocolo o plazo'), ...b('costoTot', 'Costo logístico total', 'Costo logístico mal calculado'),
      ...b('kpiPlan', 'Plan de mejora enfocado en la causa', 'Plan de mejora sin foco'), ...n('kpiRojos', !q.kpiRojos, `${q.kpiRojos || 0} indicador(es) por debajo de la meta`)])
  ];
}
function openPracticaModal(id) {
  const o = DB.orders.find(x => x.id === id) || OrderHist.items.find(x => x.id === id); if (!o || !o.practica) return;
  const p = o.practica, st = DB.users.find(u => u.id === o.studentId);
  const veh = VEHICLES.find(v => v.id === p.veh);
  const li = (ok, txt) => `<li class="flex gap-1.5 ${ok === null ? 'text-slate-600' : ok ? 'text-[#144d14]' : 'text-red-700'}"><span>${ok === null ? '•' : ok ? '✔' : '✘'}</span><span>${txt}</span></li>`;
  const card = (t, items) => items.length ? `<div class="rounded-xl border p-3"><div class="font-extrabold text-slate-800 mb-1">${t}</div><ul class="space-y-0.5 text-[11px]">${items.join('')}</ul></div>` : '';
  const secs = [
    card('⏱️ Ejecución', [li(p.t, p.t ? 'Terminó a tiempo' : 'Terminó fuera del tiempo límite'), li(!p.err, `${p.err || 0} escaneo(s) fuera de lugar`),
      ...('eqN' in p ? [li(p.eqOk === p.eqN, `Equipo adecuado en ${p.eqOk}/${p.eqN} tareas`)] : [])]),
    card('🚚 Vehículo y normativa', [...(veh ? [li(p.vehOk, `${esc(veh.name)}${p.vehOk ? '' : ' (no era el adecuado)'}`)] : []),
      ...('placa' in p ? [li(!p.normaP, `Placa ${esc(p.placa || '—')} · ${p.normaP ? p.normaP + ' pendiente(s) de normativa' : 'al día'}`)] : []),
      ...('dia' in p ? [li(!p.c14, `Salida el ${esc(p.dia)} a las ${fmtHora(p.hora)}${p.c14 ? ' en horario restringido' : ''}`)] : [])]),
    card('📦 Cargue', 'lifo' in p ? [li(p.carg === p.est, `${p.carg}/${p.est} estibas cargadas`), li(p.lifo, p.lifo ? 'Respetó LIFO' : 'LIFO roto'), li(!p.huecos, p.huecos ? `${p.huecos} hueco(s)` : 'Sin huecos'),
      li(p.lr, 'Balance izquierda/derecha'), li(p.cg, 'Centro de gravedad'), li(p.amarre, p.amarre ? 'Carga asegurada' : 'Carga sin asegurar')] : []),
    card('🧾 Documentos', 'docs' in p ? [li(p.docs1 === 4, `${p.docs1}/4 correctos al primer intento`), li(p.docs === 4, p.docs === 4 ? `Corregidos en ${p.docsInt} revisión(es)` : `Salió con ${4 - p.docs} documento(s) con errores`),
      ...(p.rem ? [li(false, `${p.rem} remisión(es) no coincidían con lo entregado`)] : [])] : []),
    card('🗺️ Ruta', 'ent' in p ? [li(p.ent === p.par, `${p.ent}/${p.par} entregas`), li(p.cuad <= p.opt, `Plan de ${p.cuad} cuadras (la más corta: ${p.opt})`),
      li(!p.choq, `${p.choq} choque(s)`), li(!p.reac, `${p.reac} estiba(s) reacomodadas por LIFO`), li(!p.corr, p.corr ? `La carga se corrió ${p.corr} vez/veces` : 'La carga no se corrió'),
      li(null, `${p.km} km equivalentes · ${p.gal} gal · ${fmtCOP(p.costo || 0)} de ACPM`)] : []),
    card('🚓 Comparendos (referencia)', 'ent' in p ? Object.entries(COMPARENDOS).map(([k, [cod, t]]) => li(!p[k], `${cod} ${t}: ${p[k] || 0}`)) : []),
    card('⚠️ Novedad y logística inversa', 'nov' in p ? [li(p.novOk || p.nov === 'cerrada', { averia: 'Estiba averiada', ausente: 'Cliente ausente', cerrada: 'Vía cerrada por obra' }[p.nov] + (p.nov === 'cerrada' ? ': encontró otra ruta' : p.novOk ? ': bien manejada' : ': mal manejada')),
      li(null, `${p.dev || 0} estiba(s) devueltas al CEDI`)] : []),
    card('🌡️ Cadena de frío', 'frio' in p ? [li(p.frio, `Máxima del furgón: ${p.tmax} °C (límite 8 °C)`)] : []),
    ...cardsProcesos(p.proc || {}, li, card)
  ];
  $id('practica-title').textContent = `📊 ${o.code} · ${st ? st.name : ''} · ${ORDER_TYPE_ES[o.type] || o.type}`;
  $id('practica-body').innerHTML = secs.join('') + `<div class="sm:col-span-2 text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2"><strong>Retroalimentación:</strong> ${esc(o.feedback || '')}</div>`;
  $id('modal-practica').classList.remove('hidden');
}
$on('btn-practica-close', 'click', () => $id('modal-practica').classList.add('hidden'));
window.CEDI.verPractica = openPracticaModal;

// ----------------------------------------------------------------- resumen del grupo (tablero del instructor)
function renderDespachosGrupo() {
  const box = $id('dash-despachos'); if (!box) return;
  const ids = new Set(getVisibleStudents().map(s => s.id));
  const all = [...new Map([...OrderHist.items, ...DB.orders].map(o => [o.id, o])).values()].filter(o => ids.has(o.studentId) && o.practica && 'ent' in o.practica);
  if (!all.length) {
    box.innerHTML = `<p class="text-xs text-slate-500">Aún no hay despachos con ruta en las órdenes cargadas.${OrderHist.loaded ? '' : ' <button data-act="loadOrderHistory" class="font-bold text-[#39a900] hover:underline">Cargar historial</button>'}</p>`;
    return;
  }
  const n = all.length, pct = f => Math.round(all.filter(f).length / n * 100) + ' %';
  const mult = Object.fromEntries(Object.keys(COMPARENDOS).map(k => [k, all.reduce((a, o) => a + (o.practica[k] || 0), 0)]));
  const top = Object.entries(mult).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 0);
  const porAprendiz = {};
  all.forEach(o => { const p = o.practica, m = Object.keys(COMPARENDOS).reduce((a, k) => a + (p[k] || 0), 0); const r = porAprendiz[o.studentId] || (porAprendiz[o.studentId] = { n: 0, m: 0, ch: 0, lifo: 0 }); r.n++; r.m += m; r.ch += p.choq || 0; r.lifo += p.lifo ? 0 : 1; });
  const refuerzo = Object.entries(porAprendiz).map(([id, r]) => ({ id, r, score: r.m + r.ch * 2 + r.lifo * 2 })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  const kpi = (t, v) => `<div class="rounded-xl bg-slate-50 border p-3"><div class="text-[10px] font-bold uppercase text-slate-500">${t}</div><div class="text-xl font-extrabold text-slate-900">${v}</div></div>`;
  box.innerHTML = `<div class="grid grid-cols-2 lg:grid-cols-4 gap-2">${kpi('Despachos con ruta', n)}${kpi('Cargue LIFO correcto', pct(o => o.practica.lifo && !o.practica.huecos))}${kpi('Documentos 4/4 al primer intento', pct(o => o.practica.docs1 === 4))}${kpi('Sin comparendos', pct(o => !Object.keys(COMPARENDOS).some(k => o.practica[k])))}</div>
    <div class="grid md:grid-cols-2 gap-3 mt-3 text-xs">
      <div><div class="font-bold text-slate-700 mb-1">🚓 Comparendos más frecuentes</div>${top.length ? top.map(([k, v]) => `<div class="flex justify-between"><span>${COMPARENDOS[k][0]} ${COMPARENDOS[k][1]}</span><strong>${v}</strong></div>`).join('') : '<span class="text-[#144d14]">Ninguno ✔</span>'}</div>
      <div><div class="font-bold text-slate-700 mb-1">🎯 Para reforzar</div>${refuerzo.length ? refuerzo.map(x => { const st = DB.users.find(u => u.id === x.id); return `<div class="flex justify-between"><span>${esc(st ? st.name : x.id)}</span><span class="text-slate-500">${x.r.m} comparendo(s) · ${x.r.ch} choque(s) · ${x.r.lifo} cargue(s) sin LIFO</span></div>`; }).join('') : '<span class="text-[#144d14]">Todo el grupo va bien ✔</span>'}</div>
    </div>
    <p class="text-[10px] text-slate-400 mt-2">Calculado con las ${n} órdenes cargadas en esta sesión.${OrderHist.done ? '' : ' <button data-act="loadOrderHistory" data-a1="true" class="font-bold text-[#39a900] hover:underline">Cargar más historial</button>'}</p>`;
}
