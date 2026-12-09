// ===================== REPORTAR UN PROBLEMA (prueba con usuarios reales) =====================
// Antes de lanzar, conviene dar acceso a unas pocas personas sin explicarles nada y ver dónde se
// enredan. Este botón les permite contarlo en el momento, con la pantalla en la que estaban.
// Se guarda en lms_audit (tipo «comentario»): lo ve el instructor de esa persona y el Creador en
// 🛡️ Actividad de seguridad. El servidor limita el largo y solo acepta comentarios a nombre propio.
const COMENTARIO_TIPOS = { no_entendi: 'No entendí', fallo: 'Algo falló', sugerencia: 'Sugerencia' };
let _ultimoComentario = 0;

// Qué pantalla estaba viendo la persona (para poder repetir el problema)
function pantallaActual() {
  const vista = ['view-3d', 'view-apprentice', 'view-instructor', 'view-auth'].find(id => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); }) || 'otra';
  let extra = '';
  try {
    if (vista === 'view-3d' && typeof S3D !== 'undefined') extra = S3D.mode || '';
    else if (vista === 'view-instructor') { const act = document.querySelector('[data-nav].bg-\\[\\#39a900\\], [data-nav].active'); extra = act ? act.dataset.nav : ''; }
  } catch (e) { /* solo es contexto */ }
  return (vista.replace('view-', '') + (extra ? '/' + extra : '')).slice(0, 40);
}

function abrirComentario() {
  if (!Session.currentUser) return showToast('Inicia sesión para enviar un comentario.', 'warn');
  $id('form-comentario').reset();
  $id('modal-comentario').classList.remove('hidden');
  setTimeout(() => $id('comentario-texto').focus(), 50);
}
const cerrarComentario = () => $id('modal-comentario').classList.add('hidden');
$on('btn-comentario-cerrar', 'click', cerrarComentario);
$on('btn-comentario-cancelar', 'click', cerrarComentario);

$on('form-comentario', 'submit', async e => {
  e.preventDefault();
  const u = Session.currentUser;
  const texto = $id('comentario-texto').value.trim().replace(/\s+/g, ' ');
  if (texto.length < 10) return showToast('Escribe un poco más (al menos 10 letras) para entender qué pasó.', 'warn');
  // Límite de uso: un comentario por minuto por persona (el servidor también limita el largo)
  const espera = 60 - Math.floor((Date.now() - _ultimoComentario) / 1000);
  if (espera > 0) return showToast(`Ya enviaste un comentario. Espera ${espera} s para enviar otro.`, 'warn');
  if (!u || !cloudReady || !fbUser) return showToast('Sin conexión con la nube: el comentario no se envió.', 'error');
  const tipo = COMENTARIO_TIPOS[$id('comentario-tipo').value] || 'Comentario';
  const ev = {
    type: 'comentario', userId: u.id, role: u.role,
    instructorId: u.role === 'instructor' ? u.id : (u.instructorId || ''),
    at: FB.serverTimestamp(),
    detail: `[${tipo}] ${texto}`.slice(0, 540) + ` · pantalla: ${pantallaActual()}`,
    ua: String(navigator.userAgent || '').slice(0, 160)
  };
  try {
    await FB.setDoc(docRef('lms_audit', `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`), ev);
    _ultimoComentario = Date.now();
    cerrarComentario();
    showToast('¡Gracias! Tu comentario llegó. Nos ayuda a mejorar CEDI Studio.', 'success');
  } catch (err) {
    console.warn('comentario', err.code || err);
    showToast(err.code === 'permission-denied' ? 'El servidor rechazó el comentario.' : 'No se pudo enviar el comentario. Revisa tu conexión.', 'error');
  }
});

window.CEDI = window.CEDI || {};
window.CEDI.abrirComentario = abrirComentario;
