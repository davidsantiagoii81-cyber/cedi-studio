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
  check(amb.sinPruebas.join() === 'real,real-sin-pruebas,real,real-forzado', 'sin proyecto de pruebas: el sitio y el enlace de prueba usan el real sin aviso; en local sale el aviso rojo');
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
  check(await visible(p, 'datos-correo-box'), 'si el aprendiz no tiene correo, se le pide antes de aceptar');
  check(/COLEGIO DEMO/.test(await p.textContent('#datos-texto')) && /Bogotá D\.C\./.test(await p.textContent('#datos-texto')), 'la autorización nombra como responsable al colegio de su ficha, en Bogotá D.C.');
  await p.fill('#datos-correo', 'luis@@correo'); await p.click('#form-datos button[type=submit]'); await p.waitForTimeout(400);
  check(await visible(p, 'modal-datos'), 'con un correo mal escrito no deja continuar');
  await p.fill('#datos-correo', 'Luis.Aprendiz@Correo.com');
  await p.click('#form-datos button[type=submit]');
  await p.waitForFunction(() => document.getElementById('modal-datos').classList.contains('hidden'), null, { timeout: 15000 }).catch(() => {});
  const ua = await leerUsuario('apr_a');
  log('datos ' + JSON.stringify(ua.datos));
  check(ua.datos && ua.datos.version === '2026-12' && ua.datos.menor === true && ua.datos.acudiente === 'María Fernanda Ruiz' && ua.datos.at, 'la autorización queda en la nube con versión, fecha del servidor y acudiente');
  check(ua.email === 'luis.aprendiz@correo.com', 'el correo de contacto queda guardado en su registro');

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
    // Se parte de «media» para que haya a dónde bajar (un equipo de 2 núcleos ya arranca en «baja»)
    localStorage.removeItem('cedi3dQuality'); localStorage.setItem('cedi3dQualityAuto', 'media');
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
  check(!/\[[A-ZÁÉÍÓÚ ]{4,}/.test(pol) && /Bogotá D\.C\./.test(pol), 'la política no tiene datos pendientes entre corchetes y dice Bogotá D.C.');
  check(/Ley 1581 de 2012/.test(pol) && /Derechos del titular/.test(pol) && /Niñas, niños y adolescentes/.test(pol), 'la política de tratamiento de datos está publicada');
  await p.close();

  // ---------- 9) Formularios: se valida lo que entra ----------
  p = await page();
  await p.click('#auth-role-apprentice');
  await p.click('[data-auth-tab="apr-join"]'); await p.waitForTimeout(300);
  const probar = async (docN, nombre, correo) => {
    await p.fill('#apr-join-code', 'CEDI-ABCDEFGH'); await p.fill('#apr-join-doc', docN); await p.fill('#apr-join-name', nombre);
    await p.fill('#apr-join-email', correo); await p.fill('#apr-join-pass', 'clave2026');
    await p.evaluate(() => document.querySelectorAll('.toast, #toast-container > *').forEach(t => t.remove()));
    // Se envía saltando la validación del navegador, como lo haría alguien que la desactiva: debe frenarlo la app
    await p.evaluate(() => document.getElementById('form-apr-join').dispatchEvent(new Event('submit', { cancelable: true }))); await p.waitForTimeout(600);
    return p.evaluate(() => document.body.innerText);
  };
  check(/entre 6 y 15/.test(await probar('12', 'Ana Gómez', '')), 'un documento de 2 números es rechazado');
  check(/sin otros símbolos/.test(await probar('10<b>99', 'Ana Gómez', '')), 'un documento con símbolos es rechazado');
  check(/nombre y apellido|solo puede tener letras/.test(await probar('1099887766', 'Ana', '')), 'un nombre sin apellido es rechazado');
  check(/solo puede tener letras/.test(await probar('1099887766', 'Ana <script>', '')), 'un nombre con símbolos es rechazado');
  check(/no parece válido/.test(await probar('1099887766', 'Ana Gómez', 'ana@@correo..com')), 'un correo mal escrito es rechazado');
  check(await p.evaluate(() => validarNombre('María José Pérez-Núñez') === '' && validarDocumento('1.012.345.678') === '' && validarCorreo('', true) === ''), 'los datos correctos (con tildes, puntos y correo vacío) sí pasan');
  await shot(p, 'p5-validacion.png', 300);
  await p.close();

  // ---------- 10) Reportar un problema (prueba con usuarios reales) ----------
  p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  await p.click('#view-apprentice [data-act="abrirComentario"]'); await p.waitForTimeout(300);
  check(await visible(p, 'modal-comentario'), 'el aprendiz abre «Reportar un problema»');
  await p.selectOption('#comentario-tipo', 'no_entendi');
  await p.fill('#comentario-texto', 'En la guía 5 no encontré dónde se registra la entrada de la mercancía.');
  await shot(p, 'p6-comentario.png', 300);
  await p.click('#form-comentario button[type=submit]'); await p.waitForTimeout(1500);
  check(!(await visible(p, 'modal-comentario')) && /Gracias/.test(await p.textContent('body')), 'el comentario se envía y se agradece');
  await p.click('#view-apprentice [data-act="abrirComentario"]'); await p.fill('#comentario-texto', 'Otro comentario enseguida para probar el límite.');
  await p.click('#form-comentario button[type=submit]'); await p.waitForTimeout(500);
  check(/Espera \d+ s/.test(await p.textContent('body')), 'no deja enviar otro comentario antes de un minuto');
  await p.close();
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => openAuditModal()); await p.waitForTimeout(2000);
  const aud = await p.textContent('#modal-audit');
  check(/Comentario de un usuario/.test(aud) && /no encontré dónde se registra/.test(aud) && /Luis Aprendiz/.test(aud), 'el instructor lee el comentario en Actividad de seguridad');
  await shot(p, 'p7-comentario-instructor.png', 300);

  // ---------- 11) App Check: el módulo está incluido y apagado sin clave ----------
  const ac = await p.evaluate(async () => { const m = await import(new URL('vendor/firebase/firebase-app-check.js', document.baseURI).href); return { ok: typeof m.initializeAppCheck === 'function' && typeof m.ReCaptchaV3Provider === 'function', clave: APP_CHECK_CLAVE_SITIO }; });
  check(ac.ok && ac.clave === '', 'App Check está listo y apagado mientras no haya clave');
  await p.close();

  // ---------- 12) «Mis datos» (Ley 1581): ver, descargar y pedir corrección ----------
  const { Timestamp, setDoc } = require('firebase/firestore');
  const hace10 = Date.now() - 10 * 864e5;
  await env.withSecurityRulesDisabled(ctx => updateDoc(doc(ctx.firestore(), P('lms_users', 'apr_a')), { ultimoIngreso: Timestamp.fromMillis(hace10) }));
  p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  await p.waitForTimeout(1500);
  const ing = await leerUsuario('apr_a');
  check(ing.ultimoIngreso && ing.ultimoIngreso.toMillis() > Date.now() - 120e3, 'al entrar queda registrado el último ingreso con la hora del servidor');
  await p.click('#view-apprentice [data-act="abrirMisDatos"]'); await p.waitForTimeout(400);
  check(await visible(p, 'modal-mis-datos'), 'el aprendiz abre «🔐 Mis datos»');
  const tabla = await p.textContent('#mis-datos-tabla');
  check(/Luis Aprendiz/.test(tabla) && /1012345678/.test(tabla) && /2900001/.test(tabla), 've su nombre, documento y ficha');
  check(!/1012345678.*1012345678.*1012345678/.test(tabla) && !/pass/i.test(tabla), 'no se muestra la contraseña');
  await shot(p, 'p8-mis-datos.png', 300);
  const [dMis] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#modal-mis-datos [data-act="descargarMisDatos"]')]);
  const rMis = OUT + '/mis-datos.json'; await dMis.saveAs(rMis);
  const mis = JSON.parse(fs.readFileSync(rMis, 'utf8'));
  log('mis datos ' + Object.keys(mis).join(','));
  check(mis.perfil && mis.perfil.name === 'Luis Aprendiz' && Array.isArray(mis.ordenes) && mis.ordenes.some(o => o.code === 'ORD-8001'), 'descarga un archivo con su perfil y sus órdenes');
  check(!JSON.stringify(mis).includes('"pass"') && !JSON.stringify(mis).includes('Bea Inscrita'), 'el archivo no trae contraseñas ni datos de otros aprendices');
  await p.selectOption('#solicitud-tipo', 'correccion');
  await p.fill('#solicitud-texto', 'Mi segundo apellido quedó mal escrito, es Pérez con tilde.');
  await p.click('#form-solicitud-datos button[type=submit]'); await p.waitForTimeout(1500);
  check(!(await visible(p, 'modal-mis-datos')) && /Solicitud enviada/.test(await p.textContent('body')), 'envía una solicitud de corrección y le dicen el plazo de ley');
  await p.close();

  // ---------- 13) Instructor: «Necesitan atención», solicitud recibida y Excel ----------
  await env.withSecurityRulesDisabled(ctx => setDoc(doc(ctx.firestore(), P('lms_orders', 'ord_venc')), { id: 'ord_venc', code: 'ORD-8009', instructorId: 'inst_a', studentId: 'apr_b', fichaId: 'fic_a', schoolId: 'sch_a', type: 'inbound', partner: 'Calzado Andino', items: [{ skuCode: 'ZAP-01', skuName: 'Zapatos', qty: 5 }], skuCode: 'ZAP-01', skuName: 'Zapatos', skuQty: 5, hasDamage: false, createdAt: Date.now() - 3 * 864e5, deadlineAt: Date.now() - 864e5, status: 'pendiente', grade: null, feedback: '' }));
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.waitForTimeout(2000);
  await p.evaluate(() => switchNav && switchNav('dashboard')).catch(() => {});
  await p.waitForTimeout(800);
  check(await visible(p, 'dash-atencion'), 'el inicio del instructor muestra «Necesitan atención»');
  const bea = await p.evaluate(() => document.querySelector('[data-atencion="apr_b"]')?.textContent || '');
  log('atención Bea: ' + bea.replace(/\s+/g, ' ').trim());
  check(/Aún no registra ingresos/.test(bea) && /plazo vencido/.test(bea), 'avisa del aprendiz que nunca ha entrado y tiene una orden vencida');
  check(!(await p.evaluate(() => (document.querySelector('[data-atencion="apr_a"]')?.textContent || '').includes('sin entrar'))), 'el aprendiz que acaba de entrar no sale como «sin entrar»');
  await p.locator('#dash-atencion').scrollIntoViewIfNeeded();
  await shot(p, 'p9-atencion.png', 300);
  await p.evaluate(() => openAuditModal()); await p.waitForTimeout(2000);
  const aud2 = await p.textContent('#modal-audit');
  check(/Solicitud sobre datos personales/.test(aud2) && /segundo apellido/.test(aud2), 'el instructor ve la solicitud sobre datos personales');
  await p.keyboard.press('Escape'); await p.evaluate(() => { const m = document.getElementById('modal-audit'); if (m) m.classList.add('hidden'); });
  const [dX] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('[data-act="exportarFichaExcel"][data-a1="fic_a"]')]);
  const rX = OUT + '/seguimiento.xlsx'; await dX.saveAs(rX);
  check(/^seguimiento-ficha-2900001-\d{4}-\d{2}-\d{2}\.xlsx$/.test(dX.suggestedFilename()), 'el Excel se descarga con el código de la ficha en el nombre');
  let xl = null;
  try {
    const py = "import json,sys,openpyxl\nwb=openpyxl.load_workbook(sys.argv[1])\nprint(json.dumps({ws.title:[[c for c in r] for r in ws.iter_rows(values_only=True)] for ws in wb.worksheets}, default=str))";
    xl = JSON.parse(require('child_process').execFileSync('python3', ['-c', py, rX], { encoding: 'utf8' }));
  } catch (e) { log('openpyxl: ' + e.message.slice(0, 200)); }
  if (xl) {
    const seg = xl['Seguimiento'] || [];
    log('Excel hojas ' + Object.keys(xl).join(', ') + ' · encabezado ' + (seg[0] || []).slice(0, 6).join(' | '));
    check(Object.keys(xl).join() === 'Seguimiento,Guías,Datos de la ficha', 'el Excel abre (openpyxl) con las hojas Seguimiento, Guías y Datos de la ficha');
    const flat = JSON.stringify(seg);
    check(seg.length === 3 && /Luis Aprendiz/.test(flat) && /Bea Inscrita/.test(flat) && /1012345678/.test(flat), 'la hoja Seguimiento tiene una fila por aprendiz');
    check(/2900001/.test(JSON.stringify(xl['Datos de la ficha'])) && /COLEGIO DEMO/.test(JSON.stringify(xl['Datos de la ficha'])), 'la hoja Datos de la ficha trae el código y el colegio');
  } else check(false, 'el Excel se puede abrir con openpyxl');
  await p.close();

  // ---------- 14) App instalable: manifiesto y service worker sin datos de aprendices ----------
  p = await page();
  const man = await p.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); const r = await fetch(l.href); return r.ok ? r.json() : null; });
  check(man && man.short_name === 'CEDI Studio' && man.display === 'standalone' && man.icons.some(i => i.purpose === 'maskable'), 'el manifiesto de la app instalable está completo');
  const iconosOk = await p.evaluate(async m => (await Promise.all(m.icons.map(i => fetch(i.src).then(r => r.ok && /png/.test(r.headers.get('content-type') || ''))))).every(Boolean), man);
  check(iconosOk, 'los íconos de la app existen');
  check(await p.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length === 0)), 'en local (sin ?sw=1) no se instala el service worker');
  await p.goto(BASE + '/index.html?emulator=1&sw=1');
  const swOk = await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 10000))]));
  check(swOk, 'con ?sw=1 el service worker se instala');
  await p.reload(); await p.waitForTimeout(2500);
  await instLogin(p, 'profe@colegio.co', 'profe2026'); await p.waitForTimeout(2500);
  const cache = await p.evaluate(async () => { const out = []; for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) out.push(r.url); } return out; });
  log('caché del SW: ' + cache.length + ' archivos, p. ej. ' + cache.slice(0, 4).map(u => u.replace(BASE, '')).join(' '));
  check(cache.length > 5, 'el service worker guarda los archivos de la app');
  check(cache.every(u => u.startsWith(BASE)), 'no guarda nada de Firebase ni de otros sitios');
  check(!cache.some(u => /lms_|googleapis|identitytoolkit|securetoken|documents/.test(u)) && cache.every(u => /\.(html|js|css|png|svg|jpg|webp|glb|json|webmanifest|woff2?)$/.test(new URL(u).pathname)), 'solo guarda archivos de la app: ningún dato de aprendices ni sesiones');
  await p.evaluate(() => navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))));
  await p.close();

  // ---------- 15) Eliminar ficha (con todo lo de sus aprendices) y colegio vacío ----------
  const { collection, getDocs, query, where } = require('firebase/firestore');
  const existe = async (col, id) => { let e; await env.withSecurityRulesDisabled(async ctx => { e = (await getDoc(doc(ctx.firestore(), P(col, id)))).exists(); }); return e; };
  const contar = async (col, campo, valor) => { let n; await env.withSecurityRulesDisabled(async ctx => { n = (await getDocs(query(collection(ctx.firestore(), P(col)), where(campo, '==', valor)))).size; }); return n; };
  check(await existe('lms_fichas', 'fic_a') && await contar('lms_orders', 'fichaId', 'fic_a') > 0 && await contar('lms_accounts', 'userId', 'apr_a') === 1, 'antes de borrar: la ficha, sus órdenes y el acceso del aprendiz existen');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026'); await p.waitForTimeout(1500);
  await p.evaluate(() => switchNav('groups')); await p.waitForTimeout(800);
  await p.click('[data-act="abrirBorrarFicha"][data-a1="fic_a"]'); await p.waitForTimeout(300);
  check(await visible(p, 'modal-borrar-ficha') && /2 aprendices/.test(await p.textContent('#borrar-ficha-detalle')), 'al eliminar una ficha se avisa cuántos aprendices se borran');
  await p.fill('#borrar-ficha-codigo', '2900002'); await p.click('#btn-borrar-ficha-ok'); await p.waitForTimeout(800);
  check(await visible(p, 'modal-borrar-ficha') && await existe('lms_fichas', 'fic_a'), 'con un número de ficha equivocado no borra nada');
  await p.fill('#borrar-ficha-codigo', '2900001');
  await shot(p, 'p10-borrar-ficha.png', 300);
  await p.click('#btn-borrar-ficha-ok');
  await p.waitForFunction(() => document.getElementById('modal-borrar-ficha').classList.contains('hidden'), null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(800);
  const quedan = {
    ficha: await existe('lms_fichas', 'fic_a'), invite: await existe('lms_invites', 'CEDI-ABCDEFGH'),
    users: (await existe('lms_users', 'apr_a')) || (await existe('lms_users', 'apr_b')),
    logins: (await existe('lms_logins', '1012345678')) || (await existe('lms_logins', '1087654321')),
    cuentas: (await contar('lms_accounts', 'userId', 'apr_a')) + (await contar('lms_accounts', 'userId', 'apr_b')),
    ordenes: await contar('lms_orders', 'fichaId', 'fic_a'), bodegas: await contar('lms_warehouses', 'instructorId', 'inst_a'),
    progreso: (await existe('lms_progress', 'apr_a')) || (await existe('lms_progress', 'apr_b'))
  };
  log('después de borrar: ' + JSON.stringify(quedan));
  check(!quedan.ficha && !quedan.invite, 'la ficha y su código de invitación se borran');
  check(!quedan.users && !quedan.logins && quedan.cuentas === 0, 'los aprendices quedan sin perfil ni acceso');
  check(quedan.ordenes === 0 && quedan.bodegas === 0 && !quedan.progreso, 'se borran sus órdenes, bodegas y avance');
  check(/Ficha 2900001 eliminada/.test(await p.textContent('body')), 'el instructor ve la confirmación');
  check(await contar('lms_audit', 'type', 'borrar_ficha') === 1, 'queda registro en Actividad de seguridad');
  check(await p.evaluate(() => !document.querySelector('[data-a1="fic_a"]')), 'la ficha desaparece del panel');
  await p.click('[data-act="borrarColegio"][data-a1="sch_a"]'); await p.waitForTimeout(1500);
  check(!(await existe('lms_schools', 'sch_a')), 'el colegio sin fichas se puede eliminar');
  await p.close();
};
