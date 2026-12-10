const fs = require('fs');
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, OUT, env, P }) => {
  const toast = p => p.evaluate(() => document.getElementById('toast-container').textContent);
  log('1) Clave comprometida: cambio obligatorio');
  let p = await page();
  await aprLogin(p, '1087654321', '1087654321');
  check(await visible(p, 'modal-change-pass'), 'al entrar con clave = documento aparece el cambio obligatorio');
  check(!(await visible(p, 'btn-change-pass-close')), 'no se puede cerrar sin cambiarla');
  await p.fill('#cp-current', '1087654321'); await p.fill('#cp-new', '1087654321'); await p.fill('#cp-new2', '1087654321');
  await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(500);
  check(await visible(p, 'modal-change-pass') && /no cumple/.test(await toast(p)), 'rechaza usar el documento como nueva clave');
  await shot(p, '40-cambio-clave-obligatorio.png', 400);
  await p.fill('#cp-new', 'Bodega2026'); await p.fill('#cp-new2', 'Bodega2026');
  await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500);
  check(!(await visible(p, 'modal-change-pass')), 'clave nueva aceptada');
  check(await p.evaluate(() => !Session.currentUser.mustChangePass), 'la marca de clave comprometida se quitó');
  // ataque: escribir la bodega de otro aprendiz → queda registrado
  await p.evaluate(() => saveDocCloud('lms_warehouses', 'apr_a', { id: 'apr_a', ownerId: 'apr_a', instructorId: 'inst_a', items: [] }));
  await p.waitForTimeout(1500);
  check(/rechazó/.test(await toast(p)), 'escritura no autorizada rechazada por el servidor');
  await p.click('#btn-apr-logout'); await p.waitForTimeout(800);
  log('2) Intentos fallidos antes de entrar');
  for (let i = 0; i < 4; i++) { await p.fill('#apr-login-id', '1087654321'); await p.fill('#apr-login-pass', 'mala' + i); await p.click('#form-apr-login button[type=submit]'); await p.waitForTimeout(900); }
  await p.fill('#apr-login-pass', 'Bodega2026'); await p.click('#form-apr-login button[type=submit]'); await p.waitForTimeout(3000);
  check(await visible(p, 'view-apprentice') && !(await visible(p, 'modal-change-pass')), 'entra con la clave nueva y sin cambio obligatorio');
  log('3) Código de ficha vencido');
  await p.click('#btn-apr-logout'); await p.waitForTimeout(800);
  await p.click('[data-auth-tab="apr-join"]');
  await p.fill('#apr-join-code', 'CEDI-VENCIDO1'); await p.fill('#apr-join-doc', '1033333333'); await p.fill('#apr-join-name', 'Tardío Pérez'); await p.fill('#apr-join-pass', 'tardio2026');
  await p.click('#form-apr-join button[type=submit]'); await p.waitForTimeout(3000);
  check(!(await visible(p, 'view-apprentice')) && /venció/.test(await p.textContent('#auth-notice')), 'no se puede unir con un código vencido');
  // Código incompleto (como CEDI-Q8DW): aviso claro, sin el falso «cuenta no vinculada», y luego se une con el correcto
  await p.fill('#apr-join-code', 'CEDI-Q8DW'); await p.fill('#apr-join-doc', '1055555555'); await p.fill('#apr-join-name', 'Nuevo Pérez'); await p.fill('#apr-join-pass', 'nuevo2026');
  await p.click('#form-apr-join button[type=submit]'); await p.waitForTimeout(3000);
  const aviso = await p.textContent('#auth-notice');
  log('aviso código incompleto: ' + aviso);
  check(/no existe/.test(aviso) && /8 letras o números/.test(aviso) && !/no está vinculada/.test(await p.textContent('body')), 'con un código incompleto dice que no existe y cómo debe ser, sin «cuenta no vinculada»');
  await p.fill('#apr-join-code', 'CEDI-ABCDEFGH');
  await p.click('#form-apr-join button[type=submit]');
  await p.waitForFunction(() => !document.getElementById('view-apprentice').classList.contains('hidden') || !document.getElementById('modal-datos').classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
  check(await p.evaluate(() => !document.getElementById('view-apprentice').classList.contains('hidden') || !document.getElementById('modal-datos').classList.contains('hidden')), 'con el código completo se une enseguida (el intento fallido no dejó la cuenta bloqueada)');
  const nueva = await p.evaluate(() => { const u = DB.users.find(x => x.doc === '1055555555'); const w = u && DB.warehouses.find(x => x.id === u.id); return w && { n: w.items.length, emp: w.company.name, cat: w.catalog.length }; });
  check(nueva && nueva.n === 0 && nueva.emp === '' && nueva.cat === 0, `el CEDI del aprendiz nuevo nace en blanco (${JSON.stringify(nueva)})`);
  await p.close();

  log('3b) Instructor nuevo sin verificar el correo: queda pendiente y entra cuando el creador lo aprueba');
  p = await page();
  await p.click('[data-auth-tab="inst-register"]');
  await p.fill('#inst-reg-name', 'Nora Nueva'); await p.fill('#inst-reg-email', 'nora.nueva@colegio.co'); await p.fill('#inst-reg-pass', 'nora2026');
  await p.click('#form-inst-register button[type=submit]'); await p.waitForTimeout(3500);
  const avisoNora = await p.textContent('#auth-notice');
  check(/pendiente de aprobación/.test(avisoNora) && !/Verifica tu correo/.test(avisoNora), 'al registrarse queda pendiente de aprobación, sin pedir verificar el correo');
  const noraId = await p.evaluate(() => fbUser && fbUser.uid);
  await env.withSecurityRulesDisabled(async ctx => { const { doc, updateDoc } = require('firebase/firestore'); await updateDoc(doc(ctx.firestore(), P('lms_users', noraId)), { approved: true }); });
  await p.click('[data-auth-act="logout"]'); await p.waitForTimeout(1000); await p.click('[data-auth-tab="inst-login"]');
  await instLogin(p, 'nora.nueva@colegio.co', 'nora2026');
  check(await visible(p, 'view-instructor'), 'aprobado por el creador, entra al panel sin haber verificado el correo');
  await p.close();

  log('4) Instructor: renovar código, límite de archivos, inscribir y revisar actividad');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.switchNav('groups')); await p.waitForTimeout(600);
  const old = await p.evaluate(() => DB.fichas.find(f => f.id === 'fic_a').inviteCode);
  check(await p.evaluate(() => /sin vencimiento/.test(document.body.textContent)), 'ficha antigua avisa que su código no vence');
  await p.click('[data-act="renewInviteCode"][data-a1="fic_a"]'); await p.waitForTimeout(2500);
  const nf = await p.evaluate(() => DB.fichas.find(f => f.id === 'fic_a'));
  check(nf.inviteCode !== old && nf.inviteExpiresAt > Date.now() + 729 * 864e5, `código renovado: ${nf.inviteCode} (válido por 2 años)`);
  check(await p.evaluate(async c => { try { const s = await FB.getDoc(docRef('lms_invites', c)); return !s.exists(); } catch (e) { return 'err ' + e.code; } }, old), 'el código anterior ya no existe');
  await shot(p, '41-codigo-renovado.png', 600);
  // inscribir aprendiz: queda obligado a cambiar su clave
  await p.evaluate(async () => { const fc = DB.fichas.find(f => f.id === 'fic_a'); await enrollApprentice(fc, 'Nuevo Inscrito', '1044444444', ''); });
  await p.waitForTimeout(1500);
  check(await p.evaluate(() => DB.users.find(u => u.doc === '1044444444')?.mustChangePass === true), 'aprendiz inscrito por el instructor debe cambiar su clave');
  // logo: tipo no permitido
  await p.evaluate(() => openCompanyModal('apr_a', false)); await p.waitForTimeout(400);
  fs.writeFileSync(OUT + '/malicioso.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  await p.setInputFiles('#comp-logo-file', OUT + '/malicioso.svg'); await p.waitForTimeout(500);
  check(/Solo se permiten imágenes PNG, JPG o WEBP/.test(await toast(p)), 'logo SVG (con script) rechazado');
  await p.evaluate(() => closeModals());
  // actividad
  await p.evaluate(() => window.CEDI.switchNav('dashboard')); await p.waitForTimeout(400);
  await p.click('[data-act="openAuditModal"]'); await p.waitForTimeout(2500);
  const body = await p.textContent('#audit-body');
  check(/Cambio de contraseña/.test(body), 'registro: cambio de contraseña');
  check(/Acción rechazada/.test(body), 'registro: acción rechazada por el servidor');
  check(/Intentos fallidos/.test(body) && /4 intentos fallidos/.test(body), 'registro: 4 intentos fallidos antes de entrar');
  await shot(p, '42-actividad-seguridad.png', 500);
  await p.close();
};
