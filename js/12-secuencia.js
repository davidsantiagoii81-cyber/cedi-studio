'use strict';
// =========================================================================
// SECUENCIA DE IMÁGENES: recorrido por el CEDI
// 97 cuadros WebP renderizados con el propio motor 3D (assets/secuencia-cedi).
// Se dibujan en un <canvas> cuadro a cuadro: avanzan con el scroll del portal,
// con el deslizador, con ▶ Reproducir o tocando una parada del recorrido.
// =========================================================================
const SEQ = {
  total: 97, path: n => `assets/secuencia-cedi/f${String(n).padStart(3, '0')}.webp`,
  imgs: [], loaded: 0, frame: 0, playing: false, raf: 0, built: false, started: false,
  paradas: [
    { f: 0, t: 'Tu CEDI', d: 'Vista general de la bodega: cada área es una etapa del flujo de la mercancía.', g: ['g00'] },
    { f: 12, t: 'Recibo', d: 'Muelle de entrada: se coteja la orden de compra, se inspecciona y se registra.', g: ['g05'] },
    { f: 24, t: 'Control de calidad', d: 'Inspección, novedades y cuarentena de producto no conforme y devoluciones.', g: ['g05', 'g09'] },
    { f: 36, t: 'Almacenamiento', d: 'Racks con pallets ubicados por posición; equipos de manutención para moverlos.', g: ['g02', 'g04'] },
    { f: 48, t: 'Cuarto frío', d: 'Producto refrigerado y congelado con control de temperatura y EPP obligatorio.', g: ['g03'] },
    { f: 60, t: 'Picking', d: 'Alistamiento de los pedidos con FIFO / FEFO y verificación de cada línea.', g: ['g06'] },
    { f: 72, t: 'Packing y unitarización', d: 'Empaque, embalaje, rotulado y armado de la unidad de carga.', g: ['g04', 'g07'] },
    { f: 84, t: 'Despacho', d: 'Documentos, orden de cargue, vehículo y entrega al cliente.', g: ['g08', 'g01'] },
    { f: 96, t: 'Indicadores', d: 'Todo el recorrido se mide: entregas a tiempo, exactitud y uso del espacio.', g: ['g10'] }
  ]
};
// Cuadro que ilustra cada guía (se usa como portada del módulo)
const GUIA_FRAME = { g00: 0, g01: 84, g02: 36, g03: 48, g04: 72, g05: 12, g06: 60, g07: 78, g08: 84, g09: 24, g10: 96 };

function seqBuild() {
  const box = $id('apr-guias-seq'); if (!box || SEQ.built) return;
  SEQ.built = true;
  box.className = 'px-4 pt-4';
  box.innerHTML = `
    <div class="relative rounded-xl overflow-hidden bg-slate-900 aspect-video select-none">
      <canvas id="seq-canvas" width="960" height="540" class="w-full h-full block"></canvas>
      <div id="seq-loading" class="absolute inset-0 flex items-center justify-center text-white text-xs font-bold">Cargando recorrido… <span id="seq-pct" class="ml-1 font-mono">0%</span></div>
      <div class="absolute left-0 right-0 bottom-0 p-3 sm:p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white pointer-events-none">
        <div id="seq-title" class="text-sm sm:text-lg font-extrabold"></div>
        <div id="seq-desc" class="text-[11px] sm:text-xs text-white/85 max-w-xl"></div>
      </div>
      <div id="seq-guias" class="absolute top-2 right-2 flex gap-1"></div>
    </div>
    <div class="flex items-center gap-2 mt-2">
      <button type="button" id="seq-play" class="px-3 py-1.5 rounded-lg bg-[#1565c0] hover:bg-[#0d47a1] text-white text-xs font-extrabold w-24">▶ Recorrer</button>
      <input id="seq-range" type="range" min="0" max="${SEQ.total - 1}" value="0" class="flex-1 accent-[#1565c0]" aria-label="Avanzar el recorrido">
    </div>
    <div id="seq-stops" class="flex flex-wrap gap-1 mt-2">${SEQ.paradas.map((s, i) => `<button type="button" data-stop="${i}" class="px-2 py-1 rounded-full border text-[10px] font-bold bg-white text-slate-600 hover:border-[#1565c0]">${esc(s.t)}</button>`).join('')}</div>
    <p class="text-[10px] text-slate-400 mt-1">Desplázate por la página, arrastra la barra o toca una parada. Las guías de cada parada se abren desde las etiquetas de arriba.</p>`;
  $id('seq-range').oninput = e => { seqStop(); seqShow(Number(e.target.value)); };
  $id('seq-play').onclick = () => SEQ.playing ? seqStop() : seqPlay();
  box.querySelectorAll('[data-stop]').forEach(b => b.onclick = () => seqGo(SEQ.paradas[Number(b.dataset.stop)].f));
  // Carga diferida: solo cuando el recorrido entra en pantalla
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); seqLoad(); } }, { rootMargin: '200px' });
  io.observe(box);
  // Scroll del portal → cuadro (efecto "image sequence")
  const scroller = box.closest('.overflow-y-auto');
  if (scroller) scroller.addEventListener('scroll', () => {
    if (SEQ.playing || !SEQ.loaded) return;
    const r = box.getBoundingClientRect(), vh = scroller.getBoundingClientRect();
    const prog = 1 - (r.top - vh.top + r.height * 0.5) / (vh.height + r.height * 0.5);
    seqShow(Math.round(Math.max(0, Math.min(1, prog)) * (SEQ.total - 1)));
  }, { passive: true });
}

