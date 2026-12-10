// Pruebas de seguridad de firestore.rules (cada caso es un ataque o un uso legítimo)
// Ejecutar:  npx firebase emulators:exec --only firestore "node --test tests/reglas.test.cjs"
const { test, before, after } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, deleteField, serverTimestamp } = require('firebase/firestore');

const APP = 'cedi-studio-lms-3d';
const P = (...s) => ['artifacts', APP, 'public', 'data', ...s].join('/');
const FUTURE = Date.now() + 3600e3, PAST = Date.now() - 3600e3;
let env;

const tok = (email, verified = true) => ({ email, email_verified: verified, firebase: { sign_in_provider: 'password' } });
const as = {
  anon: () => env.authenticatedContext('anon1', { firebase: { sign_in_provider: 'anonymous' } }).firestore(),
  nobody: () => env.unauthenticatedContext().firestore(),
  creator: () => env.authenticatedContext('uidC', tok('instructordscm@gmail.com')).firestore(),
  creatorUnverified: () => env.authenticatedContext('uidFake', tok('instructordscm@gmail.com', false)).firestore(),
  instA: () => env.authenticatedContext('uidA', tok('a@colegio.co')).firestore(),
  instAUnverified: () => env.authenticatedContext('uidA', tok('a@colegio.co', false)).firestore(),
  instB: () => env.authenticatedContext('uidB', tok('b@colegio.co')).firestore(),
  pending: () => env.authenticatedContext('uidP', tok('p@colegio.co')).firestore(),
  apr1: () => env.authenticatedContext('uidS1', tok('1001001@aprendices.test')).firestore(),
  apr2: () => env.authenticatedContext('uidS2', tok('4004004@aprendices.test')).firestore(),
  g1: () => env.authenticatedContext('uidG1', tok('5005001@aprendices.test')).firestore(),
  g1b: () => env.authenticatedContext('uidG2', tok('5005002@aprendices.test')).firestore(),
  g2: () => env.authenticatedContext('uidG3', tok('5005003@aprendices.test')).firestore(),
  newbie: () => env.authenticatedContext('uidN', tok('2002002@aprendices.test')).firestore(),
  newInst: () => env.authenticatedContext('uidI', tok('nuevo@colegio.co', false)).firestore(),
};

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'cedi-rules-test', firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8080 } });
  // Base limpia en cada corrida: si quedaran documentos de una corrida anterior, «crear» sería «modificar»
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    const put = (c, id, data) => setDoc(doc(db, P(c, id)), data);
    await put('lms_users', 'inst_c', { id: 'inst_c', role: 'instructor', email: 'instructordscm@gmail.com', approved: true, authUid: 'uidC' });
    await put('lms_users', 'instA', { id: 'instA', role: 'instructor', email: 'a@colegio.co', approved: true, name: 'A' });
    await put('lms_users', 'instB', { id: 'instB', role: 'instructor', email: 'b@colegio.co', approved: true, name: 'B' });
    await put('lms_users', 'uidP', { id: 'uidP', role: 'instructor', email: 'p@colegio.co', approved: false, name: 'P' });
    await put('lms_users', 'apr1', { id: 'apr1', role: 'apprentice', name: 'Ana', doc: '1001001', instructorId: 'instA', schoolId: 'schA', fichaId: 'ficA' });
    await put('lms_users', 'aprB', { id: 'aprB', role: 'apprentice', name: 'Beto', doc: '3003003', instructorId: 'instB', schoolId: 'schB', fichaId: 'ficB', pass: 'legacy123' });
    for (const [uid, userId, role] of [['uidC', 'inst_c', 'instructor'], ['uidA', 'instA', 'instructor'], ['uidB', 'instB', 'instructor'], ['uidP', 'uidP', 'instructor'], ['uidS1', 'apr1', 'apprentice']])
      await put('lms_accounts', uid, { userId, role });
    await put('lms_schools', 'schA', { id: 'schA', instructorId: 'instA', name: 'COLEGIO A' });
    await put('lms_schools', 'schB', { id: 'schB', instructorId: 'instB', name: 'COLEGIO B' });
    await put('lms_fichas', 'ficA', { id: 'ficA', instructorId: 'instA', schoolId: 'schA', code: '111', inviteCode: 'CEDI-AAAAAAAA' });
    await put('lms_fichas', 'ficB', { id: 'ficB', instructorId: 'instB', schoolId: 'schB', code: '222', inviteCode: 'CEDI-BBBBBBBB' });
    await put('lms_invites', 'CEDI-AAAAAAAA', { fichaId: 'ficA', schoolId: 'schA', instructorId: 'instA' });
    await put('lms_invites', 'CEDI-BBBBBBBB', { fichaId: 'ficB', schoolId: 'schB', instructorId: 'instB' });
    await put('lms_invites', 'CEDI-VENCIDO1', { fichaId: 'ficA', schoolId: 'schA', instructorId: 'instA', expiresAt: PAST });
    await put('lms_users', 'apr2', { id: 'apr2', role: 'apprentice', name: 'Carla', doc: '4004004', instructorId: 'instA', schoolId: 'schA', fichaId: 'ficA', mustChangePass: true });
    // Para eliminar fichas: acceso por documento y bodegas de aprendices de A y de B
    await put('lms_logins', '4004004', { email: '4004004@aprendices.cedi-tiol.firebaseapp.com', userId: 'apr2' });
    await put('lms_logins', '3003003', { email: '3003003@aprendices.cedi-tiol.firebaseapp.com', userId: 'aprB' });
    await put('lms_warehouses', 'wh_borrar_a', { id: 'wh_borrar_a', ownerId: 'apr2', instructorId: 'instA' });
    await put('lms_warehouses', 'wh_borrar_b', { id: 'wh_borrar_b', ownerId: 'aprB', instructorId: 'instB' });
    await put('lms_accounts', 'uidS2', { userId: 'apr2', role: 'apprentice' });
    await put('lms_warehouses', 'apr1', { id: 'apr1', ownerId: 'apr1', instructorId: 'instA', items: [], teacherObs: '' });
    await put('lms_orders', 'ordOk', { id: 'ordOk', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: FUTURE, feedback: '' });
    await put('lms_orders', 'ordLate', { id: 'ordLate', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: PAST, grade: null, feedback: '' });
    await put('lms_orders', 'ordLate2', { id: 'ordLate2', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: PAST, feedback: '' });
    // Grupos de trabajo de la ficha A: G1 = Gina y Gabo, G2 = Gus
    for (const [id, uid, g] of [['aprG1', 'uidG1', 1], ['aprG2', 'uidG2', 1], ['aprG3', 'uidG3', 2]]) {
      await put('lms_users', id, { id, role: 'apprentice', name: id, doc: id, instructorId: 'instA', schoolId: 'schA', fichaId: 'ficA', grupo: g });
      await put('lms_accounts', uid, { userId: id, role: 'apprentice' });
    }
    await put('lms_warehouses', 'g_ficA_1', { id: 'g_ficA_1', ownerId: 'g_ficA_1', fichaId: 'ficA', grupo: 1, instructorId: 'instA', items: [], teacherObs: '' });
    await put('lms_logins', '1001001', { email: '1001001@aprendices.test', userId: 'apr1' });
  });
});
after(async () => { await env.cleanup(); });

