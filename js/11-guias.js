'use strict';
// =========================================================================
// MÓDULOS DE GUÍAS — lógica (aprendiz e instructor)
//   ficha.guias        = ['g00', 'g03', ...]   guías habilitadas por el instructor
//   lms_progress/{id}  = { guias: { g03: { practica: true, repaso: true, intentos, at } } }  avance del aprendiz
//   Sin notas: solo se registra qué partes trabajó (las versiones anteriores guardaban un número, que cuenta como hecha)
// =========================================================================
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const fmtCOP = n => '$' + Math.round(n).toLocaleString('es-CO');
const fmtN = (n, d = 1) => Number(n).toLocaleString('es-CO', { maximumFractionDigits: d });

function fichaGuias(f) { return Array.isArray(f && f.guias) ? f.guias.filter(id => GUIA_IDS.includes(id)) : []; }
function progresoDe(studentId) { const p = DB.progress.find(x => x.id === studentId); return (p && p.guias) || {}; }
const hizoPractica = r => !!r && (r.practica === true || typeof r.practica === 'number');
const hizoRepaso = r => !!r && (r.repaso === true || typeof r.quiz === 'number');
// 0 = sin iniciar, 1 = una parte, 2 = práctica y repaso
const partesGuia = r => (hizoPractica(r) ? 1 : 0) + (hizoRepaso(r) ? 1 : 0);
function estadoGuia(r) {
  const n = partesGuia(r);
  if (n === 2) return ['Trabajada ✓', 'bg-sky-50 text-sky-800'];
  if (n === 1) return ['En curso', 'bg-amber-100 text-amber-900'];
  return ['Sin iniciar', 'bg-slate-100 text-slate-600'];
}
// Guías trabajadas (práctica y repaso) sobre las habilitadas en su ficha
function resumenGuias(studentId, fc) {
  const on = fichaGuias(fc), prog = progresoDe(studentId);
  return { hechas: on.filter(id => partesGuia(prog[id]) === 2).length, habilitadas: on.length };
}

// ----------------------------------------------------------- APRENDIZ: tarjetas
function renderApprenticeGuias(u, fc) {
  const grid = $id('apr-guias-grid'); if (!grid) return;
  const on = fichaGuias(fc), prog = progresoDe(u.id);
  const done = on.filter(id => partesGuia(prog[id]) === 2).length;
  $id('apr-guias-summary').textContent = on.length ? `${done}/${on.length} trabajadas` : 'Ninguna habilitada';
  grid.innerHTML = GUIAS.map(g => {
    const habil = on.includes(g.id), r = prog[g.id], [est, cls] = estadoGuia(r);
    return habil
      ? `<button data-act="openGuia" data-a1="${g.id}" class="text-left bg-white border-2 border-[#b5d3f3] hover:border-[#1565c0] hover:shadow-md rounded-xl p-3 transition space-y-1.5">
          <div class="flex items-center justify-between"><span class="text-2xl">${g.icon}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${cls}">${est}</span></div>
          <div class="text-[10px] font-mono font-bold text-[#1565c0]">GUÍA ${g.num}</div>
          <div class="text-xs font-extrabold text-slate-900 leading-tight">${esc(g.titulo)}</div>
          <div class="text-[11px] font-mono text-slate-600">${r ? `${hizoPractica(r) ? '✔' : '○'} Práctica · ${hizoRepaso(r) ? '✔' : '○'} Repaso` : 'Abrir módulo →'}</div>
        </button>`
      : `<div class="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3 space-y-1.5 opacity-70" title="Tu instructor la habilita cuando llegue el momento">
          <div class="flex items-center justify-between"><span class="text-2xl grayscale">${g.icon}</span><span class="text-[10px] font-bold text-slate-500">🔒 Bloqueada</span></div>
          <div class="text-[10px] font-mono font-bold text-slate-400">GUÍA ${g.num}</div>
          <div class="text-xs font-bold text-slate-500 leading-tight">${esc(g.titulo)}</div>
        </div>`;
  }).join('');
}

