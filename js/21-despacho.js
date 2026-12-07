'use strict';
// =========================================================================
// GUÍA 08 · DESPACHO DE MERCANCÍA (y guía 07 · cubicaje, guía 01 · llamada al cliente)
// En el paso "Cargue en Muelle" de una orden de despacho, además del plan de ruta y cargue:
//   1. Ficha técnica del vehículo y cubicaje: peso y volumen de la carga frente a la carrocería.
//   2. Verificador: revisa cada estiba en la zona de despacho contra la lista de empaque.
//   3. Cargue físico: el auxiliar lleva cada estiba con su equipo hasta el camión, en orden LIFO.
//   4. Aseguramiento: tensiona las correas dentro del furgón.
//   5. Cierre: cierra las puertas, instala el precinto y registra su número.
//   6. Llamada al cliente para confirmar la entrega (protocolo telefónico, guía 01).
// =========================================================================

// Dimensiones carrozables internas de referencia (m): largo × ancho × alto
const CARROZA = { van: [4.2, 2.0, 2.0], sencillo: [6.0, 2.4, 2.4], refri: [7.2, 2.4, 2.3], doble: [8.5, 2.5, 2.6], tracto: [14.6, 2.5, 2.7] };
const TIPOLOGIA = {
  van: 'Furgón liviano de 2 ejes (camioneta de carga)', sencillo: 'Camión rígido sencillo de 2 ejes con furgón seco',
  refri: 'Camión rígido de 2 ejes con furgón isotérmico y equipo de refrigeración', doble: 'Camión rígido doble troque (3 ejes)',
  tracto: 'Tractocamión con semirremolque de 3 ejes (3S3)'
};
const volCarroza = vid => { const c = CARROZA[vid] || CARROZA.sencillo; return c[0] * c[1] * c[2]; };
const ALTO_ESTIBA = 0.15; // m

// Cubicaje de la orden con la ficha de cada producto
function cubicajeOrden(ord) {
  const fichas = fichasDeOrden(ord);
  let cajas = 0, kg = 0, m3 = 0;
  const lineas = fichas.map(f => {
    const c = Math.ceil(f.qty / f.unCaja), v = c * (f.largo * f.ancho * f.alto) / 1e6;
    cajas += c; kg += c * f.kgCaja; m3 += v;
    return { f, cajas: c, kg: c * f.kgCaja, m3: v };
  });
  const est = Math.max(1, Math.ceil(orderLoad(ord).units / UNITS_PER_PALLET));
  return { lineas, cajas, kg, m3, estibas: est, m3Unit: est * 1.2 * 1.0 * 1.35 }; // estiba americana con carga de 1,2 m + 0,15 m
}

function fichaVehiculoHTML(vid) {
  const v = VEHICLES.find(x => x.id === vid) || VEHICLES[1], n = NORMA_CO.config[v.id], c = CARROZA[v.id];
  return `<table class="w-full text-[11px]"><tbody>
    <tr><td class="font-bold pr-2">Tipología</td><td>${esc(TIPOLOGIA[v.id])}</td></tr>
    <tr><td class="font-bold pr-2">Configuración</td><td>${n.conf} · peso bruto máx. legal ${fmtKg(n.pbvMax)} (Res. 4100/2004)</td></tr>
    <tr><td class="font-bold pr-2">Capacidad en peso</td><td>${fmtKg(v.ton * 1000)} de carga útil · tara ≈ ${fmtKg(n.tara)}</td></tr>
    <tr><td class="font-bold pr-2">Dimensiones carrozables</td><td>${c[0]} × ${c[1]} × ${c[2]} m = <strong>${volCarroza(v.id).toFixed(1)} m³</strong> · ${v.pallets} estibas</td></tr>
    <tr><td class="font-bold pr-2">Productos</td><td>${v.cold ? 'Perecederos refrigerados o congelados (y carga seca)' : 'Carga general seca; no apto para cadena de frío'}</td></tr>
    <tr><td class="font-bold pr-2">Condiciones</td><td>${v.cold ? 'Preenfriar el furgón antes de cargar; puertas abiertas el mínimo tiempo; registrar temperatura.' : 'Furgón limpio, seco y sin olores; carga asegurada con correas.'}</td></tr>
  </tbody></table>`;
}

