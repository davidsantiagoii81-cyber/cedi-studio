'use strict';
// Helpers seguros anti-crash
const $id = id => document.getElementById(id);
// Escapa texto de usuario antes de insertarlo con innerHTML (evita XSS)
const esc = v => String(v == null ? '' : v).replace(/[&<>"'`]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
// Celda CSV segura: comillas escapadas y sin fórmulas inyectadas (=, +, -, @)
const csvCell = v => { let t = String(v == null ? '' : v); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
const $on = (id, evt, fn) => {
  if (typeof evt === 'function') { fn = evt; evt = 'click'; } // $on('id', fn) = click
  const el = $id(id); if (el && typeof fn === 'function') el.addEventListener(evt, fn);
};


const appId = typeof __app_id !== 'undefined' ? __app_id : 'cedi-studio-lms-3d';
const COLLECTIONS = ['lms_users', 'lms_schools', 'lms_fichas', 'lms_warehouses', 'lms_orders'];
const LOCAL_DB_KEY = 'cedi_studio_v5_db';
const SESSION_KEY = 'cedi_session_uid';

let FB = {}, db = null, auth = null, fbUser = null, cloudReady = false, uiTimer = null;
let _resolveCloudUsers = null;
const cloudUsersReady = new Promise(r => { _resolveCloudUsers = r; });
const DB = { users: [], schools: [], fichas: [], warehouses: [], orders: [] };
const Session = { currentUser: null, instNav: 'dashboard', aprPage: 1, aprPageSize: 15, studioMode: 'architect', activeWarehouseOwnerId: null, activeOrderId: null, tempLogoDataUrl: '' };

function isCreatorEmail(email) {
  return !!(email && typeof CREATOR_EMAIL === 'string' && email.trim().toLowerCase() === CREATOR_EMAIL.trim().toLowerCase());
}

function ensureCreatorAccount() {
  // Limpia cualquier registro demo/bootstrap residual
  ['users', 'schools', 'fichas', 'warehouses', 'orders'].forEach(k => {
    DB[k] = DB[k].filter(x => x && x.id !== 'inst_super_creator' && (!x.id || !String(x.id).includes('_demo_')));
  });
  // Únicamente CREATOR_EMAIL recibe rol de Instructor Creador (Super Admin)
  DB.users.forEach(u => {
    if (u.role === 'instructor') {
      u.isSuperAdmin = isCreatorEmail(u.email);
    }
  });
}
function saveLocal() { try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(DB)); } catch (e) {} }
function loadLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    ['users', 'schools', 'fichas', 'warehouses', 'orders'].forEach(k => {
      if (Array.isArray(p[k])) {
        DB[k] = p[k].filter(x => x && x.id !== 'inst_super_creator' && (!x.id || !String(x.id).includes('_demo_')));
      }
    });
  } catch (e) {}
}
function updateCloudBadges(ok) {
  const t = ok ? '☁️ Nube Sincronizada' : '⚡ Modo Local';
  ['auth-cloud-badge', 'topbar-cloud-pill', 'apr-cloud-pill'].forEach(id => { const el = $id(id); if (el) el.textContent = t; });
}
// JSON.parse(JSON.stringify()) elimina valores undefined, que Firestore rechaza
async function saveDocCloud(colName, id, data) {
  saveLocal();
  if (!cloudReady || !fbUser || !db) return;
  try { await FB.setDoc(FB.doc(db, 'artifacts', appId, 'public', 'data', colName, id), JSON.parse(JSON.stringify(data))); } catch (e) { console.warn('Firestore write:', e); }
}

