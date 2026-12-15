'use strict';
// Permisos, tiempos límite (SLA) e historial de órdenes
const isSuperAdmin = () => !!(Session.currentUser && Session.currentUser.role === 'instructor' && isCreatorSession());
const getVisibleSchools = () => isSuperAdmin() ? DB.schools : DB.schools.filter(s => s.instructorId === Session.currentUser.id);
const getVisibleFichas = () => isSuperAdmin() ? DB.fichas : DB.fichas.filter(f => f.instructorId === Session.currentUser.id);
const getVisibleStudents = () => isSuperAdmin() ? DB.users.filter(u => u.role === 'apprentice') : DB.users.filter(u => u.role === 'apprentice' && u.instructorId === Session.currentUser.id);
const getVisibleOrders = () => isSuperAdmin() ? DB.orders : DB.orders.filter(o => o.instructorId === Session.currentUser.id);

// Bodegas por GRUPO: el instructor asigna a cada aprendiz un número de grupo dentro de su ficha
// y todos los integrantes trabajan la misma bodega (lms_warehouses/g_<ficha>_<n>).
// Sin grupo asignado, el aprendiz sigue en su bodega individual (lms_warehouses/<id del aprendiz>).
const MAX_GRUPOS = 20;
const grupoDe = u => (u && u.fichaId && Number.isInteger(u.grupo) && u.grupo >= 1 && u.grupo <= MAX_GRUPOS) ? u.grupo : null;
const bodegaIdDe = u => grupoDe(u) ? `g_${u.fichaId}_${u.grupo}` : (u && u.id);
const esBodegaGrupo = wh => !!(wh && typeof wh.id === 'string' && wh.id.startsWith('g_'));
// Recibe el id de un aprendiz (o el id de una bodega) y devuelve la bodega donde trabaja
function ensureWarehouse(ownerOrWhId) {
  const u = DB.users.find(x => x.id === ownerOrWhId);
  const wid = u ? bodegaIdDe(u) : ownerOrWhId;
  let wh = DB.warehouses.find(w => w.id === wid) || DB.warehouses.find(w => w.ownerId === wid);
  if (!wh) {
    wh = createDefaultWarehouseData(wid);
    if (u && grupoDe(u)) Object.assign(wh, { fichaId: u.fichaId, grupo: u.grupo });
    if (u && u.instructorId) wh.instructorId = u.instructorId;
    DB.warehouses.push(wh);
  }
  if (!wh.company) wh.company = empresaVacia();
  if (!Array.isArray(wh.catalog)) wh.catalog = [];
  if (!Array.isArray(wh.items)) wh.items = [];
  return wh;
}
// Integrantes de un grupo que el usuario actual puede ver (el instructor ve a todos; el aprendiz solo se ve a sí mismo)
const integrantesGrupo = (fichaId, grupo) => DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fichaId && u.grupo === grupo);

function evaluateOverdueOrders(silent = false) {
  const now = Date.now();
  let n = 0;
  const me = Session.currentUser;
  DB.orders.forEach(o => {
    const mine = me && (isSuperAdmin() || o.instructorId === me.id || o.studentId === me.id);
    if (mine && o.status === 'pendiente' && now > o.deadlineAt) {
      o.status = 'vencida';
      delete o.grade;
      o.feedback = 'Vencida: no se completó en el tiempo límite.';
      n++;
      saveDocCloud('lms_orders', o.id, o);
      moveOrderToHistory(o);
    }
  });
  if (!silent) showToast(n > 0 ? `${n} orden(es) pasaron a vencidas.` : 'Todas las órdenes están dentro del tiempo límite.', n > 0 ? 'warn' : 'info');
  return n;
}

// Sin calificaciones: solo conteos para orientar la práctica
function getStudentStats(studentId) {
  const wh = ensureWarehouse(studentId);
  const myOrders = DB.orders.filter(o => o.studentId === studentId);
  const count = st => myOrders.filter(o => o.status === st).length;
  return { wh, elements: Array.isArray(wh.items) ? wh.items.length : 0, pendingCount: count('pendiente'), completedCount: count('completada'), overdueCount: count('vencida') };
}

