'use strict';
// =========================================================================
// COMPUTADOR DE LA BODEGA (WMS de escritorio)
// Al acercarse a un puesto con computador (mesa de control de calidad, estación de packing
// o la estación de auditoría del mezanine) el aprendiz abre el sistema y consulta:
//   · Inventario por ubicación y por producto (lo que hay físicamente en racks y estibas)
//   · Kárdex por producto (promedio ponderado: entradas, salidas y saldo)
//   · Registro de entradas y de salidas (documento, fecha, tercero, producto, cantidad, quién)
//   · Mis prácticas: las órdenes que ya cerró, con su retroalimentación
// Los movimientos se guardan en la bodega (wh.movs), así los ve todo el grupo.
// =========================================================================
const MAX_MOVS = 300;
const PC = { tab: 'inv', sku: null, near: null };

// ------------------------------------------------------------------ dónde hay computadores
function puestosPC() {
  const out = [];
  (S3D.items || []).forEach(it => {
    if (it.role === 'qc_table' || it.role === 'packing_table') {
      const p = localToWorld(it, -it.w / 4, -it.d / 4);
      out.push({ x: p.x, z: p.z, alto: false, label: it.label || (it.role === 'qc_table' ? 'Mesa de control de calidad' : 'Estación de packing') });
    }
  });
  (S3D.mezzanines || []).forEach(m => { const p = localToWorld(m, 0.8, 0); out.push({ x: p.x, z: p.z, alto: true, label: 'Estación de auditoría (mezanine)' }); });
  return out;
}
function pcCercano() {
  if (!S3D.playerPos || S3D.city) return null;
  const P = S3D.playerPos;
  return puestosPC().find(p => (p.alto ? P.y > 2.5 : P.y < 1) && Math.hypot(p.x - P.x, p.z - P.z) <= 2.3) || null;
}

// ------------------------------------------------------------------ datos
const pcBodega = () => ensureWarehouse(Session.activeWarehouseOwnerId);
const pcCatalogo = () => pcBodega().catalog || [];
const pcNombre = sku => {
  const p = pcCatalogo().find(x => x.sku === sku); if (p) return p.name;
  const m = (pcBodega().movs || []).find(x => x.sku === sku && x.n); return m ? m.n : sku;
};
const pcUnCaja = sku => fichaProducto(sku, pcNombre(sku)).unCaja || 1;
const pcCosto = sku => precioRef({ sku });

function inventarioPC() {
  const items = Session.activeWarehouseOwnerId && !$id('view-3d').classList.contains('hidden') ? S3D.items : (pcBodega().items || []);
  const porUbic = [], porSku = {};
  let cap = 0, ocup = 0;
  items.forEach(it => {
    if (!['pallet', 'rack', 'picking_rack'].includes(it.role)) return;
    const c = it.role === 'pallet' ? 12 : Math.max(1, it.pallets || 12) * 12; cap += c;
    getCargoLines(it).forEach(l => {
      ocup += l.qty;
      porUbic.push({ ubic: it.label || it.role, sku: l.sku, cajas: l.qty });
      const r = porSku[l.sku] || (porSku[l.sku] = { sku: l.sku, cajas: 0, ubic: [] });
      const un = unidadesDe(it, l.sku);
      r.cajas += l.qty; r.un = (r.un || 0) + (un != null ? un : l.qty * pcUnCaja(l.sku)); r.ubic.push(it.label || it.role);
    });
  });
  // Productos del catálogo y los que ya tuvieron movimientos aparecen aunque estén en cero
  [...pcCatalogo().map(p => p.sku), ...(pcBodega().movs || []).map(m => m.sku)].forEach(sku => { if (sku && !porSku[sku]) porSku[sku] = { sku, cajas: 0, ubic: [] }; });
  Object.values(porSku).forEach(r => { if (r.un == null) r.un = 0; });
  return { porUbic, porSku: Object.values(porSku).sort((a, b) => a.sku.localeCompare(b.sku)), cap, ocup };
}

