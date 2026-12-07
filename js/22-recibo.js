'use strict';
// =========================================================================
// GUÍA 05 · RECIBO E INSPECCIÓN · ALMACENAMIENTO (manual, cap. 6) · GUÍA 02 · ESTIBAS
// En las órdenes de recibo (inbound) e integrales:
//   Muelle:   cita de recibo + cotejo orden de compra / remisión / factura (con el logo de su bodega)
//             conteo físico estiba por estiba (3D): cajas, vencimiento y temperatura
//   Calidad:  producto no conforme a la zona de cuarentena con etiqueta roja (guía 09)
//   Rack:     estiba adecuada y su capacidad (guía 02), ubicación ABC y segregación,
//             capacidad por familia y registro en el kardex (promedio ponderado)
//   Mezanine: inventario cíclico (exactitud del inventario)
// =========================================================================
const esRecibo = (s, o) => o.type !== 'outbound' && s.tarea === 'muelle' && S3D.wmsStepIdx === 0;
const esPutaway = (s, o) => o.type !== 'outbound' && s.tarea === 'rack';
const fmtFecha = d => d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtCOP2 = n => '$ ' + Math.round(n).toLocaleString('es-CO');
const HOY = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
const masDias = n => { const d = HOY(); d.setDate(d.getDate() + n); return d; };
const precioRef = f => 1500 + (seedOf('precio' + f.sku) % 60) * 450; // precio unitario de referencia (COP)

function encabezadoEmpresa(titulo, numero) {
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId), c = wh.company || {};
  return `<div class="flex items-center gap-2 border-b pb-1 mb-1">
    ${c.logoDataUrl ? `<img src="${esc(c.logoDataUrl)}" alt="" class="w-8 h-8 object-contain">` : '<span class="text-lg">🏢</span>'}
    <div class="flex-1 min-w-0"><div class="font-extrabold truncate">${esc(c.name || 'Mi CEDI')}</div><div class="text-[10px] text-slate-500">${esc(titulo)} N.º ${esc(numero)}</div></div></div>`;
}

// ------------------------------------------------------------------ caso del recibo (estable por orden)
const REC = { ord: null, caso: null, pts: [] };
function casoRecibo(ord) {
  if (REC.ord === ord.id && REC.caso) return REC.caso;
  const r = rngProc(ord, 'recibo'), fichas = fichasDeOrden(ord).slice(0, 4);
  const docDif = guiaOn('g05') ? elegir(r, ['ninguna', 'cantidad', 'precio', 'nopedido']) : 'ninguna';
  const tarde = r() < 0.4;
  const estibas = fichas.map((f, i) => {
    const cajas = Math.ceil(f.qty / f.unCaja), k = Math.max(2, Math.min(10, Math.ceil(cajas / 4))), t = Math.max(1, Math.ceil(cajas / k));
    return { f, k, t, cajas, falta: 0, venc: masDias(f.tipo === 'perecedera' ? 12 + Math.floor(r() * 20) : 180 + Math.floor(r() * 300)), temp: f.temp ? Math.round((f.temp[0] + (f.temp[1] - f.temp[0]) * r()) * 10) / 10 : null, lote: 'L' + (2600 + Math.floor(r() * 900)) };
  });
  // Una sola novedad física por orden (si la guía 05 está activa)
  if (guiaOn('g05') && estibas.length) {
    const e = estibas[Math.floor(r() * estibas.length)], tipo = elegir(r, ['falta', 'vencido', e.f.temp ? 'temp' : 'falta', 'ninguna']);
    if (tipo === 'falta') e.falta = 1 + Math.floor(r() * Math.min(3, e.k - 1));
    if (tipo === 'vencido') e.venc = masDias(-(2 + Math.floor(r() * 10)));
    if (tipo === 'temp' && e.f.temp) e.temp = e.f.temp[1] + 3 + Math.round(r() * 40) / 10;
  }
  REC.ord = ord.id; REC.caso = { docDif, tarde, estibas, oc: 'OC-' + (4000 + (seedOf(ord.id) % 5000)), cita: '08:00', llegada: tarde ? '08:50' : '07:55' };
  return REC.caso;
}
alPrepararOrden(() => { REC.ord = null; REC.caso = null; REC.pts = []; });