// ---- Historial de órdenes a pedido ----
// En vivo solo llegan las pendientes (pocas lecturas). Las cerradas se piden por páginas,
// las más recientes primero (índices en firestore.indexes.json). Si el índice aún no existe,
// se usa una consulta sin orden para no dejar al usuario sin historial.
const OrderHist = { items: [], last: null, done: false, busy: false, loaded: false, tried: false };
function resetOrderHistory() { Object.assign(OrderHist, { items: [], last: null, done: false, busy: false, loaded: false, tried: false }); }
async function loadOrderHistory(more = false, pageSize) {
  const u = Session.currentUser;
  if (!u || !FB || !db || OrderHist.busy) return OrderHist.items;
  if (!more) resetOrderHistory();
  OrderHist.tried = true;
  if (OrderHist.done) return OrderHist.items;
  const size = pageSize || (u.role === 'apprentice' ? 10 : 50);
  const who = isCreatorSession() ? [] : [FB.where(u.role === 'apprentice' ? 'studentId' : 'instructorId', '==', u.id)];
  OrderHist.busy = true;
  try {
    let snap;
    try {
      const c = [...who, FB.orderBy('createdAt', 'desc')];
      if (OrderHist.last) c.push(FB.startAfter(OrderHist.last));
      snap = await FB.getDocs(FB.query(colRef('lms_orders'), ...c, FB.limit(size)));
    } catch (e) {
      if (e.code !== 'failed-precondition' || OrderHist.last) throw e;
      console.warn('Falta el índice de historial; uso la consulta simple.', e.message);
      snap = await FB.getDocs(FB.query(colRef('lms_orders'), ...who, FB.limit(size)));
      OrderHist.done = true;
    }
    const got = [];
    snap.forEach(d => got.push({ ...d.data(), id: d.data().id || d.id }));
    if (snap.docs.length) OrderHist.last = snap.docs[snap.docs.length - 1];
    if (snap.docs.length < size) OrderHist.done = true;
    // Las pendientes ya llegan en vivo; del historial solo se toman las cerradas
    const byId = {};
    [...OrderHist.items, ...got.filter(o => o.status !== 'pendiente')].forEach(o => { byId[o.id] = o; });
    OrderHist.items = Object.values(byId);
    OrderHist.loaded = true;
    setPart('orders', 'hist', OrderHist.items);
  } catch (e) {
    console.warn('historial', e.code || e);
    showToast('No se pudo cargar el historial de órdenes.', 'error');
  } finally { OrderHist.busy = false; }
  return OrderHist.items;
}
function dropFromHistory(id) {
  OrderHist.items = OrderHist.items.filter(x => x.id !== id);
  setPart('orders', 'hist', OrderHist.items);
}
// Tras cerrar una orden, la versión cerrada pasa al historial local sin otra lectura
function moveOrderToHistory(o) {
  OrderHist.items = [...OrderHist.items.filter(x => x.id !== o.id), { ...o }];
  setPart('orders', 'hist', OrderHist.items);
}

// =========================================================================
// VISTAS, SESIÓN PERSISTENTE Y AUTENTICACIÓN
// =========================================================================
function showView(viewId) {
  ['view-auth', 'view-instructor', 'view-apprentice', 'view-3d'].forEach(id => {
    const el = $id(id);
    if (el) el.classList.toggle('hidden', id !== viewId);
  });
}

function loginAs(user) {
  Session.currentUser = user;
  startListenersForRole(user);
  evaluateOverdueOrders(true);
  hideAuthNotice();
  if (user.role === 'instructor') {
    $id('sidebar-inst-name').textContent = user.name;
    $id('topbar-inst-name').textContent = user.name;
    $id('topbar-inst-spec').textContent = user.spec || 'INTEGRACIÓN DE OPERACIONES LOGÍSTICAS';
    const superFlag = isCreatorSession();
    $id('sidebar-creator-tag').classList.toggle('hidden', !superFlag);
    $id('nav-creator-section').classList.toggle('hidden', !superFlag);
    $id('filter-apr-inst-wrap').classList.toggle('hidden', !superFlag);
    $id('topbar-role-badge').textContent = superFlag ? '👑 Creador' : 'Instructor';
    showView('view-instructor');
    switchNav('dashboard');
  } else {
    showView('view-apprentice');
    renderApprenticePortal();
  }
}