// Movimientos: los guardados en la bodega (de todo el grupo) + las órdenes propias cerradas antes de existir el registro
function movimientosPC() {
  const movs = (pcBodega().movs || []).slice();
  const ya = new Set(movs.map(m => m.doc + '|' + m.sku + '|' + m.k));
  const mias = [...new Map([...OrderHist.items, ...DB.orders].map(o => [o.id, o])).values()]
    .filter(o => o.studentId === Session.activeWarehouseOwnerId && o.status === 'completada');
  mias.forEach(o => movsDeOrden(o, o.closedAt || o.deadlineAt || o.createdAt, '').forEach(m => { if (!ya.has(m.doc + '|' + m.sku + '|' + m.k)) movs.push(m); }));
  return movs.sort((a, b) => a.t - b.t);
}
function movsDeOrden(ord, t, por) {
  const lineas = Array.isArray(ord.items) && ord.items.length ? ord.items : [{ skuCode: ord.skuCode, skuName: ord.skuName, qty: ord.skuQty }];
  const tipos = ord.type === 'inbound' ? ['E'] : ord.type === 'outbound' ? ['S'] : ['E', 'S'];
  const out = [];
  tipos.forEach((k, i) => lineas.forEach(l => out.push({ t: (t || Date.now()) + i, k, doc: String(ord.code || ord.id).slice(0, 30), sku: String(l.skuCode || '').slice(0, 40), n: String(l.skuName || '').slice(0, 80),
    q: Number(l.qty) || 0, ter: String(ord.partner || '').slice(0, 60), por: String(por || '').slice(0, 60) })));
  return out;
}
// Inventario físico: el recibo ubica las cajas en el rack del put-away (o donde haya espacio) y el despacho
// las saca de las ubicaciones que tienen ese producto (primero picking). Devuelve las ubicaciones usadas.
const capCajas = it => it.role === 'pallet' ? 12 : Math.max(1, it.pallets || 12) * 12;
// Líneas de una ubicación conservando las unidades exactas (un). Sin "un", se asume la caja llena.
function lineasDe(it) {
  const c = it.cargo, raw = !c ? [] : Array.isArray(c.lines) ? c.lines : (c.sku && Number(c.qty) > 0 ? [{ sku: c.sku, qty: Number(c.qty) }] : []);
  const ls = raw.filter(l => l && l.sku && Number(l.qty) > 0).map(l => ({ sku: l.sku, qty: Number(l.qty), un: Number(l.un) > 0 ? Number(l.un) : Number(l.qty) * pcUnCaja(l.sku) }));
  it.cargo = { lines: ls }; return ls;
}
const unidadesDe = (it, sku) => { const c = it.cargo, raw = c && Array.isArray(c.lines) ? c.lines : []; const l = raw.find(x => x && x.sku === sku && Number(x.un) > 0); return l ? Number(l.un) : null; };
function aplicarInventario(wh, m, rackLabel) {
  const items = wh.items || (wh.items = []), usadas = [];
  const alm = items.filter(it => ['rack', 'picking_rack', 'pallet'].includes(it.role));
  if (m.k === 'E') {
    const orden = [...alm.filter(it => it.label === rackLabel), ...alm.filter(it => it.label !== rackLabel && it.role === 'rack'), ...alm.filter(it => it.label !== rackLabel && it.role !== 'rack')];
    const uc = pcUnCaja(m.sku); let faltaUn = m.q;
    for (const it of orden) {
      if (faltaUn <= 0) break;
      const ls = lineasDe(it), l0 = ls.find(x => x.sku === m.sku), libre = capCajas(it) - ls.reduce((a, l) => a + l.qty, 0);
      // Cabe lo que complete la caja abierta de este producto más las cajas libres
      const hueco = (l0 ? l0.qty * uc - l0.un : 0) + Math.max(0, libre) * uc; if (hueco <= 0) continue;
      const n = Math.min(hueco, faltaUn), l = l0 || (ls.push({ sku: m.sku, qty: 0, un: 0 }), ls[ls.length - 1]);
      l.un += n; l.qty = Math.ceil(l.un / uc); faltaUn -= n; usadas.push(it.label || it.role);
    }
    return { usadas, pendiente: Math.ceil(faltaUn / uc) };
  }
  const orden = [...alm.filter(it => it.role === 'picking_rack'), ...alm.filter(it => it.role !== 'picking_rack')];
  const uc = pcUnCaja(m.sku); let faltaUn = m.q;
  for (const it of orden) {
    if (faltaUn <= 0) break;
    const ls = lineasDe(it), l = ls.find(x => x.sku === m.sku); if (!l) continue;
    const n = Math.min(l.un, faltaUn); l.un -= n; l.qty = Math.ceil(l.un / uc); faltaUn -= n; usadas.push(it.label || it.role);
    if (l.un <= 0) it.cargo.lines = ls.filter(x => x !== l);
  }
  return { usadas, pendiente: Math.ceil(faltaUn / uc) };
}
// Al cerrar una orden en la simulación: se mueve el inventario y se registra el movimiento (lo llama finishWMSOrder)
async function registrarMovimientosOrden(ord) {
  try {
    const wh = pcBodega(), yo = Session.currentUser;
    const nuevos = movsDeOrden(ord, Date.now(), yo ? yo.name : '');
    const rack = ((S3D.wmsSteps || []).find(st => st.tarea === 'rack' || /Put-away|Almacenamiento/.test(st.title || '')) || {}).target;
    const sinEspacio = [], sinStock = [];
    nuevos.forEach(m => {
      const r = aplicarInventario(wh, m, rack && rack.label);
      m.u = r.usadas.join(', ').slice(0, 80);
      if (r.pendiente > 0) (m.k === 'E' ? sinEspacio : sinStock).push(`${m.sku} (${r.pendiente} caja(s))`);
    });
    if (sinEspacio.length) showToast(`📦 No hubo espacio en racks para ${sinEspacio.join(', ')}: amplía el almacenamiento en el diseño.`, 'warn');
    if (sinStock.length) showToast(`📦 Faltó existencia en el inventario físico para ${sinStock.join(', ')}: revisa el kárdex.`, 'warn');
    wh.movs = [...(wh.movs || []), ...nuevos].slice(-MAX_MOVS);
    await saveDocCloud('lms_warehouses', wh.id, wh);
  } catch (e) { console.warn('movimientos', e); }
}

