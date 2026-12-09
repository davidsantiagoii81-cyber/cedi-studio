// Carga Three.js r187 (copia local en vendor/three, sin depender de un CDN) y lo expone como
// window.THREE para los módulos clásicos de la app. Luego carga esos módulos EN ORDEN.
// vendor/three/three.min.js es un único archivo minificado con Three.js y SOLO los complementos
// que usa la app (OrbitControls, RoomEnvironment, EffectComposer, RenderPass, GTAOPass,
// SMAAPass, OutputPass, Sky, RoundedBoxGeometry). Ver README → "Actualizar dependencias".
import * as T from '../vendor/three/three.min.js';

window.THREE = Object.assign({}, T);

const APP_SCRIPTS = [
  '00-config', '01-core', '02-datos-auth', '03-instructor', '04-modales-empresa', '05-aprendiz',
  '06-motor3d-base', '06b-modelos3d', '07-fisica3d', '08-motor3d-sim', '09-editor3d', '10-guia-aprendiz', '11-guias-contenido', '11-guias', '12-secuencia', '13-equipos', '14-flota', '15-cargue', '16-ruta', '17-documentos', '18-operacion', '19-practica', '20-procesos', '21-despacho', '22-recibo', '23-alistamiento', '24-operacion-cedi', '25-cierre', '26-computador', '27-interventoria', '28-cuarto-frio', '29-senalizacion', '30-datos-personales', '31-respaldo', '32-reporte', '33-bienvenida', '34-rendimiento', '35-comentarios', '36-seguimiento', '37-mis-datos', '38-instalar', '39-borrar'
];

// Al publicar (npm run build / Netlify), scripts/empaquetar.mjs junta todos los módulos en
// paquete/app.<huella>.js (un solo archivo minificado) y cambia esta marca a true. En tu computador queda en
// false: se cargan los archivos sueltos, así nunca se usa un paquete viejo mientras editas.
const PAQUETE = false;

// Barra de carga (está en index.html desde el primer instante)
const barra = document.getElementById('barra-carga');
const avance = f => { if (barra) barra.firstElementChild.style.width = Math.round(f * 100) + '%'; };
const cargar = src => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = resolve;
  s.onerror = () => reject(new Error('No se pudo cargar ' + src));
  document.body.appendChild(s);
});

// Si un archivo no carga (red caída, archivo dañado), se muestra un aviso con botón para reintentar
// en lugar de dejar la página a medias y sin explicación.
try {
  avance(0.35); // Three.js ya llegó
  if (PAQUETE) { await cargar('js/app.js'); avance(1); }
  else for (let i = 0; i < APP_SCRIPTS.length; i++) { await cargar(`js/${APP_SCRIPTS[i]}.js`); avance(0.35 + 0.65 * (i + 1) / APP_SCRIPTS.length); }
  if (barra) setTimeout(() => barra.remove(), 300);
  initCloudNonBlocking(); // definida en 01-core.js
} catch (e) {
  if (barra) barra.remove();
  console.error(e);
  const box = document.createElement('div');
  box.id = 'fallo-carga';
  box.className = 'fixed inset-0 z-[100] bg-slate-900/90 flex items-center justify-center p-6';
  box.innerHTML = '<div class="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-3 shadow-2xl">'
    + '<div class="text-3xl">📡</div><h2 class="font-extrabold text-slate-900">No se pudo cargar CEDI Studio</h2>'
    + '<p class="text-sm text-slate-600">Parte de la aplicación no llegó. Suele ser la conexión a internet. Tu trabajo guardado está a salvo en la nube.</p>'
    + '<button id="btn-fallo-recargar" class="w-full py-2.5 rounded-xl bg-[#1565c0] text-white font-bold text-sm">Reintentar</button></div>';
  document.body.appendChild(box);
  document.getElementById('btn-fallo-recargar').addEventListener('click', () => location.reload());
}
