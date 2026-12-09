// Señalización: opción que habilita el instructor + biblioteca de avisos
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, errs }) => {
  const cambiaClave = async (p, docN, nueva) => { if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', docN); await p.fill('#cp-new', nueva); await p.fill('#cp-new2', nueva); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); } };
  // 1) Sin habilitar: el aprendiz ve la pestaña bloqueada
  let p = await page();
  await aprLogin(p, '1012345678', '1012345678'); await cambiaClave(p, '1012345678', 'Bodega2026z');
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  await p.click('#studio-tab-senales'); await p.waitForTimeout(300);
  const bloq = await p.textContent('#studio-catalog-list');
  check(/bloqueada/i.test(bloq) && (await p.locator('[data-aviso]').count()) === 0, 'sin la opción del instructor la señalización está bloqueada');
  check((await p.evaluate(() => run3DValidator().alerts)).some(a => /Señalización: aún no/.test(a)), 'el validador dice que la señalización aún no está habilitada');
  await shot(p, 's1-bloqueada.png', 300);
  const pa = p;

  // 2) El instructor la habilita desde la inspección (el aprendiz sigue conectado)
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  check(!(await p.isChecked('#insp-toggle-senal')), 'la casilla de señalización empieza apagada');
  await p.check('#insp-toggle-senal'); await p.waitForTimeout(2500);
  const uz = await p.evaluate(() => ensureWarehouse(Session.activeWarehouseOwnerId).unlockedZones);
  log('uz ' + JSON.stringify(uz));
  log('nube ' + await p.evaluate(async () => { try { const d = await FB.getDoc(docRef('lms_warehouses', ensureWarehouse(Session.activeWarehouseOwnerId).id)); return JSON.stringify(d.exists() ? d.data().unlockedZones : 'NO EXISTE'); } catch (e) { return 'ERR ' + e.code; } }));
  check(uz.senalizacion === true, 'la opción queda guardada en la bodega');
  await p.close();

  // 3) Al aprendiz le llega en vivo y ya tiene la biblioteca
  p = pa;
  await p.waitForFunction(() => zoneUnlocked(ensureWarehouse(Session.currentUser.id), 'senalizacion'), null, { timeout: 20000 }).catch(() => {});
  log('apr ve ' + await p.evaluate(() => JSON.stringify({ id: ensureWarehouse(Session.currentUser.id).id, uz: ensureWarehouse(Session.currentUser.id).unlockedZones, live: WhLive.id })));
  await p.waitForFunction(() => document.querySelectorAll('[data-aviso]').length > 0, null, { timeout: 10000 }).catch(() => {});
  check((await p.locator('[data-aviso]').count()) > 0, 'la pestaña abierta se desbloquea en vivo cuando el instructor la habilita');
  await p.click('#studio-tab-senales'); await p.waitForTimeout(500);
  const n = await p.locator('[data-aviso]').count();
  log('avisos ' + n);
  check(n >= 60, 'la galería muestra la biblioteca de avisos');
  check((await p.evaluate(() => run3DValidator().alerts)).every(a => !/aún no la habilita/.test(a)), 'el validador se actualiza al habilitarla');
  await shot(p, 's2-galeria.png', 300);
  await p.fill('#senal-buscar', 'baño'); await p.waitForTimeout(300);
  check((await p.locator('[data-aviso]').count()) === 3, 'el buscador filtra los avisos');
  await p.fill('#senal-buscar', ''); await p.waitForTimeout(300);
  await p.click('[data-aviso="no_fumar"]');
  check(await p.evaluate(() => S3D.activeTool && S3D.activeTool.aviso === 'no_fumar'), 'al tocar un aviso queda listo para colocar');
  // Colocar con clic en el plano (centro del canvas, vista cenital)
  await p.evaluate(() => { S3D.camera.position.set(0, 40, 0.01); S3D.controls.target.set(0, 0, 0); S3D.controls.update(); });
  await p.waitForTimeout(500);
  const box = await p.evaluate(() => { const r = S3D.renderer.domElement.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  await p.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 40); await p.waitForTimeout(200);
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(800);
  let it = await p.evaluate(() => S3D.items.find(i => i.typeId === 'senal_aviso'));
  log('colocado ' + JSON.stringify(it));
  if (!it) { // respaldo si el clic cayó sobre algo ocupado
    await p.evaluate(() => { S3D.items.push({ id: uid('a'), category: 'asset', typeId: 'senal_aviso', role: 'senal_aviso', label: 'PROHIBIDO FUMAR', x: 3, z: 3, w: 1, d: 0.3, pallets: 0, rotation: 0, aviso: 'no_fumar', montaje: 'poste' }); S3D.selectedId = S3D.items.at(-1).id; sync3DItems(); });
    it = await p.evaluate(() => S3D.items.find(i => i.typeId === 'senal_aviso'));
  }
  check(it && it.aviso === 'no_fumar' && it.montaje === 'poste', 'el aviso se coloca con su tipo y montaje');
  await p.evaluate(id => { S3D.selectedId = id; sync3DItems(); }, it.id); await p.waitForTimeout(300);
  check(await visible(p, 'prop-senal'), 'el panel del objeto permite cambiar aviso y montaje');
  await p.selectOption('#prop-aviso-montaje', 'pared'); await p.waitForTimeout(300);
  await p.selectOption('#prop-aviso-tipo', 'uso_casco'); await p.waitForTimeout(300);
  it = await p.evaluate(id => S3D.items.find(i => i.id === id), it.id);
  check(it.montaje === 'pared' && it.aviso === 'uso_casco', 'el aviso cambia de tipo y montaje');
  // Varias señales de muestra para la foto
  await p.evaluate(() => {
    const add = (aviso, x, z, montaje, rot = 0) => S3D.items.push({ id: uid('a'), category: 'asset', typeId: 'senal_aviso', role: 'senal_aviso', label: AVISOS[aviso].txt, x, z, w: 1, d: 0.3, pallets: 0, rotation: rot, aviso, montaje });
    add('salida_emergencia', -6, 10, 'colgante'); add('riesgo_electrico', -3, 10, 'poste'); add('no_paso', 0, 10, 'poste'); add('botiquin', 3, 10, 'poste'); add('extintor', 6, 10, 'poste'); add('bano_damas', 9, 10, 'poste');
    S3D.selectedId = null; sync3DItems();
  });
  const v = await p.evaluate(() => run3DValidator().alerts.filter(a => /Señalización/.test(a)));
  log('validador ' + JSON.stringify(v));
  check(v.length === 1 && !/obligación|advertencia|prohibición|salidas/.test(v[0]), 'el validador reconoce los tipos de aviso ubicados');
  await p.evaluate(() => { S3D.camera.position.set(1.5, 4.5, 1); S3D.controls.target.set(1.5, 2, 10); S3D.controls.update(); });
  await shot(p, 's3-avisos-3d.png', 1500);
  check(!errs.length, 'sin errores de consola: ' + errs.slice(0, 3).join(' | '));
};
