// Interventoría: el instructor deja un hallazgo en 3D, el grupo lo corrige y el instructor lo cierra
module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log, errs }) => {
  const cambiaClave = async (p, docN, nueva) => { if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', docN); await p.fill('#cp-new', nueva); await p.fill('#cp-new2', nueva); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); } };
  let p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.switchNav('apprentices')); await p.waitForTimeout(800);
  for (const id of ['apr_a', 'apr_b']) { await p.selectOption(`select[data-grupo-de="${id}"]`, '1'); await p.waitForTimeout(1200); }

  log('Instructor inspecciona la bodega del grupo y registra un hallazgo');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  check(await visible(p, 'insp-intv'), 'el panel de inspección tiene la sección de interventoría');
  await p.click('#btn-intv-add');
  const box = await p.locator('#viewport-canvas').boundingBox();
  await p.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.55); await p.waitForTimeout(500);
  check(await visible(p, 'modal-hallazgo'), 'el clic en la bodega abre el formulario del hallazgo');
  log('ubicación: ' + await p.textContent('#hz-where'));
  await p.selectOption('#hz-tipo', 'ubicacion'); await p.selectOption('#hz-grav', 'critica');
  await p.fill('#hz-texto', 'La estiba de químicos está junto a alimentos. Reubíquenla en su zona.');
  await shot(p, 'i1-formulario.png', 200);
  await p.click('#btn-hz-save');
  await p.waitForFunction(() => document.getElementById('modal-hallazgo').classList.contains('hidden') && S3D.intvGroup.children.length === 1, null, { timeout: 30000 }).catch(() => {});
  const st1 = await p.evaluate(() => ({ n: DB.hallazgos.length, h: DB.hallazgos[0], pins: S3D.intvGroup.children.length }));
  check(st1.n === 1 && st1.h.whId === 'g_fic_a_1' && st1.h.estado === 'abierto' && st1.h.num === 1, 'se guarda el hallazgo H1 en la bodega del grupo ' + JSON.stringify(st1.h));
  check(st1.pins === 1, 'aparece un pin en la bodega 3D');
  check(/H1/.test(await p.textContent('#insp-intv-list')), 'el panel lista el hallazgo H1');
  await shot(p, 'i2-inspeccion-pin.png', 400);
  await p.close();

  log('Aprendiz B (mismo grupo) ve y corrige el hallazgo');
  p = await page();
  await aprLogin(p, '1087654321', '1087654321'); await cambiaClave(p, '1087654321', 'Bodega2026y');
  await p.waitForTimeout(2500);
  check(await visible(p, 'apr-hallazgos') && /H1/.test(await p.textContent('#apr-hallazgos')), 'el portal del integrante muestra el hallazgo');
  await shot(p, 'i3-portal-hallazgo.png', 300);
  await p.click('[data-hz-ver]'); await p.waitForTimeout(2500);
  check(await p.evaluate(() => Session.studioMode === 'architect' && S3D.intvGroup.children.length === 1), 'Ver en la bodega abre el diseñador con el pin');
  await shot(p, 'i4-arquitecto-pin.png', 600);
  await p.evaluate(() => showView('view-apprentice')); await p.evaluate(() => renderApprenticePortal()); await p.waitForTimeout(500);
  await p.fill('[data-hz-resp]', 'Movimos la estiba al rack de químicos y actualizamos el kárdex.');
  await p.click('[data-hz-corr]'); await p.waitForTimeout(2000);
  const st2 = await p.evaluate(() => DB.hallazgos[0]);
  check(st2.estado === 'corregido' && /rack de químicos/.test(st2.respuesta) && st2.respPor, 'el integrante marca el hallazgo corregido con su respuesta');
  const hack = await p.evaluate(async () => { try { await FB.updateDoc(docRef('lms_hallazgos', DB.hallazgos[0].id), { estado: 'cerrado' }); return 'permitido'; } catch (e) { return e.code; } });
  check(hack === 'permission-denied', 'el aprendiz no puede cerrar el hallazgo él mismo (' + hack + ')');
  await p.close();

  log('Instructor verifica y cierra');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  check(/rack de químicos/.test(await p.textContent('#insp-intv-list')), 'el instructor ve la respuesta del grupo');
  await p.click('[data-hz-cerrar]'); await p.waitForTimeout(1500);
  const st3 = await p.evaluate(() => ({ e: DB.hallazgos[0].estado, color: S3D.intvGroup.children[0].children[0].material.color.getHexString() }));
  check(st3.e === 'cerrado' && st3.color === '22c55e', 'el hallazgo queda cerrado y el pin en verde ' + JSON.stringify(st3));
  await shot(p, 'i5-cerrado.png', 300);

  log('El modo «registrar hallazgo» no pasa al aprendiz que entra después en el mismo navegador');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.evaluate(() => window.CEDI.inspectWarehouse('apr_a')); await p.waitForTimeout(2500);
  await p.evaluate(() => document.getElementById('btn-intv-add').click()); await p.waitForTimeout(300);
  check(await p.evaluate(() => INTV.placing), 'el instructor deja prendido el modo de ubicar hallazgo');
  await p.evaluate(() => document.getElementById('btn-3d-back').click()); await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('btn-topbar-logout').click()); await p.waitForTimeout(1500);
  await aprLogin(p, '1012345678', '1012345678');
  await p.click('#btn-apr-open-architect'); await p.waitForTimeout(3000);
  const bx = await p.locator('#viewport-canvas').boundingBox();
  await p.mouse.click(bx.x + bx.width * 0.5, bx.y + bx.height * 0.6); await p.waitForTimeout(600);
  check(!(await visible(p, 'modal-hallazgo')) && !(await p.evaluate(() => INTV.placing)), 'al aprendiz no le aparece el formulario de hallazgo al hacer clic');
  await p.close();
  check(!errs.length, 'sin errores de consola: ' + errs.slice(0, 3).join(' | '));
};
