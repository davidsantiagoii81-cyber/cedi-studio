'use strict';
// =========================================================================
// GUÍA 06 · ALISTAMIENTO · GUÍA 04 · EMPAQUE, EMBALAJE Y UNITARIZACIÓN
// GUÍA 07 · CONSOLIDACIÓN · GUÍA 00 · TIPO Y NATURALEZA DE LA CARGA
// Orden de despacho:
//   Picking: método y tecnología de alistamiento, orden de picking con ubicaciones;
//            el aprendiz recorre cada ubicación (3D), elige el lote (FEFO/FIFO) y la cantidad.
//            Productividad en líneas por hora. Levantamiento manual seguro (máx. 25 kg).
//   Packing: tipo de carga, niveles de empaque, armado del pallet (tendidos), rótulos ISO 780,
//            consolidación por destino y tipo de contenedor.
// =========================================================================
const esPicking = (s, o) => o.type === 'outbound' && s.tarea === 'picking';
const esPacking = (s, o) => o.type === 'outbound' && s.tarea === 'packing';
const barajar = (r, a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

// ------------------------------------------------------------------ ubicaciones de picking
const PICK = { lineas: [], t0: 0 };
function ubicacionesPicking(ord) {
  const racks = itemsPorRol('picking_rack', 'rack');
  const st = S3D.wmsSteps[S3D.wmsStepIdx], fichas = fichasDeOrden(ord).slice(0, 5), r = rngProc(ord, 'picking');
  return fichas.map((f, i) => {
    let p;
    if (racks.length) {
      const it = racks[i % racks.length], off = ((Math.floor(i / racks.length) % 3) - 1) * Math.min(2.2, it.w / 3);
      p = frenteDe(it, it.d / 2 + 1.1, off);
    } else p = { x: st.target.x + (i - fichas.length / 2) * 2.2, z: st.target.z + 1.5 };
    const nivel = 1 + Math.floor(r() * 3), cod = `PK-${String(i + 1).padStart(2, '0')}-N${nivel}`;
    const perec = f.tipo === 'perecedera';
    // Dos lotes en la ubicación: FEFO (perecederos: el que vence primero) o FIFO (el que entró primero)
    const l1 = { lote: 'L' + (2500 + Math.floor(r() * 400)), venc: masDias(perec ? 6 + Math.floor(r() * 6) : 200 + Math.floor(r() * 100)), ent: masDias(-(20 + Math.floor(r() * 10))) };
    const l2 = { lote: 'L' + (2900 + Math.floor(r() * 400)), venc: masDias(perec ? 15 + Math.floor(r() * 10) : 150 + Math.floor(r() * 40)), ent: masDias(-(3 + Math.floor(r() * 8))) };
    const correcto = perec ? (l1.venc < l2.venc ? l1.lote : l2.lote) : (l1.ent < l2.ent ? l1.lote : l2.lote);
    return { x: p.x, z: p.z, label: `Ubicación ${cod}`, f, cod, lotes: barajar(r, [l1, l2]), correcto, perec };
  });
}
function tablaOrdenPicking(ord, ls) {
  return `<table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left">Ubicación</th><th class="text-left">SKU</th><th class="text-left">Producto</th><th>Cant.</th></tr></thead><tbody>
    ${ls.map(l => `<tr class="border-t"><td class="font-mono font-bold">${l.cod}</td><td class="font-mono">${esc(l.f.sku)}</td><td>${esc(l.f.name)}</td><td class="text-center">${l.f.qty}</td></tr>`).join('')}</tbody></table>`;
}

// ------------------------------------------------------------------ método y tecnología
const ESCENARIOS_PICKING = [
  { txt: 'Hoy llegó un solo pedido grande con varias referencias distintas.', met: 'pedido' },
  { txt: 'Hay 30 pedidos pequeños de tiendas que piden casi los mismos productos.', met: 'lotes' },
  { txt: 'La bodega es grande y cada auxiliar trabaja solo en su zona; el pedido se une en packing.', met: 'zonas' },
  { txt: 'Los pedidos se liberan por horarios de salida de los camiones (8:00, 11:00 y 15:00).', met: 'oleadas' }
];
const ESCENARIOS_TEC = [
  { txt: 'El alistamiento es en el cuarto frío, con guantes térmicos y las manos ocupadas.', tec: 'voz' },
  { txt: 'Muchas referencias pequeñas de alta rotación en un flow rack; se busca velocidad.', tec: 'luz' },
  { txt: 'Se controla cada caja con su código y se confirma la cantidad en la terminal.', tec: 'rf' },
  { txt: 'Se necesita leer estibas completas a distancia, sin línea de vista.', tec: 'rfid' }
];
proceso('metodo_picking', 10, (s, o) => esPicking(s, o) && guiaOn('g06'), (ord, done) => {
  const r = rngProc(ord, 'metodo'), e1 = elegir(r, ESCENARIOS_PICKING), e2 = elegir(r, ESCENARIOS_TEC);
  PICK.lineas = ubicacionesPicking(ord);
  procPanel({
    title: `🛒 Orden de picking · ${ord.code}`, cancel: false, wide: true,
    html: `${caja('Orden de picking', encabezadoEmpresa('Orden de picking', ord.code) + tablaOrdenPicking(ord, PICK.lineas), 'bg-white')}
      <div class="grid md:grid-cols-2 gap-3"><div>
        <div class="font-bold mb-1">Situación: ${esc(e1.txt)} ¿Qué método de picking aplicas?</div>${radios('met', [['pedido', 'Por pedido (un pedido a la vez)'], ['lotes', 'Por lotes (varios pedidos juntos y luego se separan)'], ['zonas', 'Por zonas (cada auxiliar en su zona)'], ['oleadas', 'Por oleadas (por horarios)']])}
      </div><div>
        <div class="font-bold mb-1">Situación: ${esc(e2.txt)} ¿Qué tecnología conviene?</div>${radios('tec', [['rf', 'Terminal RF con lector de código de barras'], ['voz', 'Picking por voz (voice picking)'], ['luz', 'Pick-to-light (luces en la ubicación)'], ['rfid', 'RFID (etiquetas de radiofrecuencia)']])}
      </div></div>`,
    onOk: b => {
      const m = val(b, 'met'), t = val(b, 'tec'); if (!m || !t) return 'Elige el método y la tecnología.';
      procSet('metodo', m === e1.met); procSet('tecno', t === e2.tec);
      procResultado('Método y tecnología', [[m === e1.met, m === e1.met ? 'Método adecuado para la situación.' : `Para esa situación conviene el picking ${{ pedido: 'por pedido', lotes: 'por lotes', zonas: 'por zonas', oleadas: 'por oleadas' }[e1.met]}.`],
        [t === e2.tec, t === e2.tec ? 'Tecnología adecuada.' : `Ahí conviene ${{ rf: 'la terminal RF con código de barras', voz: 'el picking por voz (manos libres)', luz: 'el pick-to-light', rfid: 'el RFID' }[e2.tec]}.`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ recorrido de picking (3D)
proceso('ruta_picking', 12, (s, o) => esPicking(s, o) && guiaAlguna('g06', 'g05'), (ord, done) => {
  if (!PICK.lineas.length) PICK.lineas = ubicacionesPicking(ord);
  const pts = PICK.lineas.map(l => Object.assign({}, l));
  let err = 0, fefo = 0; PICK.t0 = Date.now();
  procLimpiar('pick');
  pts.forEach(p => { const s = letreroProc(p.cod, '#0e7490'); s.position.set(p.x, 2.6, p.z); s.userData.tag = 'pick'; procGroup().add(s); });
  microStart([{
    titulo: 'Picking', all: true, label: 'Recorre las ubicaciones de la orden de picking', color: 0x06b6d4,
    how: `Ve a cada ubicación (${pts.map(p => p.cod).join(', ')}) y pulsa E para extraer el producto con el lote correcto.`, pts, radius: 2.6,
    act: pt => {
      if (pt.f.kgCaja > 25 && !S3D.equip) { sfx.err(); procAdd('manualKg'); showToast(`🏋️ La caja pesa ${pt.f.kgCaja} kg: más de 25 kg no se levanta a mano. Usa un carro o una zorra (F).`, 'warn'); return false; }
      procPanel({
        title: `📟 ${pt.cod} · ${esc(pt.f.name)}`, cancel: false,
        html: `${nota(`Orden: <strong>${pt.f.qty}</strong> unidades de ${esc(pt.f.sku)}. ${pt.perec ? 'Producto perecedero: aplica <strong>FEFO</strong> (sale primero lo que vence primero).' : 'Producto no perecedero: aplica <strong>FIFO</strong> (sale primero lo que entró primero).'}`)}
          <div class="font-bold">Lotes en la ubicación</div>${radios('lote', pt.lotes.map(l => [l.lote, `Lote <strong>${l.lote}</strong> · entró ${fmtFecha(l.ent)} · vence ${fmtFecha(l.venc)}`]))}
          <label class="block">Cantidad extraída (unidades)<input name="q" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>`,
        onOk: b => {
          const l = val(b, 'lote'), q = num(b, 'q'); if (!l || isNaN(q)) return 'Elige el lote y escribe la cantidad.';
          const okL = l === pt.correcto, okQ = q === pt.f.qty;
          if (okL) fefo++; if (!okQ) err++; if (!okL) err++;
          sfx.beep(okL && okQ ? 1300 : 300, 0.08, 'square');
          showToast(okL && okQ ? '✔ Escaneo correcto.' : `✘ ${!okL ? `Lote equivocado (era ${pt.correcto}). ` : ''}${!okQ ? `Cantidad: la orden pide ${pt.f.qty}.` : ''}`, okL && okQ ? 'success' : 'warn');
          setTimeout(() => microDonePt(pt), 0); return true;
        }
      });
      return 'wait';
    }
  }], () => {
    const horas = Math.max(1 / 3600, (Date.now() - PICK.t0) / 3.6e6), lph = pts.length / horas;
    procSet('pickErr', err); procSet('fefo', fefo === pts.length); procSet('lineas', pts.length); procSet('lph', Math.round(lph));
    procLimpiar('pick');
    procResultado('Resultado del alistamiento', [[!err, err ? `${err} error(es) de lote o cantidad.` : 'Sin errores de lote ni cantidad.'],
      [fefo === pts.length, `${pts[0] && pts[0].perec ? 'FEFO' : 'FIFO'} aplicado en ${fefo} de ${pts.length} líneas.`],
      [null, `Exactitud del picking: ${((pts.length * 2 - err) / (pts.length * 2) * 100).toFixed(0)} % · productividad ≈ ${Math.round(lph)} líneas/hora en la simulación.`]], done);
  });
});

// ------------------------------------------------------------------ tipo de carga (guía 00)
proceso('tipo_carga', 8, (s, o) => esPacking(s, o) && guiaOn('g00'), (ord, done) => {
  const fichas = fichasDeOrden(ord).slice(0, 4);
  procPanel({
    title: '🧭 Tipo y naturaleza de la carga', cancel: false,
    html: `${nota('Antes de empacar, clasifica cada producto: de eso depende el empaque, el vehículo y las condiciones del despacho.')}
      ${fichas.map((f, i) => `<label class="block"><span class="font-bold">${esc(f.name)}</span><select name="t${i}" class="w-full border rounded px-2 py-1.5 mt-0.5"><option value="">— Elige —</option>${Object.entries(TIPOS_CARGA).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>`).join('')}`,
    onOk: b => {
      const r = fichas.map((_, i) => val(b, 't' + i)); if (r.some(x => !x)) return 'Clasifica todos los productos.';
      const bien = fichas.filter((f, i) => r[i] === f.tipo).length;
      procSet('tipoCarga', bien === fichas.length);
      procResultado('Tipo de carga', fichas.map((f, i) => [r[i] === f.tipo, `${esc(f.name)}: ${TIPOS_CARGA[f.tipo]}`]), done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ niveles de empaque y armado del pallet (guía 04)
proceso('armado_pallet', 12, (s, o) => esPacking(s, o) && guiaAlguna('g04', 'g07'), (ord, done) => {
  const f = fichasDeOrden(ord)[0], r = rngProc(ord, 'pallet');
  const hMax = elegir(r, [140, 150, 160]), kgMax = 1000, hPal = 15;
  const capa = porCapa(120, 100, f.largo, f.ancho), tendAlt = Math.floor((hMax - hPal) / f.alto), tendKg = Math.floor(kgMax / (capa * f.kgCaja)), tend = Math.max(1, Math.min(tendAlt, tendKg)), total = capa * tend;
  const prim = f.liquido ? 'Botella o bolsa en contacto con el producto' : f.tipo === 'perecedera' ? 'Bandeja o bolsa sellada en contacto con el producto' : 'Envase o envoltura en contacto con el producto';
  const ops = barajar(r, [['p', prim], ['s', `Caja de cartón corrugado con ${f.unCaja} unidades`], ['t', 'Estiba con las cajas, stretch film y esquineros']]);
  procPanel({
    title: `📦 Empaque, embalaje y unitarización · ${esc(f.name)}`, cancel: false, wide: true,
    html: `<div class="grid md:grid-cols-2 gap-3"><div>${caja('Niveles de empaque', ['primario', 'secundario', 'terciario'].map((n, k) => `<label class="block mt-1">Empaque ${n}<select name="n${k}" class="w-full border rounded px-2 py-1.5 mt-0.5"><option value="">— Elige —</option>${ops.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`).join(''))}</div>
      <div>${caja('Ficha del embalaje', `<div>Caja: <strong>${f.largo} × ${f.ancho} × ${f.alto} cm</strong> · ${f.kgCaja} kg · ${f.unCaja} un</div><div>Código de barras: <span class="font-mono">${f.ean}</span></div><div>Estiba americana 120 × 100 cm, ${hPal} cm de alto. Altura máxima de la unidad de carga: <strong>${hMax} cm</strong>. Peso máximo: <strong>${kgMax} kg</strong>.</div>`, 'bg-white')}</div></div>
      <div class="grid grid-cols-3 gap-2">
        <label class="block">Cajas por tendido<input name="capa" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
        <label class="block">Número de tendidos<input name="tend" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
        <label class="block">Total de cajas<input name="tot" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
      </div><p class="text-[10px] text-slate-500">Tendido: prueba las dos orientaciones de la caja sobre la estiba. Tendidos: limita la altura y también el peso (cajas × kg ≤ ${kgMax} kg).</p>`,
    onOk: b => {
      const n = [0, 1, 2].map(k => val(b, 'n' + k)), c = num(b, 'capa'), t = num(b, 'tend'), tt = num(b, 'tot');
      if (n.some(x => !x) || [c, t, tt].some(isNaN)) return 'Completa los niveles de empaque y el cálculo del pallet.';
      const okN = n.join('') === 'pst', okC = c === capa, okT = t === tend, okTot = tt === total;
      procSet('empaques', okN); procSet('pallet', okC && okT && okTot);
      procResultado('Unitarización', [[okN, 'Primario: en contacto con el producto · secundario: la caja que agrupa · terciario: la estiba con film (unidad de carga).'],
        [okC, `Cajas por tendido: máx(⌊120/${f.largo}⌋×⌊100/${f.ancho}⌋, ⌊120/${f.ancho}⌋×⌊100/${f.largo}⌋) = ${capa}`],
        [okT, `Tendidos: por altura ⌊(${hMax} − ${hPal}) / ${f.alto}⌋ = ${tendAlt}; por peso ⌊${kgMax} / (${capa} × ${f.kgCaja})⌋ = ${tendKg} → ${tend}`],
        [okTot, `Total: ${capa} × ${tend} = ${total} cajas (${fmtKg(total * f.kgCaja)})`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ rotulado (pictogramas ISO 780)
const PICTOS = [['fragil', '🍷 Frágil, manipular con cuidado'], ['arriba', '⬆️⬆️ Este lado arriba'], ['seco', '☂️ Mantener seco'], ['temp', '🌡️ Límites de temperatura'], ['apilar', '📚 Límite de apilamiento'], ['peligro', '🔶 Rombo de mercancía peligrosa (ONU)'], ['sol', '☀️ Proteger del sol']];
proceso('rotulado', 14, (s, o) => esPacking(s, o) && guiaOn('g04'), (ord, done) => {
  const fichas = fichasDeOrden(ord).slice(0, 4), stops = paradasDeOrden(ord);
  const debe = { fragil: fichas.some(f => f.fragil), temp: fichas.some(f => f.tipo === 'perecedera'), peligro: fichas.some(f => f.tipo === 'peligrosa'), arriba: fichas.some(f => f.liquido || f.fragil) };
  procPanel({
    title: '🏷️ Rotulado del embalaje', cancel: false,
    html: `${nota(`Productos: ${fichas.map(f => esc(f.name)).join(', ')}. Marca solo los pictogramas que aplican y lo que lleva el rótulo.`)}
      <div class="font-bold">Pictogramas de manipulación</div><div class="grid grid-cols-2 gap-1">${checks('pi', PICTOS)}</div>
      <div class="font-bold">El rótulo de cada bulto lleva</div><div class="grid grid-cols-2 gap-1">${checks('ro', [['dest', 'Destinatario y dirección'], ['bulto', 'Bulto N.º X de Y'], ['peso', 'Peso del bulto'], ['precio', 'Precio de venta al público']])}</div>
      <div class="font-bold">Protección de la unidad de carga</div><div class="grid grid-cols-2 gap-1">${checks('pr', [['film', 'Stretch film'], ['esq', 'Esquineros'], ['nada', 'Nada, las cajas van sueltas']])}</div>`,
    onOk: b => {
      const sel = k => chk(b, 'pi', k);
      const okP = ['fragil', 'temp', 'peligro'].every(k => sel(k) === debe[k]) && (!debe.arriba || sel('arriba')) && sel('seco');
      const okR = chk(b, 'ro', 'dest') && chk(b, 'ro', 'bulto') && chk(b, 'ro', 'peso') && !chk(b, 'ro', 'precio');
      const okF = chk(b, 'pr', 'film') && chk(b, 'pr', 'esq') && !chk(b, 'pr', 'nada');
      procSet('rotulo', okP && okR && okF);
      procResultado('Rotulado', [[okP, `Pictogramas que aplican: ${['seco', ...Object.keys(debe).filter(k => debe[k])].map(k => PICTOS.find(p => p[0] === k)[1]).join(' · ')}`],
        [okR, 'Rótulo: destinatario y dirección, bulto X de Y y peso (el precio no va en el embalaje de despacho).'], [okF, 'La unidad de carga se asegura con stretch film y esquineros.'],
        [null, `${stops.length} destino(s): rotula cada estiba con su cliente para no cruzar pedidos.`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ consolidación y contenedor (guía 07)
proceso('consolidacion', 16, (s, o) => esPacking(s, o) && guiaOn('g07'), (ord, done) => {
  const stops = paradasDeOrden(ord), cu = cubicajeOrden(ord), frio = orderLoad(ord).cold;
  const cont = frio ? 'reefer' : cu.estibas <= 10 ? 'c20' : 'c40';
  procPanel({
    title: '🧱 Consolidación de la carga', cancel: false,
    html: `${nota(`La orden va para <strong>${stops.length}</strong> cliente(s) y suma <strong>${cu.estibas}</strong> estiba(s) (${cu.m3Unit.toFixed(1)} m³).`)}
      <div class="font-bold">¿Cómo consolidas las estibas?</div>${radios('con', [['mezcla', 'Mezclar productos de varios clientes en cada estiba para llenarlas'], ['cliente', 'Estibas por cliente (destino), cada una rotulada con su cliente'], ['una', 'Todo en una sola estiba alta']])}
      <div class="font-bold">Si este despacho fuera de exportación por barco, ¿qué contenedor usarías?</div>${radios('cont', [['c20', 'Contenedor de 20 pies seco (≈ 33 m³, 10 estibas)'], ['c40', 'Contenedor de 40 pies seco (≈ 67 m³, 20 estibas)'], ['reefer', 'Contenedor refrigerado (reefer)'], ['open', 'Open top (carga sobredimensionada)']])}`,
    onOk: b => {
      const c = val(b, 'con'), k = val(b, 'cont'); if (!c || !k) return 'Responde las dos preguntas.';
      procSet('consol', c === 'cliente'); procSet('contenedor', k === cont);
      procResultado('Consolidación', [[c === 'cliente', 'Se consolida por destino: en cada entrega se descarga solo lo del cliente (y al recibir se desconsolida por cliente).'],
        [k === cont, frio ? 'Carga refrigerada: contenedor reefer.' : `${cu.estibas} estiba(s): ${cont === 'c20' ? 'cabe en un contenedor de 20 pies' : 'necesita un contenedor de 40 pies'}.`]], done);
      return true;
    }
  });
});