async function initCloudNonBlocking() {
  let cfg = null;
  try {
    if (MANUAL_FIREBASE_CONFIG.apiKey) cfg = MANUAL_FIREBASE_CONFIG;
    else if (typeof __firebase_config !== 'undefined' && __firebase_config) cfg = typeof __firebase_config === 'string' ? JSON.parse(__firebase_config) : __firebase_config;
  } catch (e) {}
  if (!cfg || !cfg.apiKey) { updateCloudBadges(false); if (_resolveCloudUsers) _resolveCloudUsers(); return; }
  try {
    const V = '11.6.1', G = 'https://www.gstatic.com/firebasejs/' + V + '/';
    const [A, Au, Fs] = await Promise.all([import(G + 'firebase-app.js'), import(G + 'firebase-auth.js'), import(G + 'firebase-firestore.js')]);
    FB = { initializeApp: A.initializeApp, getAuth: Au.getAuth, signInAnonymously: Au.signInAnonymously, signInWithCustomToken: Au.signInWithCustomToken, getFirestore: Fs.getFirestore, collection: Fs.collection, doc: Fs.doc, setDoc: Fs.setDoc, onSnapshot: Fs.onSnapshot };
    const app = FB.initializeApp(cfg);
    auth = FB.getAuth(app); db = FB.getFirestore(app);
    fbUser = (typeof __initial_auth_token !== 'undefined' && __initial_auth_token)
      ? (await FB.signInWithCustomToken(auth, __initial_auth_token)).user
      : (await FB.signInAnonymously(auth)).user;
    cloudReady = true; updateCloudBadges(true);
    const mapKey = { lms_users: 'users', lms_schools: 'schools', lms_fichas: 'fichas', lms_warehouses: 'warehouses', lms_orders: 'orders' };
    COLLECTIONS.forEach(colName => {
      FB.onSnapshot(FB.collection(db, 'artifacts', appId, 'public', 'data', colName), snap => {
        const key = mapKey[colName];
        const cloudItems = []; snap.forEach(d => cloudItems.push(d.data()));
        DB[key] = cloudItems;
        if (colName === 'lms_users') {
          ensureCreatorAccount();
          if (_resolveCloudUsers) { _resolveCloudUsers(); _resolveCloudUsers = null; }
        }
        saveLocal();
        clearTimeout(uiTimer);
        uiTimer = setTimeout(() => {
          if (!Session.currentUser) restoreSessionIfSaved();
          else if (Session.currentUser.role === 'instructor' && !$id('view-instructor').classList.contains('hidden')) renderActiveInstructorView();
          else if (Session.currentUser.role === 'apprentice' && !$id('view-apprentice').classList.contains('hidden')) renderApprenticePortal();
        }, 200);
      }, err => {
        console.warn('onSnapshot:', colName, err);
        if (colName === 'lms_users' && _resolveCloudUsers) { _resolveCloudUsers(); _resolveCloudUsers = null; }
      });
    });
  } catch (e) {
    console.warn('Cloud init fallback:', e);
    cloudReady = false; updateCloudBadges(false);
    if (_resolveCloudUsers) { _resolveCloudUsers(); _resolveCloudUsers = null; }
  }
}

// Utilidades & Presets
const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function showToast(msg, type = 'info') {
  const box = $id('toast-container'); if (!box) return;
  const el = document.createElement('div');
  const cls = { info: 'bg-[#1b5e20] text-white', success: 'bg-[#39a900] text-white', warn: 'bg-amber-400 text-slate-950', error: 'bg-[#dc3545] text-white' }[type] || 'bg-slate-800 text-white';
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

function createDefaultWarehouseData(ownerId, layoutGrade = 4.3, idx = 0) {
  const p = PRESETS[idx % PRESETS.length];
  return {
    id: ownerId, ownerId, w: 44, d: 32, layoutGrade, pallets: 61, teacherObs: '',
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
      { id: uid('z'), category: 'zone', typeId: 'zone_cuarto_frio', role: 'cold_room', label: 'Cuarto Frío ZAF-1', color: '#0284c7', x: 13, z: -2, w: 10, d: 7, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_cold_door', role: 'cold_door', label: 'Puerta Cuarto Frío', x: 8, z: -2, w: 2.4, d: 1.2, pallets: 0, rotation: 90 },
      { id: uid('z'), category: 'zone', typeId: 'zone_manutencion', role: 'handling_room', label: 'Equipos Manutención', color: '#f59e0b', x: 13, z: 7, w: 9, d: 6, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_demarc_lane', role: 'demarcation', label: 'Demarcación Pasillo', x: 2, z: 11, w: 8, d: 1.6, pallets: 0, rotation: 0 },
      { id: uid('a'), category: 'asset', typeId: 'asset_mezzanine', role: 'mezzanine', label: 'Mezanine 2do Nivel', x: -5, z: 2, w: 6, d: 5, pallets: 0, rotation: 0 }
    ]
  };
}
