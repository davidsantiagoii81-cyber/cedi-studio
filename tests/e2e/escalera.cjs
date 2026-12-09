// Escalera del mezanine: seguir derecho arriba ya no hace caer ni trabar al operario
module.exports = async ({ page, shot, aprLogin, visible, check, log }) => {
  const p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', '1012345678'); await p.fill('#cp-new', 'Bodega2026z'); await p.fill('#cp-new2', 'Bodega2026z'); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); }
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  const tieneMez = await p.evaluate(() => S3D.mezzanines.length);
  log('mezanines: ' + tieneMez);
  check(tieneMez >= 1, 'la bodega tiene mezanine con escalera');
  for (const rot of [0, 90, 180, 270]) {
    const r = await p.evaluate(rot => {
      const m = Object.assign({}, S3D.mezzanines[0], { rot }); S3D.mezzanines[0] = m;
      const P = S3D.playerPos, z = stairZone(m), xm = (z.x0 + z.x1) / 2;
      const mover = (lx, lz, pasos) => { for (let i = 0; i < pasos; i++) { const a = localToWorld(m, 0, 0), b = localToWorld(m, lx, lz); movePlayer((b.x - a.x) * 0.05, (b.z - a.z) * 0.05); updatePlayerHeight(0.05); } };
      // Al pie de la escalera, sin colisionadores para aislar la física de altura de la escena
      const cs = S3D.colliders; S3D.colliders = []; addMezzanineColliders({ x: m.x, z: m.z, w: m.w, d: m.d, rotation: rot });
      const pie = localToWorld(m, xm, z.z1 + 0.6); P.set(pie.x, 0, pie.z);
      mover(0, -1, 400); // sube y sigue derecho mucho más allá del último peldaño
      const arriba = { y: +P.y.toFixed(2), lz: +worldToLocal(m, P.x, P.z).lz.toFixed(2) };
      mover(1, 0, 120);  // gira hacia la plataforma
      const enPlataforma = { y: +P.y.toFixed(2), lx: +worldToLocal(m, P.x, P.z).lx.toFixed(2) };
      mover(-1, 0, 120); mover(0, 1, 400); // vuelve a la escalera y baja
      const abajo = +P.y.toFixed(2);
      // Atrapado dentro del tope de la escalera a nivel del piso: puede salir
      const tope = localToWorld(m, xm, z.z0 - 0.05); P.set(tope.x, 0, tope.z);
      const antes = { x: P.x, z: P.z }; mover(0, -1, 40);
      const salio = Math.hypot(P.x - antes.x, P.z - antes.z) > 0.5;
      S3D.colliders = cs;
      return { arriba, enPlataforma, abajo, salio, zLast: +z.z0.toFixed(2) };
    }, rot);
    log(`giro ${rot}°: ` + JSON.stringify(r));
    check(r.arriba.y >= 3.3 && r.arriba.lz >= r.zLast - 0.05, `giro ${rot}°: al seguir derecho se queda arriba de la escalera y no cae`);
    check(r.enPlataforma.y >= 3.3 && r.enPlataforma.lx > -1, `giro ${rot}°: girando entra a la plataforma del mezanine`);
    check(r.abajo === 0, `giro ${rot}°: baja por la escalera hasta el piso`);
    check(r.salio, `giro ${rot}°: si queda metido en el tope de la escalera puede salir caminando`);
  }
};
