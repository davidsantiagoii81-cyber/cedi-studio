'use strict';
// Permisos, Notas y SLA
const isSuperAdmin = () => !!(Session.currentUser && Session.currentUser.role === 'instructor' && isCreatorSession());
const getVisibleSchools = () => isSuperAdmin() ? DB.schools : DB.schools.filter(s => s.instructorId === Session.currentUser.id);
const getVisibleFichas = () => isSuperAdmin() ? DB.fichas : DB.fichas.filter(f => f.instructorId === Session.currentUser.id);
const getVisibleStudents = () => isSuperAdmin() ? DB.users.filter(u => u.role === 'apprentice') : DB.users.filter(u => u.role === 'apprentice' && u.instructorId === Session.currentUser.id);
const getVisibleOrders = () => isSuperAdmin() ? DB.orders : DB.orders.filter(o => o.instructorId === Session.currentUser.id);

function ensureWarehouse(studentId) {
  let wh = DB.warehouses.find(w => w.ownerId === studentId);
  if (!wh) {
    wh = createDefaultWarehouseData(studentId, 3.8, 0);
    const st = DB.users.find(u => u.id === studentId);
    if (st && st.instructorId) wh.instructorId = st.instructorId;
    DB.warehouses.push(wh);
  }
  if (!wh.company) wh.company = JSON.parse(JSON.stringify(PRESETS[0].company));
  if (!Array.isArray(wh.catalog)) wh.catalog = JSON.parse(JSON.stringify(PRESETS[0].catalog));
  return wh;
}

function evaluateOverdueOrders(silent = false) {
  const now = Date.now();
  let n = 0;
  const me = Session.currentUser;
  DB.orders.forEach(o => {
    const mine = me && (isSuperAdmin() || o.instructorId === me.id || o.studentId === me.id);
    if (mine && o.status === 'pendiente' && now > o.deadlineAt) {
      o.status = 'vencida';
      o.grade = 1.0;
      o.feedback = 'Vencida: fuera del tiempo límite (1.0)';
      n++;
      saveDocCloud('lms_orders', o.id, o);
    }
  });
  if (!silent) showToast(n > 0 ? `Se penalizaron ${n} órdenes vencidas con 1.0.` : 'Todas las órdenes están dentro del tiempo límite.', n > 0 ? 'warn' : 'info');
  return n;
}

function getStudentStats(studentId) {
  const wh = ensureWarehouse(studentId);
  const layoutGrade = wh.layoutGrade || 0;
  const myOrders = DB.orders.filter(o => o.studentId === studentId);
  const completed = myOrders.filter(o => o.status === 'completada');
  const pending = myOrders.filter(o => o.status === 'pendiente');
  const overdue = myOrders.filter(o => o.status === 'vencida');
  const graded = [...completed, ...overdue].filter(o => typeof o.grade === 'number');
  const ordersAvg = graded.length ? graded.reduce((a, o) => a + o.grade, 0) / graded.length : layoutGrade;
  const finalAvg = (layoutGrade === 0 && graded.length === 0) ? 0 : Number((layoutGrade * 0.4 + ordersAvg * 0.6).toFixed(2));
  return { wh, layoutGrade, ordersAvg: Number(ordersAvg.toFixed(2)), finalAvg, completedCount: completed.length, pendingCount: pending.length, overdueCount: overdue.length, passed: finalAvg >= 3.5 };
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
  Session.currentUser = null; Session.account = null;
  showView('view-auth');
  try { if (auth) await FB.signOut(auth); } catch (e) {}
}
$on('btn-topbar-logout', 'click', logoutUser);
$on('btn-apr-logout', 'click', logoutUser);

