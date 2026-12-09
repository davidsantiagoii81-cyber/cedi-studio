'use strict';
// =========================================================================
// GUÍA 02 · EQUIPOS (preoperacional, batería y GLP) · GUÍA 03 · CADENA DE FRÍO
// GUÍA 09 · BUENAS PRÁCTICAS DE ALMACENAMIENTO (BPA)
//   · Antes de usar un equipo por primera vez en la orden: inspección preoperacional con una
//     falla posible (batería baja, cilindro de GLP vacío, horquilla fisurada, pito dañado).
//   · Ronda del cuarto frío: leer el termómetro adentro (con el traje), diligenciar el formato
//     de control de temperatura, distinguir alteración de ruptura y su acción correctiva, y
//     revisar deshielo y sello de la puerta. Tiempo de exposición con pausas.
//   · Auditoría BPA: recorrido por la bodega revisando orden y aseo, plagas, segregación y
//     señalización.
// =========================================================================

// ------------------------------------------------------------------ preoperacional del equipo
const PREOP_EQ = [['frenos', 'Frenos y freno de parqueo'], ['horq', 'Horquillas y cadenas sin fisuras'], ['energia', 'Carga de batería / nivel de GLP'], ['pito', 'Pito, alarma de reversa y baliza'], ['fugas', 'Sin fugas de aceite o hidráulico'], ['llantas', 'Llantas en buen estado']];
function fallaEquipo(it) {
  const r = rngOf((Session.activeOrderId || '') + it.id + 'preop'), e = EQ_BY_ID[it.typeId];
  const ops = ['ninguna', 'ninguna', 'pito', 'horq'];
  if (e.electric) ops.push('bateria'); if (e.combustion) ops.push('glp');
  return ops[Math.floor(r() * ops.length)];
}
const _montarOriginal = typeof mountEquipment === 'function' ? mountEquipment : null;
if (_montarOriginal) {
  // eslint-disable-next-line no-global-assign
  mountEquipment = function (it) {
    S3D.preopEq = S3D.preopEq || {};
    const e = EQ_BY_ID[it.typeId];
    if (Session.studioMode !== 'simulation' || !guiaOn('g02') || e.fixed || S3D.preopEq[it.id]) {
      if (S3D.preopEq[it.id] === 'fuera') { sfx.err(); showToast(`🚫 ${e.name} quedó FUERA DE SERVICIO en la inspección. Usa otro equipo.`, 'warn'); return false; }
      return _montarOriginal(it);
    }
    const falla = fallaEquipo(it), en = falla === 'bateria' ? '18 %' : falla === 'glp' ? 'reserva (vacío)' : 'completa';
    procPanel({
      title: `🔧 Inspección preoperacional · ${e.icon} ${e.name}`, cancel: true, ok: 'Registrar inspección',
      html: `${nota(`Antes de operar el equipo, revísalo. Indicador de energía: <strong>${en}</strong>.${falla === 'horq' ? ' Al revisar ves una <strong>fisura</strong> en la base de una horquilla.' : ''}${falla === 'pito' ? ' Al probarlo, el <strong>pito no suena</strong>.' : ''}`)}
        <div class="grid grid-cols-1 gap-1">${PREOP_EQ.map(([k, t]) => `<div class="flex items-center justify-between gap-2 p-1.5 border rounded-lg"><span>${t}</span><span class="flex gap-2 shrink-0"><label><input type="radio" name="i_${k}" value="ok" class="accent-[#1565c0]"> Bien</label><label><input type="radio" name="i_${k}" value="mal" class="accent-red-600"> Falla</label></span></div>`).join('')}</div>
        <div class="font-bold">Decisión</div>${radios('dec', [['usar', 'Usar el equipo'], ['cargar', 'Cargar la batería o cambiar el cilindro de GLP en la zona de equipos y luego usarlo'], ['fuera', 'Marcarlo FUERA DE SERVICIO, reportarlo a mantenimiento y usar otro equipo']])}`,
      onOk: b => {
        const resp = Object.fromEntries(PREOP_EQ.map(([k]) => [k, val(b, 'i_' + k)])), dec = val(b, 'dec');
        if (Object.values(resp).some(x => !x) || !dec) return 'Revisa los seis puntos y toma una decisión.';
        const malo = { bateria: 'energia', glp: 'energia', horq: 'horq', pito: 'pito' }[falla];
        const okItems = PREOP_EQ.every(([k]) => resp[k] === (k === malo ? 'mal' : 'ok'));
        const decReal = falla === 'ninguna' ? 'usar' : (falla === 'bateria' || falla === 'glp') ? 'cargar' : 'fuera';
        const okD = dec === decReal;
        procAdd('preopEqN'); if (okItems && okD) procAdd('preopEqOk');
        S3D.preopEq[it.id] = decReal === 'fuera' ? 'fuera' : 'ok';
        if (decReal === 'fuera' && it.typeId) { const g = equipmentGroupOf(it.id); if (g && !g.getObjectByName('tarjetaRoja')) { const s = letreroProc('FUERA DE SERVICIO', '#dc2626'); s.name = 'tarjetaRoja'; s.position.set(0, 2.6, 0); g.add(s); } }
        procResultado('Inspección preoperacional', [[okItems, okItems ? 'Inspección bien diligenciada.' : `La falla real era: ${{ ninguna: 'ninguna', bateria: 'batería baja', glp: 'cilindro de GLP vacío', horq: 'horquilla fisurada', pito: 'pito dañado' }[falla]}.`],
          [okD, decReal === 'usar' ? 'Equipo en buen estado: se puede usar.' : decReal === 'cargar' ? (falla === 'glp' ? 'Cambia el cilindro con guantes, en un lugar ventilado y sin fuentes de ignición.' : 'Carga la batería en la estación de carga (zona ventilada) antes de operar.') : 'Una falla de seguridad saca el equipo de servicio hasta que mantenimiento lo repare.']],
          () => { if (decReal !== 'fuera') { if (decReal === 'cargar') showToast(falla === 'glp' ? '⛽ Cilindro de GLP cambiado.' : '🔋 Batería cargada al 100 %.', 'success'); _montarOriginal(it); } });
        return true;
      }
    });
    return false;
  };
}