async function logoutUser() {
  stopListeners();
  if (typeof terminarTour === 'function' && $id('tour-tarjeta') && !$id('tour-tarjeta').classList.contains('hidden')) { document.querySelectorAll('.tour-foco').forEach(e => e.classList.remove('tour-foco')); $id('tour-tarjeta').classList.add('hidden'); }
  Session.currentUser = null; Session.account = null;
  if (typeof intvStopPlacing === 'function') intvStopPlacing(); // el modo «registrar hallazgo» no pasa a la siguiente sesión
  showView('view-auth');
  try { if (auth) await FB.signOut(auth); } catch (e) {}
}
$on('btn-topbar-logout', 'click', logoutUser);
$on('btn-apr-logout', 'click', logoutUser);

// Mientras se crea una cuenta nueva, la sesión existe unos instantes antes que el perfil:
// no se muestra «cuenta no vinculada» en ese momento (el formulario de registro informa el resultado).
let REGISTRO_EN_CURSO = false;
const limpiarAvisoAuth = () => { const b = $id('auth-notice'); if (b) { b.className = 'hidden'; b.innerHTML = ''; } };

// ---- Estado de autenticación (Firebase Authentication es la única fuente de verdad) ----
async function onAuthChanged(user) {
  if (!user || user.isAnonymous) { if (Session.currentUser) { stopListeners(); Session.currentUser = null; showView('view-auth'); } return; }
  try {
    const accSnap = await FB.getDoc(docRef('lms_accounts', user.uid));
    if (!accSnap.exists()) return REGISTRO_EN_CURSO ? undefined : showAuthNotice('Tu cuenta no está vinculada a ningún perfil de CEDI Studio. Pide ayuda a tu instructor.', 'error');
    const acc = accSnap.data();
    Session.account = acc;
    const uSnap = await FB.getDoc(docRef('lms_users', acc.userId));
    if (!uSnap.exists()) return showAuthNotice('No se encontró tu perfil. Pide ayuda a tu instructor.', 'error');
    const profile = { ...uSnap.data(), id: acc.userId };
    if (profile.role === 'instructor') {
      // Solo el Instructor Creador verifica su correo (las reglas lo exigen para sus poderes); los demás
      // instructores quedan activos cuando él los aprueba
      if (!user.emailVerified && isCreatorEmail(user.email)) return showVerifyEmailNotice(user);
      if (!profile.approved && !isCreatorSession()) return showAuthNotice('⏳ Tu cuenta de instructor está pendiente de aprobación por el Instructor Creador. Te avisará cuando esté activa.', 'warn', true);
    }
    loginAs(profile);
    LoginGuard.reportPreviousFailures();
    if (typeof revisarAutorizacionDatos === 'function') revisarAutorizacionDatos(profile);
    if (typeof registrarIngreso === 'function') registrarIngreso(profile);
    if (typeof bienvenidaAlEntrar === 'function') bienvenidaAlEntrar();
    if (profile.mustChangePass) openChangePassModal(true, profile.role === 'apprentice'
      ? 'Tu contraseña es tu número de documento o viene del sistema anterior, así que otras personas podrían conocerla. Crea una nueva para continuar.'
      : 'Tu contraseña estuvo guardada en el sistema anterior sin protección. Por seguridad, crea una nueva para continuar.');
  } catch (e) {
    console.warn('onAuthChanged', e);
    showAuthNotice('No se pudo cargar tu perfil (' + (e.code || 'error') + ').', 'error', true);
  }
}