// ---- Video punto 1/2: nadie descarga la base de usuarios (antes: todas las contraseñas) ----
test('sin sesión no se pueden leer usuarios', () => assertFails(getDocs(collection(as.nobody(), P('lms_users')))));
test('sesión anónima no lee usuarios', () => assertFails(getDocs(collection(as.anon(), P('lms_users')))));
test('aprendiz no puede listar todos los usuarios', () => assertFails(getDocs(collection(as.apr1(), P('lms_users')))));
test('aprendiz lee su propio perfil', () => assertSucceeds(getDoc(doc(as.apr1(), P('lms_users', 'apr1')))));
test('aprendiz registra su autorización de datos (Ley 1581)', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: serverTimestamp(), menor: false, rol: 'apprentice' } })));
test('menor de edad sin acudiente es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: serverTimestamp(), menor: true } })));
test('menor de edad con acudiente es aceptado', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: serverTimestamp(), menor: true, acudiente: 'María Pérez' } })));
test('autorización con fecha inventada es rechazada', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: 12345, menor: false } })));
test('autorización con campos extra es rechazada', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: serverTimestamp(), menor: false, otro: 1 } })));
test('nadie registra la autorización de otro', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr2')), { datos: { version: '2026-12', at: serverTimestamp(), menor: false } })));
test('aprendiz registra su último ingreso con la hora del servidor', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { ultimoIngreso: serverTimestamp() })));
test('último ingreso con fecha inventada es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { ultimoIngreso: 12345 })));
test('aprendiz registra su correo de contacto al aceptar la autorización', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { email: 'ana.prueba@correo.com' })));
test('correo de contacto mal escrito es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { email: 'ana@@correo' })));
test('nadie cambia el correo de otro aprendiz', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr2')), { email: 'otro@correo.com' })));
test('el instructor no cambia el correo de su cuenta desde el perfil', () => assertFails(updateDoc(doc(as.instA(), P('lms_users', 'instA')), { email: 'nuevo@colegio.co' })));
test('nadie registra el último ingreso de otro', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr2')), { ultimoIngreso: serverTimestamp() })));
test('instructor registra su propia autorización', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_users', 'instA')), { datos: { version: '2026-12', at: serverTimestamp(), menor: false, rol: 'instructor' } })));
test('el instructor no acepta la autorización por su aprendiz', () => assertFails(updateDoc(doc(as.instA(), P('lms_users', 'apr1')), { datos: { version: '2026-12', at: serverTimestamp(), menor: false } })));
test('aprendiz no lee el perfil de otro aprendiz', () => assertFails(getDoc(doc(as.apr1(), P('lms_users', 'aprB')))));

// ---- Video punto 2: el rol de admin lo decide el servidor, no el frontend ----
test('aprendiz no puede hacerse instructor', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { role: 'instructor' })));
test('aprendiz no puede cambiarse de ficha/instructor', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { instructorId: 'instB' })));
test('aprendiz no puede vincular su cuenta al perfil de otro', () => assertFails(setDoc(doc(as.newbie(), P('lms_accounts', 'uidN')), { userId: 'apr1', role: 'apprentice' })));
test('correo del creador SIN verificar no da poderes de creador', () => assertFails(getDocs(collection(as.creatorUnverified(), P('lms_users')))));
test('creador verificado ve todos los usuarios', () => assertSucceeds(getDocs(collection(as.creator(), P('lms_users')))));
test('instructor pendiente de aprobación no crea colegios', () => assertFails(setDoc(doc(as.pending(), P('lms_schools', 'x1')), { id: 'x1', instructorId: 'uidP', name: 'X' })));
test('instructor pendiente no puede auto-aprobarse', () => assertFails(updateDoc(doc(as.pending(), P('lms_users', 'uidP')), { approved: true })));
test('instructor aprobado opera aunque no haya verificado el correo', () => assertSucceeds(getDocs(query(collection(as.instAUnverified(), P('lms_users')), where('instructorId', '==', 'instA')))));
test('registro de instructor ya aprobado es rechazado', async () => {
  const db = as.newInst(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidI')), { id: 'uidI', authUid: 'uidI', role: 'instructor', approved: true, isSuperAdmin: true, name: 'X', spec: 'Y', email: 'nuevo@colegio.co' });
  b.set(doc(db, P('lms_accounts', 'uidI')), { userId: 'uidI', role: 'instructor' });
  await assertFails(b.commit());
});
test('registro de instructor pendiente es aceptado', async () => {
  const db = as.newInst(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidI')), { id: 'uidI', authUid: 'uidI', role: 'instructor', approved: false, isSuperAdmin: false, name: 'X', spec: 'Y', email: 'nuevo@colegio.co' });
  b.set(doc(db, P('lms_accounts', 'uidI')), { userId: 'uidI', role: 'instructor' });
  await assertSucceeds(b.commit());
});

// ---- Aislamiento entre instructores ----
test('instructor A lista sus aprendices', () => assertSucceeds(getDocs(query(collection(as.instA(), P('lms_users')), where('instructorId', '==', 'instA')))));
test('instructor A NO lista aprendices de B', () => assertFails(getDocs(query(collection(as.instA(), P('lms_users')), where('instructorId', '==', 'instB')))));
test('instructor A no crea órdenes para aprendices de B', () => assertFails(setDoc(doc(as.instA(), P('lms_orders', 'o9')), { id: 'o9', studentId: 'aprB', instructorId: 'instA', status: 'pendiente', deadlineAt: FUTURE })));
test('instructor A no se apropia de un colegio de B', () => assertFails(setDoc(doc(as.instA(), P('lms_schools', 'schB')), { id: 'schB', instructorId: 'instA', name: 'MIO' })));
const newOrder = extra => Object.assign({ id: 'o10', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', feedback: '', partner: 'Proveedor', items: [{ skuCode: 'ZAP', skuName: 'Zapatos', qty: 20 }, { skuCode: 'SUE', skuName: 'Suelas', qty: 40 }], deadlineAt: FUTURE }, extra);
test('instructor A crea orden con varios productos para su aprendiz', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_orders', 'o10')), newOrder())));
test('orden que nace ya calificada es rechazada', () => assertFails(setDoc(doc(as.instA(), P('lms_orders', 'o11')), newOrder({ id: 'o11', grade: 5 }))));
test('orden con grade: null (formato anterior) se acepta', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_orders', 'o14')), newOrder({ id: 'o14', grade: null }))));
test('orden sin productos es rechazada', () => assertFails(setDoc(doc(as.instA(), P('lms_orders', 'o12')), newOrder({ id: 'o12', items: [] }))));
test('orden con plazo de un año es rechazada', () => assertFails(setDoc(doc(as.instA(), P('lms_orders', 'o13')), newOrder({ id: 'o13', deadlineAt: Date.now() + 365 * 864e5 }))));

// ---- Unirse con código de ficha ----
const join = (code, ficha = 'ficA', school = 'schA', inst = 'instA', docN = '2002002') => {
  const db = as.newbie(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidN')), { id: 'uidN', authUid: 'uidN', role: 'apprentice', name: 'Nuevo', doc: docN, email: '', instructorId: inst, schoolId: school, fichaId: ficha, inviteCode: code });
  b.set(doc(db, P('lms_accounts', 'uidN')), { userId: 'uidN', role: 'apprentice' });
  b.set(doc(db, P('lms_warehouses', 'uidN')), { id: 'uidN', ownerId: 'uidN', instructorId: inst, items: [] });
  b.set(doc(db, P('lms_logins', '2002002')), { email: '2002002@aprendices.test', userId: 'uidN' });
  return b.commit();
};
test('unirse con un documento con símbolos es rechazado', () => assertFails(join('CEDI-AAAAAAAA', 'ficA', 'schA', 'instA', '12;<b>x')));
test('unirse con un documento demasiado corto es rechazado', () => assertFails(join('CEDI-AAAAAAAA', 'ficA', 'schA', 'instA', '123')));
test('unirse con código inexistente es rechazado', () => assertFails(join('CEDI-FALSO123')));
test('unirse con código de otra ficha es rechazado', () => assertFails(join('CEDI-BBBBBBBB')));
test('unirse con código VENCIDO es rechazado', () => assertFails(join('CEDI-VENCIDO1')));
test('unirse con código válido funciona', () => assertSucceeds(join('CEDI-AAAAAAAA')));
test('instructor no crea códigos que duren más de 2 años', () => assertFails(setDoc(doc(as.instA(), P('lms_invites', 'CEDI-LARGO001')), { fichaId: 'ficA', schoolId: 'schA', instructorId: 'instA', expiresAt: Date.now() + 800 * 864e5 })));
test('instructor renueva el código de su ficha (2 años)', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_invites', 'CEDI-NUEVO001')), { fichaId: 'ficA', schoolId: 'schA', instructorId: 'instA', expiresAt: Date.now() + 730 * 864e5 })));
test('perfil con campo pass es rechazado', async () => {
  const db = env.authenticatedContext('uidZ', tok('z@aprendices.test')).firestore(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidZ')), { id: 'uidZ', authUid: 'uidZ', role: 'apprentice', name: 'Z', doc: '9', instructorId: 'instA', schoolId: 'schA', fichaId: 'ficA', inviteCode: 'CEDI-AAAAAAAA', pass: '123456' });
  b.set(doc(db, P('lms_accounts', 'uidZ')), { userId: 'uidZ', role: 'apprentice' });
  await assertFails(b.commit());
});

// ---- Bodega y notas ----
test('aprendiz guarda el diseño de su bodega', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { items: [{ id: 'z1' }], pallets: 10 })));
test('logo que no es imagen es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { company: { name: 'X', logoDataUrl: 'javascript:alert(1)' } })));
test('logo demasiado grande es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { company: { name: 'X', logoDataUrl: 'data:image/png;base64,' + 'A'.repeat(250000) } })));
test('logo PNG válido es aceptado', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { company: { name: 'X', logoDataUrl: 'data:image/png;base64,iVBORw0KGgo=' } })));
test('aprendiz agranda su edificio (60 × 40 m)', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { w: 60, d: 40 })));
test('edificio de 500 m o de 5 m es rechazado', async () => { await assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { w: 500 })); await assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { d: 5 })); });
test('bodega con 5000 objetos es rechazada', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { items: Array.from({ length: 5000 }, (_, i) => ({ id: 'z' + i })) })));
test('aprendiz guarda su flota (5 vehículos)', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { fleet: ['van', 'sencillo', 'refri', 'doble', 'tracto'].map(veh => ({ veh, placa: 'SXT482', color: '#b91c1c' })) })));
test('flota con más de 5 vehículos es rechazada', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { fleet: Array.from({ length: 40 }, (_, i) => ({ veh: 'v' + i })) })));
test('aprendiz no escribe la observación docente', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { teacherObs: 'Excelente' })));
test('aprendiz no habilita zonas bloqueadas', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: true } })));
test('instructor activa el cuarto frío a SU aprendiz', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: true, handling_room: false } })));
test('instructor B no activa zonas en bodegas de A', () => assertFails(updateDoc(doc(as.instB(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: false, handling_room: true } })));