// Kárdex de un producto: promedio ponderado. El saldo inicial se calcula para que el saldo final
// coincida con el inventario físico; si eso daría negativo, se muestra la diferencia (exactitud del inventario).
function kardexPC(sku, movs, inv) {
  const ms = movs.filter(m => m.sku === sku), fisico = (inv.porSku.find(r => r.sku === sku) || { un: 0 }).un;
  const E = ms.filter(m => m.k === 'E').reduce((a, m) => a + m.q, 0), S = ms.filter(m => m.k === 'S').reduce((a, m) => a + m.q, 0);
  const ini = Math.max(0, fisico - E + S), cu0 = pcCosto(sku);
  let q = ini, v = ini * cu0;
  const filas = [{ fecha: '—', doc: 'Saldo inicial', det: '', eq: '', ev: '', sq: '', sv: '', q, v, cu: cu0 }];
  ms.forEach(m => {
    if (m.k === 'E') { const cu = cu0 * (0.95 + (seedOf(m.doc + sku) % 11) / 100); q += m.q; v += m.q * cu; filas.push({ fecha: fmtFecha(new Date(m.t)), doc: m.doc, det: 'Entrada' + (m.ter ? ' · ' + m.ter : ''), eq: m.q, ev: m.q * cu, sq: '', sv: '', q, v, cu: q ? v / q : cu }); }
    else { const cu = q ? v / q : cu0, sal = Math.min(m.q, Math.max(q, 0)); q -= m.q; v -= sal * cu; if (q <= 0) v = 0; filas.push({ fecha: fmtFecha(new Date(m.t)), doc: m.doc, det: 'Salida' + (m.ter ? ' · ' + m.ter : ''), eq: '', ev: '', sq: m.q, sv: m.q * cu, q, v, cu: q > 0 ? v / q : cu }); }
  });
  return { filas, fisico, dif: q - fisico };
}

