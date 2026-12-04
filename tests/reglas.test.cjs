// Pruebas de seguridad de firestore.rules (cada caso es un ataque o un uso legítimo)
// Ejecutar:  npx firebase emulators:exec --only firestore "node --test tests/reglas.test.cjs"
const { test, before, after } = require('node:test');
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, getDocs, setDoc, updateDoc, collection, query, where, writeBatch, deleteField } = require('firebase/firestore');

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
  newbie: () => env.authenticatedContext('uidN', tok('2002002@aprendices.test')).firestore(),
  newInst: () => env.authenticatedContext('uidI', tok('nuevo@colegio.co', false)).firestore(),
};

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'cedi-rules-test', firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8080 } });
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
    await put('lms_warehouses', 'apr1', { id: 'apr1', ownerId: 'apr1', instructorId: 'instA', items: [], layoutGrade: 3.8, teacherObs: '' });
    await put('lms_orders', 'ordOk', { id: 'ordOk', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: FUTURE, grade: null, feedback: '' });
    await put('lms_orders', 'ordLate', { id: 'ordLate', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: PAST, grade: null, feedback: '' });
    await put('lms_logins', '1001001', { email: '1001001@aprendices.test', userId: 'apr1' });
  });
});
after(async () => { await env.cleanup(); });

// ---- Video punto 1/2: nadie descarga la base de usuarios (antes: todas las contraseñas) ----
test('sin sesión no se pueden leer usuarios', () => assertFails(getDocs(collection(as.nobody(), P('lms_users')))));
test('sesión anónima no lee usuarios', () => assertFails(getDocs(collection(as.anon(), P('lms_users')))));
test('aprendiz no puede listar todos los usuarios', () => assertFails(getDocs(collection(as.apr1(), P('lms_users')))));
test('aprendiz lee su propio perfil', () => assertSucceeds(getDoc(doc(as.apr1(), P('lms_users', 'apr1')))));
test('aprendiz no lee el perfil de otro aprendiz', () => assertFails(getDoc(doc(as.apr1(), P('lms_users', 'aprB')))));

// ---- Video punto 2: el rol de admin lo decide el servidor, no el frontend ----
test('aprendiz no puede hacerse instructor', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { role: 'instructor' })));
test('aprendiz no puede cambiarse de ficha/instructor', () => assertFails(updateDoc(doc(as.apr1(), P('lms_users', 'apr1')), { instructorId: 'instB' })));
test('aprendiz no puede vincular su cuenta al perfil de otro', () => assertFails(setDoc(doc(as.newbie(), P('lms_accounts', 'uidN')), { userId: 'apr1', role: 'apprentice' })));
test('correo del creador SIN verificar no da poderes de creador', () => assertFails(getDocs(collection(as.creatorUnverified(), P('lms_users')))));
test('creador verificado ve todos los usuarios', () => assertSucceeds(getDocs(collection(as.creator(), P('lms_users')))));
test('instructor pendiente de aprobación no crea colegios', () => assertFails(setDoc(doc(as.pending(), P('lms_schools', 'x1')), { id: 'x1', instructorId: 'uidP', name: 'X' })));
test('instructor pendiente no puede auto-aprobarse', () => assertFails(updateDoc(doc(as.pending(), P('lms_users', 'uidP')), { approved: true })));
test('instructor con correo sin verificar no opera', () => assertFails(getDocs(query(collection(as.instAUnverified(), P('lms_users')), where('instructorId', '==', 'instA')))));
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
test('instructor A crea orden para su aprendiz', () => assertSucceeds(setDoc(doc(as.instA(), P('lms_orders', 'o10')), { id: 'o10', studentId: 'apr1', instructorId: 'instA', status: 'pendiente', deadlineAt: FUTURE })));

