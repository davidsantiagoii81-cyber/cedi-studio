'use strict';
// =========================================================================
// AUTORIZACIÓN DE TRATAMIENTO DE DATOS PERSONALES (Ley 1581 de 2012 y Decreto 1377 de 2013)
// Cada usuario la acepta al entrar por primera vez (y otra vez si cambia la versión de la política).
// Queda guardada en su perfil con la hora del servidor: { version, at, menor, acudiente, rol }.
// Para menores de edad se pide el nombre del acudiente que autoriza (art. 7 de la ley).
// =========================================================================
const DATOS_VERSION = '2026-12';

const DATOS_CIUDAD = 'Bogotá D.C.';

function textoAutorizacion(rol) {
  const responsable = rol === 'instructor'
    ? `las instituciones educativas de tus fichas (${DATOS_CIUDAD}), a través de CEDI Studio`
    : `<strong id="datos-colegio">la institución educativa de tu ficha</strong> (${DATOS_CIUDAD}), por medio del instructor a cargo de tu ficha, a través de CEDI Studio`;
  const comun = `
    <p><strong>Responsable:</strong> ${responsable}. Los datos se guardan en Google Firebase (servidores en la nube).</p>
    <p><strong>Datos que se tratan:</strong> nombre, número de documento, correo de contacto, ficha, colegio, asistencia, avance en las guías, órdenes y bodegas que trabajas en la plataforma, y registros técnicos de seguridad (fecha, navegador, intentos de inicio de sesión).</p>
    <p><strong>Para qué:</strong> únicamente para tu formación: darte acceso, hacer seguimiento a tu aprendizaje, retroalimentarte y generar reportes de evaluación. No se venden ni se comparten con terceros con fines comerciales.</p>
    <p><strong>Tus derechos:</strong> conocer, actualizar y rectificar tus datos; pedir prueba de esta autorización; saber cómo se usan; revocar la autorización o pedir que se borren (si no hay un deber legal o académico de conservarlos), y quejarte ante la Superintendencia de Industria y Comercio. Para ejercerlos usa el botón «🔐 Mis datos» dentro de la plataforma o habla con tu instructor; la respuesta te llega al correo de contacto que registres.</p>`;
  if (rol === 'instructor') return comun.replace('<p><strong>Para qué:</strong> únicamente para tu formación', '<p><strong>Para qué:</strong> para tu cuenta de instructor y la gestión de tus fichas') + `
    <p class="p-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-900"><strong>Como instructor</strong> también tratas datos de tus aprendices: te comprometes a usarlos solo con fines de formación, a no descargarlos ni compartirlos sin necesidad y a atender sus solicitudes de consulta, corrección o eliminación.</p>`;
  return comun;
}

function necesitaAutorizacion(u) { return !!u && !(u.datos && u.datos.version === DATOS_VERSION); }

function revisarAutorizacionDatos(u) {
  if (!necesitaAutorizacion(u)) return false;
  const esApr = u.role === 'apprentice';
  $id('datos-texto').innerHTML = textoAutorizacion(u.role);
  $id('datos-acepto-txt').textContent = esApr
    ? 'Autorizo el tratamiento de mis datos personales según esta autorización y la política de CEDI Studio.'
    : 'Autorizo el tratamiento de mis datos y me comprometo a cuidar los datos de mis aprendices.';
  $id('datos-menor-box').classList.toggle('hidden', !esApr);
  // Correo de contacto: se toma del registro; si no lo tiene, se le pide antes de aceptar
  const sinCorreo = !String(u.email || '').trim();
  $id('datos-correo-box').classList.toggle('hidden', !sinCorreo);
  $id('datos-correo').value = '';
  // Responsable: el colegio de la ficha del aprendiz
  if (esApr && u.schoolId && typeof FB !== 'undefined' && db) {
    const enMemoria = (DB.schools || []).find(x => x.id === u.schoolId);
    const poner = n => { const el = $id('datos-colegio'); if (el && n) el.textContent = String(n).toUpperCase(); };
    if (enMemoria) poner(enMemoria.name);
    else FB.getDoc(docRef('lms_schools', u.schoolId)).then(d => d.exists() && poner(d.data().name)).catch(() => {});
  }
  ['datos-acepto', 'datos-menor', 'datos-acudiente-ok'].forEach(id => { $id(id).checked = false; });
  $id('datos-acudiente').value = ''; $id('datos-acudiente-box').classList.add('hidden');
  $id('modal-datos').classList.remove('hidden');
  return true;
}
$on('datos-menor', 'change', e => $id('datos-acudiente-box').classList.toggle('hidden', !e.target.checked));
$on('btn-datos-rechazo', 'click', () => {
  $id('modal-datos').classList.add('hidden');
  logoutUser();
  showToast('Sin la autorización de datos no es posible usar la plataforma. Si tienes dudas, habla con tu instructor.', 'warn');
});
$on('form-datos', 'submit', async e => {
  e.preventDefault();
  const u = Session.currentUser; if (!u) return;
  if (!$id('datos-acepto').checked) return showToast('Marca la casilla de autorización para continuar.', 'warn');
  const menor = u.role === 'apprentice' && $id('datos-menor').checked;
  const acudiente = $id('datos-acudiente').value.trim();
  if (menor && (acudiente.length < 5 || !$id('datos-acudiente-ok').checked)) return showToast('Escribe el nombre completo de tu acudiente y confirma que está de acuerdo.', 'warn');
  const pedirCorreo = !$id('datos-correo-box').classList.contains('hidden');
  const correo = $id('datos-correo').value.trim().toLowerCase();
  if (pedirCorreo) { const err = validarCorreo(correo); if (err) { $id('datos-correo').focus(); return showToast(err + ' Lo necesitamos para responderte sobre tus datos.', 'warn'); } }
  const datos = { version: DATOS_VERSION, at: FB.serverTimestamp(), menor, rol: u.role };
  if (menor) datos.acudiente = acudiente.slice(0, 120);
  try {
    await FB.updateDoc(docRef('lms_users', u.id), pedirCorreo ? { datos, email: correo } : { datos });
    if (pedirCorreo) { u.email = correo; const enDB = (DB.users || []).find(x => x.id === u.id); if (enDB) enDB.email = correo; }
    u.datos = { ...datos, at: Date.now() };
    $id('modal-datos').classList.add('hidden');
    showToast('Gracias. Tu autorización quedó registrada.', 'success');
    if (typeof bienvenidaAlEntrar === 'function') bienvenidaAlEntrar();
  } catch (err) {
    console.warn('datos', err);
    showToast(err.code === 'deadline-exceeded' ? 'La conexión está lenta: no se guardó. Inténtalo de nuevo.' : 'No se pudo guardar la autorización. Inténtalo de nuevo.', 'error');
  }
});