// ----------------------------------------------------------- APRENDIZ: módulo
const GuiaUI = { g: null, tab: 'temas', practica: null, quiz: null };
function openGuia(id) {
  const u = Session.currentUser, fc = DB.fichas.find(f => f.id === u.fichaId);
  const g = GUIAS.find(x => x.id === id);
  if (!g || !fichaGuias(fc).includes(id)) { showToast('Tu instructor aún no habilita esta guía.', 'warn'); return; }
  GuiaUI.g = g; GuiaUI.practica = null; GuiaUI.quiz = null;
  $id('guia-title').textContent = `${g.icon} Guía ${g.num} · ${g.titulo}`;
  $id('guia-fase').textContent = g.fase;
  $id('modal-guia').classList.remove('hidden');
  guiaTab('temas');
}
function guiaTab(tab) {
  GuiaUI.tab = tab;
  document.querySelectorAll('#guia-tabs [data-tab]').forEach(b => {
    b.className = 'py-2 rounded-lg ' + (b.dataset.tab === tab ? 'bg-[#1565c0] text-white' : 'text-slate-600 hover:bg-white');
  });
  const g = GuiaUI.g, body = $id('guia-body'), r = progresoDe(Session.currentUser.id)[g.id] || {};
  if (tab === 'temas') {
    const fr = typeof GUIA_FRAME !== 'undefined' ? GUIA_FRAME[g.id] : null;
    body.innerHTML = `
      ${fr != null ? `<img src="assets/secuencia-cedi/f${String(fr).padStart(3, '0')}.webp" alt="" class="w-full aspect-video object-cover rounded-xl border bg-slate-200">` : ''}
      <p class="text-sm text-slate-700 leading-relaxed">${esc(g.resumen)}</p>
      <h4 class="font-extrabold text-[#0b3c6e] text-sm">Temas de la guía</h4>
      <ol class="space-y-1.5">${g.temas.map((t, i) => `<li class="flex gap-2 text-xs"><span class="w-5 h-5 shrink-0 rounded-full bg-sky-50 text-sky-800 font-bold flex items-center justify-center text-[10px]">${i + 1}</span><span class="text-slate-700">${esc(t)}</span></li>`).join('')}</ol>
      <div class="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">🏭 <strong>En tu CEDI:</strong> ${esc(g.cedi)}</div>
      ${g.id === 'g10' ? kpiPropios() : ''}
      <div class="grid grid-cols-2 gap-2 text-xs">
        <div class="p-3 rounded-xl border bg-slate-50"><div class="text-slate-500">Práctica</div><div class="font-extrabold text-sm">${hizoPractica(r) ? '✔ Hecha' : 'Pendiente'}</div></div>
        <div class="p-3 rounded-xl border bg-slate-50"><div class="text-slate-500">Repaso</div><div class="font-extrabold text-sm">${hizoRepaso(r) ? '✔ Hecho' : 'Pendiente'}</div></div>
      </div>`;
  } else if (tab === 'conceptos') {
    body.innerHTML = `<p class="text-xs text-slate-500">Toca una tarjeta para ver la definición.</p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${g.conceptos.map(([t, d]) => `
        <button type="button" data-flip class="text-left p-3 rounded-xl border-2 border-[#b5d3f3] bg-[#f1f6fd] hover:bg-white min-h-[84px]">
          <div class="font-extrabold text-sm text-[#0b3c6e]">${esc(t)}</div>
          <div class="hidden text-xs text-slate-700 mt-1">${esc(d)}</div>
        </button>`).join('')}</div>`;
    body.querySelectorAll('[data-flip]').forEach(b => b.onclick = () => b.lastElementChild.classList.toggle('hidden'));
  } else if (tab === 'practica') {
    renderPractica(body);
  } else {
    renderQuiz(body);
  }
}

// Indicadores con sus propias órdenes cerradas (las del historial cargado)
function kpiPropios() {
  const u = Session.currentUser;
  if (typeof OrderHist !== 'undefined' && !OrderHist.loaded) loadOrderHistory().then(() => { if (GuiaUI.g && GuiaUI.g.id === 'g10' && GuiaUI.tab === 'temas') guiaTab('temas'); });
  const ords = DB.orders.filter(o => o.studentId === u.id && o.status !== 'pendiente');
  if (!ords.length) return '<div class="p-3 rounded-xl border bg-slate-50 text-xs text-slate-500">Aún no tienes órdenes terminadas para calcular tus indicadores.</div>';
  const ok = ords.filter(o => o.status === 'completada');
  const perfectas = ok.filter(o => /Sin errores de escaneo/.test(o.feedback || '') && /Vehículo adecuado/.test(o.feedback || '') && !/No reportó/.test(o.feedback || '')).length;
  const conVeh = ords.filter(o => o.vehicle).length;
  const tile = (k, v, s) => `<div class="p-3 rounded-xl border bg-white"><div class="text-[10px] uppercase font-bold text-slate-500">${k}</div><div class="font-mono font-extrabold text-lg text-slate-900">${v}</div><div class="text-[10px] text-slate-500">${s}</div></div>`;
  return `<div class="grid grid-cols-3 gap-2">
    ${tile('Entregas a tiempo', fmtN(ok.length / ords.length * 100) + ' %', `${ok.length} de ${ords.length} órdenes`)}
    ${tile('Pedidos perfectos', fmtN(perfectas / ords.length * 100) + ' %', 'a tiempo, sin errores')}
    ${tile('Vehículo elegido', fmtN(conVeh / ords.length * 100) + ' %', 'de las órdenes')}
  </div><p class="text-[10px] text-slate-400">Calculado con tus últimas ${ords.length} órdenes cerradas.</p>`;
}