// ---- Unirse con código de ficha ----
const join = (code, ficha = 'ficA', school = 'schA', inst = 'instA') => {
  const db = as.newbie(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidN')), { id: 'uidN', authUid: 'uidN', role: 'apprentice', name: 'Nuevo', doc: '2002002', email: '', instructorId: inst, schoolId: school, fichaId: ficha, inviteCode: code });
  b.set(doc(db, P('lms_accounts', 'uidN')), { userId: 'uidN', role: 'apprentice' });
  b.set(doc(db, P('lms_warehouses', 'uidN')), { id: 'uidN', ownerId: 'uidN', instructorId: inst, items: [] });
  b.set(doc(db, P('lms_logins', '2002002')), { email: '2002002@aprendices.test', userId: 'uidN' });
  return b.commit();
};
test('unirse con código inexistente es rechazado', () => assertFails(join('CEDI-FALSO123')));
test('unirse con código de otra ficha es rechazado', () => assertFails(join('CEDI-BBBBBBBB')));
test('unirse con código válido funciona', () => assertSucceeds(join('CEDI-AAAAAAAA')));
test('perfil con campo pass es rechazado', async () => {
  const db = env.authenticatedContext('uidZ', tok('z@aprendices.test')).firestore(), b = writeBatch(db);
  b.set(doc(db, P('lms_users', 'uidZ')), { id: 'uidZ', authUid: 'uidZ', role: 'apprentice', name: 'Z', doc: '9', instructorId: 'instA', schoolId: 'schA', fichaId: 'ficA', inviteCode: 'CEDI-AAAAAAAA', pass: '123456' });
  b.set(doc(db, P('lms_accounts', 'uidZ')), { userId: 'uidZ', role: 'apprentice' });
  await assertFails(b.commit());
});

// ---- Bodega y notas ----
test('aprendiz guarda el diseño de su bodega', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { items: [{ id: 'z1' }], layoutGrade: 4.5 })));
test('aprendiz no escribe la observación docente', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { teacherObs: 'Excelente' })));
test('aprendiz no habilita zonas bloqueadas', () => assertFails(updateDoc(doc(as.apr1(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: true } })));
test('instructor activa el cuarto frío a SU aprendiz', () => assertSucceeds(updateDoc(doc(as.instA(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: true, handling_room: false } })));
test('instructor B no activa zonas en bodegas de A', () => assertFails(updateDoc(doc(as.instB(), P('lms_warehouses', 'apr1')), { unlockedZones: { cold_room: false, handling_room: true } })));

// ---- Órdenes y SLA (el servidor usa su propio reloj) ----
test('aprendiz no se pone 5.0 en una orden vencida', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordLate')), { status: 'completada', grade: 5.0, feedback: 'ok' })));
test('aprendiz no amplía su propio plazo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { deadlineAt: FUTURE + 9e9 })));
test('aprendiz no marca vencida una orden a tiempo', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'vencida', grade: 1.0, feedback: 'x' })));
test('aprendiz no puede guardar un vehículo inválido', () => assertFails(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', grade: 4.5, feedback: 'ok', vehicle: 'x'.repeat(200) })));
test('aprendiz completa su orden a tiempo con el vehículo que eligió', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_orders', 'ordOk')), { status: 'completada', grade: 4.5, feedback: 'Completada', vehicle: 'Camión sencillo (NPR)' })));
test('vencida con 1.0 es aceptada', () => assertSucceeds(updateDoc(doc(as.apr1(), P('lms_orders', 'ordLate')), { status: 'vencida', grade: 1.0, feedback: 'Incumplimiento SLA: 1.0' })));

// ---- Búsqueda de documento y colecciones desconocidas ----
test('consulta puntual documento→cuenta es pública', () => assertSucceeds(getDoc(doc(as.nobody(), P('lms_logins', '1001001')))));
test('no se puede listar la tabla de documentos', () => assertFails(getDocs(collection(as.nobody(), P('lms_logins')))));
test('colecciones no declaradas están cerradas', () => assertFails(setDoc(doc(as.creator(), 'otra/x'), { a: 1 })));
test('migración: creador borra contraseñas antiguas', () => assertSucceeds(updateDoc(doc(as.creator(), P('lms_users', 'aprB')), { authUid: 'nuevo', pass: deleteField() })));
