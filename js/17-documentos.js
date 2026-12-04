'use strict';
// =========================================================================
// DOCUMENTOS DEL DESPACHO (después del cargue, antes de portería)
//   · Remisión por cliente: lo que realmente va en el camión para esa entrega.
//   · Lista de empaque: producto y unidades de cada estiba cargada.
//   · Factura por cliente: subtotal, IVA del 19 % y total.
//   · Manifiesto de carga: placa, configuración, estibas, pesos y licencia.
// En cada entrega de la ruta el cliente firma la remisión.
// =========================================================================
const IVA = 0.19;
const DOCS = { ord: null, onDone: null, tab: 'rem', exp: null, intentos: 0 };
// Precio de referencia por unidad (estable por SKU, en pesos)
const precioSKU = sku => 15000 + (seedOf('precio' + sku) % 60) * 1000;

// Lo que debe decir cada documento, calculado a partir del cargue real
function esperadoDocs(ord) {
  const L = S3D.cargueLog, wh = ensureWarehouse(Session.activeWarehouseOwnerId), vid = S3D.wmsVehicle, cfg = vehiculoCfg(wh, vid);
  const loaded = (L.slots || []).filter(Boolean).map(id => L.pallets.find(p => p.id === id));
  const skus = [...new Set(orderLines(ord).map(l => l.skuCode))];
  const nombre = Object.fromEntries(orderLines(ord).map(l => [l.skuCode, l.skuName]));
  const porParada = {};
  L.stops.forEach(s => { porParada[s.id] = Object.fromEntries(skus.map(k => [k, 0])); });
  loaded.forEach(p => { porParada[p.stop][p.sku] += p.units; });
  const fact = {};
  L.stops.forEach(s => { const sub = skus.reduce((a, k) => a + porParada[s.id][k] * precioSKU(k), 0); fact[s.id] = { sub, iva: Math.round(sub * IVA), tot: sub + Math.round(sub * IVA) }; });
  const n = NORMA_CO.config[vid], kg = loaded.reduce((a, p) => a + p.kg, 0);
  return { L, cfg, vid, loaded, skus, nombre, porParada, fact, man: { placa: cfg.placa || '', conf: n.conf, est: loaded.length, kg, pbv: n.tara + kg, tara: n.tara, lic: cfg.licencia, licReq: licenciaRequerida(vid, cfg.servicio) } };
}