// ------------------------------------------------------------------ interfaz
function asegurarModalPC() {
  if ($id('modal-pc')) return;
  const d = document.createElement('div');
  d.id = 'modal-pc'; d.className = 'hidden fixed inset-0 z-[130] bg-slate-950/70 flex items-center justify-center p-2 sm:p-4';
  d.innerHTML = `<div class="bg-slate-900 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden border-4 border-slate-700">
    <div class="flex items-center justify-between gap-2 px-4 py-2 bg-slate-800 text-white"><div class="min-w-0"><div class="font-extrabold text-sm truncate">💻 <span id="pc-title">WMS</span></div><div id="pc-sub" class="text-[10px] text-slate-400 truncate"></div></div>
      <button id="btn-pc-close" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-bold">Cerrar sesión del equipo</button></div>
    <div id="pc-tabs" class="flex flex-wrap gap-1 px-3 pt-2 bg-slate-900"></div>
    <div id="pc-body" class="flex-1 overflow-auto bg-white m-2 mt-0 rounded-b-xl rounded-tr-xl p-3 text-[12px] text-slate-800"></div></div>`;
  document.body.appendChild(d);
  $on('btn-pc-close', 'click', cerrarPC);
  d.addEventListener('click', e => {
    const t = e.target.closest('[data-pc-tab]'); if (t) { PC.tab = t.dataset.pcTab; renderPC(); return; }
    const k = e.target.closest('[data-pc-sku]'); if (k) { PC.sku = k.dataset.pcSku; PC.tab = 'kardex'; renderPC(); return; }
    const c = e.target.closest('[data-pc-csv]'); if (c) { exportarPC(c.dataset.pcCsv); return; }
    const v = e.target.closest('[data-pc-prac]'); if (v && window.CEDI.verPractica) window.CEDI.verPractica(v.dataset.pcPrac);
  });
  d.addEventListener('change', e => { if (e.target.id === 'pc-sku') { PC.sku = e.target.value; renderPC(); } });
}
function abrirPC(puesto) {
  asegurarModalPC();
  const wh = pcBodega();
  $id('pc-title').textContent = `WMS · ${wh.company && wh.company.name || 'CEDI'}`;
  $id('pc-sub').textContent = `${puesto ? puesto.label + ' · ' : ''}${esBodegaGrupo(wh) ? `Bodega del Grupo ${wh.grupo} · ` : ''}Usuario: ${Session.currentUser ? Session.currentUser.name : ''}`;
  $id('modal-pc').classList.remove('hidden');
  S3D.keys = {}; S3D.playerTarget = null;
  renderPC(); if (typeof sfx !== 'undefined' && sfx.beep) sfx.beep(1200, 0.05, 'square');
}
function cerrarPC() { const m = $id('modal-pc'); if (m) m.classList.add('hidden'); }

const pcTh = t => `<th class="p-1.5 text-left font-bold text-slate-500 bg-slate-50 border-b whitespace-nowrap">${t}</th>`;
const pcTd = (t, cls = '') => `<td class="p-1.5 border-b ${cls}">${t}</td>`;
const pcNum = n => n === '' || n == null ? '' : Math.round(n).toLocaleString('es-CO');
const pcCsvBtn = k => `<button data-pc-csv="${k}" class="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[11px]">⬇️ CSV</button>`;

