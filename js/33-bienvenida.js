'use strict';
// =========================================================================
// NOVEDADES POR VERSIÓN Y RECORRIDO DE BIENVENIDA
// · Primer ingreso de cada usuario en este navegador → recorrido corto según su rol.
// · Cuando sale una versión nueva → ventana de novedades una sola vez.
// · Siempre a mano: botón «🆕 Novedades» (y desde ahí, repetir el recorrido).
// Las marcas se guardan en este navegador (localStorage), no en la nube.
// =========================================================================
const APP_VERSION = '5.5';
const NOVEDADES = [
  { v: '5.5', fecha: 'Diciembre 2026', items: [
    ['✉️', 'Instructores sin verificar correo', 'Los instructores nuevos ya no esperan un correo de verificación: entran cuando el Instructor Creador los aprueba.'],
    ['🚚', 'Practicar ruta de entrega', 'Botón en el portal del aprendiz: sale a la ciudad con su camión ya cargado y practica conducción, normas de tránsito y entregas. No cuenta como orden.'],
    ['⬜', 'CEDI en blanco', 'La bodega de cada aprendiz nuevo empieza vacía, sin empresa de ejemplo. Él decide el tamaño del edificio y el lugar, el tamaño y el color de cada zona, rack, mesa, mezanine, puerta y muelle.'],
    ['🗑️', 'Eliminar fichas', 'En «Mis Grupos y Colegios» puedes eliminar una ficha con sus aprendices y todo su trabajo (y el colegio, cuando queda sin fichas).'],
    ['🎨', 'Nuevos colores', 'Azul marino con naranja de seguridad, los colores de la logística. El verde queda solo para lo que está bien hecho.'],
    ['🔐', 'Mis datos', 'Cada persona ve sus datos, los descarga y puede pedir corregirlos o eliminarlos.'],
    ['📊', 'Excel de la ficha', 'El instructor descarga el seguimiento de cada ficha en Excel: ingresos, guías, órdenes y asistencia.'],
    ['🙋', 'Necesitan atención', 'El inicio del instructor muestra a quién no ha entrado, va atrasado en guías o tiene órdenes vencidas.'],
    ['📲', 'Instalar como app', 'En el celular o el computador, CEDI Studio se instala con su ícono y abre más rápido.'],
    ['🔐', 'Autorización de datos personales', 'Al entrar por primera vez se pide la autorización de la Ley 1581 de 2012. Para menores de edad se registra el acudiente.'],
    ['📄', 'Reporte de seguimiento en PDF', 'El instructor genera, desde «Aprendices y Bodegas», un reporte por aprendiz con asistencia, guías, órdenes, equipos e interventoría, listo para firmar. El aprendiz ve el suyo en «📄 Mi reporte».'],
    ['💾', 'Respaldo de tus fichas', 'Botón «Descargar respaldo» en el panel del instructor: un archivo con todos los datos de tus fichas.'],
    ['🪧', 'Señalización como opción del instructor', 'Biblioteca de 68 avisos (NTC 1461), demarcación de piso y guardaescoba. Se habilita por bodega o por ficha.'],
    ['❄️', 'Cuarto frío como anexo exterior', 'Va afuera, pegado a un muro, con puerta corrediza de 3,2 m desde la bodega. Cada cuarto con su unidad de frío, cortina y termómetro.'],
    ['🛡️', 'Más estable', 'Si algo falla, la app avisa y sigue; nada se queda «cargando» para siempre y los formularios no se envían dos veces.']
  ] },
  { v: '5.4', fecha: 'Noviembre 2026', items: [
    ['🔎', 'Interventoría', 'El instructor deja hallazgos con pines en la bodega 3D y el grupo los corrige.'],
    ['🖥️', 'Computador de la bodega', 'Inventario, kárdex y registros de entradas y salidas.'],
    ['👥', 'Bodegas por grupo', 'Cada grupo de trabajo comparte una bodega 3D.']
  ] }
];

const TOURS = {
  instructor: [
    { t: 'Bienvenido a CEDI Studio', x: 'Te mostramos en 1 minuto dónde está lo principal. Puedes saltarlo y repetirlo cuando quieras desde «🆕 Novedades».' },
    { sel: '[data-inst-nav="groups"]', t: '1. Colegios y fichas', x: 'Crea tu colegio y tus fichas. Cada ficha tiene un código para que los aprendices se unan; desde ahí habilitas guías, zonas especiales (cuarto frío, equipos, señalización) y grupos de trabajo.' },
    { sel: '[data-inst-nav="apprentices"]', t: '2. Aprendices y bodegas', x: 'Entra a la bodega 3D de cada aprendiz o grupo para revisarla y dejar hallazgos, restablece accesos y genera el 📄 reporte de seguimiento en PDF.' },
    { sel: '[data-act="openOrderModal"]', t: '3. Órdenes de práctica', x: 'Despacha órdenes de recepción o despacho con tiempo límite. El aprendiz las resuelve en el CEDI 3D y tú ves el detalle de su práctica.' },
    { sel: '#btn-respaldo', t: '4. Respaldo', x: 'Descarga de vez en cuando un respaldo de tus fichas. Guárdalo en un lugar seguro: contiene datos personales.' }
  ],
  apprentice: [
    { t: '¡Hola! Esto es CEDI Studio', x: 'Vas a diseñar y operar tu propio centro de distribución en 3D. Te mostramos lo principal; puedes saltarlo y repetirlo desde «🆕 Novedades».' },
    { sel: '#btn-apr-open-architect', t: '1. Tu bodega 3D', x: 'Diseña la bodega: zonas, racks, estibas, equipos y señalización. Guarda seguido: si trabajas en grupo, tus compañeros ven los cambios.' },
    { sel: '#apr-orders-list', t: '2. Órdenes', x: 'Aquí llegan las órdenes que te envía tu instructor. Cada una tiene tiempo límite y la resuelves caminando por el CEDI 3D.' },
    { sel: '#apr-guias-grid', t: '3. Guías de aprendizaje', x: 'Cada guía tiene conceptos, una práctica y un repaso. Tu instructor las habilita a medida que avanzan en clase.' },
    { sel: '[data-act="abrirReporteAprendiz"]', t: '4. Tu reporte', x: 'Consulta cuando quieras tu reporte de seguimiento: asistencia, guías, órdenes y hallazgos.' }
  ]
};

