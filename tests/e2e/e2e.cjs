// Pruebas de punta a punta (navegador real) contra los emuladores de Firebase con las reglas de verdad.
// Uso:  npm run test:e2e              (todas las suites)
//       node tests/e2e/e2e.cjs senal   (una suite: tests/e2e/senal.cjs)
// Requiere los emuladores (auth 9099, firestore 8080) y la app servida en http://127.0.0.1:8765.
// Las capturas quedan en tests/e2e/salida/<suite>/.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment } = require('@firebase/rules-unit-testing');
const { doc, setDoc } = require('firebase/firestore');
const { bodegaEjemplo } = require('./bodega-ejemplo.cjs');
const APPDIR = path.resolve(__dirname, '..', '..');
const SUITE = process.argv[2] || process.env.SUITE || 'bodega3d';
const OUT = process.argv[3] || path.join(__dirname, 'salida', SUITE);
const BASE = process.env.APP_URL || 'http://127.0.0.1:8765';
const PROJ = 'cedi-tiol', APPID = 'cedi-studio-lms-3d', AUTH = 'http://127.0.0.1:9099';
// Los usuarios sembrados ya aceptaron la autorización de datos (la prueba «profesional» la quita para verla)
const DATOS_OK = { version: '2026-12', at: new Date(), menor: false };
const P = (...s) => ['artifacts', APPID, 'public', 'data', ...s].join('/');
const log = (...a) => console.log('•', ...a);
let failures = 0; const check = (cond, msg) => { console.log(cond ? '  ✔' : '  ✘', msg); if (!cond) failures++; };
fs.mkdirSync(OUT, { recursive: true });