// ----------------------------------------------------------- prácticas
function renderPractica(body) {
  const p = GuiaUI.g.practica;
  if (!GuiaUI.practica) GuiaUI.practica = crearPractica(p);
  const st = GuiaUI.practica;
  let html = `<h4 class="font-extrabold text-[#0b3c6e] text-sm">🛠️ ${esc(p.titulo)}</h4>`;
  if (p.tipo === 'clasificar') {
    html += `<p class="text-xs text-slate-600">${esc(p.enunciado)}</p><div class="space-y-2">${st.items.map((it, i) => `
      <div class="p-2.5 rounded-xl border bg-white flex flex-col sm:flex-row sm:items-center gap-2" data-row="${i}">
        <span class="flex-1 text-xs text-slate-800">${esc(it[0])}</span>
        <select data-ans="${i}" class="text-xs border rounded-lg px-2 py-1.5 bg-slate-50 sm:w-56"><option value="">— Elige —</option>${p.categorias.map((c, k) => `<option value="${k}">${esc(c)}</option>`).join('')}</select>
      </div>`).join('')}</div>`;
  } else if (p.tipo === 'costos') {
    html += `<p class="text-xs text-slate-600">${esc(p.enunciado)}</p>${p.decisiones.map((d, i) => `
      <fieldset class="p-3 rounded-xl border bg-white"><legend class="px-1 text-xs font-extrabold text-slate-800">${i + 1}. ${esc(d.nombre)}</legend>
        ${d.opciones.map((o, k) => `<label class="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer"><span><input type="radio" name="dec${i}" value="${k}" class="mr-2 accent-[#1565c0]">${esc(o[0])}</span><span class="font-mono text-slate-600">${fmtCOP(o[1])}</span></label>`).join('')}
      </fieldset>`).join('')}
      <div class="p-3 rounded-xl bg-slate-900 text-white text-xs flex justify-between font-mono"><span>Total</span><span id="costos-total">$0 / ${fmtCOP(p.presupuesto)}</span></div>`;
  } else if (p.tipo === 'cubicaje') {
    const c = st.caso;
    html += `<p class="text-xs text-slate-700 leading-relaxed">${c.texto}</p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${c.preguntas.map((q, i) => `
        <label class="p-3 rounded-xl border bg-white text-xs space-y-1"><span class="block font-bold text-slate-700">${esc(q[0])}</span><input type="number" min="0" step="1" data-num="${i}" class="w-full border rounded-lg px-2 py-1.5 font-mono"></label>`).join('')}</div>
      <p class="text-[11px] text-slate-500">Pista: prueba las dos orientaciones de la caja en la base y quédate con la que deja más cajas.</p>`;
  } else if (p.tipo === 'calculo') {
    html += `<p class="text-xs text-slate-600">Calcula cada indicador. Redondea a un decimal; se acepta una diferencia pequeña.</p>
      <div class="space-y-2">${st.problemas.map((q, i) => `
        <label class="block p-3 rounded-xl border bg-white text-xs space-y-1.5"><span class="block text-slate-800">${q.texto}</span>
          <span class="flex items-center gap-2"><input type="text" inputmode="decimal" autocomplete="off" placeholder="Ej: 87,5" data-num="${i}" class="w-40 border rounded-lg px-2 py-1.5 font-mono"><span class="text-slate-500">${esc(q.unidad)}</span></span></label>`).join('')}</div>`;
  }
  html += `<div id="practica-result"></div>
    <div class="flex justify-between gap-2 pt-1"><button type="button" id="btn-practica-nueva" class="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold">🔄 Otro intento</button>
    <button type="button" id="btn-practica-revisar" class="px-4 py-2 rounded-xl bg-[#1565c0] hover:bg-[#0d47a1] text-white text-xs font-extrabold">Revisar respuestas</button></div>`;
  body.innerHTML = html;
  if (p.tipo === 'costos') body.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => { $id('costos-total').textContent = `${fmtCOP(totalCostos(p, body).total)} / ${fmtCOP(p.presupuesto)}`; });
  $id('btn-practica-nueva').onclick = () => { GuiaUI.practica = null; renderPractica(body); };
  $id('btn-practica-revisar').onclick = () => revisarPractica(body);
}