function openDocsModal(ord, onDone) {
  DOCS.ord = ord; DOCS.onDone = onDone; DOCS.tab = 'rem'; DOCS.intentos = 0; DOCS.ok1 = null;
  DOCS.exp = esperadoDocs(ord);
  const E = DOCS.exp, inp = 'w-full border rounded px-1.5 py-1 text-right font-mono';
  const cli = s => `<span class="inline-block w-2.5 h-2.5 rounded-full mr-1 align-middle" style="background:${stopColor(s.id)}"></span>${esc(s.n)}`;
  // Referencia: pedido por cliente y estibas cargadas (sin contenido)
  const lines = orderLines(ord);
  const ref = `<div class="grid md:grid-cols-2 gap-3 mb-3">
    <div class="rounded-lg border p-2"><div class="font-bold text-slate-700 mb-1">📋 Pedido por cliente</div>${lines.map((l, i) => { const s = E.L.stops[i % E.L.stops.length]; return `<div class="flex justify-between gap-2"><span>${cli(s)}</span><span class="font-mono">${esc(l.skuCode)} × ${esc(l.qty)}</span></div>`; }).join('')}</div>
    <div class="rounded-lg border p-2"><div class="font-bold text-slate-700 mb-1">🚛 Estibas en el camión (${E.loaded.length})</div><div class="flex flex-wrap gap-1">${E.loaded.map(p => `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold text-white" style="background:${stopColor(p.stop)}">${esc(p.id)}</span>`).join('') || '<em>Ninguna</em>'}</div><p class="text-[10px] text-slate-500 mt-1">Cada estiba lleva un solo producto y máximo ${UNITS_PER_PALLET} unidades. Peso: ${KG_POR_UNIDAD} kg por unidad + 25 kg de la estiba.</p></div></div>`;
  const rem = E.L.stops.map(s => `<div class="rounded-lg border p-2 mb-2"><div class="flex justify-between font-bold"><span>Remisión ${esc(ord.code)}-${s.id} · ${cli(s)}</span><span class="text-slate-400 font-normal">${esc(s.dir)}</span></div>
    <table class="w-full mt-1"><tr class="text-slate-500 text-[10px]"><td>Producto</td><td class="w-24 text-right">Cantidad despachada</td></tr>
    ${E.skus.map(k => `<tr><td>${esc(k)} · ${esc(E.nombre[k])}</td><td><input name="rem_${s.id}_${k}" type="number" min="0" class="${inp}"></td></tr>`).join('')}</table></div>`).join('');
  const emp = `<table class="w-full"><tr class="text-slate-500 text-[10px]"><td>Estiba</td><td>Cliente</td><td>Producto</td><td class="w-20 text-right">Unidades</td></tr>
    ${E.loaded.map(p => { const s = E.L.stops.find(x => x.id === p.stop); return `<tr><td class="font-mono font-bold">${esc(p.id)}</td><td>${cli(s)}</td><td><select name="le_sku_${p.id}" class="border rounded px-1 py-1"><option value="">—</option>${E.skus.map(k => `<option>${esc(k)}</option>`).join('')}</select></td><td><input name="le_u_${p.id}" type="number" min="0" max="${UNITS_PER_PALLET}" class="${inp}"></td></tr>`; }).join('')}</table>`;
  const fac = E.L.stops.map(s => `<div class="rounded-lg border p-2 mb-2"><div class="font-bold">Factura de venta · ${cli(s)}</div>
    <table class="w-full mt-1 text-[11px]"><tr class="text-slate-500 text-[10px]"><td>Producto</td><td class="text-right">Cant.</td><td class="text-right">Precio unit.</td></tr>
    ${E.skus.filter(k => E.porParada[s.id][k] > 0).map(k => `<tr><td>${esc(k)}</td><td class="text-right font-mono">${E.porParada[s.id][k]}</td><td class="text-right font-mono">${fmtCOP(precioSKU(k))}</td></tr>`).join('') || '<tr><td colspan="3"><em>Sin mercancía cargada para este cliente</em></td></tr>'}</table>
    <div class="grid grid-cols-3 gap-2 mt-1">${[['sub', 'Subtotal'], ['iva', 'IVA 19 %'], ['tot', 'Total']].map(([k, t]) => `<label><span class="text-[10px] text-slate-500">${t}</span><input name="fa_${k}_${s.id}" type="number" min="0" class="${inp}"></label>`).join('')}</div></div>`).join('');
  const man = `<div class="grid sm:grid-cols-2 gap-2">
    <label>Placa del vehículo<input name="ma_placa" maxlength="8" class="w-full border rounded px-1.5 py-1 font-mono uppercase"></label>
    <label>Configuración<select name="ma_conf" class="w-full border rounded px-1 py-1"><option value="">—</option><option>C2</option><option>C3</option><option>2S2</option><option>3S3</option></select></label>
    <label>Número de estibas<input name="ma_est" type="number" min="0" class="${inp}"></label>
    <label>Peso de la mercancía (kg)<input name="ma_kg" type="number" min="0" class="${inp}"></label>
    <label>Peso bruto vehicular (kg)<input name="ma_pbv" type="number" min="0" class="${inp}"><span class="text-[10px] text-slate-500">Tara según la tarjeta de propiedad: ${fmtKg(E.man.tara)}</span></label>
    <label>Licencia del conductor<select name="ma_lic" class="w-full border rounded px-1 py-1"><option value="">—</option>${LICENCIAS.map(l => `<option>${l}</option>`).join('')}</select></label>
    <div class="sm:col-span-2 text-[10px] text-slate-500">Origen: CEDI ${esc((ensureWarehouse(Session.activeWarehouseOwnerId).company || {}).name || '')} · Destinos: ${E.L.stops.length} cliente(s) en la ciudad.</div></div>`;
  $id('docs-body').innerHTML = ref + [['rem', rem], ['emp', emp], ['fac', fac], ['man', man]].map(([k, h]) => `<div data-doc="${k}" class="${k === 'rem' ? '' : 'hidden'}">${h}</div>`).join('');
  $id('docs-result').innerHTML = '';
  $id('btn-docs-continue').disabled = true;
  $id('docs-title').textContent = `Documentos del despacho · ${ord.code}`;
  renderDocsTabs();
  $id('modal-docs').classList.remove('hidden');
}
const DOC_TABS = [['rem', '🧾 Remisiones'], ['emp', '📦 Lista de empaque'], ['fac', '💵 Facturas'], ['man', '🚛 Manifiesto de carga']];
function renderDocsTabs(res) {
  $id('docs-tabs').innerHTML = DOC_TABS.map(([k, t]) => `<button type="button" data-dtab="${k}" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${DOCS.tab === k ? 'bg-[#39a900] border-[#39a900] text-white' : 'bg-white text-slate-700'}">${t}${res ? (res[k].length ? ' ✘' : ' ✔') : ''}</button>`).join('');
  $id('docs-tabs').querySelectorAll('[data-dtab]').forEach(b => b.onclick = () => { DOCS.tab = b.dataset.dtab; document.querySelectorAll('#docs-body [data-doc]').forEach(d => d.classList.toggle('hidden', d.dataset.doc !== DOCS.tab)); renderDocsTabs(DOCS.res); });
}
const docVal = name => { const el = document.querySelector(`#docs-body [name="${name}"]`); return el ? el.value.trim() : ''; };
const docNum = name => Number(docVal(name)) || 0;

