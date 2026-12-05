'use strict';
// =========================================================================
// OPERACIÓN DEL DESPACHO: escenario de la salida, novedades en la entrega,
// cadena de frío en ruta, aseguramiento de la carga y costo de la ruta.
// Todo es una ciudad SIMULADA inspirada en las normas de Bogotá; los valores
// son de referencia para la práctica.
//   · Pico y placa para camiones de más de 20 años (inspirado en el Decreto 840 de 2019):
//     un día entre semana según el último dígito de la placa, de 5:30 a 21:00.
//   · Restricción horaria a camiones anteriores a 2014 (inspirada en el Decreto 088 de 2024):
//     lunes a viernes de 6:00 a 8:00 y de 17:00 a 20:00.
//   · Exentos: carga de alimentos perecederos.
//   · Transitar en horas prohibidas: comparendo C.14 (Ley 769, art. 131), de referencia.
// =========================================================================
const DIAS_SIM = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
const PICO_DIGITOS = { lunes: [1, 2], martes: [3, 4], 'miércoles': [5, 6], jueves: [7, 8], viernes: [9, 0] };
const ACPM_GALON = 11616; // Bogotá, noviembre de 2026 (referencia)
const RENDIMIENTO_KM_GAL = { van: 38, sencillo: 28, refri: 22, doble: 14, tracto: 9 };
const KM_POR_CUADRA = 0.1;
const FRIO = { CONSIGNA: 4, MAX: 8, AMBIENTE: 18 };

const diaDeOrden = ord => DIAS_SIM[seedOf(ord.id + 'dia') % DIAS_SIM.length];
const fmtHora = h => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
function restriccionSalida(cfg, vid, hora, dia, perecedero) {
  if (perecedero) return { ok: true, txt: 'Carga perecedera: exenta de las restricciones a camiones.' };
  const modelo = Number(cfg.modelo) || 2018, edad = new Date().getFullYear() - modelo, dig = Number(String(cfg.placa || '').slice(-1));
  if (edad > 20 && cfg.placa && PICO_DIGITOS[dia].includes(dig) && hora >= 5.5 && hora < 21)
    return { ok: false, txt: `Pico y placa: camión de ${edad} años con placa terminada en ${dig} no circula el ${dia} de 5:30 a 21:00.` };
  if (vid !== 'van' && modelo < 2014 && ((hora >= 6 && hora < 8) || (hora >= 17 && hora < 20)))
    return { ok: false, txt: `Restricción horaria: camión modelo ${modelo} no circula entre 6:00-8:00 ni 17:00-20:00.` };
  return { ok: true, txt: `Puede circular el ${dia} a las ${fmtHora(hora)}.` };
}
// Se llama al abrir la revisión preoperacional
function prepararSalida(ord) {
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId), vid = S3D.wmsVehicle, cfg = vehiculoCfg(wh, vid), dia = diaDeOrden(ord);
  const sel = $id('pre-hora');
  if (!sel.options.length) { for (let h = 5; h <= 21; h += 0.5) sel.add(new Option(fmtHora(h), h)); sel.value = '9'; }
  const upd = () => {
    const r = restriccionSalida(cfg, vid, Number(sel.value), dia, orderLoad(ord).cold);
    S3D.salida = { dia, hora: Number(sel.value), ok: r.ok, txt: r.txt };
    $id('pre-dia').textContent = dia;
    $id('pre-salida').innerHTML = `<span class="${r.ok ? 'text-[#144d14]' : 'text-amber-700 font-bold'}">${r.ok ? '✔' : '⚠'} ${esc(r.txt)}</span>${r.ok ? '' : '<br><span class="text-[10px]">Si sales a esta hora te pueden poner un comparendo C.14 e inmovilizar el camión. Elige otra hora.</span>'}`;
  };
  sel.onchange = upd; upd();
}