// ------------------------------------------------------------------ ronda del cuarto frío
function centroCuartoFrio() { const z = itemPorRol('cold_room'); return z ? { x: z.x, z: z.z, it: z } : null; }
const esPrimeraTareaFrio = (s, o) => (s.tarea === 'rack' || s.tarea === 'picking');
proceso('ronda_frio', 50, (s, o) => esPrimeraTareaFrio(s, o) && guiaOn('g03') && !!centroCuartoFrio() && (orderLoad(o).cold || o.type === 'integral'), (ord, done) => {
  const c = centroCuartoFrio(), r = rngProc(ord, 'frio'), ev = elegir(r, ['normal', 'alteracion', 'ruptura']);
  const resp = (DB.users.find(u => u.id === Session.activeWarehouseOwnerId) || {}).name || 'Aprendiz';
  const p = puntoLibre(c.x, c.z);
  // Registro del datalogger del turno (lecturas cada 2 horas)
  const base = [-18.4, -18.1, -17.9, -18.6, -18.2, -18.0];
  if (ev === 'alteracion') base[3] = -14.6; if (ev === 'ruptura') { base[3] = -11.2; base[4] = -8.5; base[5] = -7.9; }
  const horas = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00'], tmin = Math.min(...base), tmax = Math.max(...base), tAct = base[5];
  const s = letreroProc('🌡️ ' + tAct.toFixed(1) + ' °C', ev === 'normal' ? '#0369a1' : '#b91c1c'); s.position.set(p.x, 2.4, p.z); s.userData.tag = 'frio'; procGroup().add(s);
  microStart([{
    titulo: 'Ronda del cuarto frío', label: 'Entra al cuarto frío y lee el termómetro y el datalogger', color: 0x38bdf8,
    how: 'Ponte el traje térmico completo (🦺 EPP), abre la puerta del cuarto frío con E, entra, pulsa E junto al termómetro y cierra la puerta al salir.', pts: [{ x: p.x, z: p.z, label: 'Termómetro del cuarto frío' }], radius: 2.8,
    act: () => {
      procPanel({
        title: '📋 Formato de control de temperatura · Cuarto frío ZAF-1 (meta −18 °C, alarma −15 °C)', cancel: false, wide: true,
        html: `${caja('Datalogger del turno', `<div class="grid grid-cols-6 gap-1 text-center text-[11px]">${horas.map((h, i) => `<div class="border rounded p-1"><div class="text-slate-500">${h}</div><div class="font-bold ${base[i] > -15 ? 'text-red-700' : ''}">${base[i].toFixed(1)}</div></div>`).join('')}</div>
            <div class="text-[10px] text-slate-500 mt-1">Al revisar: ${ev === 'ruptura' ? 'el compresor no arranca desde las 12:00 y el producto se siente blando.' : ev === 'alteracion' ? 'a las 12:00 la puerta quedó abierta 15 minutos durante un cargue; luego se recuperó.' : 'el equipo funciona normal.'} ${r() < 0.5 ? 'Hay escarcha gruesa en el evaporador.' : 'El empaque de la puerta está roto en una esquina.'}</div>`, 'bg-white')}
          <div class="grid sm:grid-cols-4 gap-2">
            <label class="block">Hora<input name="h" value="16:00" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
            <label class="block">Temp. actual (°C)<input name="ta" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
            <label class="block">Mínima del turno<input name="mi" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
            <label class="block">Máxima del turno<input name="ma" inputmode="decimal" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
          </div>
          <label class="block">Responsable<input name="re" value="${esc(resp)}" class="w-full border rounded px-2 py-1.5 mt-0.5"></label>
          <div class="grid md:grid-cols-2 gap-3"><div>
            <div class="font-bold">¿Qué pasó en el turno?</div>${radios('ev', [['normal', 'Todo dentro del rango: conforme'], ['alteracion', 'ALTERACIÓN: subió un rato sobre la alarma y se recuperó'], ['ruptura', 'RUPTURA: el producto salió de su rango por un tiempo prolongado']])}
          </div><div>
            <div class="font-bold">Acción correctiva</div>${radios('acc', [['ninguna', 'Ninguna, seguir el monitoreo normal'], ['puerta', 'Cerrar la puerta, revisar la cortina PVC y medir cada 30 minutos hasta estabilizar'], ['traslado', 'Trasladar el producto a otro cuarto frío, aislarlo en cuarentena, avisar a calidad y al técnico de refrigeración'], ['vender', 'Despachar rápido el producto antes de que se dañe']])}
          </div></div>
          <div class="font-bold">Mantenimiento que reportas</div><div class="grid sm:grid-cols-3 gap-1">${checks('mt', [['deshielo', 'Programar deshielo del evaporador'], ['sello', 'Cambiar el empaque (sello) de la puerta'], ['nada', 'Nada que reportar']])}</div>`,
        onOk: b => {
          const ta = num(b, 'ta'), mi = num(b, 'mi'), ma = num(b, 'ma'), e = val(b, 'ev'), a = val(b, 'acc');
          if ([ta, mi, ma].some(isNaN) || !e || !a || !String(val(b, 're')).trim()) return 'Completa el formato: temperaturas, responsable, evento y acción.';
          const okF = Math.abs(ta - tAct) < 0.05 && Math.abs(mi - tmin) < 0.05 && Math.abs(ma - tmax) < 0.05;
          const accReal = { normal: 'ninguna', alteracion: 'puerta', ruptura: 'traslado' }[ev];
          const escarcha = /escarcha/.test(b.textContent), okM = escarcha ? chk(b, 'mt', 'deshielo') && !chk(b, 'mt', 'nada') : chk(b, 'mt', 'sello') && !chk(b, 'mt', 'nada');
          procSet('formT', okF); procSet('frioEv', e === ev && a === accReal); procSet('frioMant', okM); microReset();
          procResultado('Control de temperatura', [[okF, `Actual ${tAct.toFixed(1)} °C · mínima ${tmin.toFixed(1)} °C · máxima ${tmax.toFixed(1)} °C.`],
            [e === ev, ev === 'normal' ? 'Turno conforme.' : ev === 'alteracion' ? 'Alteración: salió poco tiempo de la meta y el equipo la recuperó.' : 'Ruptura: el producto estuvo horas fuera de su rango.'],
            [a === accReal, { ninguna: 'Sin novedad: se sigue el monitoreo.', puerta: 'Alteración: corregir la causa (puerta, cortina) y vigilar hasta estabilizar.', traslado: 'Ruptura: proteger el producto en otro cuarto, cuarentena, calidad decide y se llama al técnico.' }[accReal]],
            [okM, escarcha ? 'Escarcha en el evaporador: se programa el deshielo.' : 'Empaque roto: se cambia el sello de la puerta (se pierde frío).']], done);
          return true;
        }
      });
      return 'wait';
    }
  }], () => {});
});
// Tiempo de exposición en el cuarto frío (simulado): pausas de recuperación térmica
setInterval(() => {
  if (Session.studioMode !== 'simulation' || $id('view-3d').classList.contains('hidden') || S3D.city || typeof playerInColdRoom !== 'function') return;
  if (!guiaOn('g03')) return;
  if (playerInColdRoom()) {
    S3D.frioSeg = (S3D.frioSeg || 0) + 1;
    if (S3D.frioSeg === 150) { sfx.err(); procAdd('frioPausa'); showToast('🥶 Llevas mucho tiempo seguido en el cuarto frío: sal a tomar una pausa de recuperación térmica en una zona templada.', 'warn'); }
  } else if (S3D.frioSeg) { S3D.frioSeg = Math.max(0, S3D.frioSeg - 3); }
}, 1000);