// ------------------------------------------------------------------ cotejo documental
function lineasDoc(caso, doc) {
  return caso.estibas.map((e, i) => {
    let q = e.f.qty, p = precioRef(e.f);
    if (doc === 'rem' && caso.docDif === 'cantidad' && i === 0) q = Math.max(1, q - e.f.unCaja);
    if (doc === 'fac' && caso.docDif === 'precio' && i === 0) p = Math.round(p * 1.12);
    return { sku: e.f.sku, n: e.f.name, q, p };
  }).concat(caso.docDif === 'nopedido' && doc !== 'oc' ? [{ sku: 'SKU-X9', n: 'Producto no solicitado', q: 24, p: 3200 }] : []);
}
function tablaDoc(ls, precios) {
  return `<table class="w-full text-[10px]"><thead><tr class="text-slate-500"><th class="text-left">SKU</th><th class="text-left">Producto</th><th>Cant.</th>${precios ? '<th>Vr. unit.</th>' : ''}</tr></thead><tbody>
    ${ls.map(l => `<tr class="border-t"><td class="font-mono">${esc(l.sku)}</td><td>${esc(l.n)}</td><td class="text-center">${l.q}</td>${precios ? `<td class="text-right">${fmtCOP2(l.p)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}
proceso('doc_recibo', 12, (s, o) => esRecibo(s, o) && guiaOn('g05'), (ord, done) => {
  const c = casoRecibo(ord), prov = ord.partner || 'Proveedor';
  procPanel({
    title: `📄 Recibo documental · ${ord.code}`, wide: true, cancel: false,
    html: `${nota(`Cita de recibo: <strong>${c.cita}</strong> · el vehículo de ${esc(prov)} llegó a las <strong>${c.llegada}</strong>. Antes de descargar, coteja la orden de compra con la remisión y la factura del proveedor.`)}
      <div class="grid md:grid-cols-3 gap-2">
        ${caja('Orden de compra (tu empresa)', encabezadoEmpresa('Orden de compra', c.oc) + `<div class="text-[10px] mb-1">Proveedor: ${esc(prov)}</div>` + tablaDoc(lineasDoc(c, 'oc'), true), 'bg-white')}
        ${caja(`Remisión de ${esc(prov)}`, `<div class="text-[10px] mb-1">Remisión N.º R-${seedOf(ord.id + 'r') % 90000 + 10000} · Ref. ${c.oc}</div>` + tablaDoc(lineasDoc(c, 'rem'), false), 'bg-white')}
        ${caja(`Factura de ${esc(prov)}`, `<div class="text-[10px] mb-1">Factura FE-${seedOf(ord.id + 'f') % 9000 + 1000} · Ref. ${c.oc}</div>` + tablaDoc(lineasDoc(c, 'fac'), true), 'bg-white')}
      </div>
      <div class="grid md:grid-cols-2 gap-3">
        <div><div class="font-bold mb-1">¿Qué encontraste al cotejar?</div>${radios('dif', [['ninguna', 'Los tres documentos coinciden'], ['cantidad', 'La remisión trae una cantidad distinta a la orden de compra'], ['precio', 'La factura trae un precio distinto al de la orden de compra'], ['nopedido', 'Llegó un producto que no está en la orden de compra']])}</div>
        <div><div class="font-bold mb-1">¿Qué decides?</div>${radios('dec', [['recibir', 'Recibir normalmente'], ['novedad', 'Recibir y registrar la novedad en el acta (y avisar a compras)'], ['rechazo', 'Rechazar lo que no corresponde a la orden de compra y recibir el resto']])}
          <div class="font-bold mt-2 mb-1">El vehículo llegó a las ${c.llegada} (cita ${c.cita}):</div>${radios('cita', [['ok', 'Llegó a tiempo: se asigna muelle'], ['tarde', 'Llegó tarde: se recibe si hay muelle libre y se registra el incumplimiento de la cita']])}</div>
      </div>`,
    onOk: b => {
      const dif = val(b, 'dif'), dec = val(b, 'dec'), ci = val(b, 'cita');
      if (!dif || !dec || !ci) return 'Responde las tres preguntas.';
      const decOk = { ninguna: 'recibir', cantidad: 'novedad', precio: 'novedad', nopedido: 'rechazo' }[c.docDif];
      const okD = dif === c.docDif, okE = dec === decOk, okC = ci === (c.tarde ? 'tarde' : 'ok');
      procSet('docRec', okD && okE); procSet('cita', okC);
      const exp = { ninguna: 'los documentos coincidían', cantidad: 'la remisión no coincidía en cantidad: se recibe lo que llega y se registra el faltante', precio: 'la factura tenía otro precio: se recibe la mercancía y compras reclama la diferencia', nopedido: 'llegó un producto no pedido: se rechaza solo ese producto' }[c.docDif];
      procResultado('Resultado del cotejo', [[okD, `Diferencia: ${exp}.`], [okE, okE ? 'Decisión correcta.' : `La decisión correcta era: ${{ recibir: 'recibir normalmente', novedad: 'recibir con novedad', rechazo: 'rechazar lo no pedido' }[decOk]}.`], [okC, c.tarde ? 'La cita se incumplió: queda registrado.' : 'Llegó dentro de la cita.']], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ conteo físico en 3D
function puntoRecepcion() {
  const z = itemPorRol('recepcion'); if (z) return { x: z.x, z: z.z };
  const dk = itemPorRol('dock_in'); if (dk) return frenteDe(dk, 5);
  const st = S3D.wmsSteps[0]; return { x: st.target.x + 3, z: st.target.z + 2 };
}
proceso('conteo', 14, (s, o) => esRecibo(s, o) && guiaAlguna('g05', 'g03'), (ord, done) => {
  const c = casoRecibo(ord), base = puntoRecepcion();
  procLimpiar('rec');
  REC.pts = c.estibas.map((e, i) => {
    const x = base.x + ((i % 2) - 0.5) * 2.0, z = base.z + (Math.floor(i / 2) - 0.5) * 1.8;
    const g = estiba3D(x, z, '#c28546', Math.min(12, e.k * 1.2 | 0), 'rec', `${e.f.sku}`);
    return { x, z, e, g, label: `Estiba de ${e.f.name}` };
  });
  let bienConteo = 0, bienDec = 0;
  const policy = 'Política del CEDI: se rechaza el producto vencido o con menos de 5 días de vida útil; los refrigerados deben llegar entre 2 y 8 °C y los congelados a −18 °C o menos.';
  microStart([{
    titulo: 'Conteo físico', all: true, label: 'Cuenta e inspecciona cada estiba recibida', color: 0xeab308,
    how: 'Camina a cada estiba del muelle de recibo y pulsa E: cuenta las cajas, revisa el vencimiento y, si es refrigerada, la temperatura.', pts: REC.pts,
    act: pt => {
      const e = pt.e, f = e.f, ult = e.cajas - e.k * (e.t - 1);
      const desc = `${e.t} tendido(s): ${e.t > 1 ? `${e.t - 1} completo(s) de ${e.k} cajas y ` : ''}el último con ${Math.max(0, ult - e.falta)} cajas`;
      procPanel({
        title: `📦 Conteo e inspección · ${f.name}`, cancel: false,
        html: `${nota(policy)}
          <div class="grid grid-cols-2 gap-2">
            ${caja('Lo que dice la remisión', `<div>${esc(f.sku)} · ${esc(f.name)}</div><div>${e.cajas} cajas × ${f.unCaja} un = <strong>${e.cajas * f.unCaja}</strong> un</div>`, 'bg-white')}
            ${caja('Lo que ves en la estiba', `<div>${desc}</div><div>Rótulo: lote ${e.lote} · vence <strong>${fmtFecha(e.venc)}</strong></div>${e.temp !== null ? `<div>🌡️ Termómetro de punzón: <strong>${e.temp} °C</strong></div>` : ''}<div class="text-[10px] text-slate-500">Hoy: ${fmtFecha(HOY())}</div>`, 'bg-amber-50')}
          </div>
          <label class="block">Cajas contadas<input name="cajas" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
          <div class="font-bold">Decisión</div>${radios('dec', [['acepta', 'Aceptar'], ['novedad', 'Aceptar con novedad (faltante) en el acta'], ['rechaza', 'Rechazar (vencido o fuera de temperatura) y separar']])}`,
        onOk: b => {
          const n = num(b, 'cajas'), dec = val(b, 'dec');
          if (isNaN(n) || !dec) return 'Escribe las cajas contadas y la decisión.';
          const real = e.cajas - e.falta, dias = Math.round((e.venc - HOY()) / 864e5);
          const malo = dias < 5 || (e.temp !== null && f.temp && (e.temp > f.temp[1] || e.temp < f.temp[0] - 4));
          const decReal = malo ? 'rechaza' : e.falta ? 'novedad' : 'acepta';
          if (n === real) bienConteo++; if (dec === decReal) bienDec++;
          e.rechazada = decReal === 'rechaza'; e.novedad = decReal !== 'acepta';
          showToast(n === real && dec === decReal ? '✔ Conteo e inspección correctos.' : `✘ Eran ${real} cajas; la decisión correcta era ${{ acepta: 'aceptar', novedad: 'aceptar con novedad', rechaza: 'rechazar' }[decReal]}.`, n === real && dec === decReal ? 'success' : 'warn');
          setTimeout(() => microDonePt(pt), 0); return true;
        }
      });
      return 'wait';
    }
  }], () => { procSet('conteo', bienConteo); procSet('conteoN', REC.pts.length); procSet('inspDec', bienDec); done(); });
});

// ------------------------------------------------------------------ cuarentena (producto no conforme, guía 09)
proceso('cuarentena', 20, (s, o) => o.type !== 'outbound' && s.isQC && !s.isMezzanine && guiaAlguna('g09', 'g05') && (o.hasDamage || (REC.caso && REC.caso.estibas.some(e => e.rechazada))), (ord, done) => {
  const qc = itemPorRol('qc_table', 'qc'), p = qc ? frenteDe(qc, 3.2, 2.5) : { x: S3D.playerPos.x + 3, z: S3D.playerPos.z };
  const lugar = puntoLibre(p.x, p.z);
  procLimpiar('cuar');
  const g = new THREE.Group(); g.userData.tag = 'cuar'; g.position.set(lugar.x, 0, lugar.z);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.35, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; g.add(m);
  const s = letreroProc('CUARENTENA', '#dc2626'); s.position.set(0, 2.2, 0); g.add(s); procGroup().add(g);
  const malas = (REC.caso && REC.caso.estibas.filter(e => e.rechazada)) || [];
  const quien = malas.length ? malas.map(e => e.f.name).join(', ') : 'la carga averiada';
  S3D.carryingCargo = true; if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.remove('hidden');
  microStart([{
    titulo: 'Producto no conforme', label: `Lleva ${quien} a la zona de CUARENTENA`, color: 0xdc2626,
    how: 'Camina con la mercancía no conforme hasta el recuadro rojo y pulsa E para identificarla con etiqueta roja.', pts: [{ x: lugar.x, z: lugar.z, label: 'Zona de cuarentena' }], radius: 2.6,
    act: () => {
      procPanel({
        title: '🟥 Etiqueta de producto no conforme', cancel: false,
        html: `${nota(`Separa e identifica: ${esc(quien)}.`)}
          <div class="font-bold">Motivo</div>${radios('mot', [['averia', 'Avería o empaque dañado'], ['venc', 'Vencido o vida útil insuficiente'], ['temp', 'Fuera de temperatura'], ['falt', 'Faltante']])}
          <div class="font-bold">¿Qué sigue con el producto?</div>${radios('trat', [['vender', 'Se ubica en el rack para vender primero'], ['espera', 'Queda separado y bloqueado en el sistema hasta que calidad y el proveedor decidan (devolución, reproceso o destrucción)'], ['botar', 'Se bota de inmediato sin registro']])}`,
        onOk: b => {
          const mot = val(b, 'mot'), tr = val(b, 'trat'); if (!mot || !tr) return 'Completa la etiqueta roja.';
          const e = malas[0], motReal = ord.hasDamage && !e ? 'averia' : e && e.temp !== null && e.f.temp && e.temp > e.f.temp[1] ? 'temp' : e ? 'venc' : 'averia';
          const ok = tr === 'espera', okM = mot === motReal || (ord.hasDamage && mot === 'averia');
          procSet('cuarentena', ok && okM); microReset();
          S3D.carryingCargo = false; if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.add('hidden');
          procResultado('Producto no conforme', [[okM, okM ? 'Motivo bien identificado.' : 'El motivo no corresponde a lo encontrado en el recibo.'], [ok, ok ? 'Separado, identificado y bloqueado hasta definir su destino.' : 'El producto no conforme se separa y se bloquea; nunca se vende ni se bota sin registro.']], done);
          return true;
        }
      });
      return 'wait';
    }
  }], () => {});
});

// ------------------------------------------------------------------ estiba y capacidad (guía 02)
const ESTIBAS_TIPO = {
  madera_am: { n: 'Madera americana 1,2 × 1,0 m (4 entradas)', est: 4000, din: 1500, rack: 1000, alim: false },
  plastica: { n: 'Plástica 1,2 × 1,0 m (higiénica, lavable)', est: 5000, din: 1250, rack: 900, alim: true },
  europea: { n: 'Europea 1,2 × 0,8 m (madera)', est: 4000, din: 1500, rack: 1000, alim: false },
  nimf: { n: 'Madera tratada NIMF-15 (exportación)', est: 4000, din: 1500, rack: 1000, alim: false }
};
proceso('estiba', 30, (s, o) => esPutaway(s, o) && guiaOn('g02'), (ord, done) => {
  const f = fichasDeOrden(ord)[0], c = Math.ceil(f.qty / f.unCaja), kg = Math.round(Math.min(c, 40) * f.kgCaja + 25);
  const alimento = f.tipo === 'perecedera' || /alimento|comida|arroz|az[uú]car|caf[eé]|galleta|panela|harina|aceite|leche|bebida/i.test(f.name);
  procPanel({
    title: `🪵 Estiba para almacenar ${esc(f.name)}`, cancel: false, wide: true,
    html: `${nota(`La estiba lleva ${Math.min(c, 40)} cajas de ${f.kgCaja} kg + 25 kg de la estiba = <strong>${fmtKg(kg)}</strong>. Va a un rack selectivo. El estándar en Colombia es la estiba americana de 1,2 × 1,0 m.`)}
      <table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left">Estiba</th><th>Estática (en piso)</th><th>Dinámica (con equipo)</th><th>En rack</th></tr></thead><tbody>
      ${Object.values(ESTIBAS_TIPO).map(t => `<tr class="border-t"><td>${t.n}</td><td class="text-center">${fmtKg(t.est)}</td><td class="text-center">${fmtKg(t.din)}</td><td class="text-center">${fmtKg(t.rack)}</td></tr>`).join('')}</tbody></table>
      <div class="font-bold">¿Qué estiba usas?</div>${radios('tipo', Object.entries(ESTIBAS_TIPO).map(([k, t]) => [k, t.n]))}
      <div class="font-bold">¿La carga puede ir al rack con esa estiba?</div>${radios('rack', [['si', 'Sí: el peso no supera la capacidad en rack'], ['no', 'No: supera la capacidad en rack; se reparte en dos estibas']])}`,
    onOk: b => {
      const t = val(b, 'tipo'), rk = val(b, 'rack'); if (!t || !rk) return 'Elige la estiba y responde si puede ir al rack.';
      const T = ESTIBAS_TIPO[t], okT = alimento ? t === 'plastica' : (t === 'madera_am' || t === 'plastica'), okR = rk === (kg <= T.rack ? 'si' : 'no');
      procSet('estiba', okT && okR);
      procResultado('Estiba y capacidad', [[okT, okT ? 'Estiba adecuada.' : alimento ? 'Para alimentos y cadena de frío se usa estiba plástica (higiénica y lavable).' : 'Para carga general nacional se usa la americana de 1,2 × 1,0 m (o plástica).'],
        [okR, `${fmtKg(kg)} frente a ${fmtKg(T.rack)} en rack: ${kg <= T.rack ? 'sí puede ir al rack' : 'se debe repartir'}.`], [null, 'Estática: la estiba quieta en el piso. Dinámica: la estiba en movimiento sobre el equipo. En rack: apoyada solo en los largueros (es la menor).']], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ ubicación, segregación y capacidad
proceso('ubicacion', 32, (s, o) => esPutaway(s, o) && guiaAlguna('g05', 'g09'), (ord, done) => {
  const f = fichasDeOrden(ord)[0], r = rngProc(ord, 'abc'), abc = elegir(r, ['A', 'B', 'C']), pesada = f.kgCaja >= 14;
  const racks = itemsPorRol('rack', 'picking_rack'), pos = racks.reduce((a, i) => a + (i.pallets || 24), 0) || 24;
  const cajasEst = Math.max(8, Math.floor(1.2 / (f.alto / 100)) * Math.max(1, Math.floor((120 * 100) / (f.largo * f.ancho))));
  procPanel({
    title: `📍 Ubicación de ${esc(f.name)}`, cancel: false, wide: true,
    html: `${nota(`Rotación del producto: <strong>${abc}</strong> (A = alta, C = baja) · caja de ${f.kgCaja} kg · tipo: <strong>${TIPOS_CARGA[f.tipo]}</strong>${f.fragil ? ' · frágil' : ''}.`)}
      <div class="grid md:grid-cols-2 gap-3"><div>
        <div class="font-bold">Zona</div>${radios('zona', [['cerca', 'Cerca del despacho / picking (recorridos cortos)'], ['general', 'Rack general (zona media o del fondo)'], ['segregada', 'Zona segregada y señalizada, lejos de alimentos']])}
      </div><div>
        <div class="font-bold">Nivel del rack</div>${radios('nivel', [['1', 'Nivel 1 (piso)'], ['2', 'Nivel 2'], ['3', 'Nivel 3'], ['4', 'Nivel 4 (alto)']])}
      </div></div>
      ${caja('Capacidad de almacenamiento de esta familia', `<div>Tu bodega tiene <strong>${pos}</strong> posiciones de estiba en racks. Cada estiba de este producto lleva <strong>${cajasEst}</strong> cajas de <strong>${f.unCaja}</strong> unidades.</div>
        <label class="block mt-1">¿Cuántas unidades caben si todo el rack fuera para este producto?<input name="cap" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>`)}`,
    onOk: b => {
      const z = val(b, 'zona'), n = Number(val(b, 'nivel')), cap = num(b, 'cap');
      if (!z || !n || isNaN(cap)) return 'Elige zona, nivel y calcula la capacidad.';
      const zReal = f.tipo === 'peligrosa' ? 'segregada' : abc === 'A' ? 'cerca' : 'general';
      const okZ = z === zReal, okN = pesada || f.fragil ? n <= 2 : abc === 'A' ? n <= 2 : true, capReal = pos * cajasEst * f.unCaja, okC = cap === capReal;
      procSet('ubic', okZ && okN); procSet('capac', okC);
      procResultado('Ubicación y capacidad', [[okZ, f.tipo === 'peligrosa' ? 'La mercancía peligrosa va segregada, señalizada y lejos de alimentos.' : abc === 'A' ? 'Rotación A: cerca del despacho para recorrer menos.' : `Rotación ${abc}: va en el rack general.`],
        [okN, pesada ? 'Las cajas pesadas van en los niveles bajos.' : f.fragil ? 'Lo frágil no va alto ni debajo de carga pesada.' : abc === 'A' ? 'Lo de alta rotación, en niveles bajos (más rápido de alistar).' : 'Nivel adecuado.'],
        [okC, `Capacidad = posiciones × cajas por estiba × unidades por caja = ${pos} × ${cajasEst} × ${f.unCaja} = ${capReal.toLocaleString('es-CO')} unidades.`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ kardex (promedio ponderado)
proceso('kardex', 34, (s, o) => esPutaway(s, o) && guiaAlguna('g05', 'g10'), (ord, done) => {
  const f = fichasDeOrden(ord)[0], r = rngProc(ord, 'kardex');
  const q0 = 50 + Math.floor(r() * 300), c0 = precioRef(f), v0 = q0 * c0, q1 = f.qty, c1 = Math.round(c0 * (0.92 + r() * 0.16));
  const q = q0 + q1, v = v0 + q1 * c1, prom = v / q;
  procPanel({
    title: `📒 Kardex · ${esc(f.sku)} ${esc(f.name)}`, cancel: false, wide: true,
    html: `${nota('Registra la entrada con el método de <strong>promedio ponderado</strong>: nuevo costo promedio = valor total del saldo ÷ cantidad del saldo.')}
      <table class="w-full text-[11px] border"><thead class="bg-slate-100"><tr><th class="text-left p-1">Fecha</th><th class="text-left">Detalle</th><th>Entrada (cant × costo)</th><th>Saldo cant.</th><th>Costo prom.</th><th>Saldo valor</th></tr></thead><tbody>
        <tr class="border-t"><td class="p-1">${fmtFecha(masDias(-7))}</td><td>Saldo anterior</td><td></td><td class="text-center">${q0}</td><td class="text-right">${fmtCOP2(c0)}</td><td class="text-right">${fmtCOP2(v0)}</td></tr>
        <tr class="border-t bg-amber-50"><td class="p-1">${fmtFecha(HOY())}</td><td>Entrada ${esc(ord.code)}</td><td class="text-center">${q1} × ${fmtCOP2(c1)}</td>
          <td><input name="q" inputmode="numeric" class="w-20 border rounded px-1 py-1"></td><td><input name="p" inputmode="decimal" class="w-24 border rounded px-1 py-1"></td><td><input name="v" inputmode="numeric" class="w-28 border rounded px-1 py-1"></td></tr>
      </tbody></table>`,
    onOk: b => {
      const qq = num(b, 'q'), pp = num(b, 'p'), vv = num(b, 'v');
      if ([qq, pp, vv].some(isNaN)) return 'Llena saldo en cantidad, costo promedio y saldo en valor (solo números).';
      const okQ = qq === q, okV = Math.abs(vv - v) <= Math.max(2, v * 0.002), okP = Math.abs(pp - prom) <= Math.max(1, prom * 0.005);
      procSet('kardex', okQ && okV && okP);
      procResultado('Kardex', [[okQ, `Saldo en cantidad: ${q0} + ${q1} = ${q}`], [okV, `Saldo en valor: ${fmtCOP2(v0)} + ${q1} × ${fmtCOP2(c1)} = ${fmtCOP2(v)}`], [okP, `Costo promedio: ${fmtCOP2(v)} ÷ ${q} = ${fmtCOP2(prom)} (${prom.toFixed(2)})`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ inventario cíclico (auditoría)
proceso('inv_ciclico', 40, (s, o) => o.type !== 'outbound' && s.isMezzanine && guiaAlguna('g05', 'g10'), (ord, done) => {
  const f = fichasDeOrden(ord)[0], r = rngProc(ord, 'ciclico'), sis = 100 + Math.floor(r() * 400), dif = elegir(r, [0, -3, -6, 4, -2]), fis = sis + dif;
  const ex = (1 - Math.abs(dif) / sis) * 100;
  procPanel({
    title: `🧮 Inventario cíclico · ubicación R-0${1 + Math.floor(r() * 8)}-N${1 + Math.floor(r() * 4)}`, cancel: false,
    html: `${nota(`Conteo de la ubicación de <strong>${esc(f.name)}</strong> desde el mezanine. El sistema dice <strong>${sis}</strong> unidades; contaste <strong>${fis}</strong>.`)}
      <label class="block">Diferencia (físico − sistema)<input name="d" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
      <label class="block">Exactitud del inventario (%) = (1 − |diferencia| ÷ sistema) × 100<input name="e" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
      <div class="font-bold">¿Qué haces?</div>${radios('acc', [['nada', 'Nada: el sistema manda'], ['ajuste', 'Reconteo, investigar la causa y registrar el ajuste aprobado por el jefe'], ['cambiar', 'Cambiar el número del sistema sin decir nada']])}`,
    onOk: b => {
      const d = num(b, 'd'), e = num(b, 'e'), a = val(b, 'acc'); if (isNaN(d) || isNaN(e) || !a) return 'Calcula la diferencia, la exactitud y elige la acción.';
      const okD = d === dif, okE = Math.abs(e - ex) <= 0.15, okA = dif === 0 ? a !== 'cambiar' : a === 'ajuste';
      procSet('ciclico', okD && okE && okA);
      procResultado('Inventario cíclico', [[okD, `Diferencia: ${fis} − ${sis} = ${dif}`], [okE, `Exactitud: ${ex.toFixed(2)} % (meta del CEDI: 98 % o más)`], [okA, dif ? 'Ante una diferencia: reconteo, causa y ajuste aprobado.' : 'Sin diferencia: se registra el conteo.']], done);
      return true;
    }
  });
});
