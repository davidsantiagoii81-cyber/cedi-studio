// Las 6 fallas típicas de una app hecha con IA
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, errs }) => {
  const cambiaClave = async (p, docN, nueva) => { if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', docN); await p.fill('#cp-new', nueva); await p.fill('#cp-new2', nueva); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); } };
  const toast = p => p.evaluate(() => [...document.querySelectorAll('#toast-container > *, [id^=toast]')].map(t => t.textContent).join(' | '));

  // 1) Error boundary al cargar: si un archivo no llega, aviso con «Reintentar» (no pantalla rota)
  let p = await page();
  await p.route('**/js/26-computador.js', r => r.abort());
  await p.reload(); await p.waitForTimeout(2500);
  check(await visible(p, 'fallo-carga'), 'si un archivo de la app no carga, se muestra un aviso con Reintentar');
  await shot(p, 'r1-fallo-carga.png', 300);
  await p.unroute('**/js/26-computador.js');
  await p.click('#btn-fallo-recargar'); await p.waitForTimeout(3000);
  check(!(await visible(p, 'fallo-carga')) && await p.evaluate(() => typeof renderApprenticePortal === 'function'), 'Reintentar recarga la app completa');
  await p.close();

  // 2) Error inesperado con sesión iniciada: aviso amable, la app sigue y queda registrado
  p = await page();
  await aprLogin(p, '1012345678', '1012345678'); await cambiaClave(p, '1012345678', 'Bodega2026z');
  await p.waitForFunction(() => Session.currentUser, null, { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => { setTimeout(() => { throw new Error('Falla de prueba en un botón'); }, 0); });
  await p.waitForTimeout(800);
  const t1 = await p.evaluate(() => document.body.innerText);
  check(/Algo falló, pero puedes seguir trabajando/.test(t1), 'un error inesperado muestra un aviso entendible');
  await p.evaluate(() => Promise.reject(Object.assign(new Error('Promesa rota de prueba'), { code: 'x' })).catch(() => {}) );
  await p.evaluate(() => { Promise.reject(new Error('Promesa rota de prueba')); });
  await p.waitForTimeout(4500);
  check(await p.evaluate(() => AppErr.n >= 2), 'los errores sin manejar (síncronos y de promesas) se capturan');
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(2500);
  check(await p.evaluate(() => !document.getElementById('view-3d').classList.contains('hidden')), 'después del error la app sigue funcionando (abre la bodega 3D)');

  // 3) Cargas infinitas: una escritura que nunca responde termina con mensaje
  const lenta = await p.evaluate(async () => {
    const orig = FB.setDoc; FB.setDoc = () => conLimite(new Promise(() => {}), 600);
    const t0 = Date.now(); const ok = await saveDocCloud('lms_warehouses', 'apr_a', ensureWarehouse('apr_a'));
    FB.setDoc = orig;
    return { ok, ms: Date.now() - t0, msg: document.body.innerText.includes('no se confirmó el guardado') };
  });
  log('lenta ' + JSON.stringify(lenta));
  check(lenta.ok === false && lenta.ms < 3000 && lenta.msg, 'un guardado que no responde termina con un mensaje claro (no queda cargando)');
  check(await p.evaluate(async () => { try { await conLimite(new Promise(() => {}), 200); return false; } catch (e) { return e.code === 'deadline-exceeded'; } }), 'las operaciones de red tienen tiempo límite');

  // 5) Formularios: doble envío bloqueado y campos con largo máximo
  const dobles = await p.evaluate(async () => {
    const f = document.createElement('form'); f.id = 'form-prueba-doble'; f.innerHTML = '<input><button type="submit">Enviar</button>'; document.body.appendChild(f);
    let n = 0; $on('form-prueba-doble', 'submit', async e => { e.preventDefault(); n++; await new Promise(r => setTimeout(r, 400)); });
    f.requestSubmit(); f.requestSubmit(); f.requestSubmit();
    const durante = f.querySelector('button').disabled;
    await new Promise(r => setTimeout(r, 600));
    const despues = !f.querySelector('button').disabled;
    f.remove(); return { n, durante, despues };
  });
  log('dobles ' + JSON.stringify(dobles));
  check(dobles.n === 1 && dobles.durante && dobles.despues, 'tres clics seguidos envían el formulario una sola vez y el botón se reactiva');
  check(await p.evaluate(() => document.getElementById('apr-login-id').maxLength > 0 && document.getElementById('inst-login-pass').maxLength === 128), 'los campos de texto tienen largo máximo');
  await p.close();

  // 4) Observabilidad: el instructor ve los errores en el registro de actividad
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => openAuditModal()); await p.waitForTimeout(2500);
  const reg = await p.textContent('#audit-body');
  log('registro ' + reg.slice(0, 300));
  check(/Error de la aplicación/.test(reg) && /Falla de prueba en un botón/.test(reg), 'el error quedó en el registro de actividad del instructor (🐞)');
  await shot(p, 'r2-registro-errores.png', 300);
  await p.close();
  log('Errores provocados a propósito en la consola: ' + errs.length);
};
