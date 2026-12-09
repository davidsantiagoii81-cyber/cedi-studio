// Computador de la bodega: inventario, kárdex, entradas/salidas y prácticas
module.exports = async ({ page, shot, aprLogin, visible, check, log }) => {
  const p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', '1012345678'); await p.fill('#cp-new', 'Bodega2026z'); await p.fill('#cp-new2', 'Bodega2026z'); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); }
  log('Orden de recibo completa');
  await p.evaluate(() => window.CEDI.startOrderSim('ord_1')); await p.waitForTimeout(3000);
  for (const k of ['casco', 'chaleco', 'botas', 'guantes']) await p.click(`[data-epp="${k}"]`);
  await p.click('#btn-epp-enter');
  await p.selectOption('#wms-vehicle', 'sencillo').catch(() => {});
  for (let i = 0; i < 8; i++) {
    const fin = await p.evaluate(() => { if (!S3D.wmsSteps || !S3D.wmsSteps.length) return true; const t = wmsTarget(); if (!t) return true; S3D.playerPos.set(t.x, 0, t.z); executeWMSStep(); return false; });
    await p.waitForTimeout(600); if (fin) break;
  }
  await p.waitForFunction(() => (pcBodega().movs || []).length > 0, null, { timeout: 15000 }).catch(() => {});
  const movs = await p.evaluate(() => pcBodega().movs);
  check(movs && movs.length === 2 && movs.every(m => m.k === 'E' && m.doc === 'ORD-8001' && m.por === 'Luis Aprendiz'), 'al cerrar el recibo quedan 2 entradas registradas en la bodega ' + JSON.stringify(movs && movs.map(m => [m.k, m.sku, m.q])));
  await p.waitForFunction(() => !document.getElementById('view-apprentice').classList.contains('hidden'), null, { timeout: 20000 }).catch(() => {});
  await p.waitForTimeout(800);
  log('Vuelve a entrar a la bodega y camina al computador');
  await p.evaluate(() => open3DStudio('simulation', Session.currentUser.id)); await p.waitForTimeout(2500);
  const lejos = await p.evaluate(async () => { const pc = puestosPC()[0]; S3D.playerPos.set(pc.x + 8, 0, pc.z); await new Promise(r => setTimeout(r, 500)); return !document.getElementById('btn-pc-near') || document.getElementById('btn-pc-near').classList.contains('hidden'); });
  check(lejos, 'lejos del computador no aparece el botón');
  check(await p.evaluate(() => !document.getElementById('studio-epp-panel').classList.contains('hidden')), 'al entrar aparece el control de EPP');
  await p.evaluate(() => { const pc = puestosPC().find(x => !x.alto); S3D.playerPos.set(pc.x + 1, 0, pc.z + 0.8); });
  await p.waitForTimeout(900);
  check(!(await visible(p, 'btn-pc-near')), 'con el control de EPP abierto no se ofrece el computador');
  for (const k of ['casco', 'chaleco', 'botas', 'guantes']) await p.click(`[data-epp="${k}"]`);
  await p.click('#btn-epp-enter');
  await p.evaluate(() => { const pc = puestosPC().find(x => !x.alto); S3D.playerPos.set(pc.x + 1, 0, pc.z + 0.8); });
  await p.waitForTimeout(900);
  await p.waitForFunction(() => !document.getElementById('btn-pc-near').classList.contains('hidden'), null, { timeout: 8000 }).catch(() => {});
  check(await visible(p, 'btn-pc-near'), 'cerca del computador aparece "Usar el computador (K)"');
  await shot(p, 'pc0-cerca.png', 300);
  await p.keyboard.press('k'); await p.waitForTimeout(500);
  check(await visible(p, 'modal-pc'), 'la tecla K abre el computador');
  check(/ZAP-01/.test(await p.textContent('#pc-body')) && /SUE-02/.test(await p.textContent('#pc-body')) && /Ocupación/.test(await p.textContent('#pc-body')), 'lo recibido (ZAP-01 y SUE-02) ya está en el inventario físico');
  await shot(p, 'pc1-inventario.png', 300);
  await p.click('[data-pc-tab="kardex"]'); await p.waitForTimeout(300);
  await p.selectOption('#pc-sku', 'ZAP-01'); await p.waitForTimeout(300);
  const kx = await p.textContent('#pc-body');
  check(/Saldo inicial/.test(kx) && /ORD-8001/.test(kx) && /promedio ponderado/.test(kx), 'el kárdex de ZAP-01 muestra el saldo inicial y la entrada ORD-8001');
  check(/coincide con el inventario físico/.test(kx), 'el kárdex coincide con el inventario físico');
  check(await p.evaluate(() => kardexPC('ZAP-01', movimientosPC(), inventarioPC()).filas[0].q === 0), 'el saldo inicial de ZAP-01 es 0 (no había antes del recibo)');
  await shot(p, 'pc2-kardex.png', 300);
  await p.click('[data-pc-tab="ent"]'); await p.waitForTimeout(300);
  const en = await p.textContent('#pc-body');
  check(/Registro de entradas \(recibos\) · 2/.test(en) && /Calzado Andino/.test(en) && /Luis Aprendiz/.test(en), 'el registro de entradas muestra proveedor y quién registró');
  await shot(p, 'pc3-entradas.png', 300);
  await p.click('[data-pc-tab="sal"]'); await p.waitForTimeout(300);
  check(/Aún no hay despachos/.test(await p.textContent('#pc-body')), 'salidas vacías hasta hacer un despacho');
  await p.click('[data-pc-tab="prac"]'); await p.waitForTimeout(300);
  check(/ORD-8001/.test(await p.textContent('#pc-body')), 'en "Mis prácticas" aparece la orden cerrada');
  await shot(p, 'pc4-practicas.png', 300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check(!(await visible(p, 'modal-pc')), 'Escape cierra el computador');
  // Estación del mezanine: solo desde arriba
  const mez = await p.evaluate(async () => { const pc = puestosPC().find(x => x.alto); if (!pc) return 'sin'; S3D.playerPos.set(pc.x, 0, pc.z); await new Promise(r => setTimeout(r, 500)); const abajo = !PC.near; S3D.playerPos.set(pc.x, 3.4, pc.z); await new Promise(r => setTimeout(r, 500)); return [abajo, !!PC.near && PC.near.alto]; });
  check(mez === 'sin' || (mez[0] && mez[1]), 'el computador del mezanine se usa desde arriba, no desde el piso ' + JSON.stringify(mez));
  log('Despacho: la salida descuenta el inventario físico');
  const sal = await p.evaluate(async () => {
    const un = () => inventarioPC().porSku.find(r => r.sku === 'ZAP-01').un;
    const antes = un();
    await registrarMovimientosOrden({ id: 'x', code: 'ORD-9001', type: 'outbound', partner: 'Tiendas Andinas', items: [{ skuCode: 'ZAP-01', skuName: 'Zapatos', qty: 10 }] });
    S3D.items = JSON.parse(JSON.stringify(pcBodega().items));
    return { antes, despues: un(), salida: pcBodega().movs.filter(m => m.k === 'S').map(m => [m.doc, m.q, m.u]) };
  });
  check(sal.antes === 20 && sal.despues === 10 && sal.salida.length === 1, 'se recibieron 20 un. de ZAP-01, se despachan 10 y quedan 10 en el inventario ' + JSON.stringify(sal));
  await p.keyboard.press('k'); await p.waitForTimeout(400);
  await p.click('[data-pc-tab="kardex"]'); await p.waitForTimeout(300); await p.selectOption('#pc-sku', 'ZAP-01'); await p.waitForTimeout(300);
  check(/ORD-9001/.test(await p.textContent('#pc-body')) && /coincide con el inventario físico/.test(await p.textContent('#pc-body')), 'el kárdex muestra la salida y sigue cuadrando con el inventario');
  await shot(p, 'pc5-kardex-salida.png', 300);
};