// ----------------------------------------------------------------- novedades
// Una novedad por orden, elegida de forma estable: avería, cliente ausente o vía cerrada
function novedadOrden(ord, stops) {
  if (!stops.length) return null;
  const r = rngOf(ord.id + 'nov'), tipo = ['averia', 'ausente', 'cerrada'][Math.floor(r() * 3)];
  return { tipo, stop: stops[Math.floor(r() * stops.length)].id, resuelta: false, ok: null };
}
const NOV_OPCIONES = {
  averia: { titulo: '📦 El cliente encuentra una estiba con cajas aplastadas', op: [
    ['a', 'Pedirle que reciba todo y firme; la avería la arregla después el área comercial.', false],
    ['b', 'Anotar la novedad en la remisión, devolver la estiba averiada al CEDI y que firme solo lo que recibe en buen estado.', true],
    ['c', 'Devolver todo el pedido de ese cliente al CEDI.', false]],
    fb: { a: 'Mal: el cliente firmaría mercancía dañada y no queda trazabilidad de la avería.', b: 'Bien: queda la novedad en la remisión y la estiba vuelve al CEDI por logística inversa (guía 09).', c: 'Exagerado: el resto de la mercancía estaba bien; solo se devuelve lo no conforme.' } },
  ausente: { titulo: '🚪 El cliente no está y el local está cerrado', op: [
    ['a', 'Dejar la mercancía en la puerta y tomar una foto.', false],
    ['b', 'Llamar al cliente y a la central, esperar el tiempo acordado y, si no aparece, devolver el pedido al CEDI con la novedad anotada.', true],
    ['c', 'Entregarla a un vecino para no perder el viaje.', false]],
    fb: { a: 'Mal: nadie firma la remisión y la mercancía queda sin custodia.', b: 'Bien: se reprograma la entrega y la mercancía vuelve con trazabilidad.', c: 'Mal: un tercero no autorizado no puede recibir ni firmar.' } }
};

// ----------------------------------------------------------------- aseguramiento de la carga
const AMARRE = [['cintas', 'Cintas de amarre con trinquete'], ['esquineros', 'Esquineros en las estibas'], ['stretch', 'Película stretch en cada estiba'], ['bloqueo', 'Barra de bloqueo o bolsa de aire en los espacios vacíos']];
function leerAmarre() {
  const a = {}; AMARRE.forEach(([k]) => { const el = document.querySelector(`#cargue-amarre [name="am_${k}"]`); a[k] = !!(el && el.checked); });
  return a;
}
function evaluarAmarre(a, hayEspacios) {
  const ok = a.cintas && (a.bloqueo || !hayEspacios);
  const txt = !a.cintas ? 'Sin cintas de amarre: la carga se va a correr en las frenadas.'
    : !ok ? 'Quedan espacios vacíos sin barra de bloqueo: las estibas se pueden desplazar.'
    : `Carga asegurada${a.esquineros && a.stretch ? ' con esquineros y stretch' : ' (agrega esquineros y stretch para proteger las cajas)'}.`;
  return { ok, txt };
}

// ----------------------------------------------------------------- cadena de frío en el furgón
function crearFrio(ord, vid) {
  const v = VEHICLES.find(x => x.id === vid) || {};
  return { activo: orderLoad(ord).cold, equipo: !!v.cold, on: false, temp: FRIO.CONSIGNA, max: FRIO.CONSIGNA, roto: false };
}
function actualizarFrio(C, dt) {
  const F = C.frio; if (!F || !F.activo) return;
  if (C.puertas) F.temp += 0.25 * dt;
  else if (F.equipo && F.on) F.temp = Math.max(3, F.temp - 0.08 * dt);
  else F.temp = Math.min(FRIO.AMBIENTE, F.temp + 0.03 * dt);
  F.max = Math.max(F.max, F.temp);
  if (F.temp > FRIO.MAX && !F.roto) { F.roto = true; sfx.err(); showToast(`🌡️ El furgón superó ${FRIO.MAX} °C: se rompió la cadena de frío.${F.equipo ? ` Enciende el equipo de frío${tecla('R')} y cierra rápido las puertas.` : ' Este vehículo no tiene equipo de frío.'}`, 'warn'); }
}
function toggleFrio() {
  const F = S3D.city && S3D.city.frio; if (!F || !F.activo) return;
  if (!F.equipo) return showToast('Este vehículo no tiene equipo de frío: para carga refrigerada usa el camión refrigerado.', 'warn');
  F.on = !F.on; sfx.beep(F.on ? 880 : 420, 0.08, 'triangle'); renderCityHUD();
}

// ----------------------------------------------------------------- costos
function costoRuta(vid, km, cargaFrac) {
  const rend = (RENDIMIENTO_KM_GAL[vid] || 20) * (1 - 0.25 * Math.min(1, cargaFrac || 0));
  const gal = km / rend;
  return { km, gal, costo: gal * ACPM_GALON };
}