function crearPractica(p) {
  if (p.tipo === 'clasificar') return { items: shuffle(p.items) };
  if (p.tipo === 'cubicaje') return { caso: p.contenedor === 'furgon' ? casoFurgon() : casoPallet() };
  if (p.tipo === 'calculo') return { problemas: p.set === 'kpi' ? problemasKPI() : problemasPicking() };
  return {};
}
// Cajas por capa: mejor de las dos orientaciones sobre la base
function porCapa(L, W, a, b) { return Math.max(Math.floor(L / a) * Math.floor(W / b), Math.floor(L / b) * Math.floor(W / a)); }
function casoPallet() {
  const pal = pick([['americano', 120, 100], ['europeo (europalet)', 120, 80]]);
  const [a, b, h] = pick([[40, 30, 25], [50, 40, 30], [60, 40, 20], [30, 20, 15], [40, 25, 30], [45, 30, 25]]);
  const hMax = pick([140, 150, 160]), hPal = 15, kg = rint(6, 18);
  const capa = porCapa(pal[1], pal[2], a, b), tend = Math.floor((hMax - hPal) / h), total = capa * tend;
  return {
    texto: `Vas a paletizar cajas de <strong>${a} × ${b} × ${h} cm</strong> (${kg} kg cada una) sobre un pallet <strong>${pal[0]} de ${pal[1]} × ${pal[2]} cm</strong>, que mide ${hPal} cm de alto. La unidad de carga completa (pallet + cajas) no puede superar <strong>${hMax} cm</strong> de altura. Las cajas no pueden sobresalir del pallet.`,
    preguntas: [['Cajas por tendido', capa], ['Número de tendidos', tend], ['Total de cajas en el pallet', total]],
    solucion: `Tendido: máx(⌊${pal[1]}/${a}⌋×⌊${pal[2]}/${b}⌋, ⌊${pal[1]}/${b}⌋×⌊${pal[2]}/${a}⌋) = ${capa}. Tendidos: ⌊(${hMax} − ${hPal}) / ${h}⌋ = ${tend}. Total: ${capa} × ${tend} = ${total} cajas (${fmtN(total * kg, 0)} kg de mercancía).`
  };
}
function casoFurgon() {
  const veh = pick([['furgón sencillo', 600, 240, 240], ['furgón turbo', 450, 210, 210], ['contenedor de 20 pies', 590, 235, 239]]);
  const [a, b, h] = pick([[60, 40, 40], [80, 60, 50], [50, 50, 50], [100, 60, 40], [70, 50, 45]]);
  const piso = porCapa(veh[1], veh[2], a, b), pisos = Math.floor(veh[3] / h), total = piso * pisos;
  return {
    texto: `Debes cargar cajas de <strong>${a} × ${b} × ${h} cm</strong> como carga suelta en un <strong>${veh[0]}</strong> con medidas interiores de <strong>${veh[1]} × ${veh[2]} × ${veh[3]} cm</strong> (largo × ancho × alto). Las cajas van siempre con la misma cara hacia arriba.`,
    preguntas: [['Cajas por piso', piso], ['Número de pisos (alto)', pisos], ['Total de cajas', total]],
    solucion: `Piso: máx(⌊${veh[1]}/${a}⌋×⌊${veh[2]}/${b}⌋, ⌊${veh[1]}/${b}⌋×⌊${veh[2]}/${a}⌋) = ${piso}. Pisos: ⌊${veh[3]} / ${h}⌋ = ${pisos}. Total: ${piso} × ${pisos} = ${total} cajas. Ocupación del volumen: ${fmtN(total * a * b * h / (veh[1] * veh[2] * veh[3]) * 100)} %.`
  };
}
function problemasPicking() {
  const lt = rint(150, 400), err = rint(3, 25), horas = rint(4, 8), ped = rint(40, 120), malos = rint(2, 12);
  return [
    { texto: `En el turno se alistaron <strong>${lt}</strong> líneas y el verificador encontró <strong>${err}</strong> con error. ¿Cuál es la exactitud del picking?`, unidad: '%', valor: (lt - err) / lt * 100, formula: `(${lt} − ${err}) ÷ ${lt} × 100` },
    { texto: `Un auxiliar alistó <strong>${lt}</strong> líneas en <strong>${horas}</strong> horas. ¿Cuál es su productividad?`, unidad: 'líneas / hora', valor: lt / horas, formula: `${lt} ÷ ${horas}` },
    { texto: `De <strong>${ped}</strong> pedidos despachados, <strong>${malos}</strong> tuvieron algún error de alistamiento. ¿Qué porcentaje de pedidos salió perfecto?`, unidad: '%', valor: (ped - malos) / ped * 100, formula: `(${ped} − ${malos}) ÷ ${ped} × 100` }
  ];
}
function problemasKPI() {
  const ped = rint(60, 200), tarde = rint(3, 30), cv = rint(80, 400) * 1e6, ii = rint(20, 90) * 1e6, fi = rint(20, 90) * 1e6, pos = pick([400, 500, 600, 800]), occ = rint(Math.round(pos * 0.6), pos), sis = rint(800, 3000), dif = rint(5, 120);
  return [
    { texto: `El CEDI entregó <strong>${ped}</strong> pedidos en el mes; <strong>${tarde}</strong> llegaron tarde. ¿Cuál es el indicador de entregas a tiempo?`, unidad: '%', valor: (ped - tarde) / ped * 100, formula: `(${ped} − ${tarde}) ÷ ${ped} × 100` },
    { texto: `El costo de la mercancía vendida fue <strong>${fmtCOP(cv)}</strong>. El inventario inicial era <strong>${fmtCOP(ii)}</strong> y el final <strong>${fmtCOP(fi)}</strong>. ¿Cuántas veces rotó el inventario?`, unidad: 'veces', valor: cv / ((ii + fi) / 2), formula: `${fmtCOP(cv)} ÷ ((${fmtCOP(ii)} + ${fmtCOP(fi)}) ÷ 2)` },
    { texto: `La bodega tiene <strong>${pos}</strong> posiciones de estantería y hay <strong>${occ}</strong> ocupadas. ¿Cuál es la utilización del espacio?`, unidad: '%', valor: occ / pos * 100, formula: `${occ} ÷ ${pos} × 100` },
    { texto: `El sistema registra <strong>${sis}</strong> unidades; en el conteo físico <strong>${dif}</strong> unidades no coincidieron. ¿Cuál es la exactitud del inventario?`, unidad: '%', valor: (sis - dif) / sis * 100, formula: `(${sis} − ${dif}) ÷ ${sis} × 100` }
  ];
}
function totalCostos(p, body) {
  let total = 0, completas = true; const riesgos = new Set();
  p.decisiones.forEach((d, i) => {
    const sel = body.querySelector(`input[name=dec${i}]:checked`);
    if (!sel) { completas = false; return; }
    const o = d.opciones[Number(sel.value)]; total += o[1]; if (o[2]) riesgos.add(o[2]);
  });
  return { total, completas, riesgos: [...riesgos] };
}