// ---- Órdenes y SLA (el servidor usa su propio reloj) ----
test('aprendiz no marca completada una orden fuera de tiempo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordLate')), { status: 'completada', feedback: 'ok' })));
test('aprendiz no se pone nota en su orden', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', grade: 5.0, feedback: 'ok' })));
test('aprendiz no amplía su propio plazo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { deadlineAt: FUTURE + 9e9 })));
test('aprendiz no marca vencida una orden a tiempo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'vencida', feedback: 'x' })));
test('aprendiz no puede guardar un vehículo inválido', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', vehicle: 'x'.repeat(200) })));
test('aprendiz no guarda una práctica con campos desconocidos', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', practica: { err: 0, nota: 5 } })));
test('aprendiz no guarda una práctica con textos demasiado largos', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', practica: { veh: 'x'.repeat(40) } })));
test('aprendiz no guarda una práctica con tipos equivocados', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', practica: { lifo: 'sí' } })));
test('aprendiz no guarda una práctica con más de 60 registros de procesos', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', practica: { err: 0, proc: Object.fromEntries(Array.from({ length: 61 }, (_, i) => ['k' + i, 1])) } })));
test('aprendiz no guarda procesos que no sean un mapa', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'ok', practica: { err: 0, proc: 'todo bien' } })));
test('aprendiz completa su orden a tiempo con el vehículo y su práctica', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', feedback: 'Completada a tiempo en el CEDI 3D.', vehicle: 'Camión sencillo (NPR)', practica: { err: 0, t: true, veh: 'sencillo', lifo: true, docs1: 4, c29: 0, km: 2.4, costo: 1200, nov: 'averia', novOk: true, dev: 1, placa: 'ABC123', dia: 'lunes', proc: { verifOk: true, cargFis: 7, cargFisLifo: true, pickErr: 0, pqrs: true } } })));
test('orden fuera de tiempo pasa a vencida sin nota', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_orders', 'ordLate2')), { status: 'vencida', feedback: 'Terminada fuera del tiempo límite.' })));
test('orden antigua con grade: null se cierra quitando el campo', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_orders', 'ordLate')), { id: 'ordLate', studentId: 'apr1', instructorId: 'instA', status: 'vencida', deadlineAt: PAST, feedback: 'Vencida' })));

// ---- Búsqueda de documento y colecciones desconocidas ----
// ---- Claves comprometidas: cambio obligatorio ----
test('aprendiz con clave comprometida quita la marca tras cambiarla', () => assertSucceeds(updateDoc(doc(as.apr2(), P('lms_users', 'apr2')), { mustChangePass: deleteField() })));
test('aprendiz no puede marcar/alterar la marca de otro', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr2')), { mustChangePass: deleteField() })));
test('aprendiz no se pone la marca con otro valor', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { mustChangePass: false })));
test('instructor obliga a su aprendiz a cambiar la clave', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_users', 'apr2')), { mustChangePass: true })));

// ---- Registro de actividad de seguridad (solo agregar) ----
const ev = extra => Object.assign({ type: 'permiso_denegado', userId: 'apr1', role: 'apprentice', instructorId: 'instA', at: serverTimestamp(), detail: 'Escritura rechazada', ua: 'test' }, extra);
test('aprendiz registra un evento propio', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_audit', 'e1')), ev())));
test('evento con fecha inventada es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'e2')), ev({ at: 12345 }))));
test('evento a nombre de otro usuario es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'e3')), ev({ userId: 'apr2' }))));
test('evento dirigido a otro instructor es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'e4')), ev({ instructorId: 'instB' }))));
test('nadie edita ni borra eventos (aprendiz)', () => assertFails(updateDoc(doc(as.apr1(), P('lms_audit', 'e1')), { detail: 'borrado' })));
test('instructor no borra eventos', () => assertFails(deleteDoc(doc(as.instA(), P('lms_audit', 'e1')))));
test('instructor A lee eventos de sus aprendices', () => assertSucceeds(getDocs(query(collection(as.instA(), P('lms_audit')), where('instructorId', '==', 'instA')))));
test('instructor B no lee eventos de A', () => assertFails(getDocs(query(collection(as.instB(), P('lms_audit')), where('instructorId', '==', 'instA')))));
test('aprendiz no lee el registro', () => assertFails(getDoc(doc(as.apr1(), P('lms_audit', 'e1')))));
test('aprendiz envía un comentario largo (hasta 600)', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_audit', 'c1')), ev({ type: 'comentario', detail: 'x'.repeat(580) }))));
test('comentario de más de 600 caracteres es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'c2')), ev({ type: 'comentario', detail: 'x'.repeat(700) }))));
test('un evento automático no puede usar el largo de comentario', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'c3')), ev({ type: 'permiso_denegado', detail: 'x'.repeat(400) }))));
test('comentario a nombre de otro es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'c4')), ev({ type: 'comentario', userId: 'apr2', detail: 'No entendí la guía' }))));
test('aprendiz solicita la eliminación de sus datos', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_audit', 'sd1')), ev({ type: 'solicitud_datos', detail: '[Eliminación] Quiero que borren mis datos al terminar el curso.' }))));
test('tipo de evento desconocido es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'sd2')), ev({ type: 'cualquiera' }))));
test('aprendiz registra un error de la aplicación', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_audit', 'e5')), ev({ type: 'error_app', detail: 'TypeError: x is undefined @ 08-motor3d-sim.js:120' }))));
test('tipo de evento inventado es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'e6')), ev({ type: 'cualquier_cosa' }))));
test('error con detalle demasiado largo es rechazado', () => assertFails(setDoc(doc(as.apr1(), P('lms_audit', 'e7')), ev({ type: 'error_app', detail: 'x'.repeat(201) }))));

test('consulta puntual documento→cuenta es pública', () => assertSucceeds(getDoc(doc(as.nobody(), P('lms_logins', '1001001')))));
test('no se puede listar la tabla de documentos', () => assertFails(getDocs(collection(as.nobody(), P('lms_logins')))));
test('colecciones no declaradas están cerradas', () => assertFails(setDoc(doc(as.creator(), 'otra/x'), { a: 1 })));
test('migración: creador borra contraseñas antiguas', () => assertSucceeds(updateDoc(doc(as.creator(), P('lms_users', 'aprB')), { authUid: 'nuevo', pass: deleteField() })));

// ---- Guías de aprendizaje: el instructor las habilita y el aprendiz solo registra las habilitadas ----
const prog = (guias, extra) => Object.assign({ id: 'apr1', ownerId: 'apr1', instructorId: 'instA', fichaId: 'ficA', guias }, extra);
test('instructor A habilita guías en su ficha', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_fichas', 'ficA')), { guias: ['g00', 'g03'] })));
test('guía inexistente en la ficha es rechazada', () => assertFails(updateDoc(doc(as.instA(), P('lms_fichas', 'ficA')), { guias: ['g00', 'g99'] })));
test('instructor B no habilita guías en la ficha de A', () => assertFails(updateDoc(doc(as.instB(), P('lms_fichas', 'ficA')), { guias: ['g01'] })));
test('aprendiz no se habilita guías a sí mismo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_fichas', 'ficA')), { guias: ['g00', 'g01', 'g02'] })));
test('aprendiz no registra avance de una guía NO habilitada', () => assertFails(setDoc(doc(as.apr1(), P('lms_progress', 'apr1')), prog({ g05: { repaso: true } }))));
test('aprendiz registra su avance en una guía habilitada', () => assertSucceeds(setDoc(doc(as.apr1(), P('lms_progress', 'apr1')), prog({ g03: { repaso: true, intentos: 1, at: 1 } }))));
test('aprendiz actualiza su avance en otra guía habilitada', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_progress', 'apr1')), { 'guias.g00': { practica: true, intentos: 1, at: 2 } })));
test('aprendiz no escribe el avance de otro aprendiz', () => assertFails(setDoc(doc(as.apr1(), P('lms_progress', 'apr2')), prog({ g03: { repaso: true } }, { id: 'apr2', ownerId: 'apr2' }))));
test('aprendiz no cambia el instructor de su avance', () => assertFails(updateDoc(doc(as.apr1(), P('lms_progress', 'apr1')), { instructorId: 'instB' })));
test('avance con campos extra es rechazado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_progress', 'apr1')), { definitiva: 5 })));
test('instructor A ve el avance de su ficha', () => assertSucceeds(getDocs(query(collection(as.instA(), P('lms_progress')), where('instructorId', '==', 'instA')))));
test('instructor B no ve el avance de aprendices de A', () => assertFails(getDoc(doc(as.instB(), P('lms_progress', 'apr1')))));
test('otro aprendiz no ve el avance ajeno', () => assertFails(getDoc(doc(as.apr2(), P('lms_progress', 'apr1')))));

// ---- Bodegas por grupo: los integrantes comparten una bodega, los demás no la ven ----
const gWh = (extra = {}) => Object.assign({ id: 'g_ficA_1', ownerId: 'g_ficA_1', fichaId: 'ficA', grupo: 1, instructorId: 'instA', items: [{ id: 'z1' }], teacherObs: '' }, extra);
test('integrante del grupo 1 lee la bodega del grupo', () => assertSucceeds(getDoc(doc(as.g1(), P('lms_warehouses', 'g_ficA_1')))));
test('otro integrante del grupo 1 la modifica y queda quién la cambió', () => assertSucceeds(setDoc(doc(as.g1b(), P('lms_warehouses', 'g_ficA_1')), gWh({ lastBy: 'Gabo', lastAt: Date.now() }))));
test('aprendiz del grupo 2 no lee la bodega del grupo 1', () => assertFails(getDoc(doc(as.g2(), P('lms_warehouses', 'g_ficA_1')))));
test('aprendiz del grupo 2 no modifica la bodega del grupo 1', () => assertFails(setDoc(doc(as.g2(), P('lms_warehouses', 'g_ficA_1')), gWh())));
test('aprendiz sin grupo no lee bodegas de grupo', () => assertFails(getDoc(doc(as.apr1(), P('lms_warehouses', 'g_ficA_1')))));
test('integrante no cambia la observación docente de la bodega del grupo', () => assertFails(setDoc(doc(as.g1(), P('lms_warehouses', 'g_ficA_1')), gWh({ teacherObs: 'excelente' }))));
test('integrante no cambia el número de grupo de la bodega', () => assertFails(setDoc(doc(as.g1(), P('lms_warehouses', 'g_ficA_1')), gWh({ grupo: 2 }))));
test('el primer integrante del grupo 2 crea la bodega de su grupo', () => assertSucceeds(setDoc(doc(as.g2(), P('lms_warehouses', 'g_ficA_2')), gWh({ id: 'g_ficA_2', ownerId: 'g_ficA_2', grupo: 2 }))));
test('aprendiz no crea la bodega de un grupo ajeno', () => assertFails(setDoc(doc(as.g2(), P('lms_warehouses', 'g_ficA_3')), gWh({ id: 'g_ficA_3', ownerId: 'g_ficA_3', grupo: 3 }))));
test('aprendiz no se cambia de grupo', () => assertFails(updateDoc(doc(as.g2(), P('lms_users', 'aprG3')), { grupo: 1 })));
test('instructor asigna el grupo de su aprendiz', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_users', 'apr1')), { grupo: 3 })));
test('instructor no asigna un grupo fuera de rango', () => assertFails(updateDoc(doc(as.instA(), P('lms_users', 'apr1')), { grupo: 99 })));
test('instructor B no asigna grupo a aprendices de A', () => assertFails(updateDoc(doc(as.instB(), P('lms_users', 'aprG1')), { grupo: 2 })));
test('instructor lee y crea bodegas de grupo de su ficha', async () => {
  await assertSucceeds(getDoc(doc(as.instA(), P('lms_warehouses', 'g_ficA_1'))));
  await assertSucceeds(setDoc(doc(as.instA(), P('lms_warehouses', 'g_ficA_4')), gWh({ id: 'g_ficA_4', ownerId: 'g_ficA_4', grupo: 4 })));
});
test('instructor B no crea bodegas de grupo en la ficha de A', () => assertFails(setDoc(doc(as.instB(), P('lms_warehouses', 'g_ficA_5')), gWh({ id: 'g_ficA_5', ownerId: 'g_ficA_5', grupo: 5, instructorId: 'instB' }))));

// ---- Interventoría: hallazgos del instructor en la bodega ----
const hall = (id, whId, extra = {}) => Object.assign({ id, whId, instructorId: 'instA', studentId: 'apr1', x: 3, z: -2, itemId: 'it1', itemLabel: 'Rack A1', tipo: 'ubicacion', gravedad: 'moderada', texto: 'Estiba de electrónica en la zona de químicos', estado: 'abierto', creadoAt: 1, num: 1 }, extra);
test('instructor registra un hallazgo en la bodega de su aprendiz', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_hallazgos', 'h1')), hall('h1', 'apr1'))));
test('instructor registra un hallazgo en la bodega de un grupo', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_hallazgos', 'h2')), hall('h2', 'g_ficA_1', { studentId: 'aprG1' }))));
test('instructor B no registra hallazgos en bodegas de A', () => assertFails(setDoc(doc(as.instB(), P('lms_hallazgos', 'h3')), hall('h3', 'apr1', { instructorId: 'instB' }))));
test('aprendiz no registra hallazgos', () => assertFails(setDoc(doc(as.apr1(), P('lms_hallazgos', 'h4')), hall('h4', 'apr1'))));
test('hallazgo que nace cerrado es rechazado', () => assertFails(setDoc(doc(as.instA(), P('lms_hallazgos', 'h5')), hall('h5', 'apr1', { estado: 'cerrado' }))));
test('hallazgo con tipo desconocido es rechazado', () => assertFails(setDoc(doc(as.instA(), P('lms_hallazgos', 'h6')), hall('h6', 'apr1', { tipo: 'chisme' }))));
test('aprendiz consulta los hallazgos de su bodega', () => assertSucceeds(getDocs(query(collection(as.apr1(), P('lms_hallazgos')), where('whId', '==', 'apr1')))));
test('integrante del grupo consulta los hallazgos de la bodega del grupo', () => assertSucceeds(getDocs(query(collection(as.g1b(), P('lms_hallazgos')), where('whId', '==', 'g_ficA_1')))));
test('aprendiz de otro grupo no consulta esos hallazgos', () => assertFails(getDocs(query(collection(as.g2(), P('lms_hallazgos')), where('whId', '==', 'g_ficA_1')))));
test('aprendiz no lista todos los hallazgos', () => assertFails(getDocs(collection(as.apr1(), P('lms_hallazgos')))));
test('aprendiz no cambia el texto del hallazgo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_hallazgos', 'h1')), { texto: 'todo bien' })));
test('aprendiz no cierra el hallazgo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_hallazgos', 'h1')), { estado: 'cerrado' })));
test('aprendiz no borra el hallazgo', () => assertFails(deleteDoc(doc(as.apr1(), P('lms_hallazgos', 'h1')))));
test('aprendiz marca el hallazgo corregido con su respuesta', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_hallazgos', 'h1')), { estado: 'corregido', respuesta: 'Movimos la estiba al rack de electrónica', respAt: 2, respPor: 'Ana' })));
test('instructor verifica y cierra el hallazgo', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_hallazgos', 'h1')), { estado: 'cerrado', cerradoAt: 3 })));
test('aprendiz no reabre ni cambia un hallazgo cerrado', () => assertFails(updateDoc(doc(as.apr1(), P('lms_hallazgos', 'h1')), { estado: 'corregido', respuesta: 'otra vez' })));
test('instructor lista sus hallazgos', () => assertSucceeds(getDocs(query(collection(as.instA(), P('lms_hallazgos')), where('instructorId', '==', 'instA')))));
test('instructor B no lista hallazgos de A', () => assertFails(getDocs(query(collection(as.instB(), P('lms_hallazgos')), where('instructorId', '==', 'instA')))));

// ---------------------------------------------------------------- eliminar fichas
test('el instructor borra el acceso por documento de SU aprendiz', () => assertSucceeds(deleteDoc(doc(as.instA(), P('lms_logins', '4004004')))));
test('el instructor no borra el acceso de un aprendiz de otro', () => assertFails(deleteDoc(doc(as.instA(), P('lms_logins', '3003003')))));
test('el aprendiz no borra accesos por documento', () => assertFails(deleteDoc(doc(as.apr1(), P('lms_logins', '3003003')))));
test('el instructor borra la bodega de SU aprendiz', () => assertSucceeds(deleteDoc(doc(as.instA(), P('lms_warehouses', 'wh_borrar_a')))));
test('el instructor no borra la bodega de un aprendiz de otro', () => assertFails(deleteDoc(doc(as.instA(), P('lms_warehouses', 'wh_borrar_b')))));
test('el aprendiz no borra bodegas', () => assertFails(deleteDoc(doc(as.apr1(), P('lms_warehouses', 'wh_borrar_b')))));
test('queda registro de la ficha eliminada', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_audit', 'e_borrar')), { type: 'borrar_ficha', userId: 'instA', role: 'instructor', instructorId: 'instA', at: serverTimestamp(), detail: 'Ficha 111 eliminada con 2 aprendiz(es)', ua: 'test' })));
