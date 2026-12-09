module.exports = async ({ page, shot, instLogin, aprLogin, visible, in3D, check, log, ubicarZonas }) => {
  const toast = p => p.evaluate(() => document.getElementById('toast-container').textContent);
  log('Instructor habilita cuarto frío y equipos de manutención');
  let p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  await p.check('#insp-toggle-cold-room'); await p.waitForTimeout(900);
  await p.check('#insp-toggle-handling-room'); await p.waitForTimeout(1500);
  await p.close();

  log('Aprendiz elige equipos y cortina');
  p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', '1012345678'); await p.fill('#cp-new', 'Bodega2026z'); await p.fill('#cp-new2', 'Bodega2026z'); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); }
  await p.evaluate(() => open3DStudio('architect', Session.currentUser.id, null)); await p.waitForTimeout(2500);
  check(await ubicarZonas(p), 'el aprendiz ubica su cuarto frío y su cuarto de equipos');
  await p.click('#studio-tab-equipos'); await p.waitForTimeout(300);
  const nEq = await p.locator('#studio-catalog-list .cat3d-btn').count();
  const lockedEq = await p.locator('#studio-catalog-list [data-locked]').count();
  check(nEq === 12 && lockedEq === 0, `pestaña Equipos: ${nEq} equipos habilitados (${lockedEq} bloqueados)`);
  await p.click('#studio-tab-assets'); await p.waitForTimeout(200);
  check(await p.locator('#studio-catalog-list >> text=Cortina PVC').count() === 0, 'la cortina PVC ya no es un activo suelto (es una opción de la puerta del cuarto frío)');
  check(await p.evaluate(() => !S3D.items.some(i => i.role === 'cold_curtain')), 'la cortina NO se pone sola con la puerta');
  const placed = await p.evaluate(() => {
    const hz = S3D.items.find(i => i.role === 'handling_room');
    const add = (typeId, x, z, rot = 0) => { const t = ASSETS_3D.find(a => a.id === typeId); S3D.items.push({ id: uid('it'), category: 'asset', typeId, role: t.role, label: t.name, x, z, w: t.w, d: t.d, pallets: 0, rotation: rot }); };
    add('eq_montacargas_electrico', hz.x - 2.5, hz.z - 1); add('eq_transpaleta_electrica', hz.x, hz.z - 1); add('eq_retractil', hz.x + 2.5, hz.z - 1);
    add('eq_recogepedidos', hz.x - 2.5, hz.z + 1.8); add('eq_zorra', hz.x, hz.z + 1.8); add('eq_estacion_carga', hz.x + 2.5, hz.z + 2);
    sync3DItems(); return S3D.items.filter(isEquipmentItem).length;
  });
  check(placed === 6, 'ubica 6 equipos en su cuarto de manutención');
  await p.evaluate(() => { const hz = S3D.items.find(i => i.role === 'handling_room'); S3D.camera.position.set(hz.x + 6, 9, hz.z + 10); S3D.controls.target.set(hz.x, 0.5, hz.z); S3D.controls.update(); });
  await shot(p, 'e1-equipos-en-bodega.png', 2500);
  const alertas = await p.textContent('#val-alerts-list');
  check(/cortina PVC/.test(alertas), 'el validador sugiere la cortina sin imponerla');
  await p.click('#btn-3d-save-cloud');
  await p.waitForFunction(() => /Bodega guardada/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {});
  check(/Bodega guardada/.test(await toast(p)), 'guarda la bodega con los equipos');
  await p.click('#btn-3d-back'); await p.waitForTimeout(600);

  log('Simulación: equipo, traje y temperatura');
  await p.evaluate(() => window.CEDI.startOrderSim(DB.orders.find(o => o.status === 'pendiente').id)); await p.waitForTimeout(3000);
  for (const k of ['casco', 'chaleco', 'botas', 'guantes']) await p.click(`[data-epp="${k}"]`);
  await shot(p, 'e2-epp-traje-frio.png', 300);
  await p.click('#btn-epp-enter');
  await p.selectOption('#wms-vehicle', { index: 1 });
  const r = await p.evaluate(() => {
    const it = S3D.items.find(i => i.typeId === 'eq_montacargas_electrico');
    S3D.playerPos.set(it.x, 0, it.z - 2.2);
    const ok = toggleEquipment();
    return { ok, eq: S3D.equip && S3D.equip.id, hidden: !equipmentGroupOf(it.id).visible };
  });
  check(r.ok && r.eq === 'eq_montacargas_electrico' && r.hidden, 'se sube al montacargas eléctrico (F) ' + JSON.stringify(r));
  await p.keyboard.down('w'); await p.waitForTimeout(700); await p.keyboard.up('w');
  await p.evaluate(() => { S3D.camDist = 7; S3D.camPitch = 0.42; });
  await shot(p, 'e3-conduciendo-montacargas.png', 1200);
  const ev = await p.evaluate(() => { const st = S3D.wmsSteps[0]; S3D.playerPos.set(st.target.x, 0, st.target.z); return executeWMSStep().then(() => S3D.eqLog[0]); });
  check(ev && ev.nivel === 'ok', 'la terminal evalúa el equipo en la tarea: ' + JSON.stringify(ev));
  const ded = await p.evaluate(() => { dismountEquipment(); return !S3D.equip && S3D.items.find(i => i.typeId === 'eq_montacargas_electrico').x; });
  check(ded !== false, 'se baja y el equipo queda estacionado donde lo dejó');
  // Cuarto frío (anexo exterior): no entra sin traje aunque la puerta esté abierta; la cortina frena la pérdida de frío
  const frio = await p.evaluate(() => {
    const room = S3D.items.find(i => i.role === 'cold_room'), rt = S3D.coldRT[room.id], d = rt.door, P = S3D.playerPos;
    d.isOpen = true;
    P.set(d.pos.x, 0, d.pos.z); const dx = d.pos.x > 0 ? 0.1 : d.pos.x < 0 ? -0.1 : 0, dz = d.pos.z > 0 ? 0.1 : d.pos.z < 0 ? -0.1 : 0;
    P.set(d.pos.x - dx * 25, 0, d.pos.z - dz * 25); for (let i = 0; i < 60; i++) movePlayer(dx, dz);
    const entro = Math.abs(P.x - room.x) < room.w / 2 - 0.3 && Math.abs(P.z - room.z) < room.d / 2 - 0.3;
    const prueba = cortina => { rt.item.unidadFrio = true; rt.item.cortina = cortina; rt.temp = COLD.SET; const a = rt.temp; for (let i = 0; i < 60; i++) updateColdRoom(0.5); return rt.temp - a; };
    const sinCortina = prueba(false), hud = document.getElementById('hud-3d-cold').textContent, conCortina = prueba(true);
    return { entro, sinCortina, conCortina, hud };
  });
  log('frio ' + JSON.stringify(frio));
  check(!frio.entro, 'no entra al cuarto frío sin el traje aunque la puerta esté abierta');
  check(frio.sinCortina > 5 && frio.conCortina < frio.sinCortina / 3, `con la puerta abierta, sin cortina sube ${frio.sinCortina.toFixed(1)} °C y con cortina solo ${frio.conCortina.toFixed(1)} °C`);
  await shot(p, 'e4-hud-temperatura.png', 600);
  await p.close();
};
