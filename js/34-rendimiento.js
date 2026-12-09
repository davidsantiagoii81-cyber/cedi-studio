'use strict';
// =========================================================================
// RENDIMIENTO EN COMPUTADORES DE COLEGIO
// Mide los cuadros por segundo de la bodega 3D durante unos segundos. Si va lenta y el usuario
// no escogió la calidad a mano, la baja un nivel (alta → media → baja) y lo recuerda en este equipo.
// =========================================================================
const REND = { t: 0, n: 0, hecho: false, espera: 2.5, ventana: 6, MIN_FPS: 24 };
function calidadManual() { try { return !!localStorage.getItem('cedi3dQuality'); } catch (e) { return true; } }
function medirRendimiento(dt) {
  if (REND.hecho || calidadManual() || document.hidden) return;
  REND.t += dt; if (REND.t < REND.espera) return; // deja pasar la carga inicial de la escena
  REND.n++;
  const medido = REND.t - REND.espera;
  if (medido < REND.ventana) return;
  const fps = REND.n / medido;
  REND.hecho = true;
  const q = getQuality(), menor = { ultra: 'alta', alta: 'media', media: 'baja' }[q];
  if (fps >= REND.MIN_FPS || !menor) return;
  try { localStorage.setItem('cedi3dQualityAuto', menor); } catch (e) {}
  setupPostProcessing(); handle3DResize();
  const sel = $id('studio-quality-select'); if (sel) sel.value = menor;
  showToast(`La bodega 3D iba lenta en este equipo (${Math.round(fps)} cuadros/s): bajamos la calidad gráfica a «${menor}». Puedes cambiarla arriba.`, 'info');
}
// Cada vez que se abre la bodega se vuelve a medir (por si cambió la carga del equipo)
function reiniciarMedicionRendimiento() { REND.t = 0; REND.n = 0; REND.hecho = false; }