// Acepta lo que escribe el aprendiz con teclado en español: «87,5», «87.5», «87,5 %», «1.234,5»
function numeroEscrito(txt) {
  let t = String(txt || '').replace(/[%\s$]/g, '').replace(/veces|líneas\/hora/gi, '');
  if (t === '') return NaN;
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else t = t.replace(',', '.');
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
}

async function revisarPractica(body) {
  const p = GuiaUI.g.practica, st = GuiaUI.practica, res = $id('practica-result');
  let detalle = '', ok = true;
  if (p.tipo === 'clasificar') {
    const sels = [...body.querySelectorAll('select[data-ans]')];
    if (sels.some(s => s.value === '')) { showToast('Responde todos los casos antes de revisar.', 'warn'); return; }
    let bien_n = 0;
    sels.forEach((s, i) => {
      const bien = Number(s.value) === st.items[i][1]; if (bien) bien_n++;
      const row = body.querySelector(`[data-row="${i}"]`);
      row.className = row.className.replace(/bg-\S+|border-\S+-\d+/g, '') + (bien ? ' bg-[#f1f6fd] border-[#1565c0]' : ' bg-red-50 border-red-300');
      if (!bien && !row.querySelector('[data-fix]')) row.insertAdjacentHTML('beforeend', `<span data-fix class="text-[11px] font-bold text-red-700">→ ${esc(p.categorias[st.items[i][1]])}</span>`);
      s.disabled = true;
    });
    ok = bien_n === sels.length; detalle = `${bien_n} de ${sels.length} correctas.`;
  } else if (p.tipo === 'costos') {
    const t = totalCostos(p, body);
    if (!t.completas) { showToast('Elige una opción en cada decisión.', 'warn'); return; }
    const dentro = t.total <= p.presupuesto;
    ok = dentro && !t.riesgos.length;
    detalle = `Total ${fmtCOP(t.total)}: ${dentro ? 'dentro del presupuesto' : 'te pasaste del presupuesto por ' + fmtCOP(t.total - p.presupuesto)}.` +
      (t.riesgos.length ? ' ' + t.riesgos.map(r => p.riesgos[r]).join(' ') : dentro ? ' Protegiste la carga y cuidaste el dinero: esa es la decisión logística.' : '') +
      ' Recuerda: el más barato no siempre es el de menor costo total.';
    body.querySelectorAll('input[type=radio]').forEach(r => r.disabled = true);
  } else {
    const items = p.tipo === 'cubicaje' ? st.caso.preguntas.map(q => ({ valor: q[1] })) : st.problemas;
    const ins = [...body.querySelectorAll('input[data-num]')];
    if (ins.some(i => i.value === '')) { showToast('Completa todas las respuestas.', 'warn'); return; }
    if (ins.some(i => !Number.isFinite(numeroEscrito(i.value)))) { showToast('Escribe solo el número (puedes usar coma o punto para los decimales).', 'warn'); return; }
    let bien_n = 0;
    ins.forEach((inp, i) => {
      const v = numeroEscrito(inp.value), exp = items[i].valor;
      const bien = p.tipo === 'cubicaje' ? v === exp : Math.abs(v - exp) <= Math.max(0.15, Math.abs(exp) * 0.01);
      if (bien) bien_n++;
      inp.className = inp.className.replace(/ ?(border-\S+|bg-\S+)/g, '') + (bien ? ' border-[#1565c0] bg-[#f1f6fd]' : ' border-red-400 bg-red-50');
      inp.disabled = true;
      if (p.tipo === 'calculo') inp.parentElement.insertAdjacentHTML('afterend', `<span class="block text-[11px] ${bien ? 'text-sky-700' : 'text-red-700'}">${bien ? '✔' : '✘'} ${items[i].formula} = <strong>${fmtN(exp, 2)}</strong></span>`);
    });
    ok = bien_n === ins.length;
    detalle = `${bien_n} de ${ins.length} correctas.` + (p.tipo === 'cubicaje' ? ' ' + st.caso.solucion : '');
  }
  $id('btn-practica-revisar').disabled = true; $id('btn-practica-revisar').classList.add('opacity-50');
  const guardada = await guardarProgreso(GuiaUI.g.id, 'practica');
  res.innerHTML = resultadoHTML(ok, detalle, guardada);
}

