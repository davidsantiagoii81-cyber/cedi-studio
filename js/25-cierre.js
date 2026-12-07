'use strict';
// =========================================================================
// CIERRE DE LA ORDEN (después de la ruta o del último paso)
//   GUÍA 09 · Devoluciones: causal, disposición final y documentos de la devolución
//   GUÍA 01 · PQRS por chat: clasificar, responder con el protocolo y radicar con plazo legal
//   GUÍA 00 · Costo logístico total de la orden (transporte, almacenamiento, manipulación, inventario)
//   GUÍA 10 · Tablero de indicadores de la orden frente a la meta y plan de mejora
// =========================================================================
const aTiempoOrden = ord => (S3D.finAt || Date.now()) <= ord.deadlineAt;

// ------------------------------------------------------------------ devoluciones (guía 09)
function causalDevolucion() {
  const r = S3D.rutaLog; if (!r) return null;
  if (r.frio && r.frio.roto) return 'temp';
  if (r.nov && r.nov.tipo === 'ausente') return 'ausente';
  if ((r.nov && r.nov.tipo === 'averia') || r.corrida) return 'averia';
  if (r.dev) return 'ausente';
  return null;
}
cierre('devolucion', 10, o => o.type === 'outbound' && guiaOn('g09') && !!causalDevolucion(), (ord, done) => {
  const cau = causalDevolucion(), peligrosa = fichasDeOrden(ord).some(f => f.tipo === 'peligrosa');
  const disp = cau === 'ausente' ? 'reintegro' : cau === 'temp' ? 'destruccion' : peligrosa ? 'respel' : 'reproceso';
  procPanel({
    title: '♻️ Logística inversa · mercancía que regresa al CEDI', cancel: false, wide: true,
    html: `${nota(`La mercancía de esta orden regresa al CEDI. ${{ ausente: 'El cliente no estaba y no se pudo entregar.', averia: 'Hubo cajas golpeadas o una estiba averiada en la entrega.', temp: 'La temperatura del furgón salió de rango: se rompió la cadena de frío.' }[cau]}`)}
      <div class="grid md:grid-cols-2 gap-3"><div>
        <div class="font-bold">Causal de la devolución</div>${radios('cau', [['ausente', 'No recibido: cliente ausente o cerrado'], ['averia', 'Avería en el transporte o la manipulación'], ['temp', 'Rechazo por temperatura (cadena de frío rota)'], ['error', 'Error de pedido (producto o cantidad equivocada)']])}
      </div><div>
        <div class="font-bold">Disposición final</div>${radios('disp', [['reintegro', 'Reintegro al inventario después de inspeccionarla'], ['reproceso', 'Reproceso: reempacar lo que está bueno y separar lo dañado'], ['proveedor', 'Devolución al proveedor'], ['destruccion', 'Destrucción con acta (no apto para consumo)'], ['respel', 'Residuo peligroso con gestor autorizado (RESPEL)']])}
      </div></div>
      <div class="font-bold">Documentos y check list de la devolución</div><div class="grid sm:grid-cols-2 gap-1">${checks('doc', [['acta', 'Acta o remisión de devolución con la causal'], ['nc', 'Nota crédito (si ya se facturó)'], ['insp', 'Inspección y conteo al recibir la devolución'], ['foto', 'Registro fotográfico de la avería'], ['nada', 'No hace falta documentar']])}</div>`,
    onOk: b => {
      const c = val(b, 'cau'), d = val(b, 'disp'); if (!c || !d) return 'Elige la causal y la disposición final.';
      const okC = c === cau, okD = d === disp, okDoc = chk(b, 'doc', 'acta') && chk(b, 'doc', 'insp') && !chk(b, 'doc', 'nada') && (cau !== 'averia' || chk(b, 'doc', 'foto'));
      procSet('devOk', okC && okD); procSet('devDoc', okDoc);
      procResultado('Logística inversa', [[okC, `Causal: ${{ ausente: 'no recibido', averia: 'avería', temp: 'temperatura' }[cau]}.`],
        [okD, { reintegro: 'Producto en buen estado: se inspecciona y se reintegra al inventario.', reproceso: 'Se reempaca lo bueno y lo dañado va a disposición final.', destruccion: 'Un perecedero que rompió la cadena de frío no se vende: se destruye con acta.', respel: 'Mercancía peligrosa dañada: se entrega a un gestor autorizado de residuos peligrosos.' }[disp]],
        [okDoc, 'Toda devolución lleva acta con la causal e inspección al recibirla (y fotos si hay avería).']], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ PQRS por chat (guía 01)
function casoPQRS(ord) {
  const r = S3D.rutaLog, tarde = !aTiempoOrden(ord);
  if (r && r.nov && r.nov.tipo === 'averia') return { tipo: 'R', msg: 'Buenas. Me llegaron cajas golpeadas en el pedido de hoy. Exijo que me repongan la mercancía. 😡' };
  if (tarde) return { tipo: 'Q', msg: 'Hola. El pedido llegó mucho después de la hora acordada y me tocó cerrar tarde. Muy mal servicio.' };
  if (r && r.nov && r.nov.tipo === 'ausente') return { tipo: 'P', msg: 'Hola, no estaba cuando llegaron. ¿Me pueden reprogramar la entrega para mañana en la mañana?' };
  return elegir(rngProc(ord, 'pqrs'), [{ tipo: 'S', msg: 'Hola 👋 Sugiero que nos avisen por WhatsApp cuando el camión salga del CEDI.' }, { tipo: 'P', msg: 'Buenas tardes, ¿me pueden enviar copia de la remisión firmada del pedido?' }]);
}
cierre('pqrs', 20, o => guiaOn('g01') && o.type === 'outbound', (ord, done) => {
  const c = casoPQRS(ord), emp = String(ensureWarehouse(Session.activeWarehouseOwnerId).company.name || 'el CEDI').replace(/\.+$/, ''), rad = 'PQRS-' + (seedOf(ord.id + 'rad') % 90000 + 10000);
  const respuestas = barajar(rngProc(ord, 'pqrs-r'), [
    ['buena', `Hola, le saluda (su nombre) de ${emp}. Lamento lo ocurrido y entiendo su molestia. Su caso quedó radicado con el número ${rad}; le daremos respuesta de fondo a más tardar en 15 días hábiles y le escribo apenas tenga la solución.`],
    ['seca', 'Eso no es culpa nuestra. Escriba al correo de la empresa.'],
    ['promesa', 'Tranquilo, ya mismo le mando todo nuevo sin revisar nada.']]);
  procPanel({
    title: '💬 Chat de servicio al cliente (canal virtual)', cancel: false,
    html: `<div class="rounded-xl bg-[#e5ddd5] p-3 space-y-2"><div class="max-w-[85%] bg-white rounded-xl rounded-tl-none p-2 shadow text-[12px]">${esc(c.msg)}<div class="text-[9px] text-slate-400 text-right">${new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</div></div></div>
      <div class="font-bold">¿Qué tipo de solicitud es?</div>${radios('t', [['P', 'Petición'], ['Q', 'Queja (inconformidad con el servicio)'], ['R', 'Reclamo (exige una solución por un incumplimiento)'], ['S', 'Sugerencia']])}
      <div class="font-bold">Tu respuesta</div>${radios('r', respuestas.map(([k, t]) => [k, esc(t)]))}
      <div class="font-bold">Plazo máximo para responder de fondo (Ley 1755 de 2015)</div>${radios('p', [['5', '5 días hábiles'], ['15', '15 días hábiles'], ['30', '30 días calendario']])}`,
    onOk: b => {
      const t = val(b, 't'), rr = val(b, 'r'), p = val(b, 'p'); if (!t || !rr || !p) return 'Clasifica, responde y elige el plazo.';
      const ok = t === c.tipo && rr === 'buena' && p === '15';
      procSet('pqrs', ok);
      procResultado('PQRS', [[t === c.tipo, `Era ${{ P: 'una petición', Q: 'una queja', R: 'un reclamo', S: 'una sugerencia' }[c.tipo]}.`], [rr === 'buena', 'Protocolo: saludo e identificación, empatía, número de radicado, plazo y seguimiento.'], [p === '15', 'Las peticiones se resuelven en 15 días hábiles (Ley 1755 de 2015, art. 14).']], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ costo logístico (guía 00)
cierre('costos', 30, () => guiaOn('g00'), (ord, done) => {
  const L = orderLoad(ord), fichas = fichasDeOrden(ord);
  const transp = Math.round(S3D.rutaLog ? S3D.rutaLog.costo : 0);
  const almac = L.pallets * 3 * 1800, manip = L.pallets * 2 * 6500;
  const valor = fichas.reduce((a, f) => a + f.qty * precioRef(f), 0), inv = Math.round(valor * 0.015 / 30 * 3);
  const admin = Math.round((transp + almac + manip + inv) * 0.1), total = transp + almac + manip + inv + admin;
  const comp = { transp, almac, manip, inv, admin }, mayor = Object.entries(comp).sort((a, b) => b[1] - a[1])[0][0];
  procPanel({
    title: '💰 Costo logístico de la orden', cancel: false,
    html: `${nota('Valores de referencia de la simulación: la mercancía estuvo 3 días en el CEDI.')}
      <table class="w-full text-[11px]"><tbody>
        <tr class="border-t"><td>🚚 Transporte (combustible de la ruta)</td><td class="text-right">${fmtCOP2(transp)}</td></tr>
        <tr class="border-t"><td>🏭 Almacenamiento: ${L.pallets} posición(es) × 3 días × $ 1.800</td><td class="text-right">${fmtCOP2(almac)}</td></tr>
        <tr class="border-t"><td>🚜 Manipulación: ${L.pallets} estiba(s) × 2 movimientos × $ 6.500</td><td class="text-right">${fmtCOP2(manip)}</td></tr>
        <tr class="border-t"><td>📦 Inventario: ${fmtCOP2(valor)} × 1,5 % mensual × 3/30</td><td class="text-right">${fmtCOP2(inv)}</td></tr>
        <tr class="border-t"><td>🗂️ Administración: 10 % de los anteriores</td><td class="text-right">${fmtCOP2(admin)}</td></tr></tbody></table>
      <label class="block">Costo logístico total ($)<input name="tot" inputmode="numeric" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
      <div class="font-bold">¿Cuál es el costo más alto?</div>${radios('m', [['transp', 'Transporte'], ['almac', 'Almacenamiento'], ['manip', 'Manipulación'], ['inv', 'Inventario'], ['admin', 'Administración']])}`,
    onOk: b => {
      const t = num(b, 'tot'), m = val(b, 'm'); if (isNaN(t) || !m) return 'Calcula el total y elige el costo más alto.';
      const okT = Math.abs(t - total) <= 2, okM = m === mayor;
      procSet('costoTot', okT && okM);
      procResultado('Costo logístico', [[okT, `Total: ${fmtCOP2(total)} · por unidad: ${fmtCOP2(total / Math.max(1, L.units))}`], [okM, `El más alto es ${{ transp: 'el transporte', almac: 'el almacenamiento', manip: 'la manipulación', inv: 'el costo del inventario', admin: 'la administración' }[mayor]}: ahí está la mayor oportunidad de ahorro.`]], done);
      return true;
    }
  });
});

// ------------------------------------------------------------------ tablero de indicadores (guía 10)
function indicadoresOrden(ord) {
  const p = S3D.proc || {}, out = [], tiempo = aTiempoOrden(ord);
  out.push({ k: 'tiempo', n: 'Entregas / órdenes a tiempo', f: 'órdenes a tiempo ÷ órdenes × 100', v: tiempo ? 100 : 0, meta: 95, plan: 'Planear el recorrido, alistar antes y liberar por oleadas según la hora de salida.' });
  if ('lineas' in p) { const ex = (p.lineas * 2 - (p.pickErr || 0)) / (p.lineas * 2) * 100; out.push({ k: 'pick', n: 'Exactitud del picking', f: '(líneas − errores) ÷ líneas × 100', v: ex, meta: 99, plan: 'Escanear cada línea y verificar lote y cantidad antes de cerrar la ubicación.' }); }
  if ('conteoN' in p) out.push({ k: 'recibo', n: 'Exactitud del recibo', f: 'estibas bien contadas ÷ estibas × 100', v: p.conteo / p.conteoN * 100, meta: 98, plan: 'Contar por tendidos y confirmar contra la remisión antes de firmar el acta.' });
  if ('ciclico' in p) out.push({ k: 'inv', n: 'Conteo cíclico bien registrado', f: 'conteos correctos ÷ conteos × 100', v: p.ciclico ? 100 : 0, meta: 98, plan: 'Hacer conteos cíclicos por ABC y ajustar solo con aprobación.' });
  if (S3D.docsLog) out.push({ k: 'docs', n: 'Documentos correctos al primer intento', f: 'documentos correctos ÷ 4 × 100', v: (S3D.docsLog.ok1 || 0) / 4 * 100, meta: 100, plan: 'Revisar remisión, factura, lista de empaque y manifiesto contra la orden antes de imprimir.' });
  const perfecto = tiempo && !(p.pickErr) && (!S3D.docsLog || S3D.docsLog.ok1 === 4) && !(S3D.rutaLog && S3D.rutaLog.nov && S3D.rutaLog.nov.ok === false) && !(S3D.rutaLog && S3D.rutaLog.dev);
  out.push({ k: 'perfecto', n: 'Pedido perfecto (OTIF)', f: 'a tiempo + completo + sin errores + documentos bien', v: perfecto ? 100 : 0, meta: 95, plan: 'Atacar la causa principal del fallo (tiempo, errores o documentos) con una lista de chequeo.' });
  return out;
}
cierre('tablero', 40, () => guiaOn('g10'), (ord, done) => {
  const ks = indicadoresOrden(ord), rojos = ks.filter(k => k.v < k.meta), r = rngProc(ord, 'kpi');
  const ops = rojos.length ? barajar(r, [rojos[0].plan, 'Bajar la meta para que el indicador quede en verde', 'Esperar al próximo mes a ver si mejora sola']) : ['Mantener y estandarizar lo que funcionó'];
  procPanel({
    title: '📊 Tablero de indicadores de la orden', cancel: false, wide: true,
    html: `<table class="w-full text-[11px]"><thead><tr class="text-slate-500"><th class="text-left">Indicador</th><th class="text-left">Fórmula</th><th>Resultado</th><th>Meta</th><th></th></tr></thead><tbody>
      ${ks.map(k => `<tr class="border-t"><td class="font-bold">${k.n}</td><td>${k.f}</td><td class="text-center">${k.v.toFixed(0)} %</td><td class="text-center">${k.meta} %</td><td class="text-center">${k.v >= k.meta ? '🟢' : k.v >= k.meta * 0.9 ? '🟡' : '🔴'}</td></tr>`).join('')}</tbody></table>
      ${caja('Ficha del indicador', 'Cada indicador tiene: descripción, objetivo, área que lo recibe, responsable, periodicidad (diaria, semanal o mensual) e importancia. El tablero se revisa en el comité semanal del CEDI.')}
      <div class="font-bold">${rojos.length ? `Plan de mejora para "${esc(rojos[0].n)}"` : 'Todos los indicadores están en meta. ¿Qué haces?'}</div>${radios('plan', ops.map(x => [x, esc(x)]))}`,
    onOk: b => {
      const pl = val(b, 'plan'); if (!pl) return 'Elige el plan de mejora.';
      const ok = rojos.length ? pl === rojos[0].plan : true;
      procSet('kpiPlan', ok); procSet('kpiRojos', rojos.length);
      procResultado('Plan de mejora', [[ok, rojos.length ? (ok ? 'Plan de mejora enfocado en la causa.' : `Bajar la meta o esperar no mejora el proceso. Plan: ${rojos[0].plan}`) : 'Se estandariza lo que funcionó.']], done);
      return true;
    }
  });
});
