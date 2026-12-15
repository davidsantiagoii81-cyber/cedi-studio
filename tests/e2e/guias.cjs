module.exports = async ({ page, shot, instLogin, aprLogin, visible, check, log }) => {
  const toast = p => p.evaluate(() => document.getElementById('toast-container').textContent);
  log('1) Instructor habilita guías en la ficha');
  let p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.click('[data-act="openGuiasFicha"][data-a1="fic_a"]'); await p.waitForTimeout(500);
  check(await visible(p, 'modal-guias-ficha'), 'abre el modal de guías de la ficha');
  check(await p.locator('#guias-ficha-list input').count() === 11, 'lista las 11 guías (00 a 10)');
  for (const g of ['g00', 'g03', 'g04', 'g10']) await p.check(`#guias-ficha-list input[value=${g}]`);
  await shot(p, '50-instructor-habilita-guias.png', 300);
  await p.click('#form-guias-ficha button[type=submit]'); await p.waitForTimeout(2500);
  check(/4 habilitada/.test(await toast(p)) && /Zonas actualizadas en 2 bodega/.test(await toast(p)), 'guarda 4 guías y activa el Cuarto Frío en las 2 bodegas');
  check(await p.evaluate(() => JSON.stringify(DB.fichas.find(f => f.id === 'fic_a').guias)) === '["g00","g03","g04","g10"]', 'la ficha guarda las guías habilitadas');
  await p.close();

  log('2) Aprendiz trabaja los módulos');
  p = await page();
  await aprLogin(p, '1012345678', '1012345678');
  if (await visible(p, 'modal-change-pass')) { await p.fill('#cp-current', '1012345678'); await p.fill('#cp-new', 'Bodega2026z'); await p.fill('#cp-new2', 'Bodega2026z'); await p.click('#form-change-pass button[type=submit]'); await p.waitForTimeout(2500); }
  await p.waitForTimeout(1000);
  check(await p.locator('#apr-guias-grid button[data-act=openGuia]').count() === 4, 've 4 guías habilitadas');
  check(await p.locator('#apr-guias-grid >> text=Bloqueada').count() === 7, 'y 7 bloqueadas');
  await p.locator('#apr-guias-grid').scrollIntoViewIfNeeded();
  await shot(p, '51-aprendiz-mis-guias.png', 400);
  await p.evaluate(() => window.CEDI.openGuia('g05')); await p.waitForTimeout(300);
  check(!(await visible(p, 'modal-guia')) && /aún no habilita/.test(await toast(p)), 'una guía bloqueada no se abre');

  await p.click('[data-act=openGuia][data-a1=g04]'); await p.waitForTimeout(400);
  check(await visible(p, 'modal-guia'), 'abre el módulo de la guía 04');
  await shot(p, '52-modulo-temas.png', 300);
  await p.click('#guia-tabs [data-tab=conceptos]'); await p.locator('#guia-body [data-flip]').first().click();
  await shot(p, '53-modulo-conceptos.png', 300);
  await p.click('#guia-tabs [data-tab=practica]'); await p.waitForTimeout(300);
  const resp = await p.evaluate(() => GuiaUI.practica.caso.preguntas.map(q => q[1]));
  // primer intento con un error: retroalimentación, sin nota
  for (let i = 0; i < 3; i++) await p.fill(`#guia-body input[data-num="${i}"]`, String(i === 2 ? resp[i] + 1 : resp[i]));
  await p.click('#btn-practica-revisar'); await p.waitForTimeout(1500);
  { const t = await p.textContent('#practica-result'); check(/2 de 3 correctas/.test(t) && /Revisa lo marcado/.test(t) && !/Nota/.test(t), 'práctica con un error: 2 de 3 y retroalimentación, sin nota'); }
  await shot(p, '54-practica-cubicaje.png', 300);
  await p.click('#btn-practica-nueva'); await p.waitForTimeout(200);
  const resp2 = await p.evaluate(() => GuiaUI.practica.caso.preguntas.map(q => q[1]));
  for (let i = 0; i < 3; i++) await p.fill(`#guia-body input[data-num="${i}"]`, String(resp2[i]));
  await p.click('#btn-practica-revisar'); await p.waitForTimeout(1500);
  check(/Todo correcto/.test(await p.textContent('#practica-result')) && /registrado/.test(await p.textContent('#practica-result')), 'segundo intento correcto queda registrado como trabajado');

  await p.click('#guia-tabs [data-tab=evaluacion]'); await p.waitForTimeout(300);
  const correct = await p.evaluate(() => GuiaUI.quiz.map(qi => [qi, GuiaUI.g.quiz[qi][2]]));
  for (const [qi, k] of correct) await p.check(`input[name=q${qi}][value="${k}"]`);
  await p.click('#btn-quiz-enviar'); await p.waitForTimeout(1500);
  check(/Todo correcto/.test(await p.textContent('#quiz-result')), 'repaso respondido sin errores');
  check(/Repaso/.test(await p.textContent('#guia-tabs')) && !/Evaluación/.test(await p.textContent('#guia-tabs')), 'la pestaña se llama Repaso');
  await shot(p, '55-evaluacion.png', 300);
  await p.click('[data-act=closeGuia]');

  await p.click('[data-act=openGuia][data-a1=g00]'); await p.click('#guia-tabs [data-tab=practica]'); await p.waitForTimeout(300);
  await p.check('input[name=dec0][value="1"]'); await p.check('input[name=dec1][value="1"]'); await p.check('input[name=dec2][value="1"]'); await p.check('input[name=dec3][value="0"]');
  check(/\$770\.000/.test(await p.textContent('#costos-total')), 'el semáforo de costos suma en vivo ($770.000)');
  await p.click('#btn-practica-revisar'); await p.waitForTimeout(1500);
  check(/Todo correcto/.test(await p.textContent('#practica-result')), 'decisión dentro del presupuesto y segura');
  await shot(p, '56-practica-costos.png', 300);
  await p.click('[data-act=closeGuia]');

  await p.click('[data-act=openGuia][data-a1=g10]'); await p.click('#guia-tabs [data-tab=practica]'); await p.waitForTimeout(300);
  const kv = await p.evaluate(() => GuiaUI.practica.problemas.map(q => Math.round(q.valor * 10) / 10));
  // Se escribe con el teclado (como el aprendiz), no con fill, para detectar si algo bloquea las teclas
  for (let i = 0; i < kv.length; i++) { await p.click(`#guia-body input[data-num="${i}"]`); await p.keyboard.type(String(kv[i]).replace('.', ',') + (i === 0 ? ' %' : ''), { delay: 30 }); }
  const escritos = await p.evaluate(() => [...document.querySelectorAll('#guia-body input[data-num]')].map(i => [i.value, numeroEscrito(i.value)]));
  check(escritos.every((v, i) => v[1] === kv[i]), 'en la guía 10 se escribe con coma decimal (y %) en todas las casillas: ' + JSON.stringify(escritos));
  await p.click('#btn-practica-revisar'); await p.waitForTimeout(1500);
  check(/Todo correcto/.test(await p.textContent('#practica-result')), 'cálculo de KPI redondeado a un decimal es aceptado');
  await shot(p, '57-practica-kpi.png', 300);
  await p.click('[data-act=closeGuia]'); await p.waitForTimeout(600);
  check(/Trabajada/.test(await p.textContent('#apr-guias-grid')) && !/Nota/.test(await p.textContent('#apr-guias-grid')), 'la guía 04 aparece trabajada en la tarjeta, sin nota');
  const pr = await p.evaluate(() => DB.progress[0].guias.g04);
  check(pr.practica === true && pr.repaso === true && !('quiz' in pr), 'el avance se guarda como hecho, sin número: ' + JSON.stringify(pr));
  check(/\/ /.test(await p.textContent('#apr-card-avg')), 'tarjeta MIS GUÍAS: ' + await p.textContent('#apr-card-avg'));
  // ataque: registrar avance de una guía no habilitada
  await p.evaluate(() => saveDocCloud('lms_progress', 'apr_a', { id: 'apr_a', ownerId: 'apr_a', instructorId: 'inst_a', fichaId: 'fic_a', guias: { g05: { repaso: true } } }));
  await p.waitForTimeout(1500);
  check(/rechazó/.test(await toast(p)), 'el servidor rechaza avance de guías no habilitadas');
  await p.close();

  log('3) Instructor ve el avance');
  p = await page();
  await instLogin(p, 'profe@colegio.co', 'profe2026');
  await p.click('[data-act="openGuiasFicha"][data-a1="fic_a"]'); await p.waitForTimeout(800);
  const tabla = await p.textContent('#guias-ficha-progress');
  check(/Luis Aprendiz/.test(tabla) && /✔/.test(tabla) && !/5\.0/.test(tabla), 'la tabla muestra ✔ en la guía 04 de Luis, sin notas');
  await shot(p, '58-instructor-avance-guias.png', 300);
  await p.close();
};
