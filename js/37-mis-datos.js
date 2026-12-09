'use strict';
// =========================================================================
// MIS DATOS (Ley 1581 de 2012, arts. 8, 14 y 15)
// Cada persona puede ver qué datos suyos guarda la plataforma, descargarlos y pedir que
// se corrijan, se eliminen o se revoque la autorización. La solicitud queda en lms_audit
// (tipo «solicitud_datos», marcada en rojo): la ven su instructor y el Instructor Creador en
// 🛡️ Actividad de seguridad. Plazos legales: consultas 10 días hábiles, reclamos 15.
// =========================================================================
const SOLICITUD_TIPOS = {
  consulta: { txt: 'Consulta', plazo: '10 días hábiles' },
  correccion: { txt: 'Corrección o actualización', plazo: '15 días hábiles' },
  eliminacion: { txt: 'Eliminación', plazo: '15 días hábiles' },
  revocar: { txt: 'Revocar la autorización', plazo: '15 días hábiles' }
};
let _ultimaSolicitud = 0;

function filasMisDatos(u) {
  const fc = DB.fichas.find(f => f.id === u.fichaId), sc = DB.schools.find(s => s.id === u.schoolId);
  const d = u.datos || {};
  const fecha = t => t ? new Date(t.toMillis ? t.toMillis() : t).toLocaleString('es-CO') : '—';
  const filas = [
    ['Nombre', u.name], ['Rol', u.role === 'instructor' ? 'Instructor' : 'Aprendiz'],
    u.role === 'apprentice' ? ['Documento', u.doc] : ['Correo', u.email],
    u.role === 'apprentice' ? ['Correo de contacto', u.email || '—'] : ['Especialidad', u.spec],
    u.role === 'apprentice' ? ['Ficha', fc ? fc.code + (fc.shift ? ' · ' + fc.shift : '') : '—'] : null,
    u.role === 'apprentice' ? ['Institución', sc ? sc.name : '—'] : null,
    u.role === 'apprentice' && u.grupo ? ['Grupo de trabajo', 'Grupo ' + u.grupo] : null,
    ['Autorización de datos', d.version ? `Aceptada el ${fecha(d.at)} (versión ${d.version})` : '—'],
    d.menor ? ['Acudiente que autorizó', d.acudiente || '—'] : null,
    ['Último ingreso registrado', fecha(u.ultimoIngreso)]
  ].filter(Boolean);
  return filas;
}

function abrirMisDatos() {
  const u = Session.currentUser; if (!u) return;
  $id('mis-datos-tabla').innerHTML = filasMisDatos(u).map(([k, v]) => `<tr class="border-b border-slate-100"><td class="py-1.5 pr-3 text-slate-500 whitespace-nowrap align-top">${esc(k)}</td><td class="py-1.5 font-semibold break-words">${esc(v == null || v === '' ? '—' : v)}</td></tr>`).join('');
  $id('mis-datos-extra').textContent = u.role === 'apprentice'
    ? 'Además se guardan tu bodega 3D y tu empresa, tu avance en las guías, tus órdenes de práctica con sus resultados, los hallazgos de tu bodega y tu asistencia. Todo viene en el archivo de descarga.'
    : 'Además se guardan tus colegios, fichas, aprendices y órdenes. Los datos de tus aprendices los descargas con 💾 Descargar respaldo.';
  $id('form-solicitud-datos').reset();
  $id('modal-mis-datos').classList.remove('hidden');
}
const cerrarMisDatos = () => $id('modal-mis-datos').classList.add('hidden');
$on('btn-mis-datos-cerrar', 'click', cerrarMisDatos);

async function consultar(col, filtros, max = 1000) {
  try { const snap = await FB.getDocs(FB.query(colRef(col), ...filtros, FB.limit(max))); const out = []; snap.forEach(d => out.push({ ...d.data(), id: d.data().id || d.id })); return out; }
  catch (e) { console.warn('mis datos', col, e.code || e); return []; }
}

async function descargarMisDatos() {
  const u = Session.currentUser; if (!u || !cloudReady || !fbUser) return showToast('Sin conexión con la nube.', 'error');
  showToast('Preparando tu archivo…', 'info');
  const perfil = { ...(DB.users.find(x => x.id === u.id) || u) }; delete perfil.pass;
  const archivo = { generado: new Date().toISOString(), aplicacion: 'CEDI Studio', titular: u.name, perfil };
  if (u.role === 'apprentice') {
    const whId = bodegaIdDe(u);
    archivo.avanceGuias = DB.progress.find(p => p.id === u.id) || null;
    archivo.bodega = DB.warehouses.find(w => w.id === whId) || null;
    archivo.ordenes = await consultar('lms_orders', [FB.where('studentId', '==', u.id)]);
    archivo.hallazgos = await consultar('lms_hallazgos', [FB.where('whId', '==', whId)], 500);
    const fc = DB.fichas.find(f => f.id === u.fichaId);
    archivo.asistencia = Object.fromEntries(Object.entries((fc && fc.attendance) || {}).map(([dia, r]) => [dia, r && r[u.id] ? r[u.id] : null]).filter(([, v]) => v));
  } else {
    archivo.nota = 'Los datos de tus colegios, fichas, aprendices y órdenes se descargan con «Descargar respaldo» en el panel.';
  }
  const limpio = typeof aJSON === 'function' ? aJSON(archivo) : JSON.parse(JSON.stringify(archivo));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(limpio, null, 1)], { type: 'application/json' }));
  a.download = `mis-datos-cedi-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  showToast('Descargaste tus datos. Guarda el archivo en un lugar privado.', 'success');
}

$on('form-solicitud-datos', 'submit', async e => {
  e.preventDefault();
  const u = Session.currentUser;
  const tipo = SOLICITUD_TIPOS[$id('solicitud-tipo').value];
  const texto = $id('solicitud-texto').value.trim().replace(/\s+/g, ' ');
  if (!tipo) return showToast('Elige qué quieres solicitar.', 'warn');
  if (texto.length < 10) return showToast('Explica tu solicitud (al menos 10 letras): qué dato y qué quieres que pase con él.', 'warn');
  const espera = 60 - Math.floor((Date.now() - _ultimaSolicitud) / 1000);
  if (espera > 0) return showToast(`Ya enviaste una solicitud. Espera ${espera} s para enviar otra.`, 'warn');
  if (!u || !cloudReady || !fbUser) return showToast('Sin conexión con la nube: la solicitud no se envió.', 'error');
  try {
    await FB.setDoc(docRef('lms_audit', `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`), {
      type: 'solicitud_datos', userId: u.id, role: u.role,
      instructorId: u.role === 'instructor' ? u.id : (u.instructorId || ''),
      at: FB.serverTimestamp(), detail: `[${tipo.txt}] ${texto}`.slice(0, 600),
      ua: String(navigator.userAgent || '').slice(0, 160)
    });
    _ultimaSolicitud = Date.now();
    cerrarMisDatos();
    showToast(`Solicitud enviada. La ley da ${tipo.plazo} para responderte; tu instructor o el responsable te contactará.`, 'success');
  } catch (err) {
    console.warn('solicitud datos', err.code || err);
    showToast('No se pudo enviar la solicitud. Revisa tu conexión o escribe al correo de la política de privacidad.', 'error');
  }
});

window.CEDI = window.CEDI || {};
Object.assign(window.CEDI, { abrirMisDatos, descargarMisDatos });