// Revisa los 4 documentos y devuelve los errores de cada uno
function validarDocs() {
  const E = DOCS.exp, r = { rem: [], emp: [], fac: [], man: [] };
  E.L.stops.forEach(s => E.skus.forEach(k => {
    const v = docNum(`rem_${s.id}_${k}`), e = E.porParada[s.id][k];
    if (v !== e) r.rem.push(`${s.n}: ${k} dice ${v}, en el camión van ${e === 0 ? 'cero' : 'otra cantidad'}.`);
  }));
  const suma = {};
  E.loaded.forEach(p => {
    const sku = docVal(`le_sku_${p.id}`), u = docNum(`le_u_${p.id}`);
    if (!sku) return r.emp.push(`${p.id}: falta el producto.`);
    if (!E.porParada[p.stop][sku]) r.emp.push(`${p.id}: ese cliente no pidió ${sku}.`);
    if (u < 1 || u > UNITS_PER_PALLET) r.emp.push(`${p.id}: las unidades deben estar entre 1 y ${UNITS_PER_PALLET}.`);
    const key = p.stop + sku; suma[key] = (suma[key] || 0) + u;
  });
  if (!r.emp.length) E.L.stops.forEach(s => E.skus.forEach(k => { if ((suma[s.id + k] || 0) !== E.porParada[s.id][k]) r.emp.push(`Las estibas de ${s.n} no suman lo despachado de ${k}.`); }));
  E.L.stops.forEach(s => {
    const f = E.fact[s.id], ok = (k, v) => Math.abs(docNum(`fa_${k}_${s.id}`) - v) <= 2;
    if (!ok('sub', f.sub)) r.fac.push(`${s.n}: el subtotal no es la suma de cantidad × precio.`);
    if (!ok('iva', f.iva)) r.fac.push(`${s.n}: el IVA debe ser el 19 % del subtotal.`);
    if (!ok('tot', f.tot)) r.fac.push(`${s.n}: el total es subtotal + IVA.`);
  });
  const M = E.man, cerca = (a, b) => Math.abs(a - b) <= Math.max(5, b * 0.01);
  if (!M.placa) r.man.push('Tu vehículo no tiene placa registrada: regístrala en 🚚 Mi flota.');
  else if (docVal('ma_placa').toUpperCase().replace(/[^A-Z0-9]/g, '') !== M.placa) r.man.push('La placa no coincide con la del vehículo asignado.');
  if (docVal('ma_conf') !== M.conf) r.man.push('Revisa la configuración del vehículo (ejes y remolque).');
  if (docNum('ma_est') !== M.est) r.man.push('El número de estibas no coincide con lo cargado.');
  if (!cerca(docNum('ma_kg'), M.kg)) r.man.push('El peso de la mercancía no cuadra (unidades × 12 kg + 25 kg por estiba).');
  if (!cerca(docNum('ma_pbv'), M.pbv)) r.man.push('El peso bruto vehicular es la tara más la carga.');
  if (!M.lic) r.man.push('El conductor no tiene licencia registrada en Mi flota.');
  else if (docVal('ma_lic') !== M.lic) r.man.push('La licencia no coincide con la del conductor registrado.');
  else if (!licenciaSirve(M.lic, M.licReq)) r.man.push(`Con licencia ${M.lic} no puede conducir este vehículo (requiere ${M.licReq}).`);
  return r;
}
$on('btn-docs-validate', 'click', () => {
  const r = validarDocs(); DOCS.res = r; DOCS.intentos++;
  const okN = Object.values(r).filter(x => !x.length).length;
  // El "primer intento" es la primera revisión con los 4 documentos diligenciados
  const lleno = k => [...document.querySelectorAll(`#docs-body [data-doc="${k}"] input, #docs-body [data-doc="${k}"] select`)].some(el => el.value.trim() !== '');
  if (DOCS.ok1 === null && DOC_TABS.every(([k]) => lleno(k))) DOCS.ok1 = okN;
  renderDocsTabs(r);
  $id('docs-result').innerHTML = okN === 4
    ? '<p class="text-[#144d14] font-bold">✅ Los 4 documentos están correctos. Ya puedes ir a portería.</p>'
    : DOC_TABS.filter(([k]) => r[k].length).map(([k, t]) => `<div class="mb-1"><strong>${t}</strong><ul class="list-disc ml-4 text-red-700">${r[k].slice(0, 4).map(e => `<li>${esc(e)}</li>`).join('')}${r[k].length > 4 ? `<li>… y ${r[k].length - 4} más</li>` : ''}</ul></div>`).join('');
  $id('btn-docs-continue').disabled = okN < 4;
  (okN === 4 ? sfx.ok : sfx.err).call(sfx);
});
function cerrarDocs(forzado) {
  const r = DOCS.res || validarDocs();
  S3D.docsLog = { ok1: DOCS.ok1 === null ? 0 : DOCS.ok1, okFin: Object.values(r).filter(x => !x.length).length, intentos: DOCS.intentos, forzado: !!forzado,
    rem: Object.fromEntries(DOCS.exp.L.stops.map(s => [s.id, Object.fromEntries(DOCS.exp.skus.map(k => [k, docNum(`rem_${s.id}_${k}`)]))])) };
  $id('modal-docs').classList.add('hidden');
  const cb = DOCS.onDone; DOCS.onDone = null; if (cb) cb();
}
$on('btn-docs-continue', 'click', () => cerrarDocs(false));
$on('btn-docs-force', 'click', () => {
  if (!confirm('¿Salir con documentos con errores? En la vida real el cliente o la policía de carreteras los rechazarían. Quedará registrado.')) return;
  cerrarDocs(true);
});
$on('btn-docs-cancel', 'click', () => { $id('modal-docs').classList.add('hidden'); DOCS.onDone = null; });
$on('btn-docs-fleet', 'click', () => openFleetModal(Session.activeWarehouseOwnerId, S3D.wmsVehicle, () => { DOCS.exp = esperadoDocs(DOCS.ord); }));
function resumenDocs() {
  const d = S3D.docsLog; if (!d) return '';
  return d.okFin === 4 ? `Documentos ${d.ok1}/4 correctos al primer intento.` : `Salió con ${4 - d.okFin} documento(s) con errores.`;
}