// Aviso dentro de la pantalla de inicio (verificación de correo, aprobación pendiente, errores)
function showAuthNotice(msg, type = 'info', withLogout = false, extraHtml = '') {
  showView('view-auth');
  const box = $id('auth-notice'); if (!box) return showToast(msg, type);
  const cls = { error: 'bg-red-50 border-red-300 text-red-800', warn: 'bg-amber-50 border-amber-300 text-amber-900', info: 'bg-[#e3f0fc] border-[#b5d3f3] text-sky-700' }[type] || '';
  box.className = `mb-4 rounded-xl border p-3 text-xs space-y-2 ${cls}`;
  box.innerHTML = `<div>${esc(msg)}</div>${extraHtml}${withLogout ? '<button type="button" data-auth-act="logout" class="font-bold underline">Cerrar sesión</button>' : ''}`;
}
function hideAuthNotice() { const box = $id('auth-notice'); if (box) { box.className = 'hidden'; box.innerHTML = ''; } }
function showVerifyEmailNotice(user) {
  showAuthNotice(`📧 Verifica tu correo (${user.email}) para activar tus permisos de Instructor Creador. Abre el enlace que te enviamos y luego pulsa "Ya verifiqué".`, 'warn', true,
    '<div class="flex gap-3"><button type="button" data-auth-act="verified" class="px-3 py-1.5 rounded-lg bg-[#1565c0] text-white font-bold">Ya verifiqué</button><button type="button" data-auth-act="resend" class="font-bold underline">Reenviar correo</button></div>');
}
$on('auth-notice', 'click', async e => {
  const b = e.target.closest('[data-auth-act]'); if (!b) return;
  const act = b.dataset.authAct;
  if (act === 'logout') { hideAuthNotice(); return logoutUser(); }
  if (!fbUser) return;
  if (act === 'resend') { try { await FB.sendEmailVerification(fbUser); showToast('Correo de verificación enviado.', 'success'); } catch (err) { showToast(authErrorEs(err), 'error'); } }
  if (act === 'verified') { await fbUser.reload(); await fbUser.getIdToken(true); fbUser = auth.currentUser; onAuthChanged(fbUser); }
});