// ------------------------------------------------------------------ 1. ficha técnica y cubicaje
proceso('cubicaje', 25, (s, o) => s.cargue && o.type === 'outbound' && guiaAlguna('g07', 'g08'), (ord, done) => {
  const v = VEHICLES.find(x => x.id === S3D.wmsVehicle) || VEHICLES[1], cu = cubicajeOrden(ord);
  const capKg = v.ton * 1000, capM3 = volCarroza(v.id);
  const pctKg = cu.kg / capKg * 100, pctM3 = cu.m3Unit / capM3 * 100;
  procPanel({
    title: `🚚 Ficha técnica y cubicaje · ${v.name}`, wide: true, cancel: false,
    html: `${caja('Ficha técnica del vehículo asignado', fichaVehiculoHTML(v.id))}
      ${caja('Productos de la orden (ficha de cada producto)', `<table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left">Producto</th><th>Unidades</th><th>Un/caja</th><th>Caja (cm)</th><th>kg/caja</th></tr></thead><tbody>
        ${cu.lineas.map(l => `<tr class="border-t"><td>${esc(l.f.name)}</td><td class="text-center">${l.f.qty}</td><td class="text-center">${l.f.unCaja}</td><td class="text-center">${l.f.largo}×${l.f.ancho}×${l.f.alto}</td><td class="text-center">${l.f.kgCaja}</td></tr>`).join('')}</tbody></table>
        <p class="text-[10px] text-slate-500 mt-1">Cajas = unidades ÷ unidades por caja (hacia arriba). Peso = cajas × kg por caja. Carga unitarizada: ${cu.estibas} estiba(s) americana(s) de 1,2 × 1,0 m con 1,35 m de alto (carga + estiba).</p>`, 'bg-white')}
      <div class="grid sm:grid-cols-2 gap-2">
        <label class="block">Total de cajas<input name="cajas" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
        <label class="block">Peso total de la carga (kg)<input name="kg" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
        <label class="block">Volumen unitarizado (m³) = estibas × 1,2 × 1,0 × 1,35<input name="m3" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
        <label class="block">¿Qué limita el cargue?<select name="lim" class="w-full border rounded px-2 py-1.5 mt-0.5"><option value="">— Elige —</option><option value="peso">El peso</option><option value="vol">El volumen</option></select></label>
      </div>`,
    onOk: b => {
      const cj = num(b, 'cajas'), kg = num(b, 'kg'), m3 = num(b, 'm3'), lim = val(b, 'lim');
      if ([cj, kg, m3].some(isNaN) || !lim) return 'Completa los cuatro datos del cubicaje.';
      const okC = cj === cu.cajas, okK = Math.abs(kg - cu.kg) <= Math.max(1, cu.kg * 0.03), okV = Math.abs(m3 - cu.m3Unit) <= Math.max(0.05, cu.m3Unit * 0.05);
      const limReal = pctKg >= pctM3 ? 'peso' : 'vol', okL = lim === limReal;
      procSet('cubOk', okC && okK && okV && okL);
      procResultado('Resultado del cubicaje', [
        [okC, `Cajas: ${cu.cajas}${okC ? '' : ` (escribiste ${cj})`}`],
        [okK, `Peso: ${fmtKg(cu.kg)}${okK ? '' : ` (escribiste ${fmtKg(kg)})`} · ${pctKg.toFixed(0)}% de ${fmtKg(capKg)}`],
        [okV, `Volumen unitarizado: ${cu.m3Unit.toFixed(2)} m³${okV ? '' : ` (escribiste ${m3})`} · ${pctM3.toFixed(0)}% de ${capM3.toFixed(1)} m³`],
        [okL, `Limita ${limReal === 'peso' ? 'el peso' : 'el volumen'}: es el porcentaje más alto de ocupación.`],
        [pctKg <= 100 && pctM3 <= 100, pctKg > 100 || pctM3 > 100 ? 'La carga NO cabe en este vehículo: reprograma o divide el despacho.' : 'La carga cabe en el vehículo.']
      ], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ estibas en la zona de despacho
const DESP = { pts: [], dock: null, slotsFis: [], camion: null, cajaCamion: null };
function zonaDespacho() {
  const z = itemPorRol('despacho'); if (z) return { x: z.x, z: z.z };
  const dk = itemPorRol('dock_out'); if (dk) return frenteDe(dk, 5.5);
  const st = S3D.wmsSteps[S3D.wmsStepIdx]; return { x: st.target.x + 3, z: st.target.z - 3 };
}
// Las estibas del plan aparecen en la zona de despacho (una sola vez por orden)
function asegurarEstibasDespacho(ord) {
  if (DESP.ord === ord.id && DESP.pts.length) return DESP.pts;
  procLimpiar('desp'); DESP.ord = ord.id; DESP.slotsFis = []; DESP.cargadas = 0;
  const log = S3D.cargueLog, pal = (log && log.pallets) || [], c = zonaDespacho(), cols = 2;
  const r = rngProc(ord, 'verif'), malo = pal.length ? Math.floor(r() * pal.length) : -1;
  DESP.pts = pal.map((p, i) => {
    const px = c.x + ((i % cols) - (cols - 1) / 2) * 1.9, pz = c.z + (Math.floor(i / cols) - (Math.ceil(pal.length / cols) - 1) / 2) * 1.7;
    const dif = i === malo && guiaOn('g08') ? elegir(r, ['menos', 'sku']) : null;
    const g = estiba3D(px, pz, stopColor(p.stop), Math.max(2, Math.min(12, Math.round(p.units / 40 * 12))), 'desp', `${p.id} · E${ordenEntrega(p.stop)}`);
    return { x: px, z: pz, label: `Estiba ${p.id}`, pal: p, g, dif, unidadesFis: dif === 'menos' ? p.units - (4 + Math.floor(r() * 6)) : p.units };
  });
  return DESP.pts;
}
alPrepararOrden(() => { DESP.ord = null; DESP.pts = []; DESP.slotsFis = []; DESP.cajaCamion = null; });
function microDonePt(pt) {
  pt.done = true; microMarks();
  const m = microCur();
  if (m && microPend(m).length) updateWMSUI(); else microNext();
}

// ------------------------------------------------------------------ 2. verificador
proceso('verificacion', 35, (s, o) => s.cargue && o.type === 'outbound' && guiaOn('g08') && !!S3D.cargueLog, (ord, done) => {
  const pts = asegurarEstibasDespacho(ord);
  if (!pts.length) return done();
  let aciertos = 0;
  showToast('🧾 Eres el VERIFICADOR: revisa cada estiba contra la lista de empaque antes de cargarla.', 'info');
  microStart([{
    titulo: 'Verificación', all: true, label: 'Verifica cada estiba de la zona de despacho contra la lista de empaque',
    how: 'Camina a cada estiba marcada en amarillo y pulsa E para verificarla.', pts,
    act: pt => {
      const p = pt.pal, skuRot = pt.dif === 'sku' ? (orderLines(ord).find(l => l.skuCode !== p.sku) || { skuCode: p.sku + '-X' }).skuCode : p.sku;
      procPanel({
        title: `🔎 Verificación · ${p.id}`, cancel: false,
        html: `<div class="grid grid-cols-2 gap-2">
          ${caja('Lista de empaque (documento)', `<div>SKU <strong>${esc(p.sku)}</strong></div><div>${esc(p.name || '')}</div><div>Unidades: <strong>${p.units}</strong></div><div>Entrega: ${ordenEntrega(p.stop)}</div>`, 'bg-white')}
          ${caja('Estiba física (lo que ves)', `<div>Rótulo SKU <strong>${esc(skuRot)}</strong></div><div>Conteo físico: <strong>${pt.unidadesFis}</strong> un</div><div>Estado: estibada y con film</div>`, 'bg-amber-50')}
        </div>${radios('v', [['ok', '✔ Conforme: coincide con la lista de empaque'], ['dif', '✘ Diferencia: no se carga hasta corregirla (completar unidades o cambiar la estiba)']])}`,
        onOk: b => {
          const v = val(b, 'v'); if (!v) return 'Marca si la estiba está conforme o tiene diferencia.';
          const real = pt.dif ? 'dif' : 'ok';
          if (v === real) aciertos++;
          if (real === 'dif') { pt.unidadesFis = p.units; }
          showToast(v === real ? (real === 'dif' ? '✔ Bien: detectaste la diferencia; el alistador la corrigió.' : '✔ Estiba conforme.') : (real === 'dif' ? '✘ Esta estiba tenía una diferencia y la ibas a cargar.' : '✘ La estiba estaba conforme.'), v === real ? 'success' : 'warn');
          setTimeout(() => microDonePt(pt), 0);
          return true;
        }
      });
      return 'wait';
    }
  }], () => { procSet('verifOk', aciertos === pts.length); procSet('verifN', pts.length); done(); });
});

// ------------------------------------------------------------------ 3. cargue físico en 3D
function camionDelMuelle() {
  const dk = itemPorRol('dock_out'); if (!dk) return null;
  const g = S3D.itemsGroup.children.find(c => c.userData.itemId === dk.id);
  if (g && !DESP.cajaCamion) {
    // Furgón semitransparente para ver la carga adentro
    g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.width === 2.8 && o.geometry.parameters.depth === 4.5) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.28; o.material.depthWrite = false; DESP.cajaCamion = o; } });
  }
  return dk;
}
// Puesto i del camión (fila 0 junto a la cabina) en coordenadas del mundo, escalado al furgón del muelle
function puestoCamion(dk, i, total) {
  const rows = Math.ceil(total / 2), row = Math.floor(i / 2), side = i % 2 ? 0.65 : -0.65;
  const lz = -5.0 + (row + 0.5) * (4.4 / rows);
  return Object.assign(localToWorld(dk, side, lz), { esc: Math.min(1, (4.4 / rows) / 1.15) });
}
// Solo exige horquillas si la bodega tiene un equipo móvil con horquillas que el aprendiz pueda usar
function necesitaEquipoHorquillas() { return S3D.items.some(i => typeof isEquipmentItem === 'function' && isEquipmentItem(i) && !EQ_BY_ID[i.typeId].fixed && EQ_BY_ID[i.typeId].forks); }
proceso('cargue_fisico', 40, (s, o) => s.cargue && o.type === 'outbound' && guiaAlguna('g08', 'g02') && !!S3D.cargueLog, (ord, done) => {
  // Copia nueva de los puntos: la verificación ya marcó como hechas las mismas estibas
  const pts = asegurarEstibasDespacho(ord).map(p => Object.assign({}, p, { done: false }));
  if (!pts.length) return done();
  const dk = camionDelMuelle(), v = CARGUE.veh || VEHICLES[1];
  const entrega = dk ? frenteDe(dk, 1.6) : { x: S3D.wmsSteps[S3D.wmsStepIdx].target.x, z: S3D.wmsSteps[S3D.wmsStepIdx].target.z };
  const ptEntrega = { x: entrega.x, z: entrega.z, label: 'Rampa del camión' };
  const orden = S3D.cargueLog.slots.map((id, i) => ({ id, i })).filter(x => x.id).map(x => x.id);
  DESP.slotsFis = []; let enMano = null;
  showToast(`🚜 Eres el AUXILIAR DE CARGUE: lleva cada estiba al camión en el orden de tu plan (primero la que va junto a la cabina: ${orden[0] || ''}).`, 'info');
  const lista = [], conEquipo = necesitaEquipoHorquillas();
  pts.forEach(() => {
    lista.push({
      titulo: 'Cargue físico', label: 'Toma la siguiente estiba de la zona de despacho', color: 0x38bdf8,
      how: `${conEquipo ? 'Súbete a un equipo con horquillas (F) y pulsa E' : 'Pulsa E'} junto a la estiba. Orden del plan (desde la cabina): ${orden.join(' → ')}.`,
      pts, act: pt => {
        if (necesitaEquipoHorquillas() && !(S3D.equip && S3D.equip.forks)) {
          sfx.err(); procAdd('manualKg');
          showToast(`🏋️ Una estiba pesa ≈ ${fmtKg(pt.pal.kg)}: no se levanta a mano (máx. 25 kg por persona). Usa un estibador o montacargas (F).`, 'warn');
          return false;
        }
        enMano = pt; pt.done = true; pt.g.visible = false; S3D.carryingCargo = true;
        if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.remove('hidden');
        showToast(`Llevas la estiba ${pt.pal.id} (entrega ${ordenEntrega(pt.pal.stop)}). Llévala a la rampa del camión.`, 'info');
        return true;
      }
    });
    lista.push({
      titulo: 'Cargue físico', label: 'Lleva la estiba al camión y déjala adentro', color: 0x22c55e,
      how: 'Entra por la rampa del muelle y pulsa E: la estiba se empuja hasta el fondo libre más cercano a la cabina.',
      pts: [ptEntrega], radius: 3.2, act: () => {
        const i = DESP.slotsFis.length; DESP.slotsFis.push(enMano.pal.id);
        if (dk && i < v.pallets) {
          const p = puestoCamion(dk, i, v.pallets), g = estiba3D(p.x, p.z, stopColor(enMano.pal.stop), 8, 'desp');
          g.scale.set(p.esc, 1, p.esc); g.position.y = 0.95; g.rotation.y = physRad(dk);
        }
        enMano = null; S3D.carryingCargo = false;
        if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.add('hidden');
        return true;
      }
    });
  });
  microStart(lista, () => {
    // El resultado físico reemplaza al plan: la ruta usará lo que de verdad quedó en el camión
    CARGUE.slots = Array(v.pallets).fill(null); DESP.slotsFis.forEach((id, i) => { if (i < v.pallets) CARGUE.slots[i] = id; });
    const ev = evaluarCargue();
    const igualPlan = DESP.slotsFis.every((id, i) => S3D.cargueLog.slots[i] === id);
    Object.assign(S3D.cargueLog, { slots: CARGUE.slots.slice(), lifo: ev.lifo, huecos: ev.huecos, lrOk: ev.lrOk, cgOk: ev.cgOk });
    procSet('cargFis', DESP.slotsFis.length); procSet('cargFisLifo', ev.lifo); procSet('cargFisPlan', igualPlan);
    procResultado('Resultado del cargue físico', [
      [true, `Cargaste ${DESP.slotsFis.length} estiba(s) en este orden desde la cabina: ${DESP.slotsFis.join(' → ')}`],
      [igualPlan, igualPlan ? 'Seguiste tu plan de cargue.' : 'El orden físico no coincide con tu plan de cargue.'],
      [ev.lifo, ev.lifo ? 'LIFO: la primera entrega quedó junto a las puertas.' : 'LIFO roto: en la ruta tendrás que descargar y volver a cargar.'],
      [!procGet('manualKg'), procGet('manualKg') ? `Intentaste levantar estibas a mano ${procGet('manualKg')} vez/veces.` : 'Usaste el equipo adecuado para mover las estibas.']
    ], done);
  });
});

// ------------------------------------------------------------------ 4. correas
proceso('correas', 45, (s, o) => s.cargue && o.type === 'outbound' && guiaOn('g08') && !!S3D.cargueLog, (ord, done) => {
  const dk = camionDelMuelle(), v = CARGUE.veh || VEHICLES[1];
  const n = Math.max(2, Math.ceil(Math.ceil(v.pallets / 2) / 2));
  const pts = Array.from({ length: n }, (_, k) => {
    const lz = dk ? -0.9 - (k + 0.5) * (4.0 / n) : 0;
    const p = dk ? localToWorld(dk, 0, lz) : { x: S3D.playerPos.x + k, z: S3D.playerPos.z };
    return { x: p.x, z: p.z, lz, label: `Correa ${k + 1} de ${n}` };
  });
  microStart([{
    titulo: 'Aseguramiento', all: true, label: `Tensiona las ${n} correas dentro del furgón`, color: 0xf97316,
    how: 'Entra al furgón por la rampa y pulsa E en cada punto de anclaje para pasar y tensionar la correa (con trinquete).', pts, radius: 2.0,
    act: pt => {
      if (dk) { const g = new THREE.Group(); g.userData.tag = 'desp'; const o = localToWorld(dk, 0, pt.lz); g.position.set(o.x, 0, o.z); g.rotation.y = physRad(dk); bx(g, 2.7, 0.06, 0.08, M3(0xf97316), 0, 2.1, 0); [-1.33, 1.33].forEach(x => bx(g, 0.05, 1.3, 0.08, M3(0xf97316), x, 1.45, 0)); procGroup().add(g); }
      showToast(`🟠 ${pt.label} tensionada.`, 'success'); return true;
    }
  }], () => { procSet('correas', n); done(); });
});

// ------------------------------------------------------------------ 5. puertas y precinto
proceso('precinto', 50, (s, o) => s.cargue && o.type === 'outbound' && guiaOn('g08') && !!S3D.cargueLog, (ord, done) => {
  const dk = camionDelMuelle(), r = rngProc(ord, 'precinto');
  const sello = 'CS-' + String(100000 + Math.floor(r() * 899999));
  const pt = dk ? Object.assign(frenteDe(dk, 1.6), { label: 'Puertas del furgón' }) : { x: S3D.playerPos.x, z: S3D.playerPos.z, label: 'Puertas del furgón' };
  microStart([{
    titulo: 'Cierre y precinto', label: 'Cierra las puertas del furgón e instala el precinto de seguridad', color: 0xef4444,
    how: 'Párate en la rampa, pulsa E para cerrar las puertas y registrar el precinto.', pts: [pt], radius: 3.2,
    act: () => {
      if (dk) { const g = new THREE.Group(); g.userData.tag = 'desp'; const o = localToWorld(dk, 0, -0.5); g.position.set(o.x, 0, o.z); g.rotation.y = physRad(dk); bx(g, 2.75, 3.0, 0.06, M3(0xcbd5e1, { metalness: 0.5 }), 0, 1.85, 0); bx(g, 0.04, 2.9, 0.08, M3(0x334155), 0, 1.85, 0.02); const s = letreroProc(sello, '#b91c1c'); s.position.set(0, 1.4, 0.3); g.add(s); procGroup().add(g); }
      procPanel({
        title: '🔒 Precinto de seguridad', cancel: false,
        html: `${nota(`Instalaste en las puertas el precinto plástico numerado <strong class="font-mono text-base">${sello}</strong>. Regístralo exactamente igual: el cliente lo compara al recibir.`)}
          <label class="block">Número del precinto para el manifiesto y la remisión<input name="sello" autocomplete="off" class="w-full border rounded px-2 py-1.5 mt-0.5 font-mono uppercase"></label>
          <div class="font-bold">Si al llegar donde el cliente el precinto está roto o no coincide, ¿qué se hace?</div>
          ${radios('roto', [['a', 'Se entrega igual para no perder tiempo'], ['b', 'Se deja constancia en la remisión, el cliente verifica la carga contra la lista de empaque y se reporta la novedad al CEDI'], ['c', 'Se pone otro precinto y no se dice nada']])}`,
        onOk: b => {
          const s = String(val(b, 'sello')).trim().toUpperCase(), ro = val(b, 'roto');
          if (!s || !ro) return 'Escribe el número del precinto y responde la pregunta.';
          const ok = s === sello, okR = ro === 'b';
          procSet('precinto', ok); procSet('precRoto', okR); microReset();
          procResultado('Cierre del furgón', [[ok, ok ? `Precinto ${sello} registrado.` : `El precinto es ${sello} y registraste ${esc(s)}: el cliente rechazaría la entrega por precinto no coincidente.`],
            [okR, okR ? 'Precinto roto: constancia, verificación y reporte de la novedad.' : 'Precinto roto: siempre se deja constancia y se verifica la carga antes de recibir.']], done);
          return true;
        }
      });
      return 'wait';
    }
  }], () => {}); // termina al confirmar el panel (procResultado llama a done)
});

// ------------------------------------------------------------------ 6. llamada al cliente (guía 01)
const TIPOS_CLIENTE = {
  dificil: { n: 'difícil (molesto por un retraso anterior)', obj: '“La vez pasada llegaron dos horas tarde. ¿Por qué debería creerles ahora?”', ok: 'Lo entiendo y le ofrezco disculpas por ese retraso. Hoy la entrega está programada entre las 10:00 y las 10:30 y le confirmo por WhatsApp cuando salgamos.', mal: ['Eso no fue culpa mía, hable con otra persona.', 'Si no le sirve, cancelamos el pedido.'] },
  indeciso: { n: 'indeciso (no sabe si recibir hoy)', obj: '“No sé… ¿y si mejor mañana? O no, hoy… no estoy seguro.”', ok: 'Le propongo dos opciones: hoy entre las 10:00 y las 10:30 o mañana a las 8:00. ¿Cuál le queda mejor?', mal: ['Decida rápido que tengo más llamadas.', 'Entonces le llevamos cuando podamos.'] },
  cordial: { n: 'cordial', obj: '“Perfecto. ¿Pueden entrar por la puerta de atrás?”', ok: 'Claro que sí. Registro el ingreso por la puerta de atrás y se lo informo al conductor.', mal: ['No, siempre entramos por adelante.', 'Eso lo decide el conductor allá.'] }
};
function protocoloLlamada(ord, cli, done) {
  const r = rngProc(ord, 'llamada'), tipo = elegir(r, Object.keys(TIPOS_CLIENTE)), T = TIPOS_CLIENTE[tipo], emp = ensureWarehouse(Session.activeWarehouseOwnerId).company.name || 'nuestro CEDI';
  const etapas = [
    ['1. Saludo e identificación', [`Buenos días, le habla (su nombre) de ${emp}. ¿Hablo con ${cli}?`, '¿Aló? ¿Quién es?', 'Hola, es para lo del pedido.']],
    ['2. Motivo de la llamada', [`Lo llamo para confirmar la entrega de su pedido ${ord.code} hoy, en la dirección registrada.`, 'Le llamo porque ya vamos para allá.', 'Necesito que esté atento todo el día.']],
    [`3. El cliente es ${T.n}: ${T.obj}`, [T.ok, ...T.mal]],
    ['4. Cierre y despedida', ['Le confirmo: entrega hoy, recibe usted y firma la remisión. Gracias por atendernos, que tenga buen día.', 'Listo, chao.', 'Bueno, ya veremos.']]
  ].map(([t, ops]) => { const o = ops.map((x, i) => [i, x]); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return [t, o]; });
  procPanel({
    title: '📞 Llamada al cliente · protocolo telefónico', cancel: false, wide: true,
    html: `${nota(`Antes de salir, el despachador llama a <strong>${esc(cli)}</strong> para confirmar la entrega. Elige en cada momento lo que dirías (escucha activa, empatía y asertividad).`)}
      ${etapas.map(([t, o], k) => `<div class="font-bold mt-1">${esc(t)}</div>${radios('e' + k, o.map(([i, x]) => [i, esc(x)]))}`).join('')}`,
    onOk: b => {
      const resp = etapas.map((_, k) => val(b, 'e' + k)); if (resp.some(x => x === '')) return 'Responde los cuatro momentos de la llamada.';
      const bien = resp.filter(x => x === '0').length;
      procSet('llamada', bien); procSet('llamadaN', 4);
      procResultado('Resultado de la llamada', [
        ...etapas.map(([t], k) => [resp[k] === '0', `${t.split(':')[0]}: ${resp[k] === '0' ? 'adecuado' : 'no sigue el protocolo'}`]),
        [null, `Cliente ${T.n}: escucha sin interrumpir, reconoce la molestia y ofrece opciones concretas.`]
      ], done);
      return true;
    }
  });
}
proceso('llamada', 65, (s, o) => s.cargue && o.type === 'outbound' && guiaOn('g01'), (ord, done) => {
  const stops = (S3D.cargueLog && S3D.cargueLog.stops) || paradasDeOrden(ord);
  protocoloLlamada(ord, stops[0] ? stops[0].n : (ord.partner || 'el cliente'), done);
});

// Volumen en la evaluación del plan de cargue (15-cargue.js)
function itemVolumenCargue(ord, veh) {
  if (!guiaAlguna('g07', 'g08')) return null;
  const cu = cubicajeOrden(ord), cap = volCarroza(veh.id);
  return { ok: cu.m3Unit <= cap, txt: `Volumen: ${cu.m3Unit.toFixed(1)} m³ de ${cap.toFixed(1)} m³ de la carrocería (${Math.round(cu.m3Unit / cap * 100)}%)` };
}
// Ficha técnica desde la terminal WMS
$on('btn-wms-ficha-veh', 'click', () => {
  const vid = $id('wms-vehicle') && $id('wms-vehicle').value;
  if (!vid) { sfx.err(); return showToast('Elige primero un vehículo en la terminal.', 'warn'); }
  procPanel({ title: '🚚 Ficha técnica del vehículo', html: fichaVehiculoHTML(vid), ok: 'Cerrar', cancel: false });
});
