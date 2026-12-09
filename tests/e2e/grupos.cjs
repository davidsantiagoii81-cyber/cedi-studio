// Bodega por grupo: el instructor asigna el grupo y dos aprendices comparten la bodega
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log }) => {
  const cambiaClave = async (p, docN, nueva) => { if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', docN); await p.fill('#cp-new', nueva); await p.fill('#cp-new2', nueva); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); } };
  let p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.switchNav('apprentices')); await p.waitForTimeout(800);
  for (const id of ['apr_a', 'apr_b']) { await p.selectOption(`select[data-grupo-de="${id}"]`, '1'); await p.waitForTimeout(1200); }
  check(await p.evaluate(() => ['apr_a', 'apr_b'].every(id => DB.users.find(u => u.id === id).grupo === 1)), 'el instructor asigna a los dos aprendices al Grupo 1');
  check(/2 integrante/.test(await p.textContent('#table-apprentices-body')), 'la tabla muestra 2 integrantes en el grupo');
  await shot(p, 'g1-instructor-grupos.png', 400);
  await p.evaluate(() => window.CEDI.switchNav('groups')); await p.waitForTimeout(600);
  check(/G1 · 2/.test(await p.textContent('#groups-container')), 'la ficha resume los grupos de trabajo');
  await p.close();

  log('Aprendiz A cambia la empresa de la bodega del grupo');
  p = await page();
  await aprLogin(p, '1012345678', '1012345678'); await cambiaClave(p, '1012345678', 'Bodega2026z');
  await p.waitForTimeout(1500);
  check(/Grupo 1/.test(await p.textContent('#apr-header-meta')) && /bodega del Grupo 1/.test(await p.textContent('#apr-group-notice')), 'el aprendiz A ve que trabaja en la bodega del Grupo 1');
  const ok = await p.evaluate(async () => { const wh = ensureWarehouse(Session.currentUser.id); wh.company.name = 'Logística Grupo Uno S.A.S.'; return [wh.id, await saveDocCloud('lms_warehouses', wh.id, wh)]; });
  check(ok[0] === 'g_fic_a_1' && ok[1], 'guarda en la bodega compartida g_fic_a_1 ' + JSON.stringify(ok));
  await p.close();

  log('Aprendiz B ve el cambio');
  p = await page();
  await aprLogin(p, '1087654321', '1087654321'); await cambiaClave(p, '1087654321', 'Bodega2026y');
  await p.waitForTimeout(2000);
  const b = await p.evaluate(() => ({ id: ensureWarehouse(Session.currentUser.id).id, n: ensureWarehouse(Session.currentUser.id).company.name, last: ensureWarehouse(Session.currentUser.id).lastBy }));
  check(b.id === 'g_fic_a_1' && b.n === 'Logística Grupo Uno S.A.S.', 'el aprendiz B ve la empresa que puso A ' + JSON.stringify(b));
  check(/Último cambio: Luis Aprendiz/.test(await p.textContent('#apr-group-notice')), 'el portal dice quién hizo el último cambio');
  await shot(p, 'g2-portal-grupo.png', 400);
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  check(/Grupo 1/.test(await p.textContent('#studio-owner-label')), 'el diseñador 3D indica la bodega del Grupo 1');
  await shot(p, 'g3-arquitecto-grupo.png', 800);
};