// ------------------------------------------------------------------ auditoría BPA (guía 09)
const HALLAZGOS_BPA = {
  aseo: { ok: 'Pasillo limpio, demarcado y sin obstáculos.', mal: 'Hay un derrame de aceite en el pasillo y cajas vacías tiradas.', acc: 'Limpiar el derrame, señalizar el piso húmedo y retirar las cajas.' },
  plagas: { ok: 'Trampa de roedores numerada, revisada y sin capturas.', mal: 'Hay excremento de roedor junto a la trampa y un saco roído.', acc: 'Aislar el producto afectado, reportar y activar el plan de control de plagas (MIP).' },
  segregacion: { ok: 'Los químicos están en su zona segregada, lejos de alimentos.', mal: 'Hay cloro y desinfectantes en el mismo nivel que unas galletas.', acc: 'Separar los químicos a la zona segregada y revisar si el alimento se contaminó.' },
  senal: { ok: 'Señalización de rutas peatonales, extintor y salida de emergencia visible.', mal: 'El extintor está tapado por estibas y la señal de evacuación está borrada.', acc: 'Despejar el extintor y reponer la señalización de evacuación.' },
  estiba: { ok: 'Mercancía sobre estibas, a distancia de las paredes y sin sobrepasar el apilado máximo.', mal: 'Hay cajas directamente sobre el piso, pegadas a la pared y apiladas más alto que el límite.', acc: 'Subir la mercancía a estibas, separarla de la pared y respetar el apilamiento máximo.' }
};
proceso('bpa', 55, (s, o) => esPutaway(s, o) && guiaOn('g09'), (ord, done) => {
  const r = rngProc(ord, 'bpa'), claves = barajar(r, Object.keys(HALLAZGOS_BPA)).slice(0, 4);
  const lugares = [...itemsPorRol('rack', 'picking_rack', 'almacen', 'packing', 'qc', 'despacho', 'recepcion')];
  const pts = claves.map((k, i) => {
    const it = lugares[i % Math.max(1, lugares.length)];
    const p = it ? puntoLibre(...Object.values(frenteDe(it, (it.d || 2) / 2 + 1.2, (i % 2 ? 1 : -1) * 1.5))) : puntoLibre(S3D.playerPos.x + i * 3, S3D.playerPos.z);
    return { x: p.x, z: p.z, k, mal: r() < 0.6, label: `Punto de auditoría ${i + 1}` };
  });
  let bien = 0;
  procLimpiar('bpa');
  pts.forEach((p, i) => { const s = letreroProc(`BPA ${i + 1}`, '#7c3aed'); s.position.set(p.x, 2.3, p.z); s.userData.tag = 'bpa'; procGroup().add(s); });
  microStart([{
    titulo: 'Auditoría BPA', all: true, label: 'Recorre los 4 puntos de la auditoría de buenas prácticas de almacenamiento', color: 0x8b5cf6,
    how: 'Camina a cada punto morado y pulsa E: decide si cumple las BPA y qué acción tomar.', pts,
    act: pt => {
      const h = HALLAZGOS_BPA[pt.k], otras = Object.values(HALLAZGOS_BPA).filter(x => x !== h).map(x => x.acc);
      const accOps = barajar(rngOf(pt.k + pt.x), [h.acc, otras[0], 'No hacer nada: no es grave']);
      procPanel({
        title: `🧹 ${pt.label}`, cancel: false,
        html: `${caja('Lo que observas', esc(pt.mal ? h.mal : h.ok), pt.mal ? 'bg-amber-50' : 'bg-white')}
          <div class="font-bold">¿Cumple las BPA?</div>${radios('c', [['si', 'Cumple'], ['no', 'No cumple']])}
          <div class="font-bold">Acción</div>${radios('a', accOps.map(x => [x, esc(x)]).concat([['ninguna', 'Ninguna, todo en orden']]))}`,
        onOk: b => {
          const c = val(b, 'c'), a = val(b, 'a'); if (!c || !a) return 'Responde si cumple y la acción.';
          const ok = pt.mal ? (c === 'no' && a === h.acc) : (c === 'si' && a === 'ninguna');
          if (ok) bien++;
          showToast(ok ? '✔ Hallazgo bien evaluado.' : pt.mal ? `✘ No cumple. Acción: ${h.acc}` : '✘ Ese punto sí cumplía las BPA.', ok ? 'success' : 'warn');
          setTimeout(() => microDonePt(pt), 0); return true;
        }
      });
      return 'wait';
    }
  }], () => { procSet('bpa', bien); procSet('bpaN', pts.length); procLimpiar('bpa'); done(); });
});