// ----------------------------------------------------------- repaso
function renderQuiz(body) {
  const g = GuiaUI.g;
  if (!GuiaUI.quiz) GuiaUI.quiz = shuffle(g.quiz.map((q, i) => i));
  body.innerHTML = `<h4 class="font-extrabold text-[#0b3c6e] text-sm">📝 Repaso de la guía ${g.num}</h4>
    <p class="text-xs text-slate-500">${g.quiz.length} preguntas para repasar. No tiene nota: revisa cuáles fallaste y repítelo cuantas veces quieras.</p>
    ${GuiaUI.quiz.map((qi, n) => { const [q, ops] = g.quiz[qi]; return `
      <fieldset class="p-3 rounded-xl border bg-white space-y-1" data-q="${qi}"><legend class="px-1 text-xs font-extrabold text-slate-800">${n + 1}. ${esc(q)}</legend>
        ${ops.map((o, k) => `<label class="flex items-start gap-2 text-xs py-0.5 cursor-pointer" data-op="${k}"><input type="radio" name="q${qi}" value="${k}" class="mt-0.5 accent-[#1565c0]"><span>${esc(o)}</span></label>`).join('')}
      </fieldset>`; }).join('')}
    <div id="quiz-result"></div>
    <div class="flex justify-between gap-2"><button type="button" id="btn-quiz-nuevo" class="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold">🔄 Repetir</button>
    <button type="button" id="btn-quiz-enviar" class="px-4 py-2 rounded-xl bg-[#1565c0] hover:bg-[#0d47a1] text-white text-xs font-extrabold">Enviar respuestas</button></div>`;
  $id('btn-quiz-nuevo').onclick = () => { GuiaUI.quiz = null; renderQuiz(body); };
  $id('btn-quiz-enviar').onclick = async () => {
    const sets = [...body.querySelectorAll('fieldset[data-q]')];
    if (sets.some(f => !f.querySelector('input:checked'))) { showToast('Responde todas las preguntas.', 'warn'); return; }
    let ok = 0;
    sets.forEach(f => {
      const qi = Number(f.dataset.q), correcta = g.quiz[qi][2], sel = Number(f.querySelector('input:checked').value);
      if (sel === correcta) ok++;
      f.querySelector(`[data-op="${correcta}"]`).classList.add('font-bold', 'text-[#082c52]');
      if (sel !== correcta) f.querySelector(`[data-op="${sel}"]`).classList.add('line-through', 'text-red-700');
      f.querySelectorAll('input').forEach(i => i.disabled = true);
    });
    $id('btn-quiz-enviar').disabled = true; $id('btn-quiz-enviar').classList.add('opacity-50');
    const guardada = await guardarProgreso(g.id, 'repaso');
    $id('quiz-result').innerHTML = resultadoHTML(ok === sets.length, `${ok} de ${sets.length} respuestas correctas.${ok < sets.length ? ' Lee de nuevo los conceptos de las que fallaste.' : ''}`, guardada);
  };
}