async function mkAuth(email, pass, verified) {
  const r = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: pass, returnSecureToken: true }) }).then(r => r.json());
  if (verified) await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJ}/accounts:update`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer owner' }, body: JSON.stringify({ localId: r.localId, emailVerified: true }) });
  return r.localId;
}
const ONLY = process.env.ONLY || '';

(async () => {
  const rules = fs.readFileSync(APPDIR + '/firestore.rules', 'utf8');
  const env = await initializeTestEnvironment({ projectId: PROJ, firestore: { rules, host: '127.0.0.1', port: 8080 } });
  await env.clearFirestore();
  await fetch(`${AUTH}/emulator/v1/projects/${PROJ}/accounts`, { method: 'DELETE' });
  const cUid = await mkAuth('instructordscm@gmail.com', 'Creador2026', true);
  const iUid = await mkAuth('profe@colegio.co', 'profe2026', true);
  const aUid = await mkAuth('1012345678@' + 'aprendices.cedi-tiol.firebaseapp.com', '1012345678', false);
  const bUid = await mkAuth('1087654321@' + 'aprendices.cedi-tiol.firebaseapp.com', '1087654321', false);
  const now = Date.now();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore(); const put = (c, id, d) => setDoc(doc(db, P(c, id)), d);
    await put('lms_accounts', cUid, { userId: 'inst_c', role: 'instructor' });
    await put('lms_accounts', iUid, { userId: 'inst_a', role: 'instructor' });
    await put('lms_accounts', aUid, { userId: 'apr_a', role: 'apprentice' });
    await put('lms_users', 'inst_c', { id: 'inst_c', role: 'instructor', isSuperAdmin: true, approved: true, name: 'INSTRUCTOR CREADOR', spec: 'LOGÍSTICA', email: 'instructordscm@gmail.com', authUid: cUid, datos: DATOS_OK });
    await put('lms_users', 'inst_a', { id: 'inst_a', role: 'instructor', isSuperAdmin: false, approved: true, name: 'PROFE ANA', spec: 'LOGÍSTICA', email: 'profe@colegio.co', authUid: iUid, datos: DATOS_OK });
    await put('lms_users', 'apr_a', { id: 'apr_a', role: 'apprentice', name: 'Luis Aprendiz', doc: '1012345678', email: '', authUid: aUid, instructorId: 'inst_a', schoolId: 'sch_a', fichaId: 'fic_a', inviteCode: 'CEDI-ABCDEFGH', datos: DATOS_OK });
    await put('lms_accounts', bUid, { userId: 'apr_b', role: 'apprentice' });
    await put('lms_users', 'apr_b', { id: 'apr_b', role: 'apprentice', name: 'Bea Inscrita', doc: '1087654321', email: '', authUid: bUid, instructorId: 'inst_a', schoolId: 'sch_a', fichaId: 'fic_a', inviteCode: 'CEDI-ABCDEFGH', mustChangePass: true, datos: DATOS_OK });
    await put('lms_logins', '1087654321', { email: '1087654321@aprendices.cedi-tiol.firebaseapp.com', userId: 'apr_b' });
    await put('lms_invites', 'CEDI-VENCIDO1', { fichaId: 'fic_a', schoolId: 'sch_a', instructorId: 'inst_a', expiresAt: now - 864e5 });
    // Luis ya diseñó su CEDI (la bodega de un aprendiz nuevo nace en blanco)
    await put('lms_warehouses', 'apr_a', bodegaEjemplo('apr_a', { instructorId: 'inst_a' }));
    await put('lms_logins', '1012345678', { email: '1012345678@aprendices.cedi-tiol.firebaseapp.com', userId: 'apr_a' });
    await put('lms_schools', 'sch_a', { id: 'sch_a', instructorId: 'inst_a', name: 'COLEGIO DEMO', city: 'Bogotá' });
    await put('lms_fichas', 'fic_a', { id: 'fic_a', instructorId: 'inst_a', schoolId: 'sch_a', code: '2900001', shift: 'Mañana', inviteCode: 'CEDI-ABCDEFGH', attendance: {} });
    await put('lms_invites', 'CEDI-ABCDEFGH', { fichaId: 'fic_a', schoolId: 'sch_a', instructorId: 'inst_a' });
    await put('lms_orders', 'ord_1', { id: 'ord_1', code: 'ORD-8001', instructorId: 'inst_a', studentId: 'apr_a', fichaId: 'fic_a', schoolId: 'sch_a', type: 'inbound', partner: 'Calzado Andino', items: [{ skuCode: 'ZAP-01', skuName: 'Zapatos', qty: 20 }, { skuCode: 'SUE-02', skuName: 'Suelas', qty: 40 }], skuCode: 'ZAP-01', skuName: 'Zapatos (20) + Suelas (40)', skuQty: 60, hasDamage: false, createdAt: now, deadlineAt: now + 3600e3, status: 'pendiente', grade: null, feedback: '' });
    if (process.env.SEED_OUT) await put('lms_orders', 'ord_2', { id: 'ord_2', code: 'ORD-8002', instructorId: 'inst_a', studentId: 'apr_a', fichaId: 'fic_a', schoolId: 'sch_a', type: 'outbound', partner: 'Tiendas Andinas', items: [{ skuCode: 'ZAP-01', skuName: 'Zapatos', qty: 120 }, { skuCode: 'SUE-02', skuName: 'Suelas', qty: 80 }, { skuCode: 'BOT-03', skuName: 'Botas', qty: 60 }], skuCode: 'ZAP-01', skuName: 'Zapatos + Suelas + Botas', skuQty: 260, hasDamage: false, createdAt: now + 1, deadlineAt: now + 3600e3, status: 'pendiente', grade: null, feedback: '' });
  });

  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(process.env.MOBILE ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : { viewport: { width: 1440, height: 900 } });
  const errs = [];
  // En las pruebas no sale el recorrido ni las novedades (taparían los botones), salvo con ?bienvenida=1
  await ctx.addInitScript(CALIDAD => { try { if (!/bienvenida=1/.test(location.search)) localStorage.setItem('cedi_sin_bienvenida', '1'); else localStorage.removeItem('cedi_sin_bienvenida'); if (!/calidadauto=1/.test(location.search) && !localStorage.getItem('cedi3dQuality')) localStorage.setItem('cedi3dQuality', CALIDAD); } catch (e) {} }, process.env.E2E_CALIDAD || 'alta');
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('https://fonts.')) return r.abort();
    return r.continue();
  });
  // En GitHub (sin tarjeta gráfica) cada acción sobre la escena 3D puede tardar más
  if (process.env.CI) ctx.setDefaultTimeout(90000);
  const page = async () => {
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('[pageerror] ' + e.message));
    p.on('console', m => { if ((m.type() === 'error' || /frame guard/.test(m.text())) && !/Failed to load resource|ERR_FAILED|fonts/.test(m.text())) errs.push('[console] ' + m.text().slice(0, 300)); });
    p.on('dialog', d => { log('diálogo:', d.message().slice(0, 200)); d.accept(); });
    await p.goto(BASE + '/index.html?emulator=1'); await p.waitForTimeout(1500);
    return p;
  };
  // Una captura es evidencia, no una verificación: en equipos lentos (GitHub, sin tarjeta gráfica) se
  // le da más tiempo y, si aun así no sale, se anota y la prueba sigue.
  const shot = async (p, n, wait) => {
    await p.waitForTimeout(wait || 1500);
    try { await p.screenshot({ path: path.join(OUT, n), timeout: 90000 }); }
    catch (e) { log('captura omitida (equipo lento): ' + n); }
  };
  // Si aparece la autorización de datos (cuentas creadas durante la prueba), se acepta como lo haría el usuario
  const aceptarDatos = async p => {
    if (!(await p.evaluate(() => { const e = document.getElementById('modal-datos'); return !!e && !e.classList.contains('hidden'); }))) return false;
    if (await p.evaluate(() => !document.getElementById('datos-correo-box').classList.contains('hidden'))) await p.fill('#datos-correo', 'aprendiz.prueba@correo.com');
    await p.check('#datos-acepto'); await p.click('#form-datos button[type=submit]'); await p.waitForTimeout(1200); return true;
  };
  const instLogin = async (p, email, pass) => { await p.fill('#inst-login-email', email); await p.fill('#inst-login-pass', pass); await p.click('#form-inst-login button[type=submit]'); await p.waitForTimeout(3000); await aceptarDatos(p); };
  const aprLogin = async (p, docN, pass) => { await p.click('#auth-role-apprentice'); await p.fill('#apr-login-id', docN); await p.fill('#apr-login-pass', pass); await p.click('#form-apr-login button[type=submit]'); await p.waitForTimeout(3000); await aceptarDatos(p); };
  const visible = (p, id) => p.evaluate(i => { const e = document.getElementById(i); return !!e && !e.classList.contains('hidden'); }, id);
  const in3D = p => p.evaluate(() => !document.getElementById('view-3d').classList.contains('hidden') && S3D.init && !!S3D.renderer);
  const drag = async (p, dx, dy, button) => {
    const box = await p.locator('#viewport-canvas').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await p.mouse.move(x, y); await p.mouse.down({ button: button || 'left' });
    for (let i = 1; i <= 8; i++) await p.mouse.move(x + dx * i / 8, y + dy * i / 8);
    await p.mouse.up({ button: button || 'left' }); await p.waitForTimeout(400);
  };
  fs.writeFileSync(path.join(OUT, 'ctx.json'), '{}');
  // El aprendiz ubica las zonas especiales habilitadas (ya no se colocan solas): en el diseñador abierto
  const ubicarZonas = (p, roles = ['cold_room', 'handling_room']) => p.evaluate(rs => {
    const pos = { cold_room: { typeId: 'zone_cuarto_frio', label: 'Cuarto Frío ZAF-1', color: '#0284c7', x: S3D.w / 2 + 0.21 + 5, z: -4, w: 10, d: 7 },
      handling_room: { typeId: 'zone_manutencion', label: 'Equipos Manutención', color: '#f59e0b', x: 13, z: 7, w: 9, d: 6 } };
    rs.forEach(r => { if (!S3D.items.some(i => i.role === r)) S3D.items.push(Object.assign({ id: uid('z'), category: 'zone', role: r, rotation: 0 }, pos[r])); });
    sync3DItems(); return rs.every(r => S3D.items.some(i => i.role === r));
  }, roles);
  global.__t = { page, shot, instLogin, aprLogin, aceptarDatos, env, P, visible, in3D, drag, check, log, errs, OUT, ubicarZonas };
  const steps = require(process.env.STEPS ? path.resolve(process.env.STEPS) : path.join(__dirname, SUITE + '.cjs'));
  await steps(global.__t);
  console.log('\nErrores de página:', errs.length ? '\n' + [...new Set(errs)].join('\n') : 'ninguno');
  console.log(failures ? `\n${failures} VERIFICACIONES FALLARON` : '\nTODAS LAS VERIFICACIONES PASARON');
  await b.close(); await env.cleanup();
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error('FALLO:', e); process.exit(2); });
