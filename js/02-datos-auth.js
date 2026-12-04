'use strict';
// Permisos, Notas y SLA
const isSuperAdmin = () => !!(Session.currentUser && Session.currentUser.role === 'instructor' && isCreatorEmail(Session.currentUser.email));
const getVisibleSchools = () => isSuperAdmin() ? DB.schools : DB.schools.filter(s => s.instructorId === Session.currentUser.id);
const getVisibleFichas = () => isSuperAdmin() ? DB.fichas : DB.fichas.filter(f => f.instructorId === Session.currentUser.id);
const getVisibleStudents = () => isSuperAdmin() ? DB.users.filter(u => u.role === 'apprentice') : DB.users.filter(u => u.role === 'apprentice' && u.instructorId === Session.currentUser.id);
const getVisibleOrders = () => isSuperAdmin() ? DB.orders : DB.orders.filter(o => o.instructorId === Session.currentUser.id);

function ensureWarehouse(studentId) {
  let wh = DB.warehouses.find(w => w.ownerId === studentId);
  if (!wh) { wh = createDefaultWarehouseData(studentId, 3.8, 0); DB.warehouses.push(wh); }
  if (!wh.company) wh.company = JSON.parse(JSON.stringify(PRESETS[0].company));
  if (!Array.isArray(wh.catalog)) wh.catalog = JSON.parse(JSON.stringify(PRESETS[0].catalog));
  return wh;
}

function evaluateOverdueOrders(silent = false) {
  const now = Date.now();
  let n = 0;
  DB.orders.forEach(o => {
    if (o.status === 'pendiente' && now > o.deadlineAt) {
      o.status = 'vencida';
      o.grade = 1.0;
      o.feedback = 'Incumplimiento SLA: 1.0';
      n++;
      saveDocCloud('lms_orders', o.id, o);
    }
  });
  if (!silent) showToast(n > 0 ? `Se penalizaron ${n} órdenes vencidas con 1.0.` : 'Auditoría SLA al día.', n > 0 ? 'warn' : 'info');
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
  if (user.role === 'instructor') {
    const shouldBeCreator = isCreatorEmail(user.email);
    if (Boolean(user.isSuperAdmin) !== shouldBeCreator) {
      user.isSuperAdmin = shouldBeCreator;
      saveDocCloud('lms_users', user.id, user);
    }
  }
  Session.currentUser = user;
  try { localStorage.setItem(SESSION_KEY, user.id); } catch (e) {}
  evaluateOverdueOrders(true);
  if (user.role === 'instructor') {
    $id('sidebar-inst-name').textContent = user.name;
    $id('topbar-inst-name').textContent = user.name;
    $id('topbar-inst-spec').textContent = user.spec || 'INTEGRACIÓN DE OPERACIONES LOGÍSTICAS';
    const superFlag = isCreatorEmail(user.email);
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

function restoreSessionIfSaved() {
  let savedId = null;
  try { savedId = localStorage.getItem(SESSION_KEY); } catch (e) {}
  if (!savedId) return;
  if (savedId === 'inst_super_creator' || savedId.includes('_demo_')) {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    return;
  }
  const user = DB.users.find(u => u.id === savedId);
  if (user) loginAs(user);
}

function logoutUser() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  Session.currentUser = null;
  showView('view-auth');
}
$on('btn-topbar-logout', 'click', logoutUser);
$on('btn-apr-logout', 'click', logoutUser);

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

async function waitCloudIfEmpty() {
  if (DB.users.length === 0 && MANUAL_FIREBASE_CONFIG.apiKey) {
    showToast('Sincronizando con la nube...', 'info');
    await Promise.race([cloudUsersReady, new Promise(r => setTimeout(r, 4500))]);
  }
}

$on('form-inst-login', 'submit', async e => {
  e.preventDefault();
  await waitCloudIfEmpty();
  const email = $id('inst-login-email').value.trim().toLowerCase();
  const pass = $id('inst-login-pass').value;
  const u = DB.users.find(x => x.role === 'instructor' && x.email && x.email.toLowerCase() === email && x.pass === pass);
  if (!u) return showToast('Credenciales de instructor incorrectas.', 'error');
  loginAs(u);
});

$on('form-inst-register', 'submit', async e => {
  e.preventDefault();
  await waitCloudIfEmpty();
  const codeVal = ($id('inst-reg-code') ? $id('inst-reg-code').value : '').trim();
  if (typeof INSTRUCTOR_REG_CODE !== 'string' || !INSTRUCTOR_REG_CODE || codeVal !== INSTRUCTOR_REG_CODE) {
    return showToast('Código especial de instructor inválido. No autorizado para registrarse.', 'error');
  }
  const email = $id('inst-reg-email').value.trim().toLowerCase();
  if (DB.users.some(x => x.email && x.email.toLowerCase() === email)) return showToast('Este correo ya existe.', 'warn');
  const u = { id: uid('inst'), role: 'instructor', isSuperAdmin: isCreatorEmail(email), name: $id('inst-reg-name').value.trim().toUpperCase(), spec: $id('inst-reg-spec').value.trim().toUpperCase(), email, pass: $id('inst-reg-pass').value };
  DB.users.push(u);
  await saveDocCloud('lms_users', u.id, u);
  showToast('Instructor registrado.', 'success');
  loginAs(u);
});

$on('form-apr-login', 'submit', async e => {
  e.preventDefault();
  await waitCloudIfEmpty();
  const idVal = $id('apr-login-id').value.trim().toLowerCase();
  const pass = $id('apr-login-pass').value;
  const u = DB.users.find(x => x.role === 'apprentice' && (x.doc === idVal || (x.email && x.email.toLowerCase() === idVal)) && x.pass === pass);
  if (!u) return showToast('Documento o contraseña incorrectos.', 'error');
  loginAs(u);
});

$on('form-apr-join', 'submit', async e => {
  e.preventDefault();
  const code = $id('apr-join-code').value.trim().toUpperCase();
  const docNum = $id('apr-join-doc').value.trim();
  const ficha = DB.fichas.find(f => f.inviteCode.toUpperCase() === code);
  if (!ficha) return showToast('Código de invitación inválido.', 'error');
  if (DB.users.some(u => u.role === 'apprentice' && u.doc === docNum)) return showToast('Este documento ya está registrado. Inicia sesión.', 'warn');
  const st = { id: uid('apr'), role: 'apprentice', name: $id('apr-join-name').value.trim(), doc: docNum, email: $id('apr-join-email').value.trim(), pass: $id('apr-join-pass').value, instructorId: ficha.instructorId, schoolId: ficha.schoolId, fichaId: ficha.id };
  const wh = createDefaultWarehouseData(st.id, 3.8, DB.warehouses.length);
  DB.users.push(st);
  DB.warehouses.push(wh);
  await Promise.all([saveDocCloud('lms_users', st.id, st), saveDocCloud('lms_warehouses', wh.id, wh)]);
  showToast('¡Bienvenido! Tu empresa y bodega 3D fueron creadas.', 'success');
  loginAs(st);
});


// =========================================================================
// PANEL INSTRUCTOR CEDI STUDIO + CONTROL GLOBAL CREADOR
