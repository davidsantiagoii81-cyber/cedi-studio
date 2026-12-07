'use strict';
// =========================================================================
// PLAN DE RUTA Y CARGUE DEL CAMIÓN (paso "Cargue en Muelle" de las órdenes de despacho)
// 1) El aprendiz ordena las paradas de entrega (plan de ruta).
// 2) Acomoda cada estiba en la plataforma del vehículo, vista desde arriba.
// Se evalúa: todo cargado, LIFO (la última entrega va adelante, junto a la cabina; la
// primera, junto a las puertas), sin huecos que dejen correr la carga, balance izquierda/
// derecha, centro de gravedad a lo largo de la plataforma y peso frente a capacidad y PBV legal.
// =========================================================================
const CARGUE = { ord: null, veh: null, pallets: [], slots: [], sel: null, route: [], stops: [], onDone: null };

// ----------------------------------------------------------------- paradas de la orden
// Clientes ficticios repartidos por la ciudad; se eligen de forma estable a partir del id de la orden
const CLIENTES_CIUDAD = [
  { n: 'Supermercado La Economía', dir: 'Calle 26 # 68-35' }, { n: 'Droguería San Jorge', dir: 'Carrera 15 # 85-20' },
  { n: 'Tienda Don Pacho', dir: 'Calle 63 # 24-11' }, { n: 'Almacén El Trébol', dir: 'Avenida 68 # 13-40' },
  { n: 'Restaurante La Sazón', dir: 'Carrera 7 # 45-18' }, { n: 'Colegio Nueva Granada', dir: 'Calle 100 # 19-61' },
  { n: 'Ferretería El Tornillo', dir: 'Carrera 30 # 10-05' }, { n: 'Minimercado Los Pinos', dir: 'Calle 72 # 50-33' }
];
function seedOf(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngOf(str) { let s = seedOf(str) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// Devuelve [{id, n, dir, cx, cz}] con coordenadas de manzana en la ciudad (16-ruta.js las usa)
function paradasDeOrden(ord) {
  const lines = orderLines(ord), n = Math.max(1, Math.min(4, lines.length)), r = rngOf(ord.id + 'stops');
  const pool = CLIENTES_CIUDAD.slice(), out = [], used = new Set(['-1,4']); // la manzana (-1,4) es el colegio
  for (let i = 0; i < n; i++) {
    const c = pool.splice(Math.floor(r() * pool.length), 1)[0];
    let cx, cz; do { cx = Math.floor(r() * 6) - 3; cz = Math.floor(r() * 5) + 1; } while (used.has(cx + ',' + cz));
    used.add(cx + ',' + cz);
    out.push({ id: 'P' + (i + 1), n: i === 0 && ord.partner ? ord.partner : c.n, dir: c.dir, cx, cz });
  }
  return out;
}
// Estibas de la orden: 40 unidades por estiba (la última de cada línea puede ir incompleta)
function estibasDeOrden(ord, stops) {
  const out = [];
  orderLines(ord).forEach((l, i) => {
    let q = Number(l.qty) || 0; const stop = stops[i % stops.length].id; let k = 1;
    while (q > 0) { const u = Math.min(UNITS_PER_PALLET, q); q -= u; out.push({ id: `E${out.length + 1}`, sku: l.skuCode, name: l.skuName, units: u, kg: u * KG_POR_UNIDAD + 25, stop, k: k++ }); }
  });
  return out;
}

// ----------------------------------------------------------------- abrir el modal
function openCargueModal(ord, onDone) {
  const v = VEHICLES.find(x => x.id === S3D.wmsVehicle) || VEHICLES[1];
  CARGUE.ord = ord; CARGUE.veh = v; CARGUE.onDone = onDone; CARGUE.sel = null;
  CARGUE.stops = paradasDeOrden(ord);
  CARGUE.route = CARGUE.stops.map(s => s.id);
  CARGUE.pallets = estibasDeOrden(ord, CARGUE.stops);
  CARGUE.slots = Array(v.pallets).fill(null); // índice = fila*2 + lado; fila 0 = junto a la cabina
  $id('cargue-amarre').innerHTML = AMARRE.map(([k, t]) => `<label class="flex items-center gap-2 text-[11px]"><input type="checkbox" name="am_${k}" class="w-4 h-4 accent-[#39a900]">${esc(t)}</label>`).join('');
  $id('cargue-amarre').onchange = () => renderCargue();
  $id('cargue-title').textContent = `Plan de ruta y cargue · ${ord.code} · ${v.name}`;
  $id('modal-cargue').classList.remove('hidden');
  renderCargue();
}
const STOP_COLORS = ['#2563eb', '#db2777', '#ea580c', '#7c3aed'];
const stopColor = id => STOP_COLORS[(Number(String(id).slice(1)) - 1) % STOP_COLORS.length];
// Posición en la ruta (1 = primera entrega)
const ordenEntrega = id => CARGUE.route.indexOf(id) + 1;

function renderCargue() {
  const v = CARGUE.veh, rows = Math.ceil(v.pallets / 2);
  // Plan de ruta
  $id('cargue-route').innerHTML = CARGUE.route.map((id, i) => {
    const s = CARGUE.stops.find(x => x.id === id);
    return `<li class="flex items-center gap-2 p-2 rounded-lg border bg-white">
      <span class="w-6 h-6 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center shrink-0" style="background:${stopColor(id)}">${i + 1}</span>
      <span class="flex-1 min-w-0"><span class="font-bold block truncate">${esc(s.n)}</span><span class="text-[10px] text-slate-500">${esc(s.dir)}</span></span>
      <button type="button" data-rt="${i}" data-dir="-1" class="px-1.5 rounded border text-[11px] ${i ? '' : 'invisible'}" aria-label="Subir">▲</button>
      <button type="button" data-rt="${i}" data-dir="1" class="px-1.5 rounded border text-[11px] ${i < CARGUE.route.length - 1 ? '' : 'invisible'}" aria-label="Bajar">▼</button></li>`;
  }).join('');
  $id('cargue-route').querySelectorAll('[data-rt]').forEach(b => b.onclick = () => {
    const i = Number(b.dataset.rt), j = i + Number(b.dataset.dir), r = CARGUE.route;[r[i], r[j]] = [r[j], r[i]]; renderCargue();
  });
  if (typeof distanciaRuta === 'function') {
    const cu = distanciaRuta(CARGUE.stops, CARGUE.route), c = costoRuta(CARGUE.veh.id, cu * KM_POR_CUADRA, 0.5);
    $id('cargue-route-km').textContent = `Recorrido estimado del plan: ${cu} cuadras (≈ ${(cu * KM_POR_CUADRA).toFixed(1)} km, ${c.gal.toFixed(2)} gal de ACPM ≈ ${fmtCOP(c.costo)}), con salida y regreso al CEDI.`;
  }
  // Estibas por cargar
  const placed = new Set(CARGUE.slots.filter(Boolean));
  const pend = CARGUE.pallets.filter(p => !placed.has(p.id));
  $id('cargue-pallets').innerHTML = pend.length ? pend.map(p => palletChip(p, CARGUE.sel === p.id)).join('') : '<p class="text-[11px] text-[#144d14] font-bold">✔ Todas las estibas están en el vehículo.</p>';
  $id('cargue-pallets').querySelectorAll('[data-pal]').forEach(b => {
    b.onclick = () => { CARGUE.sel = CARGUE.sel === b.dataset.pal ? null : b.dataset.pal; renderCargue(); };
    b.ondragstart = e => { e.dataTransfer.setData('text/plain', b.dataset.pal); CARGUE.sel = b.dataset.pal; };
  });
  // Plataforma del vehículo
  let html = '<div class="text-center text-[10px] font-extrabold text-slate-500 bg-slate-200 rounded-t-xl py-1">🚛 CABINA (adelante)</div><div class="grid grid-cols-2 gap-1.5 p-2 bg-slate-100 border-x-4 border-slate-300">';
  for (let i = 0; i < rows * 2; i++) {
    if (i >= v.pallets) { html += '<div></div>'; continue; }
    const pid = CARGUE.slots[i], p = pid && CARGUE.pallets.find(x => x.id === pid);
    html += p
      ? `<button type="button" data-slot="${i}" class="h-14 rounded-lg text-white text-[10px] font-bold leading-tight p-1 shadow-inner" style="background:${stopColor(p.stop)}" title="Clic para devolverla al muelle">${esc(p.id)} · entrega ${ordenEntrega(p.stop)}<br>${esc(p.sku)} · ${p.units} un<br>${fmtKg(p.kg)}</button>`
      : `<button type="button" data-slot="${i}" class="h-14 rounded-lg border-2 border-dashed ${CARGUE.sel ? 'border-[#39a900] bg-[#f3f9f1]' : 'border-slate-300 bg-white'} text-[10px] text-slate-400">Fila ${Math.floor(i / 2) + 1} · ${i % 2 ? 'der.' : 'izq.'}</button>`;
  }
  html += '</div><div class="text-center text-[10px] font-extrabold text-slate-500 bg-slate-200 rounded-b-xl py-1">🚪 PUERTAS (atrás)</div>';
  $id('cargue-bed').innerHTML = html;
  $id('cargue-bed').querySelectorAll('[data-slot]').forEach(b => {
    const i = Number(b.dataset.slot);
    b.onclick = () => { if (CARGUE.slots[i]) { CARGUE.slots[i] = null; } else if (CARGUE.sel) { CARGUE.slots[i] = CARGUE.sel; CARGUE.sel = null; sfx.beep(620, 0.04, 'triangle'); } renderCargue(); };
    b.ondragover = e => e.preventDefault();
    b.ondrop = e => { e.preventDefault(); const pid = e.dataTransfer.getData('text/plain'); if (pid && !CARGUE.slots[i]) { CARGUE.slots[i] = pid; CARGUE.sel = null; renderCargue(); } };
  });
  const ev = evaluarCargue();
  $id('cargue-metrics').innerHTML = ev.items.map(x => `<li class="flex gap-1.5 ${x.ok ? 'text-[#144d14]' : 'text-red-700'}"><span>${x.ok ? '✔' : '✘'}</span><span>${x.txt}</span></li>`).join('');
  $id('cargue-cg').style.top = `${Math.max(0, Math.min(100, ev.cgPct))}%`;
  $id('cargue-lr').style.left = `${Math.max(0, Math.min(100, 50 + ev.lrPct / 2))}%`;
  $id('btn-cargue-ok').disabled = ev.placed === 0;
}
function palletChip(p, sel) {
  return `<button type="button" draggable="true" data-pal="${p.id}" class="px-2 py-1.5 rounded-lg text-left text-[10px] font-bold border-2 ${sel ? 'border-[#39a900] ring-2 ring-[#39a900]/40' : 'border-transparent'}" style="background:${stopColor(p.stop)}22;color:#0f172a">
    <span class="inline-block w-2.5 h-2.5 rounded-full mr-1 align-middle" style="background:${stopColor(p.stop)}"></span>${esc(p.id)} · entrega ${ordenEntrega(p.stop)}<br><span class="font-normal">${esc(p.sku)} · ${p.units} un · ${fmtKg(p.kg)}</span></button>`;
}

// ----------------------------------------------------------------- cálculos
function evaluarCargue() {
  const v = CARGUE.veh, rows = Math.ceil(v.pallets / 2), items = [];
  const get = i => CARGUE.slots[i] && CARGUE.pallets.find(x => x.id === CARGUE.slots[i]);
  let placed = 0, kg = 0, kgL = 0, kgR = 0, mom = 0;
  for (let i = 0; i < v.pallets; i++) { const p = get(i); if (!p) continue; placed++; kg += p.kg; (i % 2 ? (kgR += p.kg) : (kgL += p.kg)); mom += p.kg * ((Math.floor(i / 2) + 0.5) / rows); }
  const total = CARGUE.pallets.length, cgPct = kg ? mom / kg * 100 : 50, lrPct = kg ? (kgR - kgL) / kg * 100 : 0;
  items.push({ ok: placed === total, txt: `Cargadas ${placed} de ${total} estibas · ocupación ${Math.round(placed / v.pallets * 100)}% de la plataforma` });
  // LIFO: de adelante hacia atrás el orden de entrega nunca debe aumentar
  let lifo = true;
  for (let i = 0; i < v.pallets; i++) for (let j = i + 1; j < v.pallets; j++) {
    const a = get(i), b = get(j); if (!a || !b) continue;
    if (Math.floor(j / 2) > Math.floor(i / 2) && ordenEntrega(b.stop) > ordenEntrega(a.stop)) lifo = false;
  }
  items.push({ ok: lifo, txt: lifo ? 'LIFO: la primera entrega queda junto a las puertas y la última junto a la cabina' : 'LIFO roto: una entrega posterior tapa a una anterior (tendrás que descargar y volver a cargar en la ruta)' });
  // Sin huecos: cada estiba debe tener carga o la cabina delante (la carga no corre al frenar)
  let huecos = 0;
  for (let i = 2; i < v.pallets; i++) if (get(i) && !get(i - 2)) huecos++;
  items.push({ ok: !huecos, txt: huecos ? `${huecos} hueco(s) delante de una estiba: la carga se corre al frenar. Empieza a cargar desde la cabina.` : 'Carga compacta desde la cabina, sin huecos' });
  const lrOk = Math.abs(lrPct) <= 15;
  items.push({ ok: lrOk, txt: `Balance izquierda/derecha: ${fmtKg(kgL)} / ${fmtKg(kgR)}${lrOk ? '' : ' · demasiado cargado a un lado (riesgo de volcamiento en curvas)'}` });
  const cgOk = !kg || (cgPct >= 25 && cgPct <= 60);
  items.push({ ok: cgOk, txt: `Centro de gravedad al ${Math.round(cgPct)}% de la plataforma desde la cabina${cgOk ? '' : cgPct > 60 ? ' · muy atrás: la dirección pierde agarre' : ' · muy adelante: sobrecarga el eje delantero'}` });
  const am = evaluarAmarre(leerAmarre(), placed < v.pallets);
  items.push({ ok: am.ok, txt: `Aseguramiento: ${am.txt}` });
  const vol = typeof itemVolumenCargue === 'function' ? itemVolumenCargue(CARGUE.ord, v) : null;
  if (vol) items.push(vol);
  const n = NORMA_CO.config[v.id], pbv = n.tara + kg;
  items.push({ ok: kg <= v.ton * 1000 && pbv <= n.pbvMax, txt: `Peso: ${fmtKg(kg)} de ${fmtKg(v.ton * 1000)} · peso bruto ${fmtKg(pbv)} de ${fmtKg(n.pbvMax)} legales (${n.conf})` });
  return { items, placed, total, lifo, huecos, lrOk, cgOk, cgPct, lrPct, kg, amarre: Object.assign(leerAmarre(), { ok: am.ok }) };
}
function resumenCargue() {
  const c = S3D.cargueLog; if (!c) return '';
  const fallas = [!c.todo && 'faltaron estibas', !c.lifo && 'LIFO roto', c.huecos && 'huecos', !c.lrOk && 'desbalance lateral', !c.cgOk && 'centro de gravedad mal ubicado', c.amarre && !c.amarre.ok && 'carga sin asegurar'].filter(Boolean);
  return fallas.length ? `Cargue: ${fallas.join(', ')}.` : 'Cargue LIFO, compacto y balanceado.';
}
$on('btn-cargue-ok', 'click', () => {
  const ev = evaluarCargue();
  S3D.cargueLog = { todo: ev.placed === ev.total, placed: ev.placed, total: ev.total, lifo: ev.lifo, huecos: ev.huecos, lrOk: ev.lrOk, cgOk: ev.cgOk, kg: ev.kg, amarre: ev.amarre, route: CARGUE.route.slice(), stops: CARGUE.stops, slots: CARGUE.slots.slice(), pallets: CARGUE.pallets };
  $id('modal-cargue').classList.add('hidden');
  const cb = CARGUE.onDone; CARGUE.onDone = null; if (cb) cb();
});
$on('btn-cargue-cancel', 'click', () => { $id('modal-cargue').classList.add('hidden'); CARGUE.onDone = null; });