function renderPC() {
  const tabs = [['inv', '📦 Inventario'], ['kardex', '📒 Kárdex'], ['ent', '📥 Entradas'], ['sal', '📤 Salidas'], ['prac', '🗂️ Mis prácticas']];
  $id('pc-tabs').innerHTML = tabs.map(([k, t]) => `<button data-pc-tab="${k}" class="px-3 py-1.5 rounded-t-lg text-[11px] font-bold ${PC.tab === k ? 'bg-white text-slate-900' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}">${t}</button>`).join('');
  const inv = inventarioPC(), movs = movimientosPC(), body = $id('pc-body');
  if (PC.tab === 'inv') {
    body.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><div class="font-extrabold">Inventario físico por producto</div><div class="flex items-center gap-2 text-[11px] text-slate-600">Ocupación: <strong>${inv.ocup}/${inv.cap} cajas (${inv.cap ? Math.round(inv.ocup / inv.cap * 100) : 0} %)</strong> ${pcCsvBtn('inv')}</div></div>
      <div class="overflow-x-auto"><table class="w-full"><thead><tr>${pcTh('SKU')}${pcTh('Producto')}${pcTh('Cajas')}${pcTh('Un/caja')}${pcTh('Unidades')}${pcTh('Ubicaciones')}${pcTh('')}</tr></thead><tbody>
      ${inv.porSku.map(r => `<tr>${pcTd(esc(r.sku), 'font-mono')}${pcTd(esc(pcNombre(r.sku)))}${pcTd(r.cajas, 'text-right font-bold')}${pcTd(pcUnCaja(r.sku), 'text-right')}${pcTd(pcNum(r.un), 'text-right font-bold')}${pcTd(r.ubic.length ? esc(r.ubic.join(', ')) : '<span class="text-red-600">Sin existencias</span>')}${pcTd(`<button data-pc-sku="${esc(r.sku)}" class="text-sky-700 font-bold hover:underline">Kárdex</button>`)}</tr>`).join('')}</tbody></table></div>
      <div class="font-extrabold mt-4 mb-1">Detalle por ubicación</div>
      <div class="overflow-x-auto"><table class="w-full"><thead><tr>${pcTh('Ubicación')}${pcTh('SKU')}${pcTh('Producto')}${pcTh('Cajas')}</tr></thead><tbody>
      ${inv.porUbic.length ? inv.porUbic.map(r => `<tr>${pcTd(esc(r.ubic), 'font-mono')}${pcTd(esc(r.sku), 'font-mono')}${pcTd(esc(pcNombre(r.sku)))}${pcTd(r.cajas, 'text-right')}</tr>`).join('') : `<tr>${pcTd('No hay mercancía en racks ni estibas.', 'text-slate-500')}</tr>`}</tbody></table></div>`;
  } else if (PC.tab === 'kardex') {
    const skus = [...new Set([...inv.porSku.map(r => r.sku), ...movs.map(m => m.sku)])].filter(Boolean); if (!PC.sku || !skus.includes(PC.sku)) PC.sku = skus[0] || null;
    if (!PC.sku) { body.innerHTML = '<p class="text-slate-500">El catálogo no tiene productos.</p>'; return; }
    const k = kardexPC(PC.sku, movs, inv);
    body.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><label class="font-extrabold">Kárdex de <select id="pc-sku" class="border rounded px-2 py-1 ml-1">${skus.map(s => `<option value="${esc(s)}" ${s === PC.sku ? 'selected' : ''}>${esc(s)} · ${esc(pcNombre(s))}</option>`).join('')}</select></label>
      <div class="flex items-center gap-2 text-[11px] text-slate-600">Método: <strong>promedio ponderado</strong> · unidades ${pcCsvBtn('kardex')}</div></div>
      <div class="overflow-x-auto"><table class="w-full text-[11px]"><thead><tr>${pcTh('Fecha')}${pcTh('Documento')}${pcTh('Detalle')}${pcTh('Entrada cant.')}${pcTh('Entrada $')}${pcTh('Salida cant.')}${pcTh('Salida $')}${pcTh('Saldo cant.')}${pcTh('Costo unit.')}${pcTh('Saldo $')}</tr></thead><tbody>
      ${k.filas.map(f => `<tr>${pcTd(f.fecha)}${pcTd(esc(f.doc), 'font-mono')}${pcTd(esc(f.det))}${pcTd(pcNum(f.eq), 'text-right text-[#144d14]')}${pcTd(f.ev === '' ? '' : fmtCOP2(f.ev), 'text-right')}${pcTd(pcNum(f.sq), 'text-right text-red-700')}${pcTd(f.sv === '' ? '' : fmtCOP2(f.sv), 'text-right')}${pcTd(pcNum(f.q), 'text-right font-bold ' + (f.q < 0 ? 'text-red-700' : ''))}${pcTd(fmtCOP2(f.cu), 'text-right')}${pcTd(fmtCOP2(Math.max(0, f.v)), 'text-right font-bold')}</tr>`).join('')}</tbody></table></div>
      <div class="mt-2 p-2 rounded-lg text-[11px] ${k.dif ? 'bg-amber-50 border border-amber-200 text-amber-900' : 'bg-[#e7f7e1] text-[#144d14]'}">Inventario físico: <strong>${pcNum(k.fisico)} un.</strong> ${k.dif ? `· Saldo del kárdex: <strong>${pcNum(k.fisico + k.dif)} un.</strong> → diferencia de ${pcNum(k.dif)} un. Revisa con un conteo cíclico y ajusta con aprobación.` : '· El kárdex coincide con el inventario físico ✔'}</div>`;
  } else if (PC.tab === 'ent' || PC.tab === 'sal') {
    const k = PC.tab === 'ent' ? 'E' : 'S', ms = movs.filter(m => m.k === k).reverse();
    body.innerHTML = `<div class="flex items-center justify-between gap-2 mb-2"><div class="font-extrabold">${k === 'E' ? 'Registro de entradas (recibos)' : 'Registro de salidas (despachos)'} · ${ms.length}</div>${pcCsvBtn(PC.tab)}</div>
      <div class="overflow-x-auto"><table class="w-full"><thead><tr>${pcTh('Fecha')}${pcTh('Hora')}${pcTh('Documento')}${pcTh(k === 'E' ? 'Proveedor' : 'Cliente')}${pcTh('SKU')}${pcTh('Producto')}${pcTh('Cantidad')}${pcTh('Ubicación')}${pcTh('Registró')}</tr></thead><tbody>
      ${ms.length ? ms.map(m => `<tr>${pcTd(fmtFecha(new Date(m.t)))}${pcTd(new Date(m.t).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }))}${pcTd(esc(m.doc), 'font-mono')}${pcTd(esc(m.ter || '—'))}${pcTd(esc(m.sku), 'font-mono')}${pcTd(esc(pcNombre(m.sku)))}${pcTd(pcNum(m.q), 'text-right font-bold')}${pcTd(esc(m.u || '—'), 'font-mono text-[11px]')}${pcTd(esc(m.por || '—'))}</tr>`).join('') : `<tr>${pcTd(k === 'E' ? 'Aún no hay recibos registrados: completa una orden de llegada de mercancía.' : 'Aún no hay despachos registrados: completa una orden de despacho.', 'text-slate-500')}</tr>`}</tbody></table></div>`;
  } else {
    const ords = [...new Map([...OrderHist.items, ...DB.orders].map(o => [o.id, o])).values()].filter(o => o.studentId === Session.activeWarehouseOwnerId && o.status !== 'pendiente').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    body.innerHTML = `<div class="font-extrabold mb-2">Órdenes que ya cerraste · ${ords.length}</div>
      ${ords.length ? ords.map(o => `<div class="border rounded-xl p-2.5 mb-2"><div class="flex flex-wrap justify-between gap-2"><span class="font-mono font-extrabold">${esc(o.code || o.id)}</span><span class="text-[11px] ${o.status === 'completada' ? 'text-[#144d14]' : 'text-red-700'} font-bold">${esc((typeof ORDER_STATUS_ES !== 'undefined' && ORDER_STATUS_ES[o.status]) || o.status)}</span></div>
        <div class="text-[11px] text-slate-600">${esc((typeof ORDER_TYPE_ES !== 'undefined' && ORDER_TYPE_ES[o.type]) || o.type)} · ${esc(o.partner || '')} · ${o.createdAt ? fmtFecha(new Date(o.createdAt)) : ''}${o.vehicle ? ' · ' + esc(o.vehicle) : ''}</div>
        <div class="text-[11px] mt-1">${esc(o.feedback || '')}</div>${o.practica ? `<button data-pc-prac="${esc(o.id)}" class="mt-1 text-[11px] font-bold text-sky-700 hover:underline">📊 Ver práctica completa</button>` : ''}</div>`).join('') : '<p class="text-slate-500">Aún no has cerrado órdenes.</p>'}
      ${OrderHist.loaded ? '' : '<p class="text-[10px] text-slate-400">Las órdenes más antiguas aparecen cuando se carga el historial desde el portal.</p>'}`;
  }
}

