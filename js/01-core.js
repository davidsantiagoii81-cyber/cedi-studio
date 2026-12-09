'use strict';
// Helpers seguros anti-crash
const $id = id => document.getElementById(id);
// Escapa texto de usuario antes de insertarlo con innerHTML (evita XSS)
const esc = v => String(v == null ? '' : v).replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
// Celda CSV segura: comillas escapadas y sin fórmulas inyectadas (=, +, -, @)
const csvCell = v => { let t = String(v == null ? '' : v); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
// Pantalla táctil sin teclado (celular o tableta)
const ES_TACTIL = matchMedia('(hover: none) and (pointer: coarse)').matches;
const COMO_CAMINAR = ES_TACTIL ? 'tocando el piso' : 'con WASD o clic en el piso';
const TECLA_E = ES_TACTIL ? 'el botón verde' : 'E';
const tecla = k => ES_TACTIL ? '' : ` (${k})`; // pista de teclado solo con teclado
const $on = (id, evt, fn) => {
  if (typeof evt === 'function') { fn = evt; evt = 'click'; } // $on('id', fn) = click
  const el = $id(id); if (!el || typeof fn !== 'function') return;
  if (evt !== 'submit') return el.addEventListener(evt, fn);
  // Formularios: mientras un envío sigue en curso, un segundo clic o Enter no lo repite
  el.addEventListener('submit', async e => {
    if (el.dataset.enviando === '1') { e.preventDefault(); return; }
    el.dataset.enviando = '1';
    const btns = [...el.querySelectorAll('button[type=submit], button:not([type])')];
    btns.forEach(b => { b.dataset.prevDisabled = b.disabled ? '1' : ''; b.disabled = true; b.classList.add('opacity-60'); });
    try { await fn(e); }
    finally {
      delete el.dataset.enviando;
      btns.forEach(b => { b.disabled = b.dataset.prevDisabled === '1'; b.classList.remove('opacity-60'); delete b.dataset.prevDisabled; });
    }
  });
};
// Límite de largo por defecto para los campos de texto que no lo traen (el servidor también valida)
function limitarCampos(root = document) {
  root.querySelectorAll('input:not([maxlength])').forEach(i => { if (['text', 'email', 'search', 'tel', 'url', 'password', ''].includes(i.getAttribute('type') || '')) i.maxLength = i.type === 'password' ? 128 : 200; });
  root.querySelectorAll('textarea:not([maxlength])').forEach(t => { t.maxLength = 2000; });
}
// ===================== VALIDACIÓN DE DATOS DE PERSONAS =====================
// Devuelven '' si el dato sirve o el mensaje que se le muestra a la persona. El servidor
// (firestore.rules) vuelve a revisar el documento y el nombre al crear el perfil.
function validarNombre(n) {
  const v = String(n || '').trim().replace(/\s+/g, ' ');
  if (v.length < 5 || v.length > 120) return 'Escribe el nombre completo (nombre y apellido).';
  if (!/^[\p{L}][\p{L}'.\- ]*$/u.test(v)) return 'El nombre solo puede tener letras y espacios (sin números ni símbolos).';
  if (v.split(' ').filter(w => w.replace(/[.'\-]/g, '').length >= 2).length < 2) return 'Escribe nombre y apellido.';
  return '';
}
function validarDocumento(d) {
  const v = String(d || '').trim();
  if (/[^0-9A-Za-z.\- ]/.test(v)) return 'El documento solo lleva números (y letras si es pasaporte), sin otros símbolos.';
  const n = v.replace(/[^0-9A-Za-z]/g, '');
  if (n.length < 6 || n.length > 15) return 'El número de documento debe tener entre 6 y 15 caracteres.';
  if ((n.match(/\d/g) || []).length < 4) return 'Revisa el número de documento: debe tener números.';
  return '';
}
function validarCorreo(e, opcional = false) {
  const v = String(e || '').trim();
  if (!v) return opcional ? '' : 'Escribe tu correo.';
  if (v.length > 120 || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v)) return 'Ese correo no parece válido (ejemplo: nombre@colegio.edu.co).';
  return '';
}
const nombreLimpio = n => String(n || '').trim().replace(/\s+/g, ' ');

document.addEventListener('DOMContentLoaded', () => limitarCampos());
if (document.readyState !== 'loading') limitarCampos();


const appId = typeof __app_id !== 'undefined' ? __app_id : 'cedi-studio-lms-3d';
const COLLECTIONS = ['lms_users', 'lms_schools', 'lms_fichas', 'lms_warehouses', 'lms_orders', 'lms_progress', 'lms_hallazgos'];
const MAP_KEY = { lms_users: 'users', lms_schools: 'schools', lms_fichas: 'fichas', lms_warehouses: 'warehouses', lms_orders: 'orders', lms_progress: 'progress', lms_hallazgos: 'hallazgos' };
// Limpieza de la versión anterior, que guardaba TODA la base (con contraseñas) en localStorage
try { localStorage.removeItem('cedi_studio_v5_db'); localStorage.removeItem('cedi_session_uid'); } catch (e) {}

let FB = {}, fbApp = null, db = null, auth = null, fbUser = null, cloudReady = false, uiTimer = null, fbConfig = null;
let _resolveCloud = null;
const cloudInitDone = new Promise(r => { _resolveCloud = r; });
const DB = { users: [], schools: [], fichas: [], warehouses: [], orders: [], progress: [], hallazgos: [] };
const Session = { currentUser: null, account: null, instNav: 'dashboard', aprPage: 1, aprPageSize: 15, studioMode: 'architect', activeWarehouseOwnerId: null, activeOrderId: null, tempLogoDataUrl: '' };

function isCreatorEmail(email) {
  return !!(email && typeof CREATOR_EMAIL === 'string' && email.trim().toLowerCase() === CREATOR_EMAIL.trim().toLowerCase());
}
// Solo para la interfaz: el permiso real lo verifica firestore.rules (correo + email_verified)
function isCreatorSession() { return !!(fbUser && fbUser.emailVerified && isCreatorEmail(fbUser.email)); }

function updateCloudBadges(ok) {
  const t = ok ? '☁️ Nube Segura' : '⛔ Sin conexión';
  ['auth-cloud-badge', 'topbar-cloud-pill', 'apr-cloud-pill'].forEach(id => { const el = $id(id); if (el) el.textContent = t; });
}

// Rutas Firestore (se mantiene la estructura existente: artifacts/{appId}/public/data/{colección})
const colRef = (name, dbi = db) => FB.collection(dbi, 'artifacts', appId, 'public', 'data', name);
const docRef = (name, id, dbi = db) => FB.doc(dbi, 'artifacts', appId, 'public', 'data', name, id);
// Nunca se guardan contraseñas (se borra `pass`).
// Copia para guardar en Firestore. Igual que JSON (quita undefined y funciones, NaN → null), pero
// conserva las fechas del servidor (Timestamp): si se volvieran objetos comunes, las reglas verían
// un cambio en campos como `datos.at` y rechazarían el guardado.
function clonarParaNube(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'object') return v;
  if (typeof v.toMillis === 'function' && typeof v.seconds === 'number') return v;
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(x => (x === undefined || typeof x === 'function' || typeof x === 'symbol') ? null : clonarParaNube(x));
  const o = {};
  for (const k of Object.keys(v)) { const x = v[k]; if (x === undefined || typeof x === 'function' || typeof x === 'symbol') continue; o[k] = clonarParaNube(x); }
  return o;
}
const cleanDoc = data => { const o = clonarParaNube(data); delete o.pass; return o; };

// ===================== REGISTRO DE ACTIVIDAD DE SEGURIDAD =====================
// lms_audit es de solo agregar: nadie puede editar ni borrar eventos (solo el creador limpia).
const AUDIT_TYPES = {
  fallos_previos: { label: 'Intentos fallidos', icon: '🚨', alert: true },
  permiso_denegado: { label: 'Acción rechazada', icon: '⛔', alert: true },
  cambio_clave: { label: 'Cambio de contraseña', icon: '🔒', alert: false },
  restablecer_acceso: { label: 'Acceso restablecido', icon: '🔑', alert: false },
  borrar_ficha: { label: 'Ficha eliminada', icon: '🗑️', alert: true },
  error_app: { label: 'Error de la aplicación', icon: '🐞', alert: false },
  comentario: { label: 'Comentario de un usuario', icon: '💬', alert: false },
  solicitud_datos: { label: 'Solicitud sobre datos personales', icon: '🔐', alert: true }
};
const _auditLast = {};
async function logSecurityEvent(type, detail, targetId) {
  try {
    const u = Session.currentUser;
    if (!u || !cloudReady || !fbUser || !AUDIT_TYPES[type]) return;
    if (_auditLast[type] && Date.now() - _auditLast[type] < (type === 'error_app' ? 3000 : 30000)) return; // no inundar el registro
    _auditLast[type] = Date.now();
    const ev = {
      type, userId: u.id, role: u.role,
      instructorId: u.role === 'instructor' ? u.id : (u.instructorId || ''),
      at: FB.serverTimestamp(), detail: String(detail || '').slice(0, 200),
      ua: String(navigator.userAgent || '').slice(0, 160)
    };
    if (targetId) ev.targetId = String(targetId).slice(0, 80);
    await FB.setDoc(docRef('lms_audit', `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`), ev);
  } catch (e) { /* el registro nunca debe romper la app */ }
}

// ===================== FALLAS INESPERADAS =====================
// Ningún error deja la pantalla en blanco: se avisa al usuario, la app sigue funcionando y el error
// queda en el registro de actividad (🐞) para que el instructor y el creador lo vean.
const AppErr = { n: 0, vistos: new Set(), ultimoAviso: 0, MAX: 5 };
function reportarError(msg, donde, code) {
  const m = String(msg || 'Error desconocido').replace(/\s+/g, ' ').slice(0, 150);
  if (/ResizeObserver loop|^Script error\.?$/i.test(m)) return; // ruido del navegador, no son fallas
  if (code === 'permission-denied') return; // ya lo registra saveDocCloud como «acción rechazada»
  const ahora = Date.now();
  if (ahora - AppErr.ultimoAviso > 8000 && typeof showToast === 'function') {
    AppErr.ultimoAviso = ahora;
    showToast(code === 'deadline-exceeded' || /network|offline|unavailable/i.test(String(code) + m)
      ? 'La conexión con la nube está lenta o caída. Revisa tu internet; lo que ya guardaste no se pierde.'
      : 'Algo falló, pero puedes seguir trabajando. Si se repite, recarga la página: lo guardado no se pierde.', 'error');
  }
  if (code === 'deadline-exceeded' || code === 'unavailable') return; // sin red tampoco se puede registrar
  const clave = m + '|' + (donde || '');
  if (AppErr.vistos.has(clave) || AppErr.n >= AppErr.MAX) return; // como máximo 5 por sesión, sin repetir
  AppErr.vistos.add(clave); AppErr.n++;
  const vista = [...document.querySelectorAll('[id^="view-"]')].find(v => !v.classList.contains('hidden'));
  logSecurityEvent('error_app', `${m}${donde ? ' @ ' + donde : ''}${vista ? ' [' + vista.id + ']' : ''}`.slice(0, 200));
}
window.addEventListener('error', e => {
  if (!e || (!e.error && !e.message)) return;
  const f = String(e.filename || '').split('/').pop();
  reportarError(e.message || (e.error && e.error.message), f ? `${f}:${e.lineno || 0}` : '', e.error && e.error.code);
});
window.addEventListener('unhandledrejection', e => {
  const r = e && e.reason;
  reportarError(r && r.message ? r.message : String(r), 'promesa', r && r.code);
});

// Ninguna operación de red se queda «cargando» para siempre: a los 20 s falla con un mensaje claro
const LIMITE_RED_MS = 20000;
function conLimite(p, ms = LIMITE_RED_MS) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => { const e = new Error('La nube no respondió a tiempo.'); e.code = 'deadline-exceeded'; rej(e); }, ms);
    Promise.resolve(p).then(v => { clearTimeout(t); res(v); }, err => { clearTimeout(t); rej(err); });
  });
}
function ponerLimitesDeRed() {
  ['setDoc', 'getDoc', 'getDocs', 'updateDoc', 'deleteDoc'].forEach(k => { const f = FB[k]; if (f) FB[k] = (...a) => conLimite(f(...a)); });
  ['signInWithEmailAndPassword', 'createUserWithEmailAndPassword', 'updatePassword', 'reauthenticateWithCredential', 'sendPasswordResetEmail'].forEach(k => { const f = FB[k]; if (f) FB[k] = (...a) => conLimite(f(...a), 30000); });
  const wb = FB.writeBatch;
  if (wb) FB.writeBatch = (...a) => { const b = wb(...a), c = b.commit.bind(b); b.commit = () => conLimite(c()); return b; };
}

async function saveDocCloud(colName, id, data) {
  if (!cloudReady || !fbUser || !db) { showToast('Sin conexión con la nube: el cambio no se guardó.', 'error'); return false; }
  // Bodega compartida por el grupo: queda registrado quién guardó el último cambio
  if (colName === 'lms_warehouses' && Session.currentUser && Session.currentUser.role === 'apprentice' && esBodegaGrupo(data)) {
    data.lastBy = String(Session.currentUser.name || '').slice(0, 120); data.lastAt = Date.now();
  }
  try { await FB.setDoc(docRef(colName, id), cleanDoc(data)); return true; }
  catch (e) {
    console.warn('Firestore write:', colName, id, e);
    if (e.code === 'permission-denied') logSecurityEvent('permiso_denegado', `Escritura rechazada en ${colName}/${String(id).slice(0, 40)}`);
    showToast(e.code === 'permission-denied' ? 'El servidor rechazó el cambio: no tienes permiso para esta acción.'
      : e.code === 'deadline-exceeded' ? 'La conexión está muy lenta: no se confirmó el guardado. Revisa tu internet y vuelve a guardar.'
      : 'No se pudo guardar en la nube.', 'error');
    return false;
  }
}

// App Check: cada pedido a Firebase lleva una prueba de que viene de esta página (reCAPTCHA v3,
// invisible). Con la verificación activada en la consola, Firebase rechaza los scripts externos.
// Solo en el sitio publicado (proyecto real) y solo si hay clave en 00-config.js.
async function activarAppCheck(G) {
  if (typeof APP_CHECK_CLAVE_SITIO === 'undefined' || !APP_CHECK_CLAVE_SITIO || !AMBIENTE || AMBIENTE.id !== 'real') return;
  try {
    const AC = await import(G + 'firebase-app-check.js');
    AC.initializeAppCheck(fbApp, { provider: new AC.ReCaptchaV3Provider(APP_CHECK_CLAVE_SITIO), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.warn('App Check no se pudo activar:', e.message || e); }
}

async function initCloudNonBlocking() {
  AMBIENTE = elegirAmbiente();
  fbConfig = AMBIENTE.cfg && AMBIENTE.cfg.apiKey ? AMBIENTE.cfg : null;
  mostrarAmbiente(AMBIENTE);
  if (!fbConfig) { updateCloudBadges(false); showToast('Falta la configuración de Firebase (js/00-config.js).', 'error'); _resolveCloud(); return; }
  try {
    // Firebase JS SDK 13.4.0 incluido en vendor/firebase (sin depender de un CDN externo)
    const G = new URL('vendor/firebase/', document.baseURI).href;
    const [A, Au, Fs] = await Promise.all([import(G + 'firebase-app.js'), import(G + 'firebase-auth.js'), import(G + 'firebase-firestore.js')]);
    FB = {
      initializeApp: A.initializeApp, deleteApp: A.deleteApp,
      getAuth: Au.getAuth, initializeAuth: Au.initializeAuth, inMemoryPersistence: Au.inMemoryPersistence, browserSessionPersistence: Au.browserSessionPersistence,
      setPersistence: Au.setPersistence, onAuthStateChanged: Au.onAuthStateChanged,
      signInWithEmailAndPassword: Au.signInWithEmailAndPassword, createUserWithEmailAndPassword: Au.createUserWithEmailAndPassword,
      signInAnonymously: Au.signInAnonymously, signOut: Au.signOut, sendEmailVerification: Au.sendEmailVerification,
      sendPasswordResetEmail: Au.sendPasswordResetEmail, updatePassword: Au.updatePassword, reauthenticateWithCredential: Au.reauthenticateWithCredential,
      EmailAuthProvider: Au.EmailAuthProvider, connectAuthEmulator: Au.connectAuthEmulator,
      getFirestore: Fs.getFirestore, connectFirestoreEmulator: Fs.connectFirestoreEmulator, collection: Fs.collection, doc: Fs.doc,
      setDoc: Fs.setDoc, getDoc: Fs.getDoc, getDocs: Fs.getDocs, updateDoc: Fs.updateDoc, deleteDoc: Fs.deleteDoc, onSnapshot: Fs.onSnapshot,
      query: Fs.query, where: Fs.where, orderBy: Fs.orderBy, limit: Fs.limit, startAfter: Fs.startAfter, writeBatch: Fs.writeBatch, deleteField: Fs.deleteField, serverTimestamp: Fs.serverTimestamp
    };
    ponerLimitesDeRed();
    fbApp = FB.initializeApp(fbConfig);
    await activarAppCheck(G);
    auth = FB.getAuth(fbApp); db = FB.getFirestore(fbApp);
    useEmulatorsIfLocal(auth, db);
    // La sesión vive solo mientras la pestaña esté abierta (no queda un token permanente en el navegador)
    await FB.setPersistence(auth, FB.browserSessionPersistence);
    cloudReady = true; updateCloudBadges(true);
    FB.onAuthStateChanged(auth, user => { fbUser = user; onAuthChanged(user); });
  } catch (e) {
    console.warn('Cloud init:', e);
    cloudReady = false; updateCloudBadges(false);
    showToast('No se pudo conectar con Firebase. Revisa tu conexión a internet.', 'error');
  }
  _resolveCloud();
}

// ===================== AMBIENTES: real, pruebas y emuladores =====================
// Sitio publicado → proyecto real. Computador propio (localhost) y vistas previas de Netlify
// (nombres con «--») → proyecto de pruebas, si está configurado en 00-config.js.
// ?ambiente=real fuerza el real en local (con aviso rojo). ?emulator=1 usa los emuladores.
let AMBIENTE = { id: 'real', cfg: null };
function elegirAmbiente(loc = location) {
  const q = new URLSearchParams(loc.search), h = loc.hostname;
  const real = typeof MANUAL_FIREBASE_CONFIG !== 'undefined' ? MANUAL_FIREBASE_CONFIG : null;
  const pruebas = typeof FIREBASE_CONFIG_PRUEBAS !== 'undefined' && FIREBASE_CONFIG_PRUEBAS.apiKey ? FIREBASE_CONFIG_PRUEBAS : null;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(h) || h.endsWith('.local');
  const preview = h.includes('--'); // deploy-preview-12--sitio.netlify.app, rama--sitio.netlify.app
  if (local && q.has('emulator')) return { id: 'emulador', cfg: real };
  if ((local || preview) && q.get('ambiente') !== 'real') return pruebas ? { id: 'pruebas', cfg: pruebas } : { id: 'real-sin-pruebas', cfg: real };
  return { id: (local || preview) ? 'real-forzado' : 'real', cfg: real };
}
function mostrarAmbiente(a) {
  const txt = {
    pruebas: ['🧪 Ambiente de PRUEBAS · estos no son los datos reales', 'bg-amber-400 text-slate-950'],
    emulador: ['🧪 Emuladores locales', 'bg-slate-700 text-white'],
    'real-sin-pruebas': ['⚠️ Estás probando contra la base REAL: los aprendices ven estos cambios. Configura el proyecto de pruebas (README).', 'bg-red-600 text-white'],
    'real-forzado': ['⚠️ Base REAL (forzada con ?ambiente=real)', 'bg-red-600 text-white']
  }[a.id];
  if (!txt) return;
  const el = document.createElement('div');
  el.id = 'aviso-ambiente';
  el.className = `fixed bottom-2 left-2 z-[90] max-w-md px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-lg pointer-events-none ${txt[1]}`;
  el.textContent = txt[0];
  document.body.appendChild(el);
}

// Pruebas locales: http://localhost/...?emulator=1 usa los emuladores de Firebase (nunca en producción)
function useEmulatorsIfLocal(a, d) {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!local || !new URLSearchParams(location.search).has('emulator')) return false;
  FB.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
  FB.connectFirestoreEmulator(d, '127.0.0.1', 8080);
  return true;
}

// App secundaria para crear cuentas de aprendices sin cerrar la sesión del instructor
async function withProvisioningApp(fn) {
  const name = 'provision-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const app2 = FB.initializeApp(fbConfig, name);
  const auth2 = FB.initializeAuth(app2, { persistence: FB.inMemoryPersistence });
  const db2 = FB.getFirestore(app2);
  useEmulatorsIfLocal(auth2, db2);
  try { return await fn(auth2, db2); }
  finally { try { await FB.signOut(auth2); } catch (e) {} try { await FB.deleteApp(app2); } catch (e) {} }
}

// ---- Suscripciones según el rol (consultas que coinciden con firestore.rules) ----
let _unsubs = [];
const _parts = {};
// Bodega del aprendiz: la de su grupo (o la individual). Si el instructor lo cambia de grupo, la escucha cambia.
const WhLive = { id: null, unsub: null, unsubH: null, ready: false, lastAt: 0 };
function listenWarehouseOf(user) {
  const id = bodegaIdDe(user);
  if (WhLive.id === id && WhLive.unsub) return;
  if (WhLive.unsub) { try { WhLive.unsub(); } catch (e) {} }
  if (WhLive.unsubH) { try { WhLive.unsubH(); } catch (e) {} }
  Object.assign(WhLive, { id, ready: false, lastAt: 0, desde: Date.now() });
  // Hallazgos de interventoría que el instructor dejó en esta bodega
  WhLive.unsubH = FB.onSnapshot(FB.query(colRef('lms_hallazgos'), FB.where('whId', '==', id)), snap => {
    const items = []; snap.forEach(d => items.push({ ...d.data(), id: d.data().id || d.id })); setPart('hallazgos', 'me', items);
  }, err => console.warn('onSnapshot', 'lms_hallazgos', id, err.code || err));
  WhLive.unsub = FB.onSnapshot(docRef('lms_warehouses', id), d => {
    const w = d.exists() ? { ...d.data(), id: d.data().id || d.id } : null;
    // Aviso cuando un compañero del grupo guarda cambios
    if (w && WhLive.ready && w.lastAt && w.lastAt !== WhLive.lastAt && w.lastBy && Session.currentUser && w.lastBy !== Session.currentUser.name)
      showToast(`👥 ${w.lastBy} guardó cambios en la bodega del grupo.`, 'info');
    WhLive.lastAt = w ? w.lastAt || 0 : 0; WhLive.ready = true;
    const senAntes = !!(DB.warehouses.find(x => x.id === id)?.unlockedZones?.senalizacion);
    setPart('warehouses', 'me', w ? [w] : []);
    // Si el instructor habilita/quita la señalización con la pestaña abierta, se actualiza de una vez
    if (!!(w && w.unlockedZones && w.unlockedZones.senalizacion) !== senAntes && typeof S3D !== 'undefined' && S3D.catalogTab === 'senales' && typeof render3DCatalog === 'function') { render3DCatalog('senales'); if (S3D.init && typeof run3DValidator === 'function') try { run3DValidator(); } catch (e) {} }
  }, err => { WhLive.ready = true; console.warn('onSnapshot', 'lms_warehouses', id, err.code || err); });
}
function stopListeners() { if (WhLive.unsub) { try { WhLive.unsub(); } catch (e) {} } if (WhLive.unsubH) { try { WhLive.unsubH(); } catch (e) {} } Object.assign(WhLive, { id: null, unsub: null, unsubH: null, ready: false, lastAt: 0 }); if (typeof resetOrderHistory === 'function') resetOrderHistory(); _unsubs.forEach(u => { try { u(); } catch (e) {} }); _unsubs = []; Object.keys(_parts).forEach(k => delete _parts[k]); ['users', 'schools', 'fichas', 'warehouses', 'orders', 'progress', 'hallazgos'].forEach(k => { DB[k] = []; }); }
function setPart(key, part, items) {
  _parts[key] = _parts[key] || {};
  _parts[key][part] = items;
  const byId = {};
  // El historial cargado a pedido ('hist') va primero: lo que llega en vivo siempre gana
  Object.keys(_parts[key]).sort((a, b) => (b === 'hist') - (a === 'hist')).map(k => _parts[key][k]).forEach(list => list.forEach(x => { if (x && x.id) byId[x.id] = x; }));
  DB[key] = Object.values(byId);
  clearTimeout(uiTimer);
  uiTimer = setTimeout(refreshActiveView, 150);
}
function listenQuery(colName, part, constraints) {
  const key = MAP_KEY[colName];
  const q = constraints && constraints.length ? FB.query(colRef(colName), ...constraints) : colRef(colName);
  _unsubs.push(FB.onSnapshot(q, snap => { const items = []; snap.forEach(d => items.push({ ...d.data(), id: d.data().id || d.id })); setPart(key, part, items); },
    err => console.warn('onSnapshot', colName, part, err.code || err)));
}
function listenDoc(colName, part, id) {
  const key = MAP_KEY[colName];
  _unsubs.push(FB.onSnapshot(docRef(colName, id), d => setPart(key, part, d.exists() ? [{ ...d.data(), id: d.data().id || d.id }] : []),
    err => console.warn('onSnapshot', colName, part, err.code || err)));
}
function startListenersForRole(user) {
  stopListeners();
  const me = user.id;
  if (isCreatorSession()) {
    // Solo las órdenes pendientes llegan en vivo; el historial se pide con loadOrderHistory()
    COLLECTIONS.filter(c => c !== 'lms_orders').forEach(c => listenQuery(c, 'all', []));
    listenQuery('lms_orders', 'live', [FB.where('status', '==', 'pendiente')]);
  } else if (user.role === 'instructor') {
    listenDoc('lms_users', 'me', me);
    listenQuery('lms_users', 'mine', [FB.where('instructorId', '==', me)]);
    ['lms_schools', 'lms_fichas', 'lms_warehouses', 'lms_progress'].forEach(c => listenQuery(c, 'mine', [FB.where('instructorId', '==', me)]));
    listenQuery('lms_orders', 'live', [FB.where('instructorId', '==', me), FB.where('status', '==', 'pendiente')]);
    listenQuery('lms_hallazgos', 'mine', [FB.where('instructorId', '==', me)]);
  } else {
    listenDoc('lms_users', 'me', me);
    listenWarehouseOf(user);
    listenDoc('lms_progress', 'me', me);
    if (user.schoolId) listenDoc('lms_schools', 'me', user.schoolId);
    if (user.fichaId) listenDoc('lms_fichas', 'me', user.fichaId);
    listenQuery('lms_orders', 'live', [FB.where('studentId', '==', me), FB.where('status', '==', 'pendiente')]);
  }
}
function refreshActiveView() {
  const u = Session.currentUser;
  if (!u) return;
  const fresh = DB.users.find(x => x.id === u.id);
  if (fresh) Session.currentUser = fresh;
  if (fresh && fresh.role === 'apprentice' && !isCreatorSession() && bodegaIdDe(fresh) !== WhLive.id) listenWarehouseOf(fresh);
  if (u.role === 'instructor' && !$id('view-instructor').classList.contains('hidden')) renderActiveInstructorView();
  else if (u.role === 'apprentice' && !$id('view-apprentice').classList.contains('hidden')) renderApprenticePortal();
  if (typeof intvRefresh === 'function') intvRefresh();
}

// Utilidades & Presets
const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function showToast(msg, type = 'info') {
  const box = $id('toast-container'); if (!box) return;
  const el = document.createElement('div');
  const cls = { info: 'bg-[#0b3c6e] text-white', success: 'bg-[#1565c0] text-white', warn: 'bg-amber-400 text-slate-950', error: 'bg-[#dc3545] text-white' }[type] || 'bg-slate-800 text-white';
  el.className = `px-4 py-2.5 rounded-xl ${cls} text-xs font-bold shadow-xl transition-all`;
  el.textContent = msg; box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3000);
}
function copyTextFallback(text) {
  const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
  showToast(`Copiado: ${text}`, 'success');
}

const PRESETS = [
  { company: { name: 'TecnoLogix Andina S.A.S.', sector: 'Electrónica', logoDataUrl: '', mission: 'Distribuir tecnología con trazabilidad digital.', vision: 'Liderar la logística tecnológica en Colombia.' }, catalog: [{ sku: 'TEC-101', name: 'Portátiles Empresariales', category: 'Tech', color: '#2563eb' }, { sku: 'TEC-204', name: 'Servidores Rack 2U', category: 'Tech', color: '#334155' }] },
  { company: { name: 'Café & Agro Sabana Ltda.', sector: 'Agroindustria', logoDataUrl: '', mission: 'Despachar café de origen con calidad inocua.', vision: 'Conectar 500 productores con el mundo.' }, catalog: [{ sku: 'CAF-110', name: 'Café Excelso 50kg', category: 'Agro', color: '#92400e' }, { sku: 'CAF-220', name: 'Panela Orgánica', category: 'Agro', color: '#b45309' }] },
  { company: { name: 'Calzado Express Bogotá', sector: 'Moda y Calzado', logoDataUrl: '', mission: 'Entregar calzado nacional en menos de 24h.', vision: 'Ser el CEDI de moda más ágil del país.' }, catalog: [{ sku: 'CAL-301', name: 'Tenis Deportivos', category: 'Calzado', color: '#dc2626' }, { sku: 'CAL-305', name: 'Botas Industriales', category: 'Calzado', color: '#d97706' }] }
];

// Zonas especiales que el instructor activa cuando quiera (Cuarto Frío y Equipos de Manutención).
// Bloqueadas por defecto. Compatibilidad: si una bodega antigua ya las tenía colocadas, siguen activas.
const SPECIAL_ZONES = {
  cold_room: { label: 'Cuarto Frío', icon: '❄️', items: () => [
    // Anexo afuera del muro oriental; la puerta va en el muro (acceso desde la bodega). El aprendiz lo mueve y lo equipa.
    { id: uid('z'), category: 'zone', typeId: 'zone_cuarto_frio', role: 'cold_room', label: 'Cuarto Frío ZAF-1', color: '#0284c7', x: 27.5, z: -4, w: 10, d: 7, rotation: 0 }] },
  handling_room: { label: 'Cuarto de Equipos de Manutención', icon: '🚜', items: () => [
    { id: uid('z'), category: 'zone', typeId: 'zone_manutencion', role: 'handling_room', label: 'Equipos Manutención', color: '#f59e0b', x: 13, z: 7, w: 9, d: 6, rotation: 0 }] }
};
function zoneUnlocked(wh, role) {
  if (!wh) return false;
  const v = wh.unlockedZones && wh.unlockedZones[role];
  if (typeof v === 'boolean') return v;
  return Array.isArray(wh.items) && wh.items.some(i => i.role === role);
}
// Activa/desactiva una zona especial en la bodega (no guarda; devuelve la bodega modificada)
function setSpecialZone(wh, role, enabled) {
  wh.unlockedZones = Object.assign({ cold_room: zoneUnlocked(wh, 'cold_room'), handling_room: zoneUnlocked(wh, 'handling_room') }, wh.unlockedZones || {});
  wh.unlockedZones[role] = !!enabled;
  if (!Array.isArray(wh.items)) wh.items = [];
  if (!SPECIAL_ZONES[role]) return wh; // opciones sin zona (p. ej. señalización): solo se guarda la casilla; lo ubicado se conserva
  if (enabled) {
    // Se coloca en una posición sugerida; el aprendiz la puede mover, redimensionar o quitar
    if (!wh.items.some(i => i.role === role)) {
      const nuevos = SPECIAL_ZONES[role].items();
      nuevos.forEach(n => { if (n.role === 'cold_room') n.x = (wh.w || 44) / 2 + 0.21 + n.w / 2; });
      wh.items.push(...nuevos);
    }
  } else {
    wh.items = wh.items.filter(i => i.role !== role && !(role === 'cold_room' && (i.role === 'cold_door' || i.role === 'cold_curtain')) && !(role === 'handling_room' && i.role === 'equipment'));
  }
  return wh;
}

function createDefaultWarehouseData(ownerId, idx = 0) {
  const p = PRESETS[idx % PRESETS.length];
  return {
    id: ownerId, ownerId, w: 44, d: 32, pallets: 61, teacherObs: '',
    unlockedZones: { cold_room: false, handling_room: false, senalizacion: false },
    company: JSON.parse(JSON.stringify(p.company)), catalog: JSON.parse(JSON.stringify(p.catalog)),
    items: [
      { id: uid('z'), category: 'zone', typeId: 'zone_recepcion', role: 'recepcion', label: 'Recepción IN', color: '#eab308', x: -14, z: -10, w: 9, d: 7, rotation: 0 },
      { id: uid('z'), category: 'zone', typeId: 'zone_qc', role: 'qc', label: 'Control Calidad', color: '#f97316', x: -14, z: -2, w: 7, d: 5, rotation: 0 },
      { id: uid('z'), category: 'zone', typeId: 'zone_almacen', role: 'almacen', label: 'Almacenamiento', color: '#3b82f6', x: 5, z: -8, w: 16, d: 11, rotation: 0 },
      { id: uid('z'), category: 'zone', typeId: 'zone_picking', role: 'picking', label: 'Picking ABC', color: '#06b6d4', x: 5, z: 4, w: 14, d: 7, rotation: 0 },
      { id: uid('z'), category: 'zone', typeId: 'zone_packing', role: 'packing', label: 'Packing y Guías', color: '#10b981', x: -6, z: 10, w: 8, d: 6, rotation: 0 },
      { id: uid('z'), category: 'zone', typeId: 'zone_despacho', role: 'despacho', label: 'Despacho OUT', color: '#22c55e', x: -15, z: 10, w: 8, d: 6, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_dock_in', role: 'dock_in', label: 'Muelle Entrada #1', x: -15, z: -16, w: 4, d: 4, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_dock_out', role: 'dock_out', label: 'Muelle Salida #2', x: -15, z: 16, w: 4, d: 4, pallets: 0, rotation: 180 },
      { id: uid('a'), category: 'asset', typeId: 'asset_gate_motor', role: 'gate', label: 'Portón Vehicular', x: 0, z: 16, w: 5, d: 1, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_door_ped', role: 'door', label: 'Puerta Peatonal', x: 11, z: 16, w: 2, d: 1, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_rack_heavy', role: 'rack', label: 'Rack A1', x: 1, z: -11, w: 7, d: 2, pallets: 24, rotation: 0, cargo: { sku: p.catalog[0].sku, qty: 8 } },
      { id: uid('a'), category: 'asset', typeId: 'asset_rack_heavy', role: 'rack', label: 'Rack A2', x: 11, z: -11, w: 7, d: 2, pallets: 24, rotation: 0, cargo: { sku: '', qty: 0 } },
      { id: uid('a'), category: 'asset', typeId: 'asset_rack_picking', role: 'picking_rack', label: 'Flow Rack P1', x: 4, z: 4, w: 6, d: 2, pallets: 12, rotation: 0, cargo: { sku: p.catalog[1].sku, qty: 6 } },
      { id: uid('a'), category: 'asset', typeId: 'asset_pallet', role: 'pallet', label: 'Estiba Vacía #1', x: -13, z: -10, w: 1.4, d: 1.2, pallets: 1, rotation: 0, cargo: { sku: '', qty: 0 } },
      { id: uid('a'), category: 'asset', typeId: 'asset_qc_table', role: 'qc_table', label: 'Mesa QC-01', x: -14, z: -2, w: 3, d: 2, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_packing_station', role: 'packing_table', label: 'Mesa Packing #1', x: -6, z: 10, w: 3, d: 2, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_mezzanine', role: 'mezzanine', label: 'Mezanine 2do Nivel', x: -5, z: 2, w: 6, d: 5, pallets: 0, rotation: 0 }
    ]
  };
}