function resultadoHTML(todoBien, detalle, guardada) {
  return `<div class="p-3 rounded-xl border-2 ${todoBien ? 'border-[#1565c0] bg-[#f1f6fd]' : 'border-amber-300 bg-amber-50'} text-xs space-y-1">
    <div class="font-extrabold text-sm ${todoBien ? 'text-sky-700' : 'text-amber-900'}">${todoBien ? '✅ ¡Todo correcto!' : '💡 Revisa lo marcado y vuelve a intentarlo'}</div>
    <div class="text-slate-700">${esc(detalle)}</div>
    <div class="text-[11px] text-slate-500">${guardada ? 'Quedó registrado que la trabajaste.' : 'No se pudo registrar en la nube.'}</div>
  </div>`;
}

// Registra que el aprendiz trabajó la parte (sin nota). Las reglas solo aceptan guías habilitadas en la ficha.
async function guardarProgreso(gid, campo) {
  const u = Session.currentUser;
  const prev = DB.progress.find(x => x.id === u.id);
  const doc = prev ? JSON.parse(JSON.stringify(prev)) : { id: u.id, ownerId: u.id, instructorId: u.instructorId, fichaId: u.fichaId, guias: {} };
  doc.instructorId = u.instructorId; doc.fichaId = u.fichaId; doc.guias = doc.guias || {};
  const r = doc.guias[gid] || { intentos: 0 };
  // Se pasa al formato sin notas: las versiones anteriores guardaban 'quiz' y 'practica' numéricos
  if (hizoRepaso(r)) r.repaso = true;
  if (hizoPractica(r)) r.practica = true;
  delete r.quiz;
  r[campo] = true;
  r.intentos = Math.min(999, (r.intentos || 0) + 1); r.at = Date.now();
  doc.guias[gid] = r;
  const ok = await saveDocCloud('lms_progress', u.id, doc);
  if (!ok) return false;
  const i = DB.progress.findIndex(x => x.id === u.id);
  if (i >= 0) DB.progress[i] = doc; else DB.progress.push(doc);
  return true;
}