function exportarPC(k) {
  const inv = inventarioPC(), movs = movimientosPC(), wh = pcBodega(), slug = String(wh.company && wh.company.name || 'Bodega').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  const cell = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  let rows;
  if (k === 'inv') rows = [['SKU', 'Producto', 'Cajas', 'Un/caja', 'Unidades', 'Ubicaciones'], ...inv.porSku.map(r => [r.sku, pcNombre(r.sku), r.cajas, pcUnCaja(r.sku), r.un, r.ubic.join(' | ')])];
  else if (k === 'kardex') rows = [['Fecha', 'Documento', 'Detalle', 'Entrada cant', 'Entrada $', 'Salida cant', 'Salida $', 'Saldo cant', 'Costo unit', 'Saldo $'], ...kardexPC(PC.sku, movs, inv).filas.map(f => [f.fecha, f.doc, f.det, f.eq, f.ev === '' ? '' : Math.round(f.ev), f.sq, f.sv === '' ? '' : Math.round(f.sv), f.q, Math.round(f.cu), Math.round(Math.max(0, f.v))])];
  else { const t = k === 'ent' ? 'E' : 'S'; rows = [['Fecha', 'Documento', 'Tercero', 'SKU', 'Producto', 'Cantidad', 'Ubicación', 'Registró'], ...movs.filter(m => m.k === t).map(m => [new Date(m.t).toLocaleString('es-CO'), m.doc, m.ter, m.sku, pcNombre(m.sku), m.q, m.u || '', m.por])]; }
  downloadCSV(rows.map(r => r.map(cell).join(',')).join('\n'), `${{ inv: 'Inventario', kardex: 'Kardex_' + (PC.sku || ''), ent: 'Entradas', sal: 'Salidas' }[k]}_${slug}_${todayISO()}.csv`);
}