// ----------------------------------------------------------------- firma de la remisión en la entrega
const RECEPTORES = ['Marta Gómez', 'Luis Pardo', 'Diana Ríos', 'Carlos Mejía', 'Paola Suárez', 'Andrés Rojas', 'Sandra Vela', 'Jorge Ortiz'];
function firmaCanvas(nombre) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 70; const x = c.getContext('2d');
  x.strokeStyle = '#1e3a8a'; x.lineWidth = 2; x.lineCap = 'round';
  const r = rngOf('firma' + nombre); x.beginPath(); let px = 12, py = 40; x.moveTo(px, py);
  for (let i = 0; i < 26; i++) { const nx = px + 10 + r() * 3, ny = 20 + r() * 34; x.quadraticCurveTo(px + 5, ny + (r() - 0.5) * 30, nx, ny); px = nx; py = ny; }
  x.stroke(); x.beginPath(); x.moveTo(10, 62); x.lineTo(310, 62); x.strokeStyle = '#94a3b8'; x.lineWidth = 1; x.stroke();
  return c.toDataURL('image/png');
}
// Muestra la remisión firmada; novedad = texto opcional que el cliente anota
function mostrarRemisionFirmada(stop, entregado, novedad, onClose) {
  const d = S3D.docsLog, rem = d && d.rem && d.rem[stop.id], nombre = RECEPTORES[seedOf(stop.id + (S3D.city.ord.id || '')) % RECEPTORES.length];
  const skus = Object.keys(entregado).filter(k => entregado[k] > 0 || (rem && rem[k] > 0));
  const dif = rem && skus.some(k => (rem[k] || 0) !== entregado[k]);
  cityPanel(`<div class="text-base font-extrabold">🧾 Remisión ${esc(S3D.city.ord.code)}-${stop.id}</div>
    <div class="text-[11px] text-slate-500">${esc(stop.n)} · ${esc(stop.dir)}</div>
    <table class="w-full text-[11px] mt-2"><tr class="text-slate-500"><td>Producto</td><td class="text-right">Remisión</td><td class="text-right">Recibido</td></tr>
    ${skus.map(k => `<tr class="${rem && (rem[k] || 0) !== entregado[k] ? 'text-red-700 font-bold' : ''}"><td>${esc(k)}</td><td class="text-right font-mono">${rem ? rem[k] || 0 : '—'}</td><td class="text-right font-mono">${entregado[k]}</td></tr>`).join('')}</table>
    ${novedad || dif ? `<p class="mt-2 text-[11px] bg-amber-50 border border-amber-200 rounded p-2"><strong>Novedad anotada por el cliente:</strong> ${esc(novedad || 'la remisión no coincide con lo recibido; firma solo lo que llegó.')}</p>` : '<p class="mt-2 text-[11px] text-[#144d14] font-bold">Recibido a satisfacción.</p>'}
    <div class="mt-2 flex items-end gap-3"><img src="${firmaCanvas(nombre)}" alt="Firma" class="h-12"><div class="text-[10px] text-slate-500">Recibió: <strong>${esc(nombre)}</strong><br>${new Date().toLocaleString('es-CO')}</div></div>
    <button type="button" data-cp-ok class="mt-3 w-full py-2 rounded-xl bg-[#39a900] text-white font-extrabold">Cerrar puertas y continuar la ruta</button>`, onClose);
  return !!dif;
}
// Panel sobre la ciudad que detiene la conducción mientras está abierto (puertas abiertas)
function cityPanel(html, onClose) {
  const C = S3D.city, el = $id('city-panel'); C.pausa = true; C.puertas = true;
  el.innerHTML = html; el.classList.remove('hidden');
  el.querySelectorAll('[data-cp-ok]').forEach(b => b.onclick = () => { el.classList.add('hidden'); C.pausa = false; C.puertas = false; renderCityHUD(); if (onClose) onClose(b.dataset.cpOk); });
}