// ---- Estado de autenticación (Firebase Authentication es la única fuente de verdad) ----
async function onAuthChanged(user) {
  if (!user || user.isAnonymous) { if (Session.currentUser) { stopListeners(); Session.currentUser = null; showView('view-auth'); } return; }
  try {
    const accSnap = await FB.getDoc(docRef('lms_accounts', user.uid));
    if (!accSnap.exists()) return showAuthNotice('Tu cuenta no está vinculada a ningún perfil de CEDI Studio. Pide ayuda a tu instructor.', 'error');
    const acc = accSnap.data();
    Session.account = acc;
    const uSnap = await FB.getDoc(docRef('lms_users', acc.userId));
    if (!uSnap.exists()) return showAuthNotice('No se encontró tu perfil. Pide ayuda a tu instructor.', 'error');
    const profile = { ...uSnap.data(), id: acc.userId };
    if (profile.role === 'instructor') {
      if (!user.emailVerified) return showVerifyEmailNotice(user);
      if (!profile.approved && !isCreatorSession()) return showAuthNotice('⏳ Tu cuenta de instructor está pendiente de aprobación por el Instructor Creador. Te avisará cuando esté activa.', 'warn', true);
    }
    loginAs(profile);
  } catch (e) {
    console.warn('onAuthChanged', e);
    showAuthNotice('No se pudo cargar tu perfil (' + (e.code || 'error') + ').', 'error', true);
  }
}

// Aviso dentro de la pantalla de inicio (verificación de correo, aprobación pendiente, errores)
function showAuthNotice(msg, type = 'info', withLogout = false, extraHtml = '') {
  showView('view-auth');
  const box = $id('auth-notice'); if (!box) return showToast(msg, type);
  const cls = { error: 'bg-red-50 border-red-300 text-red-800', warn: 'bg-amber-50 border-amber-300 text-amber-900', info: 'bg-[#e7f7e1] border-[#bce4b0] text-[#144d14]' }[type] || '';
  box.className = `mb-4 rounded-xl border p-3 text-xs space-y-2 ${cls}`;
  box.innerHTML = `<div>${esc(msg)}</div>${extraHtml}${withLogout ? '<button type="button" data-auth-act="logout" class="font-bold underline">Cerrar sesión</button>' : ''}`;
}
function hideAuthNotice() { const box = $id('auth-notice'); if (box) { box.className = 'hidden'; box.innerHTML = ''; } }
function showVerifyEmailNotice(user) {
  showAuthNotice(`📧 Verifica tu correo (${user.email}) para activar tu cuenta de instructor. Abre el enlace que te enviamos y luego pulsa "Ya verifiqué".`, 'warn', true,
    '<div class="flex gap-3"><button type="button" data-auth-act="verified" class="px-3 py-1.5 rounded-lg bg-[#39a900] text-white font-bold">Ya verifiqué</button><button type="button" data-auth-act="resend" class="font-bold underline">Reenviar correo</button></div>');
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
  if (c.includes('permission-denied')) return 'El servidor rechazó la operación (permisos).';
  return 'Error: ' + (c || (e && e.message) || 'desconocido');
}
const LoginGuard = {
  key: 'cedi_login_fails',
  state() { try { return JSON.parse(sessionStorage.getItem(this.key)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } },
  blocked() { const s = this.state(); return s.until > Date.now() ? Math.ceil((s.until - Date.now()) / 1000) : 0; },
  fail() { const s = this.state(); s.n++; if (s.n >= 5) { s.until = Date.now() + 60000 * Math.min(10, s.n - 4); } try { sessionStorage.setItem(this.key, JSON.stringify(s)); } catch (e) {} },
  ok() { try { sessionStorage.removeItem(this.key); } catch (e) {} }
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
  $id('auth-role-instructor').className = 'py-2.5 rounded-lg text-xs font-bold bg-[#39a900] text-white shadow transition';
  $id('auth-role-apprentice').className = 'py-2.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition';
  $id('auth-tabs-instructor').classList.remove('hidden');
  $id('auth-tabs-apprentice').classList.add('hidden');
  switchAuthForm('inst-login');
});
$on('auth-role-apprentice', 'click', () => {
  $id('auth-role-apprentice').className = 'py-2.5 rounded-lg text-xs font-bold bg-[#39a900] text-white shadow transition';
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
    b.className = act ? 'auth-tab-btn pb-2.5 border-b-2 border-[#39a900] text-[#1b5e20]' : 'auth-tab-btn pb-2.5 border-b-2 border-transparent text-slate-500';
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
  busy(e.target, true);
  try {
    const cred = await FB.createUserWithEmailAndPassword(auth, email, pass);
    const uid = cred.user.uid;
    const u = { id: uid, authUid: uid, role: 'instructor', approved: false, isSuperAdmin: false, name: $id('inst-reg-name').value.trim().toUpperCase(), spec: $id('inst-reg-spec').value.trim().toUpperCase(), email };
    const b = FB.writeBatch(db);
    b.set(docRef('lms_users', uid), u);
    b.set(docRef('lms_accounts', uid), { userId: uid, role: 'instructor' });
    await b.commit();
    try { await FB.sendEmailVerification(cred.user); } catch (err) { console.warn(err); }
    showToast('Cuenta creada. Revisa tu correo para verificarla.', 'success');
    showVerifyEmailNotice(cred.user);
  } catch (err) { showToast(authErrorEs(err), 'error'); }
  finally { busy(e.target, false); }
});