function seqLoad() {
  if (SEQ.started) return; SEQ.started = true;
  // Primero las paradas (se ve algo útil enseguida), luego el resto
  const order = [...new Set([...SEQ.paradas.map(s => s.f), ...Array.from({ length: SEQ.total }, (_, i) => i)])];
  order.forEach(i => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      SEQ.loaded++; const pct = Math.round(SEQ.loaded / SEQ.total * 100);
      if ($id('seq-pct')) $id('seq-pct').textContent = pct + '%';
      if (SEQ.loaded === 1 || i === SEQ.frame) seqShow(SEQ.frame);
      if (SEQ.loaded === SEQ.total && $id('seq-loading')) $id('seq-loading').classList.add('hidden');
    };
    im.onerror = () => { SEQ.loaded++; };
    im.src = SEQ.path(i); SEQ.imgs[i] = im;
  });
}

// Dibuja el cuadro pedido o, si aún no carga, el más cercano disponible
function seqShow(n) {
  SEQ.frame = n;
  const c = $id('seq-canvas'); if (!c) return;
  let im = null;
  for (let k = 0; k < SEQ.total && !im; k++) for (const j of [n - k, n + k]) { const x = SEQ.imgs[j]; if (x && x.complete && x.naturalWidth) { im = x; break; } }
  if (im) { const ctx = c.getContext('2d'); ctx.drawImage(im, 0, 0, c.width, c.height); if (SEQ.loaded) $id('seq-loading').classList.add('hidden'); }
  $id('seq-range').value = n;
  const st = SEQ.paradas.reduce((a, s) => Math.abs(s.f - n) < Math.abs(a.f - n) ? s : a);
  $id('seq-title').textContent = st.t; $id('seq-desc').textContent = st.d;
  const u = Session.currentUser, fc = u && DB.fichas.find(f => f.id === u.fichaId), on = typeof fichaGuias === 'function' ? fichaGuias(fc) : [];
  $id('seq-guias').innerHTML = st.g.map(id => {
    const g = GUIAS.find(x => x.id === id), ok = on.includes(id);
    return `<button type="button" ${ok ? `data-act="openGuia" data-a1="${id}"` : 'disabled'} class="px-2 py-1 rounded-lg text-[10px] font-extrabold ${ok ? 'bg-white text-[#0b3c6e] hover:bg-[#e3f0fc]' : 'bg-white/40 text-white cursor-not-allowed'}" title="${esc(g.titulo)}${ok ? '' : ' (bloqueada)'}">${g.icon} Guía ${g.num}${ok ? '' : ' 🔒'}</button>`;
  }).join('');
  document.querySelectorAll('#seq-stops [data-stop]').forEach(b => {
    const on2 = SEQ.paradas[Number(b.dataset.stop)] === st;
    b.className = 'px-2 py-1 rounded-full border text-[10px] font-bold ' + (on2 ? 'bg-[#1565c0] border-[#1565c0] text-white' : 'bg-white text-slate-600 hover:border-[#1565c0]');
  });
}

function seqAnimate(to, fps, onEnd) {
  cancelAnimationFrame(SEQ.raf);
  let last = 0;
  const step = ts => {
    if (!SEQ.playing) return;
    if (ts - last >= 1000 / fps) {
      last = ts;
      if (SEQ.frame === to) { SEQ.playing = false; seqBtn(); if (onEnd) onEnd(); return; }
      seqShow(SEQ.frame + Math.sign(to - SEQ.frame));
    }
    SEQ.raf = requestAnimationFrame(step);
  };
  SEQ.playing = true; seqBtn(); SEQ.raf = requestAnimationFrame(step);
}
function seqPlay() { seqLoad(); if (SEQ.frame >= SEQ.total - 1) seqShow(0); seqAnimate(SEQ.total - 1, 16); }
function seqGo(f) { seqLoad(); seqAnimate(f, 30); }
function seqStop() { SEQ.playing = false; cancelAnimationFrame(SEQ.raf); seqBtn(); }
function seqBtn() { const b = $id('seq-play'); if (b) b.textContent = SEQ.playing ? '⏸ Pausa' : '▶ Recorrer'; }

// Se llama al pintar el portal del aprendiz
function renderSecuenciaCEDI() { seqBuild(); if (SEQ.built && SEQ.loaded) seqShow(SEQ.frame); }