const bienvenidaApagada = () => { try { return localStorage.getItem('cedi_sin_bienvenida') === '1'; } catch (e) { return false; } };
const marca = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

function abrirNovedades() {
  $id('novedades-lista').innerHTML = NOVEDADES.map(n => `
    <section><div class="flex items-baseline gap-2"><h4 class="font-extrabold text-slate-900">Versión ${esc(n.v)}</h4><span class="text-[10px] text-slate-500">${esc(n.fecha)}</span>${n.v === APP_VERSION ? '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#1565c0] text-white">ACTUAL</span>' : ''}</div>
      <ul class="mt-1.5 space-y-1.5">${n.items.map(([i, t, x]) => `<li class="flex gap-2"><span class="text-base leading-none">${i}</span><div><strong class="text-slate-800">${esc(t)}.</strong> <span class="text-slate-600">${esc(x)}</span></div></li>`).join('')}</ul></section>`).join('');
  $id('modal-novedades').classList.remove('hidden');
  const u = Session.currentUser; if (u) marca('cedi_novedades_' + u.id, APP_VERSION);
}
const cerrarNovedades = () => $id('modal-novedades').classList.add('hidden');
$on('btn-novedades-cerrar', 'click', cerrarNovedades);
$on('btn-novedades-ok', 'click', cerrarNovedades);
$on('btn-novedades-tour', 'click', () => { cerrarNovedades(); iniciarTour(true); });

// ---------- Recorrido ----------
const TOUR = { pasos: [], i: 0 };
function limpiarFoco() { document.querySelectorAll('.tour-foco').forEach(e => e.classList.remove('tour-foco')); }
function mostrarPaso() {
  limpiarFoco();
  const p = TOUR.pasos[TOUR.i]; if (!p) return terminarTour();
  const el = p.sel ? [...document.querySelectorAll(p.sel)].find(e => e.offsetParent !== null) : null;
  if (el) { el.classList.add('tour-foco'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  $id('tour-paso').textContent = `${TOUR.i + 1} / ${TOUR.pasos.length}`;
  $id('tour-titulo').textContent = p.t; $id('tour-texto').textContent = p.x;
  $id('btn-tour-atras').classList.toggle('invisible', TOUR.i === 0);
  $id('btn-tour-sig').textContent = TOUR.i === TOUR.pasos.length - 1 ? '¡Listo!' : 'Siguiente →';
  $id('tour-tarjeta').classList.remove('hidden');
}
function iniciarTour(forzado) {
  const u = Session.currentUser; if (!u) return;
  if (!forzado && (bienvenidaApagada() || marca('cedi_tour_' + u.id))) return false;
  TOUR.pasos = TOURS[u.role === 'apprentice' ? 'apprentice' : 'instructor']; TOUR.i = 0;
  mostrarPaso(); return true;
}
function terminarTour() {
  limpiarFoco(); $id('tour-tarjeta').classList.add('hidden');
  const u = Session.currentUser; if (u) { marca('cedi_tour_' + u.id, '1'); marca('cedi_novedades_' + u.id, APP_VERSION); }
}
$on('btn-tour-sig', 'click', () => { TOUR.i++; mostrarPaso(); });
$on('btn-tour-atras', 'click', () => { TOUR.i = Math.max(0, TOUR.i - 1); mostrarPaso(); });
$on('btn-tour-saltar', 'click', terminarTour);

// Después de entrar (y de aceptar la autorización de datos): recorrido la primera vez, novedades si hay versión nueva
function bienvenidaAlEntrar() {
  const u = Session.currentUser; if (!u || bienvenidaApagada()) return;
  if (typeof necesitaAutorizacion === 'function' && necesitaAutorizacion(u)) return; // se llama otra vez al aceptar
  setTimeout(() => {
    if (!Session.currentUser || Session.currentUser.id !== u.id) return;
    if (iniciarTour(false)) return;
    if (marca('cedi_novedades_' + u.id) !== APP_VERSION) abrirNovedades();
  }, 900);
}
window.CEDI.abrirNovedades = abrirNovedades;
