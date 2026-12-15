// Cuarto frío anexo + señalización
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, errs, ubicarZonas }) => {
  const cambiaClave = async (p, docN, nueva) => { if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', docN); await p.fill('#cp-new', nueva); await p.fill('#cp-new2', nueva); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); } };
  let p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  await p.check('#insp-toggle-cold-room'); await p.waitForTimeout(2500);
  await p.check('#insp-toggle-senal'); await p.waitForTimeout(2500);
  check(await p.evaluate(() => !S3D.items.some(i => i.role === 'cold_room')), 'habilitar el cuarto frío no lo coloca: lo ubica el aprendiz');
  await p.close();

  p = await page();
  await aprLogin(p, '1012345678', '1012345678'); await cambiaClave(p, '1012345678', 'Bodega2026z');
  await p.waitForFunction(() => zoneUnlocked(ensureWarehouse(Session.currentUser.id), 'cold_room'), null, { timeout: 20000 }).catch(() => {});
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  check(await ubicarZonas(p, ['cold_room']), 'el aprendiz ubica su cuarto frío');
  const c1 = await p.evaluate(() => { const c = S3D.items.find(i => i.role === 'cold_room'); return { lado: c.lado, x: c.x, z: c.z, w: c.w, d: c.d, fuera: c.x - c.w / 2 >= S3D.w / 2, puertas: S3D.items.filter(i => i.role === 'cold_door').length, vano: S3D.wallOpenings.some(o => o.itemId === c.id) }; });
  log('frio ' + JSON.stringify(c1));
  check(c1.fuera && c1.lado === 'E', 'el cuarto frío queda afuera, pegado al muro oriental');
  check(c1.vano && c1.puertas === 0, 'su puerta es un vano en el muro de la bodega (sin puerta suelta)');
  log('apr ' + JSON.stringify(await p.evaluate(() => ({ roles: S3D.items.map(i => i.role).join(','), uz: ensureWarehouse(Session.currentUser.id).unlockedZones, wh: ensureWarehouse(Session.currentUser.id).id }))));
  // Equipar el cuarto y poner señales como lo haría el aprendiz
  await p.evaluate(() => { S3D.selectedId = S3D.items.find(i => i.role === 'cold_room').id; sync3DItems(); });
  check(await visible(p, 'prop-frio'), 'el panel del cuarto frío ofrece unidad, cortina y termómetro');
  for (const k of ['unidadFrio', 'cortina', 'termometro']) await p.check(`[data-frio="${k}"]`);
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const add = (typeId, x, z, extra = {}) => { const c = ASSETS_3D.find(a => a.id === typeId); S3D.items.push(Object.assign({ id: uid('a'), category: 'asset', typeId, role: c.role, label: c.label || c.name, x, z, w: c.w, d: c.d, pallets: 0, rotation: 0 }, extra)); };
    const av = (aviso, x, z, montaje = 'poste') => add('senal_aviso', x, z, { aviso, montaje, label: AVISOS[aviso].txt });
    add('senal_area', 5, -14, { label: 'Almacenamiento' }); av('salida_emergencia', 19, 13, 'colgante'); add('puerta_emergencia', 16, 16);
    add('ruta_evacuacion', 14, 13); add('senal_extintor', 20.5, 6); av('extintor', 21, 6.8); av('uso_epp', -2, 14); av('montacargas', 8, 0);
    av('no_fumar', -8, -14); av('botiquin', -10, 14); add('demarc_linea', 5, -3, { w: 16 }); add('demarc_peatonal', -2, 13, { w: 6 });
    add('demarc_peligro', -15, -13, { w: 5 }); add('demarc_estiba', -12, -8); add('guardaescoba', 0, -15.7, { w: 10 });
    S3D.selectedId = null; sync3DItems();
  });
  const v = await p.evaluate(() => run3DValidator().alerts);
  log('validador ' + JSON.stringify(v));
  check(!v.some(a => /Cuarto Frío ZAF-1: sin/.test(a)), 'el cuarto frío equipado ya no tiene alertas de equipamiento');
  await p.evaluate(() => { S3D.camera.position.set(14, 30, 22); S3D.controls.target.set(14, 0, -2); S3D.controls.update(); });
  await shot(p, 'f1-arquitecto-anexo.png', 1200);
  await p.click('#studio-tab-senales'); await p.waitForTimeout(300);
  check((await p.locator('#studio-catalog-list [data-aviso]').count()) >= 60 && (await p.locator('#studio-catalog-list .cat3d-btn').count()) >= 9, 'la pestaña Señales lista avisos y demarcación');
  await shot(p, 'f2-pestana-senales.png', 300);
  // Guardar como lo hace el botón
  await p.evaluate(async () => { const wh = ensureWarehouse(Session.currentUser.id); wh.items = JSON.parse(JSON.stringify(S3D.items)); await saveDocCloud('lms_warehouses', wh.id, wh); });

  log('Simulación: muros y puerta');
  await p.evaluate(() => open3DStudio('simulation', Session.currentUser.id, null)); await p.waitForTimeout(3000);
  await p.evaluate(() => { ['casco', 'chaleco', 'botas', 'guantes'].forEach(k => S3D.epp[k] = true); syncEPP(); closeEPPPanel && closeEPPPanel(); });
  const r = await p.evaluate(async () => {
    const c = S3D.items.find(i => i.role === 'cold_room'), door = S3D.doors.find(d => d.itemId === c.id), P = S3D.playerPos;
    const out = {};
    const go = (x0, z0, dx, dz, n = 60) => { P.set(x0, 0, z0); for (let i = 0; i < n; i++) movePlayer(dx, dz); return { x: +P.x.toFixed(2), z: +P.z.toFixed(2) }; };
    const pz = door.pos.z, hw = S3D.w / 2;
    out.cerrada = go(hw - 2, pz, 0.1, 0);
    door.isOpen = true;
    out.sinTraje = go(hw - 2, pz, 0.1, 0);
    ['termica', 'guantes_t', 'gorro_t', 'botas_t'].forEach(k => S3D.epp[k] = true); syncEPP();
    out.conTraje = go(hw - 2, pz, 0.1, 0);
    out.muroFondo = go(c.x, c.z, 0.12, 0, 120);
    out.muroLado = go(c.x, c.z, 0, 0.12, 120);
    out.paredAnexoPorFuera = go(c.x, c.z - c.d / 2 - 2, 0, 0.1, 60);
    S3D.inForklift = true; out.montacargas = go(hw - 3, pz, 0.1, 0); S3D.inForklift = false;
    out.anexo = { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 };
    door.isOpen = false; await new Promise(r => setTimeout(r, 300)); door.isOpen = true;
    await new Promise(r => { const t0 = Date.now(); const f = () => (Math.abs(door.mesh.position.x - door.slide) < 0.2 || Date.now() - t0 > 15000) ? r() : setTimeout(f, 200); f(); });
    out.slide = { x: +door.mesh.position.x.toFixed(2), meta: door.slide };
    return out;
  });
  log('sim ' + JSON.stringify(r));
  const hw = 22;
  check(r.cerrada.x < hw, 'con la puerta cerrada no se atraviesa el muro');
  check(r.sinTraje.x < hw, 'sin traje térmico no se entra aunque la puerta esté abierta');
  check(r.conTraje.x > r.anexo.x0, 'con el traje completo se entra al cuarto frío por la puerta');
  check(r.muroFondo.x < r.anexo.x1, 'el muro del fondo del cuarto frío no se atraviesa');
  check(r.muroLado.z < r.anexo.z1, 'el muro lateral del cuarto frío no se atraviesa');
  check(r.paredAnexoPorFuera.z < r.anexo.z0, 'desde el patio no se entra atravesando el cuarto frío');
  check(r.montacargas.x > r.anexo.x0, 'el montacargas cabe por la puerta del cuarto frío');
  check(Math.abs(r.slide.x - r.slide.meta) < 0.3, 'la puerta corrediza se abre con animación');
  await p.evaluate(() => { const c = S3D.items.find(i => i.role === 'cold_room'); S3D.playerPos.set(S3D.w / 2 - 3, 0, S3D.doors.find(d => d.itemId === c.id).pos.z); S3D.camYaw = -Math.PI / 2; S3D.camPitch = 0.45; S3D.camDist = 9; });
  await shot(p, 'f3-puerta-abierta.png', 1500);
  await p.evaluate(() => { const c = S3D.items.find(i => i.role === 'cold_room'); S3D.playerPos.set(c.x - 1, 0, c.z); S3D.camYaw = Math.PI / 2; S3D.camPitch = 0.5; S3D.camDist = 7; });
  await shot(p, 'f4-dentro-cuarto.png', 1500);
  log('hud ' + await p.textContent('#hud-3d-cold'));
  await p.evaluate(() => { S3D.playerPos.set(0, 0, 8); S3D.camYaw = Math.PI; S3D.camPitch = 0.55; S3D.camDist = 13; });
  await shot(p, 'f5-senales-sim.png', 1500);
  await p.close();

  log('Instructor en inspección: tampoco entra al cuarto frío sin traje');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(3000);
  const ri = await p.evaluate(() => {
    const c = S3D.items.find(i => i.role === 'cold_room'), door = S3D.doors.find(d => d.itemId === c.id), P = S3D.playerPos, hw = S3D.w / 2;
    const go = () => { P.set(hw - 2, 0, door.pos.z); for (let i = 0; i < 60; i++) movePlayer(0.1, 0); return +P.x.toFixed(2); };
    P.set(door.pos.x - 1, 0, door.pos.z); toggleNearestDoor();
    const abrio = door.isOpen;
    door.isOpen = true;
    const sinTraje = go();
    ['termica', 'guantes_t', 'gorro_t', 'botas_t'].forEach(k => S3D.epp[k] = true); syncEPP();
    const conTraje = go();
    return { abrio, sinTraje, conTraje, x0: c.x - c.w / 2, modo: Session.studioMode };
  });
  log('inspeccion ' + JSON.stringify(ri));
  check(ri.modo === 'inspection' && !ri.abrio, 'en inspección, sin traje la puerta del cuarto frío no abre');
  check(ri.sinTraje < ri.x0, 'en inspección, sin traje no se entra aunque la puerta esté abierta');
  check(ri.conTraje > ri.x0, 'en inspección, con el traje completo sí entra');
  check(!errs.length, 'sin errores de consola: ' + errs.slice(0, 3).join(' | '));
};
