// Práctica libre de ruta: el aprendiz sale a la ciudad sin orden, entrega y vuelve al portal
module.exports = async ({ page, shot, aprLogin, visible, check, log }) => {
  const p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', '1012345678'); await p.fill('#cp-new', 'Bodega2026z'); await p.fill('#cp-new2', 'Bodega2026z'); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(1500); }
  check(await visible(p, 'btn-apr-practicar-ruta'), 'el portal ofrece «Practicar ruta de entrega»');
  const ordenesAntes = await p.evaluate(() => DB.orders.length);
  await p.click('#btn-apr-practicar-ruta'); await p.waitForTimeout(3500);
  const st = await p.evaluate(() => { const C = S3D.city, L = S3D.cargueLog; return C && { activo: C.active, plan: C.plan.length, practica: !!C.ord.practica, hud: !document.getElementById('city-hud').classList.contains('hidden'), epp: document.getElementById('studio-epp-panel').classList.contains('hidden'), slots: L.slots, pal: L.pallets.map(x => [x.id, x.stop]), route: L.route }; });
  log('ruta ' + JSON.stringify(st));
  check(st && st.activo && st.practica && st.hud && st.plan >= 2, 'sale a la ciudad con su camión y varias entregas, sin hacer una orden');
  check(st && st.epp, 'no pide EPP de bodega para manejar');
  // Cargue LIFO: la primera entrega queda junto a las puertas (fila más alta)
  const lifo = st && (() => { const fila = sid => Math.max(...st.slots.map((id, i) => [id, i]).filter(([id]) => id && st.pal.find(x => x[0] === id)[1] === sid).map(([, i]) => Math.floor(i / 2))); return fila(st.route[0]) > fila(st.route[st.route.length - 1]); })();
  check(lifo, 'el camión va cargado en orden LIFO (primera entrega junto a las puertas)');
  await shot(p, 'r1-practica-ruta.png', 2000);
  // Entrega en orden: lleva el camión a cada bahía, detenido, y pulsa E
  for (let k = 0; k < st.plan; k++) {
    const t = await p.evaluate(k => { const C = S3D.city, b = C.bahias.find(x => x.s.id === C.plan[k]); C.truck.x = b.p.x; C.truck.z = b.p.z; C.truck.v = 0; cityAction();
      const cp = document.querySelector('#city-panel:not(.hidden) [data-cp-ok="b"]'); if (cp) cp.click(); return document.getElementById('toast-container').textContent; }, k);
    await p.waitForTimeout(400);
    log('entrega ' + (k + 1) + ': ' + t.slice(-160));
  }
  const ent = await p.evaluate(() => ({ e: S3D.city.entregadas.length, r: S3D.city.reacomodos }));
  check(ent.e === st.plan && ent.r === 0, `entrega todo sin reacomodos (${ent.e}/${st.plan})`);
  await p.evaluate(() => { const C = S3D.city; C.truck.x = CITY_DEPOT.x; C.truck.z = CITY_DEPOT.z; C.truck.v = 0; document.querySelectorAll('#remision-modal, [data-rem-close]').forEach(e => e.click && e.click()); cityAction(); });
  await p.waitForTimeout(600);
  check(await visible(p, 'city-result'), 'al volver al CEDI muestra el resumen de la ruta');
  await shot(p, 'r2-resumen-practica.png', 800);
  await p.click('#btn-city-close'); await p.waitForTimeout(1500);
  check(await visible(p, 'view-apprentice') && !(await p.evaluate(() => S3D.city)), 'cierra y vuelve al portal');
  check(await p.evaluate(n => DB.orders.length === n, ordenesAntes), 'la práctica no crea órdenes');
  await p.close();
};