// ---- Mensajes de error y límite de intentos (además del bloqueo propio de Firebase) ----
function authErrorEs(e) {
  const c = (e && e.code) || '';
  if (c.includes('too-many-requests')) return 'Demasiados intentos. Firebase bloqueó temporalmente el acceso; espera unos minutos.';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-email')) return 'Usuario o contraseña incorrectos.';
  if (c.includes('email-already-in-use')) return 'Ya existe una cuenta con ese correo o documento. Inicia sesión.';
  if (c.includes('weak-password')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (c.includes('network')) return 'Sin conexión a internet.';
  if (c.includes('deadline-exceeded') || c.includes('unavailable')) return 'La nube no respondió a tiempo. Revisa tu internet e inténtalo de nuevo.';
  if (c.includes('operation-not-allowed')) return 'El inicio de sesión con correo y contraseña está desactivado en Firebase. El instructor creador debe activarlo en Firebase Console → Authentication → Método de acceso → Correo electrónico/contraseña.';
  if (c.includes('user-disabled')) return 'Esta cuenta fue desactivada. Habla con tu instructor.';
  if (c.includes('permission-denied')) return 'El servidor rechazó la operación (permisos).';
  return 'Error: ' + (c || (e && e.message) || 'desconocido');
}
const LoginGuard = {
  key: 'cedi_login_fails',
  state() { try { return JSON.parse(sessionStorage.getItem(this.key)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } },
  blocked() { const s = this.state(); return s.until > Date.now() ? Math.ceil((s.until - Date.now()) / 1000) : 0; },
  fail() { const s = this.state(); s.n++; if (s.n >= 5) { s.until = Date.now() + 60000 * Math.min(10, s.n - 4); } try { sessionStorage.setItem(this.key, JSON.stringify(s)); } catch (e) {} },
  ok() { try { const n = this.state().n; if (n) sessionStorage.setItem('cedi_prev_fails', String(n)); sessionStorage.removeItem(this.key); } catch (e) {} },
  // Tras iniciar sesión: si antes hubo 3 o más intentos fallidos en este navegador, queda registrado
  reportPreviousFailures() {
    let n = 0; try { n = Number(sessionStorage.getItem('cedi_prev_fails')) || 0; sessionStorage.removeItem('cedi_prev_fails'); } catch (e) {}
    if (n >= 3) logSecurityEvent('fallos_previos', `${n} intentos fallidos de inicio de sesión en este navegador antes de entrar`);
  }
};
function guardOrWarn() { const w = LoginGuard.blocked(); if (w) { showToast(`Demasiados intentos fallidos. Espera ${w} s.`, 'warn'); return true; } return false; }

// ---- Identidad de aprendices: inician sesión con su número de documento ----
const normDoc = d => String(d || '').trim().replace(/[^0-9A-Za-z]/g, '').toLowerCase();
const apprenticeEmail = (doc, suffix = '') => `${normDoc(doc)}${suffix ? '.' + suffix : ''}@${APPRENTICE_EMAIL_DOMAIN}`;
async function apprenticeLoginEmail(doc) {
  try { const s = await FB.getDoc(docRef('lms_logins', normDoc(doc))); if (s.exists() && s.data().email) return s.data().email; } catch (e) {}
  return apprenticeEmail(doc);
}

// Selector de Rol y Sub-pestañas en Auth
$on('auth-role-instructor', 'click', () => {
  $id('auth-role-instructor').className = 'py-2.5 rounded-lg text-xs font-bold bg-[#1565c0] text-white shadow transition';
  $id('auth-role-apprentice').className = 'py-2.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition';
  $id('auth-tabs-instructor').classList.remove('hidden');
  $id('auth-tabs-apprentice').classList.add('hidden');
  switchAuthForm('inst-login');
});
$on('auth-role-apprentice', 'click', () => {
  $id('auth-role-apprentice').className = 'py-2.5 rounded-lg text-xs font-bold bg-[#1565c0] text-white shadow transition';
  $id('auth-role-instructor').className = 'py-2.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition';
  $id('auth-tabs-apprentice').classList.remove('hidden');
  $id('auth-tabs-instructor').classList.add('hidden');
  switchAuthForm('apr-login');
});
document.querySelectorAll('.auth-tab-btn').forEach(b => b.addEventListener('click', () => switchAuthForm(b.dataset.authTab)));
function switchAuthForm(tab) {
  ['form-inst-login', 'form-inst-register', 'form-apr-login', 'form-apr-join'].forEach(f => $id(f).classList.add('hidden'));
  $id(`form-${tab}`).classList.remove('hidden');
  document.querySelectorAll('.auth-tab-btn').forEach(b => {
    const act = b.dataset.authTab === tab;
    b.className = act ? 'auth-tab-btn pb-2.5 border-b-2 border-[#1565c0] text-[#0b3c6e]' : 'auth-tab-btn pb-2.5 border-b-2 border-transparent text-slate-500';
  });
}

async function cloudOrWarn() {
  await cloudInitDone;
  if (!cloudReady) { showToast('Sin conexión con Firebase: no es posible iniciar sesión.', 'error'); return false; }
  return true;
}
const busy = (form, on) => form.querySelectorAll('button[type=submit]').forEach(b => { b.disabled = on; b.classList.toggle('opacity-60', on); });

$on('form-inst-login', 'submit', async e => {
  e.preventDefault();
  if (guardOrWarn() || !(await cloudOrWarn())) return;
  const email = $id('inst-login-email').value.trim().toLowerCase();
  const pass = $id('inst-login-pass').value;
  busy(e.target, true);
  try {
    await FB.signInWithEmailAndPassword(auth, email, pass);
    LoginGuard.ok();
  } catch (err) {
    const migrated = LEGACY_MIGRATION && /invalid-credential|user-not-found/.test(err.code || '') ? await tryLegacyMigration('instructor', email, pass) : false;
    if (!migrated) { LoginGuard.fail(); showToast(authErrorEs(err), 'error'); }
  } finally { busy(e.target, false); }
});

$on('btn-inst-forgot', 'click', async () => {
  if (!(await cloudOrWarn())) return;
  const email = $id('inst-login-email').value.trim().toLowerCase();
  if (!email) return showToast('Escribe tu correo arriba y vuelve a pulsar "¿Olvidaste tu contraseña?".', 'info');
  try { await FB.sendPasswordResetEmail(auth, email); } catch (e) { console.warn(e); }
  showToast('Si el correo está registrado, te llegará un enlace para restablecer la contraseña.', 'success');
});

$on('form-inst-register', 'submit', async e => {
  e.preventDefault();
  if (!(await cloudOrWarn())) return;
  const email = $id('inst-reg-email').value.trim().toLowerCase();
  const pass = $id('inst-reg-pass').value;
  const malo = validarNombre($id('inst-reg-name').value) || validarCorreo(email);
  if (malo) return showToast(malo, 'warn');
  busy(e.target, true); limpiarAvisoAuth(); REGISTRO_EN_CURSO = true;
  try {
    const cred = await FB.createUserWithEmailAndPassword(auth, email, pass);
    const uid = cred.user.uid;
    const u = { id: uid, authUid: uid, role: 'instructor', approved: false, isSuperAdmin: false, name: nombreLimpio($id('inst-reg-name').value).toUpperCase(), spec: $id('inst-reg-spec').value.trim().toUpperCase(), email };
    const b = FB.writeBatch(db);
    b.set(docRef('lms_users', uid), u);
    b.set(docRef('lms_accounts', uid), { userId: uid, role: 'instructor' });
    await b.commit();
    if (isCreatorEmail(email)) { try { await FB.sendEmailVerification(cred.user); } catch (err) { console.warn(err); } }
    showToast('Cuenta creada. Queda pendiente de aprobación por el Instructor Creador.', 'success');
    onAuthChanged(cred.user);
  } catch (err) { showToast(authErrorEs(err), 'error'); }
  finally { REGISTRO_EN_CURSO = false; busy(e.target, false); }
});

$on('form-apr-login', 'submit', async e => {
  e.preventDefault();
  if (guardOrWarn() || !(await cloudOrWarn())) return;
  if ($id('apr-login-id').value.includes('@')) return showToast('Los aprendices entran con su número de documento (sin puntos), no con correo. Si eres instructor, toca "Soy Instructor".', 'warn');
  const docNum = normDoc($id('apr-login-id').value);
  const pass = $id('apr-login-pass').value;
  if (!docNum) return showToast('Escribe tu número de documento.', 'warn');
  busy(e.target, true);
  try {
    await FB.signInWithEmailAndPassword(auth, await apprenticeLoginEmail(docNum), pass);
    LoginGuard.ok();
  } catch (err) {
    const migrated = LEGACY_MIGRATION && /invalid-credential|user-not-found/.test(err.code || '') ? await tryLegacyMigration('apprentice', docNum, pass) : false;
    if (!migrated) { LoginGuard.fail(); showToast(authErrorEs(err), 'error'); }
  } finally { busy(e.target, false); }
});

// Crea el perfil de aprendiz (lo usa el autoregistro con código y el instructor al inscribir).
// Se ejecuta autenticado COMO el aprendiz nuevo: las reglas validan el código de invitación.
async function createApprenticeProfile(dbi, uid, email, data, invite, inviteCode) {
  const st = { id: uid, authUid: uid, role: 'apprentice', name: data.name, doc: normDoc(data.doc), email: data.email || '', instructorId: invite.instructorId, schoolId: invite.schoolId, fichaId: invite.fichaId, inviteCode };
  if (data.mustChangePass) st.mustChangePass = true; // inscrito por el instructor: su clave inicial es el documento
  const wh = createDefaultWarehouseData(uid);
  wh.instructorId = invite.instructorId;
  const b = FB.writeBatch(dbi);
  b.set(docRef('lms_users', uid, dbi), st);
  b.set(docRef('lms_accounts', uid, dbi), { userId: uid, role: 'apprentice' });
  b.set(docRef('lms_warehouses', uid, dbi), cleanDoc(wh));
  b.set(docRef('lms_logins', st.doc, dbi), { email, userId: uid });
  await b.commit();
  return { st, wh };
}

// El error del código se muestra fijo arriba del formulario (un aviso que se va solo se pierde)
function codigoMalo(msg) { showAuthNotice(msg, 'error'); const i = $id('apr-join-code'); if (i) i.focus(); }

$on('form-apr-join', 'submit', async e => {
  e.preventDefault();
  if (!(await cloudOrWarn())) return;
  const code = $id('apr-join-code').value.trim().toUpperCase();
  const docNum = normDoc($id('apr-join-doc').value);
  const pass = $id('apr-join-pass').value;
  if (!docNum) return showToast('Escribe tu número de documento.', 'warn');
  const malo = validarDocumento($id('apr-join-doc').value) || validarNombre($id('apr-join-name').value) || validarCorreo($id('apr-join-email').value, true);
  if (malo) return showToast(malo, 'warn');
  if (!/^CEDI-[A-Z0-9]{4,}$/.test(code)) return codigoMalo(`«${code || '(vacío)'}» no parece un código de ficha. Debe empezar por CEDI- (ejemplo: CEDI-Q8DW7K2M).`);
  busy(e.target, true); limpiarAvisoAuth(); REGISTRO_EN_CURSO = true;
  let cred = null;
  try {
    cred = await FB.createUserWithEmailAndPassword(auth, apprenticeEmail(docNum), pass);
    const inv = await FB.getDoc(docRef('lms_invites', code));
    if (!inv.exists()) { await cred.user.delete(); cred = null; return codigoMalo(`El código ${code} no existe. Revisa que lo escribiste completo: son 8 letras o números después de «CEDI-» (ejemplo: CEDI-Q8DW7K2M). Si sigue fallando, pide el código a tu instructor.`); }
    if (inv.data().expiresAt && Date.now() > inv.data().expiresAt) { await cred.user.delete(); cred = null; return codigoMalo(`El código ${code} ya venció. Pide a tu instructor el código nuevo de tu ficha.`); }
    await createApprenticeProfile(db, cred.user.uid, apprenticeEmail(docNum), { name: nombreLimpio($id('apr-join-name').value), doc: docNum, email: $id('apr-join-email').value.trim() }, inv.data(), code);
    REGISTRO_EN_CURSO = false;
    showToast('¡Bienvenido! Tu empresa y bodega 3D fueron creadas.', 'success');
    onAuthChanged(cred.user);
  } catch (err) {
    if (cred) { try { await cred.user.delete(); } catch (x) {} }
    showAuthNotice(authErrorEs(err), 'error');
  } finally { REGISTRO_EN_CURSO = false; busy(e.target, false); }
});

// Cambiar mi contraseña (aprendices e instructores).
// Obligatorio cuando la clave está comprometida: estuvo guardada en texto plano (migración)
// o es el número de documento (inscripción/restablecimiento por el instructor).
function passwordRules(pw, cur) {
  const u = Session.currentUser || {};
  const docN = normDoc(u.doc || '');
  return [
    { ok: pw.length >= 8, txt: 'Al menos 8 caracteres' },
    { ok: /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(pw) && /\d/.test(pw), txt: 'Letras y números' },
    { ok: !!pw && (!docN || !pw.includes(docN)), txt: 'No contiene tu número de documento' },
    { ok: !!pw && pw !== cur, txt: 'Distinta a la contraseña actual' },
    { ok: !!pw && !/^(.)\1+$/.test(pw) && !/^(12345678|123456789|password|contraseña|qwerty)/i.test(pw), txt: 'No es una clave obvia (12345678, qwerty…)' }
  ];
}
function renderPasswordRules() {
  const rules = passwordRules($id('cp-new').value, $id('cp-current').value);
  $id('cp-rules').innerHTML = rules.map(r => `<li class="${r.ok ? 'text-[#0b3c6e]' : 'text-slate-400'}">${r.ok ? '✔' : '○'} ${esc(r.txt)}</li>`).join('');
  return rules.every(r => r.ok);
}
function openChangePassModal(forced, reason) {
  Session.passForced = !!forced;
  $id('form-change-pass').reset();
  $id('change-pass-reason').classList.toggle('hidden', !forced);
  $id('change-pass-reason').textContent = reason || '';
  $id('btn-change-pass-close').classList.toggle('hidden', !!forced);
  $id('btn-change-pass-logout').classList.toggle('hidden', !forced);
  renderPasswordRules();
  $id('modal-change-pass').classList.remove('hidden');
  setTimeout(() => $id('cp-current').focus(), 50);
}
function changeOwnPassword() { if (fbUser) openChangePassModal(false); }
$on('cp-new', 'input', renderPasswordRules);
$on('cp-current', 'input', renderPasswordRules);
$on('btn-change-pass-close', 'click', () => { if (!Session.passForced) $id('modal-change-pass').classList.add('hidden'); });
$on('btn-change-pass-logout', 'click', () => { $id('modal-change-pass').classList.add('hidden'); logoutUser(); });
$on('form-change-pass', 'submit', async e => {
  e.preventDefault();
  if (!fbUser) return;
  const cur = $id('cp-current').value, nw = $id('cp-new').value;
  if (!renderPasswordRules()) return showToast('La nueva contraseña no cumple los requisitos.', 'warn');
  if (nw !== $id('cp-new2').value) return showToast('Las contraseñas nuevas no coinciden.', 'warn');
  busy(e.target, true);
  try {
    await FB.reauthenticateWithCredential(fbUser, FB.EmailAuthProvider.credential(fbUser.email, cur));
    await FB.updatePassword(fbUser, nw);
    const u = Session.currentUser;
    if (u && u.mustChangePass) { await FB.updateDoc(docRef('lms_users', u.id), { mustChangePass: FB.deleteField() }); delete u.mustChangePass; }
    logSecurityEvent('cambio_clave', Session.passForced ? 'Cambio obligatorio de clave comprometida' : 'Cambio voluntario');
    Session.passForced = false;
    $id('modal-change-pass').classList.add('hidden');
    showToast('Contraseña actualizada.', 'success');
  } catch (err) { showToast(authErrorEs(err), 'error'); }
  finally { busy(e.target, false); }
});
$on('btn-apr-change-pass', 'click', changeOwnPassword);
$on('btn-inst-change-pass', 'click', changeOwnPassword);

// ---- Migración de cuentas antiguas (contraseña guardada en Firestore) ----
// Solo funciona mientras las reglas antiguas sigan publicadas y LEGACY_MIGRATION = true.
async function tryLegacyMigration(role, idOrEmail, pass) {
  try {
    await FB.signInAnonymously(auth);
    const field = role === 'instructor' ? 'email' : 'doc';
    const snap = await FB.getDocs(FB.query(colRef('lms_users'), FB.where(field, '==', idOrEmail)));
    let legacy = null;
    snap.forEach(d => { const u = d.data(); if (u.role === role && u.pass && u.pass === pass && !u.authUid) legacy = { ...u, id: u.id || d.id }; });
    if (!legacy) { await FB.signOut(auth); return false; }
    if (pass.length < 6) { await FB.signOut(auth); showToast('Tu contraseña antigua es muy corta para el nuevo sistema. Pide a tu instructor que restablezca tu acceso.', 'warn'); return true; }
    const email = role === 'instructor' ? idOrEmail : apprenticeEmail(idOrEmail);
    const cred = await FB.createUserWithEmailAndPassword(auth, email, pass);
    const b = FB.writeBatch(db);
    b.set(docRef('lms_accounts', cred.user.uid), { userId: legacy.id, role });
    b.update(docRef('lms_users', legacy.id), { authUid: cred.user.uid, pass: FB.deleteField(), mustChangePass: true, ...(role === 'instructor' ? { approved: true } : {}) });
    if (role === 'apprentice') b.set(docRef('lms_logins', normDoc(idOrEmail)), { email, userId: legacy.id });
    await b.commit();
    if (role === 'instructor' && isCreatorEmail(email)) { try { await FB.sendEmailVerification(cred.user); } catch (e) {} }
    LoginGuard.ok();
    showToast('Tu cuenta se trasladó al nuevo sistema seguro.', 'success');
    onAuthChanged(cred.user);
    return true;
  } catch (err) {
    console.warn('Legacy migration:', err);
    try { if (auth.currentUser && auth.currentUser.isAnonymous) await FB.signOut(auth); } catch (e) {}
    return false;
  }
}

// =========================================================================
// PANEL INSTRUCTOR CEDI STUDIO + CONTROL GLOBAL CREADOR
