// Versión 5.5 «profesional»: ambientes, autorización de datos, respaldo, reporte, novedades,
// recorrido de bienvenida, rendimiento y barra de carga.
const fs = require('fs');
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, env, P, OUT }) => {
  const BASE = process.env.APP_URL || 'http://127.0.0.1:8765';
  const { doc, updateDoc, deleteField, getDoc } = require('firebase/firestore');
  const sinDatos = id => env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), P('lms_users', id)), { datos: deleteField() }));
  const leerUsuario = async id => { let d; await env.withSecurityRulesDisabled(async ctx => { d = (await getDoc(doc(ctx.firestore(), P('lms_users', id)))).data(); }); return d; };

  // ---------- 1) Ambientes ----------
  let p = await page();
  check(await p.evaluate(() => document.getElementById('aviso-ambiente')?.textContent || '').then(t => /Emuladores/.test(t)), 'con ?emulator=1 se ve el aviso «Emuladores locales»');
  check(await p.evaluate(() => !document.getElementById('barra-carga')), 'la barra de carga desaparece al terminar de cargar');
  const amb = await p.evaluate(() => {
    const L = (hostname, search = '') => elegirAmbiente({ hostname, search }).id;
    const sinPruebas = [L('steady-centaur-f63620.netlify.app'), L('localhost'), L('deploy-preview-3--steady-centaur-f63620.netlify.app'), L('localhost', '?ambiente=real')];
    FIREBASE_CONFIG_PRUEBAS.apiKey = 'prueba';
    const conPruebas = [L('steady-centaur-f63620.netlify.app'), L('localhost'), L('127.0.0.1'), L('rama--sitio.netlify.app'), L('localhost', '?ambiente=real'), L('cedistudio.co')];
    FIREBASE_CONFIG_PRUEBAS.apiKey = '';
    return { sinPruebas, conPruebas };
  });
  log('ambientes ' + JSON.stringify(amb));
  check(amb.sinPruebas.join() === 'real,real-sin-pruebas,real-sin-pruebas,real-forzado', 'sin proyecto de pruebas: el sitio usa el real y en local sale el aviso rojo');
  check(amb.conPruebas.join() === 'real,pruebas,pruebas,pruebas,real-forzado,real', 'con proyecto de pruebas: local y vistas previas usan pruebas; el sitio y un dominio propio, el real');
  await p.close();

  // ---------- 2) Autorización de datos (aprendiz menor de edad) ----------
  await sinDatos('apr_a');
  p = await page();
  await p.click('#auth-role-apprentice'); await p.fill('#apr-login-id', '1012345678'); await p.fill('#apr-login-pass', '1012345678');
  await p.click('#form-apr-login button[type=submit]');
  await p.waitForFunction(() => !document.getElementById('modal-datos').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
  check(await visible(p, 'modal-datos'), 'al entrar sin autorización aparece la ventana de la Ley 1581');
  check(await visible(p, 'datos-menor-box'), 'al aprendiz se le pregunta si es menor de edad');
  await shot(p, 'p1-autorizacion.png', 300);
  await p.click('#form-datos button[type=submit]'); await p.waitForTimeout(400);
  check(await visible(p, 'modal-datos'), 'sin marcar la casilla no deja continuar');
  await p.check('#datos-acepto'); await p.check('#datos-menor');
  check(await visible(p, 'datos-acudiente-box'), 'si es menor pide los datos del acudiente');
  await p.click('#form-datos button[type=submit]'); await p.waitForTimeout(400);
  check(await visible(p, 'modal-datos'), 'menor sin acudiente no puede continuar');
  await p.fill('#datos-acudiente', 'María Fernanda Ruiz'); await p.check('#datos-acudiente-ok');
  await p.click('#form-datos button[type=submit]');
  await p.waitForFunction(() => document.getElementById('modal-datos').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
  const ua = await leerUsuario('apr_a');
  log('datos ' + JSON.stringify(ua.datos));
  check(ua.datos && ua.datos.version === '2026-12' && ua.datos.menor === true && ua.datos.acudiente === 'María Fernanda Ruiz' && ua.datos.at, 'la autorización queda en la nube con versión, fecha del servidor y acudiente');

  // ---------- 3) Reporte del aprendiz (su propio reporte) ----------
  await p.click('[data-act="abrirReporteAprendiz"]');
  await p.waitForFunction(() => /Reporte de seguimiento/.test(document.getElementById('reporte-hoja').textContent), null, { timeout: 15000 }).catch(() => {});
  const rep = await p.textContent('#reporte-hoja');
  check(/Luis Aprendiz/.test(rep) && /Asistencia/.test(rep) && /Guías de aprendizaje/.test(rep) && /Órdenes de práctica/.test(rep) && /ORD-8001/.test(rep), 'el aprendiz ve su reporte con asistencia, guías y sus órdenes');
  await p.close();

  // «No acepto» cierra la sesión
  await sinDatos('apr_b');
  p = await page();
  await p.click('#auth-role-apprentice'); await p.fill('#apr-login-id', '1087654321'); await p.fill('#apr-login-pass', '1087654321');
  await p.click('#form-apr-login button[type=submit]');
  await p.waitForFunction(() => !document.getElementById('modal-datos').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
  await p.click('#btn-datos-rechazo'); await p.waitForTimeout(1500);
  check(await p.evaluate(() => !Session.currentUser && !document.getElementById('view-auth').classList.contains('hidden')), 'si no acepta, se cierra la sesión');
  await p.close();

  // ---------- 4) Recorrido de bienvenida y novedades (instructor, primer ingreso) ----------
  p = await page();
  await p.goto(BASE + '/index.html?emulator=1&bienvenida=1'); await p.waitForTimeout(1500);
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.waitForFunction(() => !document.getElementById('tour-tarjeta').classList.contains('hidden'), null, { timeout: 8000 }).catch(() => {});
  check(await visible(p, 'tour-tarjeta'), 'el primer ingreso muestra el recorrido de bienvenida');
  await p.click('#btn-tour-sig'); await p.waitForTimeout(500);
  check(await p.evaluate(() => !!document.querySelector('.tour-foco[data-inst-nav="groups"]')), 'el recorrido resalta el elemento que explica');
  await shot(p, 'p2-recorrido.png', 400);
  for (let i = 0; i < 4; i++) { await p.click('#btn-tour-sig'); await p.waitForTimeout(250); }
  check(!(await visible(p, 'tour-tarjeta')) && await p.evaluate(() => !document.querySelector('.tour-foco')), 'al terminar el recorrido se cierra y no deja nada resaltado');
  // Recargar mantiene la sesión de la pestaña: entra solo
  const recargar = async () => { await p.reload(); await p.waitForTimeout(3500); if (await visible(p, 'view-auth')) await instLogin(p, 'profe@colegio.co', 'profe2026'); await p.waitForTimeout(1500); };
  await recargar();
  check(!(await visible(p, 'tour-tarjeta')) && !(await visible(p, 'modal-novedades')), 'en el siguiente ingreso ya no sale el recorrido ni las novedades');
  await p.evaluate(() => localStorage.setItem('cedi_novedades_inst_a', '5.4'));
  await recargar();
  check(await visible(p, 'modal-novedades'), 'cuando hay versión nueva salen las novedades una vez');
  await shot(p, 'p3-novedades.png', 300);
  await p.click('#btn-novedades-ok');

  // ---------- 5) Respaldo ----------
  await p.evaluate(() => switchNav && switchNav('dashboard')).catch(() => {});
  const [descarga] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#btn-respaldo')]);
  const ruta = OUT + '/respaldo.json'; await descarga.saveAs(ruta);
  const resp = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  log('respaldo ' + JSON.stringify(resp.conteo));
  check(resp.app === 'CEDI Studio' && resp.conteo.lms_fichas >= 1 && resp.conteo.lms_users >= 3 && resp.conteo.lms_orders >= 1 && resp.conteo.lms_schools >= 1, 'el respaldo trae colegios, fichas, aprendices y órdenes');
  check(!JSON.stringify(resp).includes('"pass"'), 'el respaldo no trae contraseñas');
  check(/Último respaldo desde este equipo/.test(await p.textContent('#respaldo-estado')), 'el panel recuerda cuándo fue el último respaldo');

  // ---------- 6) Reporte del aprendiz desde el instructor ----------
  await p.evaluate(() => window.CEDI.abrirReporteAprendiz('apr_a'));
  await p.waitForFunction(() => /ORD-8001/.test(document.getElementById('reporte-hoja').textContent), null, { timeout: 15000 }).catch(() => {});
  const r2 = await p.textContent('#reporte-hoja');
  check(/PROFE ANA/.test(r2) && /2900001/.test(r2) && /COLEGIO DEMO/.test(r2) && /Firma del instructor/.test(r2), 'el instructor genera el reporte con ficha, colegio, órdenes y firmas');
  await shot(p, 'p4-reporte.png', 300);
  const imprimio = await p.evaluate(() => { let n = 0; const o = window.print; window.print = () => { n++; }; document.getElementById('btn-reporte-imprimir').click(); window.print = o; return n === 1 && document.title.startsWith('Reporte CEDI'); });
  check(imprimio, 'el botón Imprimir / PDF abre la impresión con el nombre del aprendiz');
  await p.pdf({ path: OUT + '/reporte.pdf', format: 'Letter' }).catch(() => {});
  await p.close();

  // ---------- 7) Rendimiento: baja la calidad sola si va lenta ----------
  p = await page();
  const q = await p.evaluate(() => {
    localStorage.removeItem('cedi3dQuality'); localStorage.removeItem('cedi3dQualityAuto');
    const antes = getQuality();
    S3D.init = false; window.setupPostProcessing = () => {}; // sin escena 3D: solo la decisión
    reiniciarMedicionRendimiento();
    for (let i = 0; i < 100; i++) medirRendimiento(0.1); // 10 cuadros/s
    const despues = localStorage.getItem('cedi3dQualityAuto');
    localStorage.setItem('cedi3dQuality', 'alta'); reiniciarMedicionRendimiento(); localStorage.removeItem('cedi3dQualityAuto');
    for (let i = 0; i < 100; i++) medirRendimiento(0.1);
    return { antes, despues, respetaManual: !localStorage.getItem('cedi3dQualityAuto') };
  });
  log('calidad ' + JSON.stringify(q));
  check(q.despues && q.despues !== q.antes, `si va a 10 cuadros/s baja la calidad (${q.antes} → ${q.despues})`);
  check(q.respetaManual, 'si el usuario escogió la calidad a mano, no se la cambia');
  await p.close();

  // ---------- 8) Política de privacidad ----------
  p = await page();
  await p.goto(BASE + '/privacidad.html');
  const pol = await p.textContent('body');
  check(/Ley 1581 de 2012/.test(pol) && /Derechos del titular/.test(pol) && /Niñas, niños y adolescentes/.test(pol), 'la política de tratamiento de datos está publicada');
  await p.close();
};
