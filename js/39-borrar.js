'use strict';
// =========================================================================
// ELIMINAR FICHAS Y COLEGIOS
//  · Una ficha se borra con todo lo de sus aprendices: perfil, acceso, bodegas, avance, órdenes
//    y hallazgos (también sirve para atender una solicitud de eliminación de la Ley 1581).
//  · Se confirma escribiendo el número de la ficha; se recomienda descargar el respaldo antes.
//  · El registro de actividad de seguridad (lms_audit) NO se borra: es de solo agregar.
//  · La cuenta de inicio de sesión de Firebase Authentication queda sin perfil ni vínculo,
//    así que ya no puede entrar (borrarla del todo requiere la consola de Firebase).
// =========================================================================
let _fichaABorrar = null;

function abrirBorrarFicha(fichaId) {
  const fc = DB.fichas.find(f => f.id === fichaId); if (!fc) return showToast('No se encontró la ficha.', 'error');
  const sc = DB.schools.find(s => s.id === fc.schoolId);
  const n = DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fc.id).length;
  _fichaABorrar = fc;
  $id('borrar-ficha-titulo').textContent = `Ficha ${fc.code}${sc ? ' · ' + sc.name : ''}`;
  $id('borrar-ficha-detalle').innerHTML = n
    ? `Se borrarán <strong>${n} ${n === 1 ? 'aprendiz' : 'aprendices'}</strong> con todo su trabajo: perfil, acceso, bodegas 3D, avance en las guías, órdenes y hallazgos. <strong>No se puede deshacer.</strong>`
    : 'La ficha no tiene aprendices. Se borran la ficha y su código de invitación. <strong>No se puede deshacer.</strong>';
  $id('borrar-ficha-codigo').value = '';
  $id('borrar-ficha-pide').textContent = fc.code;
  $id('btn-borrar-ficha-ok').disabled = false;
  $id('modal-borrar-ficha').classList.remove('hidden');
  setTimeout(() => $id('borrar-ficha-codigo').focus(), 50);
}
const cerrarBorrarFicha = () => { $id('modal-borrar-ficha').classList.add('hidden'); _fichaABorrar = null; };
$on('btn-borrar-ficha-cancelar', 'click', cerrarBorrarFicha);

// Borra un documento si existe y si las reglas lo permiten; nunca detiene el proceso
async function borrar(col, id) {
  if (!id) return true;
  try { await FB.deleteDoc(docRef(col, String(id))); return true; }
  catch (e) { if (e.code !== 'permission-denied' && e.code !== 'not-found') console.warn('borrar', col, id, e.code || e); return false; }
}
async function listar(col, filtros, max = 3000) {
  try { const s = await FB.getDocs(FB.query(colRef(col), ...filtros, FB.limit(max))); const out = []; s.forEach(d => out.push(d.id)); return out; }
  catch (e) { console.warn('listar', col, e.code || e); return []; }
}
const aprendicesTxt = n => `${n} ${n === 1 ? 'aprendiz' : 'aprendices'}`;
const enTrozos = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