$on('form-apr-login', 'submit', async e => {
  e.preventDefault();
  if (guardOrWarn() || !(await cloudOrWarn())) return;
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
async function createApprenticeProfile(dbi, uid, email, data, invite, inviteCode, whIndex) {
  const st = { id: uid, authUid: uid, role: 'apprentice', name: data.name, doc: normDoc(data.doc), email: data.email || '', instructorId: invite.instructorId, schoolId: invite.schoolId, fichaId: invite.fichaId, inviteCode };
  const wh = createDefaultWarehouseData(uid, 3.8, whIndex || 0);
  wh.instructorId = invite.instructorId;
  const b = FB.writeBatch(dbi);
  b.set(docRef('lms_users', uid, dbi), st);
  b.set(docRef('lms_accounts', uid, dbi), { userId: uid, role: 'apprentice' });
  b.set(docRef('lms_warehouses', uid, dbi), cleanDoc(wh));
  b.set(docRef('lms_logins', st.doc, dbi), { email, userId: uid });
  await b.commit();
  return { st, wh };
}

$on('form-apr-join', 'submit', async e => {
  e.preventDefault();
  if (!(await cloudOrWarn())) return;
  const code = $id('apr-join-code').value.trim().toUpperCase();
  const docNum = normDoc($id('apr-join-doc').value);
  const pass = $id('apr-join-pass').value;
  if (!docNum) return showToast('Escribe tu número de documento.', 'warn');
  busy(e.target, true);
  let cred = null;
  try {
    cred = await FB.createUserWithEmailAndPassword(auth, apprenticeEmail(docNum), pass);
    const inv = await FB.getDoc(docRef('lms_invites', code));
    if (!inv.exists()) { await cred.user.delete(); cred = null; return showToast('Código de invitación inválido.', 'error'); }
    await createApprenticeProfile(db, cred.user.uid, apprenticeEmail(docNum), { name: $id('apr-join-name').value.trim(), doc: docNum, email: $id('apr-join-email').value.trim() }, inv.data(), code, Math.floor(Math.random() * 3));
    showToast('¡Bienvenido! Tu empresa y bodega 3D fueron creadas.', 'success');
    onAuthChanged(cred.user);
  } catch (err) {
    if (cred) { try { await cred.user.delete(); } catch (x) {} }
    showToast(authErrorEs(err), 'error');
  } finally { busy(e.target, false); }
});

// Cambiar mi contraseña (aprendices e instructores)
async function changeOwnPassword() {
  if (!fbUser) return;
  const cur = prompt('Escribe tu contraseña ACTUAL:'); if (!cur) return;
  const nw = prompt('Escribe la NUEVA contraseña (mínimo 6 caracteres):'); if (!nw) return;
  if (nw.length < 6) return showToast('La contraseña debe tener al menos 6 caracteres.', 'warn');
  try {
    await FB.reauthenticateWithCredential(fbUser, FB.EmailAuthProvider.credential(fbUser.email, cur));
    await FB.updatePassword(fbUser, nw);
    showToast('Contraseña actualizada.', 'success');
  } catch (err) { showToast(authErrorEs(err), 'error'); }
}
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
    b.update(docRef('lms_users', legacy.id), { authUid: cred.user.uid, pass: FB.deleteField(), ...(role === 'instructor' ? { approved: true } : {}) });
    if (role === 'apprentice') b.set(docRef('lms_logins', normDoc(idOrEmail)), { email, userId: legacy.id });
    await b.commit();
    if (role === 'instructor') { try { await FB.sendEmailVerification(cred.user); } catch (e) {} }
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
