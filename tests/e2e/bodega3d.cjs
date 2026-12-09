module.exports = async ({ page, shot, instLogin, aprLogin, visible, in3D, drag, check, log, ubicarZonas }) => {
  const toast = p => p.evaluate(() => document.getElementById('toast-container').textContent);
  const clearToasts = p => p.evaluate(() => { document.getElementById('toast-container').innerHTML = ''; });

  log('1) Aprendiz: zonas especiales bloqueadas por defecto');
  let p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  check(await visible(p, 'view-apprentice'), 'aprendiz entra al portal');
  check(/se desbloquearán en tu catálogo cuando tu instructor/.test(await p.textContent('#apr-zones-notice')), 'portal avisa que las zonas especiales están bloqueadas');
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  check(await in3D(p), 'entra a la bodega 3D (arquitecto)');
  check(await p.evaluate(() => !!document.querySelector('[data-cat-id="zone_cuarto_frio"][data-locked]')), 'Cuarto Frío visible en el catálogo con 🔒');
  check(await p.evaluate(() => !S3D.items.some(i => i.role === 'cold_room' || i.role === 'handling_room')), 'la bodega nueva no trae zonas especiales');
  await p.click('[data-cat-id="zone_cuarto_frio"]'); await p.waitForTimeout(300);
  check(/la activa tu instructor/.test(await toast(p)) && !(await p.evaluate(() => S3D.activeTool)), 'no puede colocar una zona bloqueada');
  const cam0 = await p.evaluate(() => S3D.camera.position.toArray().map(v => +v.toFixed(2)).join());
  await drag(p, 220, 40); await p.waitForTimeout(500);
  const cam1 = await p.evaluate(() => S3D.camera.position.toArray().map(v => +v.toFixed(2)).join());
  check(cam0 !== cam1, 'arrastrar con el mouse gira la cámara (arquitecto)');
  await p.click('#btn-3d-save-cloud'); await p.waitForTimeout(2000);
  check(/Bodega guardada/.test(await toast(p)), 'guarda su bodega');
  await shot(p, '30-arquitecto-zonas-bloqueadas.png', 2000);
  await p.click('#btn-3d-back'); await p.waitForTimeout(600);

  log('2) Simulación: EPP obligatorio, vehículo y cámara');
  await p.evaluate(() => window.CEDI.startOrderSim('ord_1')); await p.waitForTimeout(3000);
  check(await in3D(p), 'entra a la simulación');
  check(await visible(p, 'studio-epp-panel'), 'aparece el punto de control de EPP al entrar');
  check(await p.evaluate(() => { const o = S3D.operatorMesh; return !o.getObjectByName('epp_casco').visible && !o.getObjectByName('epp_chaleco').visible; }), 'el operario entra sin EPP');
  await shot(p, '31-punto-control-epp.png', 1500);
  check(await p.evaluate(() => document.getElementById('btn-epp-enter').disabled), 'no puede entrar sin EPP');
  // intenta caminar sin EPP (cerrando el panel a la fuerza)
  await p.evaluate(() => document.getElementById('studio-epp-panel').classList.add('hidden'));
  const pos0 = await p.evaluate(() => S3D.playerPos.toArray().join());
  await clearToasts(p);
  // Se mantiene la tecla hasta que llegue el aviso (en equipos lentos un cuadro puede tardar más de 1 s)
  await p.keyboard.down('w');
  const avisoEpp = await p.waitForFunction(() => { const t = document.getElementById('toast-container').textContent; return /No puedes operar sin EPP/.test(t) && t; }, null, { timeout: 30000, polling: 100 }).then(h => h.jsonValue()).catch(() => '');
  await p.waitForTimeout(300); await p.keyboard.up('w');
  const pos1 = await p.evaluate(() => S3D.playerPos.toArray().join());
  check(pos0 === pos1, 'sin EPP el operario no se mueve');
  check(/No puedes operar sin EPP/.test(avisoEpp) && await visible(p, 'studio-epp-panel'), 'avisa y vuelve a mostrar el punto de control');
  for (const k of ['casco', 'chaleco', 'botas', 'guantes']) await p.click(`[data-epp="${k}"]`);
  check(!(await p.evaluate(() => document.getElementById('btn-epp-enter').disabled)), 'con los 4 EPP se habilita "Entrar"');
  check(await p.evaluate(() => { const o = S3D.operatorMesh; return ['epp_casco', 'epp_chaleco', 'epp_botas', 'epp_guantes'].every(n => o.getObjectByName(n).visible); }), 'el EPP se ve en el modelo 3D');
  await p.click('#btn-epp-enter'); await p.waitForTimeout(400);
  check(!(await visible(p, 'studio-epp-panel')), 'entra a la bodega con EPP');
  // cámara: tercera persona cercana para ver el EPP
  await p.evaluate(() => { S3D.camDist = 4.2; S3D.camPitch = 0.35; S3D.camYaw = Math.PI * 0.85; });
  await shot(p, '32-operario-con-epp.png', 2500);
  const yaw0 = await p.evaluate(() => S3D.camYaw);
  await drag(p, 180, 0);
  const yaw1 = await p.evaluate(() => S3D.camYaw);
  check(Math.abs(yaw1 - yaw0) > 0.3, 'arrastrar con el mouse gira la cámara en 3.ª persona');
  check(await p.evaluate(() => S3D.playerTarget === null), 'arrastrar no hace caminar al operario');
  await p.keyboard.press('c'); check(await p.evaluate(() => S3D.camMode) === 'first', 'tecla C → 1.ª persona');
  await p.keyboard.press('c'); check(await p.evaluate(() => S3D.camMode) === 'aerial', 'tecla C → vista aérea');
  await p.keyboard.press('c'); check(await p.evaluate(() => S3D.camMode) === 'third', 'tecla C → 3.ª persona');
  const pos2 = await p.evaluate(() => S3D.playerPos.toArray().join());
  await p.keyboard.down('w'); await p.waitForTimeout(700); await p.keyboard.up('w');
  check(pos2 !== await p.evaluate(() => S3D.playerPos.toArray().join()), 'con EPP el operario camina');
  // vehículo obligatorio
  await clearToasts(p);
  await p.evaluate(() => { const st = S3D.wmsSteps[0]; S3D.playerPos.set(st.target.x, 0, st.target.z); });
  await p.click('#btn-wms-execute'); await p.waitForTimeout(300);
  check(/Primero elige el vehículo/.test(await toast(p)) && await p.evaluate(() => S3D.wmsStepIdx) === 0, 'no avanza sin elegir vehículo');
  check(await p.evaluate(() => /60 unidades ≈ 2 estiba/.test(document.getElementById('wms-vehicle-hint').textContent)), 'la terminal calcula la carga (60 un ≈ 2 estibas)');
  await p.selectOption('#wms-vehicle', 'van');
  await shot(p, '33-terminal-vehiculo.png', 1200);
  // completa todos los pasos
  for (let i = 0; i < 6; i++) {
    const done = await p.evaluate(async () => {
      if (S3D.wmsStepIdx >= S3D.wmsSteps.length) return true;
      const st = S3D.wmsSteps[S3D.wmsStepIdx]; S3D.playerPos.set(st.target.x, st.target.y || 0, st.target.z); S3D.wmsDamageReported = true;
      await executeWMSStep(); return S3D.wmsStepIdx >= S3D.wmsSteps.length;
    });
    if (done) break;
  }
  await p.waitForTimeout(2500);
  const ord = await p.evaluate(() => DB.orders.find(o => o.id === 'ord_1'));
  check(ord.status === 'completada' && ord.vehicle === 'Furgón pequeño (NHR)', `orden completada con el vehículo elegido por el aprendiz (${ord.vehicle})`);
  check(!('grade' in ord), 'la orden completada no tiene nota');
  check(/Vehículo adecuado/.test(ord.feedback), 'retroalimentación evalúa el vehículo: ' + ord.feedback);
  await p.close();

  log('3) Instructor: activa zonas, orden con 2 productos');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  check(await visible(p, 'view-instructor'), 'instructor entra al panel');
  check(!(await p.evaluate(() => DB.orders.some(o => o.id === 'ord_1'))), 'al entrar solo se descargan las órdenes pendientes (la completada no)');
  await p.evaluate(() => window.CEDI.loadOrderHistory()); await p.waitForTimeout(1500);
  const hist = await p.textContent('#table-orders-body');
  check(/ORD-8001/.test(hist) && /Completada/i.test(hist) && /Historial completo/.test(hist), 'el historial a pedido muestra la orden completada');
  await shot(p, '33b-historial-ordenes.png', 300);
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(3000);
  check(await in3D(p), 'instructor entra a inspección 3D');
  check(!(await p.evaluate(() => document.getElementById('insp-toggle-cold-room').checked)), 'en inspección el Cuarto Frío aparece desactivado');
  await p.check('#insp-toggle-cold-room'); await p.waitForTimeout(900);
  check(await p.evaluate(() => !S3D.items.some(i => i.role === 'cold_room')), 'activar el Cuarto Frío no lo coloca solo: lo ubica el aprendiz');
  // El aviso dura 3 s y con la escena 3D cargada cada cuadro puede tardar 1 s: se lee mientras se espera
  const tz = await p.waitForFunction(() => { const t = document.getElementById('toast-container').textContent; return /activado/.test(t) && t; }, null, { timeout: 25000, polling: 150 }).then(h => h.jsonValue()).catch(() => toast(p)); check(/activado/.test(tz), 'confirmación guardada en la nube: ' + tz.slice(0, 160));
  await shot(p, '34-inspeccion-cuarto-frio.png', 2500);
  await p.click('#btn-3d-back'); await p.waitForTimeout(800);
  await p.evaluate(() => window.CEDI.switchNav('fichas')); await p.waitForTimeout(600);
  await p.evaluate(() => window.CEDI.openZonesModal('fic_a')); await p.waitForTimeout(400);
  check(await p.evaluate(() => document.getElementById('zones-cold').indeterminate), 'modal de ficha muestra el Cuarto Frío activo solo en parte (indeterminado)');
  await p.check('#zones-handling');
  await shot(p, '35-zonas-por-ficha.png', 600);
  await p.click('#form-zones button[type=submit]'); await p.waitForTimeout(2000);
  check(/actualizadas en 2 bodega/.test(await toast(p)), 'activación masiva por ficha (Manutención en 2 bodegas)');
  check(await p.evaluate(() => zoneUnlocked(ensureWarehouse('apr_a'), 'cold_room') && !zoneUnlocked(ensureWarehouse('apr_b'), 'cold_room')), 'el Cuarto Frío no se tocó porque la casilla indeterminada no se cambió');
  // orden con zapatos + suelas
  await p.evaluate(() => window.CEDI.openOrderForStudent('apr_a')); await p.waitForTimeout(400);
  check(await p.evaluate(() => !document.querySelector('#modal-order').textContent.match(/carro|vehículo:/i) && !document.getElementById('ord-vehicle')), 'el formulario del instructor no pide vehículo');
  await p.fill('[data-ord-line-idx="0"][data-ord-field="skuName"]', 'Zapatos');
  await p.fill('[data-ord-line-idx="0"][data-ord-field="qty"]', '20');
  await p.click('#btn-ord-add-line');
  await p.fill('[data-ord-line-idx="1"][data-ord-field="skuName"]', 'Suelas');
  await p.fill('[data-ord-line-idx="1"][data-ord-field="qty"]', '40');
  check(/2 producto\(s\) · 60 unidades/.test(await p.textContent('#ord-lines-total')), 'resumen: 2 productos · 60 unidades');
  await shot(p, '36-orden-varios-productos.png', 500);
  await p.click('#form-new-order button[type=submit]'); await p.waitForTimeout(2000);
  const o2 = await p.evaluate(() => DB.orders.filter(o => o.id !== 'ord_1').pop());
  check(o2 && o2.items.length === 2 && o2.items[0].skuName === 'Zapatos' && o2.items[1].skuName === 'Suelas' && !('vehicle' in o2), 'orden creada con Zapatos + Suelas y sin vehículo');
  await p.close();

  log('4) Aprendiz ve y modifica las zonas activadas');
  p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  check(/Tu instructor habilitó/.test(await p.textContent('#apr-zones-notice')), 'portal muestra las zonas habilitadas');
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  check(await p.evaluate(() => !document.querySelector('[data-cat-id="zone_cuarto_frio"][data-locked]') && !document.querySelector('[data-cat-id="zone_manutencion"][data-locked]')), 'catálogo: Cuarto Frío y Manutención habilitados');
  check(await p.evaluate(() => !S3D.items.some(i => i.role === 'cold_room' || i.role === 'handling_room')), 'las zonas no se colocan solas');
  check(await ubicarZonas(p), 'el aprendiz ubica el Cuarto Frío y el de Manutención');
  check(await p.evaluate(() => S3D.items.some(i => i.role === 'cold_room' && i.x - i.w / 2 >= S3D.w / 2 - 0.01) && S3D.wallOpenings.some(o => S3D.items.some(i => i.role === 'cold_room' && i.id === o.itemId))), 'el Cuarto Frío queda afuera con su puerta en el muro');
  // el aprendiz mueve el cuarto frío
  const moved = await p.evaluate(() => { const it = S3D.items.find(i => i.role === 'cold_room'); it.x = 12; it.z = -5; sync3DItems(); return true; });
  await p.click('#btn-3d-save-cloud'); await p.waitForTimeout(2000);
  check(moved && /Bodega guardada/.test(await toast(p)), 'el aprendiz modifica y guarda el Cuarto Frío');
  log('4b) El aprendiz decide tamaño y color de todo');
  await p.evaluate(() => { S3D.selectedId = S3D.items.find(i => i.typeId === 'asset_rack_heavy').id; sync3DItems(); }); await p.waitForTimeout(300);
  check(await p.evaluate(() => !document.getElementById('prop-w').disabled && !document.getElementById('prop-color-box').classList.contains('hidden')), 'un rack se puede redimensionar y colorear');
  await p.fill('#prop-w', '11.5'); await p.dispatchEvent('#prop-w', 'change'); await p.waitForTimeout(300);
  await p.fill('#prop-color', '#dc2626'); await p.dispatchEvent('#prop-color', 'change'); await p.waitForTimeout(300);
  const rk = await p.evaluate(() => { const it = S3D.items.find(i => i.id === S3D.selectedId); return { w: it.w, tinte: it.tinte, pal: it.pallets }; });
  check(rk.w === 11.5 && rk.tinte === '#dc2626' && rk.pal > 24, `rack a 11,5 m, rojo y con más capacidad (${rk.pal} estibas)`);
  await p.evaluate(() => { S3D.selectedId = S3D.items.find(i => i.typeId === 'asset_door_ped').id; sync3DItems(); }); await p.waitForTimeout(300);
  check(await p.evaluate(() => document.getElementById('prop-w').disabled && !document.getElementById('prop-color-box').classList.contains('hidden')), 'la puerta peatonal tiene medida fija pero se puede colorear');
  await p.fill('#edif-w', '60'); await p.dispatchEvent('#edif-w', 'change'); await p.waitForTimeout(500);
  check(await p.evaluate(() => S3D.w === 60 && /1\.920 m²|1920 m²/.test(document.getElementById('edif-area').textContent)), 'el edificio pasa a 60 × 32 m');
  await p.fill('#edif-d', '500'); await p.dispatchEvent('#edif-d', 'change'); await p.waitForTimeout(300);
  check(await p.evaluate(() => S3D.d === 32), 'un fondo de 500 m se rechaza');
  await p.click('#btn-3d-save-cloud'); await p.waitForTimeout(2000);
  const guard = await p.evaluate(() => { const w = DB.warehouses.find(x => x.id === 'apr_a'); return w.w === 60 && w.items.some(i => i.tinte === '#dc2626'); });
  check(guard, 'tamaño del edificio y color quedan guardados');
  await p.fill('#edif-w', '44'); await p.dispatchEvent('#edif-w', 'change'); await p.click('#btn-3d-save-cloud'); await p.waitForTimeout(1500);
  log('5) Calidad 4K');
  await p.selectOption('#studio-quality-select', 'ultra'); await p.waitForTimeout(1500);
  const q = await p.evaluate(() => ({ q: S3D.quality, pr: S3D.renderer.getPixelRatio(), w: S3D.renderer.domElement.width }));
  check(q.q === 'ultra' && Math.abs(q.pr - 3840 / 1440) < 0.01, `4K Ultra: densidad ${q.pr.toFixed(2)}x (pantalla completa = 3840 px), lienzo ${q.w}px`);
  await p.selectOption('#studio-quality-select', 'alta'); await p.waitForTimeout(800);
  await p.evaluate(() => { S3D.camera.position.set(14, 16, 22); S3D.controls.target.set(4, 0, -2); S3D.controls.update(); });
  await shot(p, '37-arquitecto-zonas-activas.png', 3500);
  await p.click('#btn-3d-back'); await p.waitForTimeout(600);
  // cuarto frío exige chaqueta térmica
  await p.evaluate(() => window.CEDI.startOrderSim(DB.orders.find(o => o.status === 'pendiente').id)); await p.waitForTimeout(3000);
  for (const k of ['casco', 'chaleco', 'botas', 'guantes']) await p.click(`[data-epp="${k}"]`);
  await p.click('#btn-epp-enter');
  const cold = await p.evaluate(() => { const d = S3D.doors.find(x => x.type === 'cold_door'); if (!d) return 'sin puerta'; S3D.playerPos.set(d.pos.x + 1, 0, d.pos.z); const r1 = toggleNearestDoor(); S3D.epp.termica = true; syncEPP(); const r1b = toggleNearestDoor(); if (r1b) return 'abrió con traje incompleto'; Object.assign(S3D.epp, { guantes_t: true, gorro_t: true, botas_t: true }); syncEPP(); const r2 = d.isOpen || toggleNearestDoor(); return [r1, d.isOpen]; });
  check(Array.isArray(cold) && cold[0] === false && cold[1] === true, 'puerta del Cuarto Frío: bloqueada sin traje, también con traje incompleto, abre con las 4 piezas → ' + JSON.stringify(cold));
  await p.evaluate(() => { S3D.playerPos.set(0, 0, 9); S3D.playerRot = Math.PI * 0.85; S3D.camDist = 4.0; S3D.camPitch = 0.32; S3D.camYaw = Math.PI * 0.85; });
  await shot(p, '38-epp-termico-cuarto-frio.png', 2500);
  await p.close();
};