async function borrarFicha(fc, avance) {
  const me = Session.currentUser, propio = isSuperAdmin() ? [] : [FB.where('instructorId', '==', me.id)];
  const aprendices = DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fc.id);
  // Bodegas: las individuales (id = aprendiz) y las de grupo de esta ficha (g_<ficha>_<n>)
  const bodegasGrupo = await listar('lms_warehouses', [...propio, FB.where('fichaId', '==', fc.id)], 100);
  const bodegas = [...new Set([...aprendices.map(a => a.id), ...bodegasGrupo])];
  let pasos = 0; const total = aprendices.length + 3;
  const paso = () => avance(Math.round(++pasos / total * 100));

  // 1) Hallazgos de todas esas bodegas (consulta por grupos de 10, límite de «in»)
  for (const t of enTrozos(bodegas, 10)) {
    const ids = await listar('lms_hallazgos', [...propio, FB.where('whId', 'in', t)], 1000);
    await Promise.all(ids.map(id => borrar('lms_hallazgos', id)));
  }
  // 2) Órdenes de la ficha
  const ords = await listar('lms_orders', [...propio, FB.where('fichaId', '==', fc.id)]);
  for (const t of enTrozos(ords, 20)) await Promise.all(t.map(id => borrar('lms_orders', id)));
  paso();
  // 3) Cada aprendiz: primero acceso y datos (las reglas consultan su perfil), al final el perfil
  let fallos = 0;
  for (const a of aprendices) {
    await Promise.all([borrar('lms_progress', a.id), borrar('lms_warehouses', a.id), borrar('lms_accounts', a.authUid), borrar('lms_logins', normDoc(a.doc))]);
    if (!(await borrar('lms_users', a.id))) fallos++;
    paso();
  }
  // 4) Bodegas de grupo, código de invitación y la ficha
  await Promise.all(bodegasGrupo.map(id => borrar('lms_warehouses', id)));
  if (fc.inviteCode) await borrar('lms_invites', fc.inviteCode);
  paso();
  const okFicha = await borrar('lms_fichas', fc.id);
  paso();
  // Memoria local
  const fuera = new Set(aprendices.map(a => a.id));
  DB.users = DB.users.filter(u => !fuera.has(u.id));
  DB.orders = DB.orders.filter(o => o.fichaId !== fc.id && !fuera.has(o.studentId));
  DB.progress = DB.progress.filter(p => !fuera.has(p.id || p.ownerId));
  DB.warehouses = DB.warehouses.filter(w => !bodegas.includes(w.id));
  DB.hallazgos = DB.hallazgos.filter(h => !bodegas.includes(h.whId));
  if (okFicha) DB.fichas = DB.fichas.filter(f => f.id !== fc.id);
  return { okFicha, fallos, aprendices: aprendices.length };
}

$on('form-borrar-ficha', 'submit', async e => {
  e.preventDefault();
  const fc = _fichaABorrar; if (!fc) return;
  if ($id('borrar-ficha-codigo').value.trim().toUpperCase() !== String(fc.code).trim().toUpperCase())
    return showToast(`Escribe el número de la ficha (${fc.code}) para confirmar.`, 'warn');
  if (!cloudReady || !fbUser) return showToast('Sin conexión con la nube: no se borró nada.', 'error');
  const btn = $id('btn-borrar-ficha-ok'); btn.disabled = true;
  try {
    const r = await borrarFicha(fc, pct => { btn.textContent = `Borrando… ${pct}%`; });
    logSecurityEvent('borrar_ficha', `Ficha ${fc.code} eliminada con ${aprendicesTxt(r.aprendices)}${r.fallos ? `; ${r.fallos} no se pudieron borrar` : ''}`, fc.id);
    cerrarBorrarFicha();
    if (typeof renderGroups === 'function') renderGroups();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (!r.okFicha || r.fallos) showToast(`La ficha ${fc.code} no se borró por completo (${aprendicesTxt(r.fallos)} sin borrar). Vuelve a intentarlo.`, 'error');
    else showToast(`Ficha ${fc.code} eliminada${r.aprendices ? ` con ${aprendicesTxt(r.aprendices)} y todo su trabajo` : ''}.`, 'success');
  } catch (err) {
    console.warn('borrar ficha', err);
    showToast('No se pudo terminar de borrar la ficha. Revisa tu conexión y vuelve a intentarlo.', 'error');
  } finally { btn.disabled = false; btn.textContent = '🗑️ Eliminar definitivamente'; }
});

// Colegio: solo se puede borrar cuando ya no tiene fichas
async function borrarColegio(schoolId) {
  const sc = DB.schools.find(s => s.id === schoolId); if (!sc) return;
  if (DB.fichas.some(f => f.schoolId === sc.id)) return showToast('Primero elimina las fichas de este colegio.', 'warn');
  if (!confirm(`¿Eliminar el colegio «${sc.name}»? No tiene fichas. No se puede deshacer.`)) return;
  if (!(await borrar('lms_schools', sc.id))) return showToast('No se pudo eliminar el colegio.', 'error');
  DB.schools = DB.schools.filter(s => s.id !== sc.id);
  if (typeof renderGroups === 'function') renderGroups();
  showToast(`Colegio «${sc.name}» eliminado.`, 'success');
}

window.CEDI = window.CEDI || {};
Object.assign(window.CEDI, { abrirBorrarFicha, borrarColegio });