// ------------------------------------------------------------------ botón flotante y tecla K
function botonPC() {
  let b = $id('btn-pc-near');
  if (!b) {
    b = document.createElement('button'); b.id = 'btn-pc-near';
    b.className = 'hidden fixed left-1/2 -translate-x-1/2 bottom-24 z-[60] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold shadow-xl border-2 border-white';
    b.addEventListener('click', () => abrirPC(PC.near));
    document.body.appendChild(b);
  }
  return b;
}
// Otra ventana abierta (EPP, documentos, procesos, etc.): no se ofrece el computador
const otraVentanaAbierta = () => { const epp = $id('studio-epp-panel'); return (epp && !epp.classList.contains('hidden'))
  || [...document.querySelectorAll('[id^="modal-"]')].some(m => m.id !== 'modal-pc' && !m.classList.contains('hidden') && m.offsetParent !== null); };
setInterval(() => {
  const v = $id('view-3d'), activo = v && !v.classList.contains('hidden') && Session.studioMode !== 'architect' && !S3D.city && !otraVentanaAbierta();
  PC.near = activo ? pcCercano() : null;
  const b = botonPC();
  b.classList.toggle('hidden', !PC.near || !($id('modal-pc') ? $id('modal-pc').classList.contains('hidden') : true));
  if (PC.near) b.textContent = `💻 Usar el computador (K) · ${PC.near.label}`;
}, 300);
window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') return cerrarPC();
  const abierto = $id('modal-pc') && !$id('modal-pc').classList.contains('hidden');
  if (k === 'k' && PC.near && !abierto && !otraVentanaAbierta()) abrirPC(PC.near);
});
window.CEDI = window.CEDI || {};
window.CEDI.abrirComputador = () => abrirPC(PC.near);