// ----------------------------------------------------------- INSTRUCTOR
function openGuiasFicha(fichaId) {
  const f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
  const on = fichaGuias(f);
  const studs = DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fichaId).sort((a, b) => a.name.localeCompare(b.name));
  $id('guias-ficha-code').textContent = f.code;
  $id('form-guias-ficha').dataset.ficha = fichaId;
  $id('guias-ficha-list').innerHTML = GUIAS.map(g => `
    <label class="flex items-center gap-2 p-2 rounded-lg border bg-white cursor-pointer hover:bg-[#f1f6fd] text-xs">
      <input type="checkbox" value="${g.id}" ${on.includes(g.id) ? 'checked' : ''} class="w-4 h-4 accent-[#1565c0]">
      <span class="text-base">${g.icon}</span><span class="flex-1"><strong class="font-mono text-[#1565c0]">${g.num}</strong> ${esc(g.titulo)}${g.zona ? ` <span class="text-[10px] text-sky-700 font-bold">(+ ${esc(SPECIAL_ZONES[g.zona].label)})</span>` : ''}</span>
    </label>`).join('');
  const cols = GUIAS.filter(g => on.includes(g.id));
  $id('guias-ficha-progress').innerHTML = !studs.length ? '<p class="p-3 text-xs text-slate-400">La ficha no tiene aprendices.</p>' : !cols.length ? '<p class="p-3 text-xs text-slate-400">Habilita al menos una guía para ver el avance.</p>' : `
    <table class="w-full text-[11px]"><thead class="bg-slate-50 text-slate-600"><tr><th class="p-2 text-left">Aprendiz</th>${cols.map(g => `<th class="p-2 font-mono" title="${esc(g.titulo)}">${g.icon}${g.num}</th>`).join('')}<th class="p-2">Total</th></tr></thead>
    <tbody class="divide-y">${studs.map(st => {
      const pr = progresoDe(st.id), partes = cols.map(g => partesGuia(pr[g.id]));
      return `<tr><td class="p-2 font-bold text-slate-800 whitespace-nowrap">${esc(st.name)}</td>${partes.map((n, k) => {
        const r = pr[cols[k].id];
        return `<td class="p-2 text-center font-bold ${n === 2 ? 'text-sky-700' : n === 1 ? 'text-amber-700' : 'text-slate-300'}" title="${r ? `Práctica ${hizoPractica(r) ? 'hecha' : 'pendiente'} · Repaso ${hizoRepaso(r) ? 'hecho' : 'pendiente'} · ${r.intentos || 0} intentos` : 'Sin iniciar'}">${n === 2 ? '✔' : n === 1 ? '½' : '—'}</td>`;
      }).join('')}<td class="p-2 text-center font-mono font-extrabold">${partes.filter(n => n === 2).length}/${cols.length}</td></tr>`;
    }).join('')}</tbody></table>`;
  $id('modal-guias-ficha').classList.remove('hidden');
}

$on('form-guias-ficha', 'submit', async e => {
  e.preventDefault();
  const fichaId = e.target.dataset.ficha, f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
  const antes = fichaGuias(f);
  const nuevas = [...$id('guias-ficha-list').querySelectorAll('input:checked')].map(i => i.value);
  const ok = await saveDocCloud('lms_fichas', f.id, { ...f, guias: nuevas });
  if (!ok) return;
  f.guias = nuevas;
  // Las guías 02 y 03 traen su zona especial a la bodega 3D de cada aprendiz
  let nb = 0;
  if ($id('guias-sync-zonas').checked) {
    const cambios = GUIAS.filter(g => g.zona && antes.includes(g.id) !== nuevas.includes(g.id));
    if (cambios.length) {
      const vistas = new Set(); // varios integrantes comparten la bodega del grupo: se actualiza una vez
      for (const st of DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fichaId)) {
        const wh = ensureWarehouse(st.id); if (vistas.has(wh.id)) continue; vistas.add(wh.id); let mod = false;
        cambios.forEach(g => { const v = nuevas.includes(g.id); if (zoneUnlocked(wh, g.zona) !== v) { setSpecialZone(wh, g.zona, v); mod = true; } });
        if (!mod) continue;
        if (!wh.instructorId) wh.instructorId = st.instructorId;
        if (await saveDocCloud('lms_warehouses', wh.id, wh)) nb++;
      }
    }
  }
  closeModals();
  showToast(`Guías de la ficha ${f.code}: ${nuevas.length} habilitada(s).` + (nb ? ` Zonas actualizadas en ${nb} bodega(s).` : ''), 'success');
  renderActiveInstructorView();
});

Object.assign(window.CEDI, {
  openGuia: id => openGuia(id),
  guiaTab: tab => guiaTab(tab),
  openGuiasFicha: fichaId => openGuiasFicha(fichaId),
  closeGuia: () => $id('modal-guia').classList.add('hidden')
});
