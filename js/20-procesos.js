'use strict';
// =========================================================================
// PROCESOS DE LAS GUÍAS DENTRO DEL CEDI 3D
// Cada guía que el instructor habilita en la ficha agrega a las órdenes WMS los
// procesos que esa guía enseña (recibo documental, conteo, picking por ubicaciones,
// armado del pallet, cargue físico del camión, ronda del cuarto frío, BPA...).
//
// Este archivo tiene la base común:
//   · procesos en cadena por paso WMS (PROC_HOOKS): se ejecutan en orden antes de
//     cerrar el paso; cada uno avisa al terminar.
//   · microtareas 3D: puntos de la bodega a los que el aprendiz camina y pulsa E
//     (una estiba, un puesto del camión, el termómetro, una ubicación del rack).
//   · un panel genérico (#modal-proc) para formatos, documentos y decisiones.
//   · ficha logística de cada producto (medidas, peso, tipo de carga, código EAN-13).
//   · el registro S3D.proc que se guarda (resumido) en ord.practica.proc.
// =========================================================================

// ------------------------------------------------------------------ guías activas
function guiasActivasSim() {
  const owner = DB.users.find(u => u.id === Session.activeWarehouseOwnerId);
  const fc = owner && DB.fichas.find(f => f.id === owner.fichaId);
  return typeof fichaGuias === 'function' ? fichaGuias(fc) : [];
}
const guiaOn = id => Array.isArray(S3D.guiasOn) && S3D.guiasOn.includes(id);
const guiaAlguna = (...ids) => ids.some(guiaOn);

// Registro de la práctica de procesos (valores pequeños: números o booleanos)
function procSet(k, v) { S3D.proc = S3D.proc || {}; S3D.proc[k] = v; }
function procAdd(k, n = 1) { S3D.proc = S3D.proc || {}; S3D.proc[k] = (S3D.proc[k] || 0) + n; }
const procGet = k => (S3D.proc || {})[k];
const procHecho = id => !!(S3D.procDone && S3D.procDone.has(id));
function procMarcar(id) { (S3D.procDone = S3D.procDone || new Set()).add(id); }

// Generador estable por orden (los casos no cambian si la página se recarga)
function rngProc(ord, tag) { return rngOf(String(ord.id) + '|' + tag); }
const elegir = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

// ------------------------------------------------------------------ ficha de producto
// Si el aprendiz no llenó la ficha en su catálogo, se deduce del nombre (valores de referencia).
const RE_FRIO = /refriger|congel|helad|l[aá]cte|leche|yogur|queso|carne|pollo|pescad|vacuna|fr[ií]o|jam[oó]n|salchich|mantequill/i;
const RE_PELIGRO = /qu[ií]mic|[aá]cido|cloro|thinner|solvente|gas|aerosol|pintura|insecticida|plaguicida|combustible|alcohol|blanqueador|veneno|bater[ií]a/i;
const RE_GRANEL = /granel|arena|cemento|grano|arroz suelto|ma[ií]z|az[uú]car a granel|cal\b|grava/i;
const RE_FRAGIL = /vidrio|botella|cristal|cer[aá]mic|huevo|vino|licor|loza|espejo|bombillo|pantalla|televisor|celular|port[aá]til/i;
const RE_LIQUIDO = /aceite|jugo|bebida|gaseosa|agua|leche|yogur|vino|licor|cerveza|cloro|detergente l[ií]quido|l[ií]quido/i;
function ean13(seed) {
  const r = rngOf('ean' + seed); let d = '770';
  while (d.length < 12) d += Math.floor(r() * 10);
  const s = d.split('').reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0);
  return d + ((10 - (s % 10)) % 10);
}
function tipoCargaDeNombre(name) {
  const n = String(name || '');
  if (RE_PELIGRO.test(n)) return 'peligrosa';
  if (RE_FRIO.test(n)) return 'perecedera';
  if (RE_GRANEL.test(n)) return 'granel';
  return 'general';
}
const TIPOS_CARGA = { general: 'Carga general', perecedera: 'Perecedera (cadena de frío)', peligrosa: 'Peligrosa (mercancía química o inflamable)', granel: 'A granel' };
function fichaProducto(sku, name) {
  const wh = Session.activeWarehouseOwnerId ? ensureWarehouse(Session.activeWarehouseOwnerId) : null;
  const c = wh && Array.isArray(wh.catalog) ? wh.catalog.find(p => p.sku === sku) : null;
  const nm = (c && c.name) || name || sku, r = rngOf('ficha' + sku);
  const tipo = (c && c.tipo) || tipoCargaDeNombre(nm);
  const base = {
    sku, name: nm, tipo,
    largo: 30 + Math.floor(r() * 4) * 5, ancho: 20 + Math.floor(r() * 3) * 5, alto: 15 + Math.floor(r() * 4) * 5, // cm de la caja (embalaje)
    unCaja: [6, 12, 12, 24, 24, 48][Math.floor(r() * 6)],
    kgCaja: Math.round((4 + r() * 14) * 10) / 10,
    fragil: RE_FRAGIL.test(nm), liquido: RE_LIQUIDO.test(nm),
    ean: ean13(sku), temp: tipo === 'perecedera' ? (/congel|helad/i.test(nm) ? [-25, -18] : [2, 8]) : null
  };
  if (c) ['largo', 'ancho', 'alto', 'unCaja', 'kgCaja'].forEach(k => { if (Number(c[k]) > 0) base[k] = Number(c[k]); });
  if (c && typeof c.fragil === 'boolean') base.fragil = c.fragil;
  if (c && c.ean && /^\d{13}$/.test(c.ean)) base.ean = c.ean;
  return base;
}
const fichasDeOrden = ord => orderLines(ord).map(l => Object.assign(fichaProducto(l.skuCode, l.skuName), { qty: Number(l.qty) || 0 }));

// ------------------------------------------------------------------ panel genérico
// procPanel({ title, html, ok, cancel, wide, onOpen(body), onOk(body) -> true | 'mensaje de error' })
const PANEL = { onOk: null, onCancel: null };
function procPanel(o) {
  PANEL.onOk = o.onOk || (() => true); PANEL.onCancel = o.onCancel || null;
  $id('proc-title').textContent = o.title || '';
  $id('proc-body').innerHTML = o.html || '';
  $id('proc-msg').textContent = '';
  $id('btn-proc-ok').textContent = o.ok || 'Confirmar';
  $id('btn-proc-cancel').classList.toggle('hidden', o.cancel === false);
  $id('proc-box').classList.toggle('max-w-4xl', !!o.wide); $id('proc-box').classList.toggle('max-w-xl', !o.wide);
  $id('modal-proc').classList.remove('hidden');
  if (o.onOpen) o.onOpen($id('proc-body'));
  $id('proc-body').scrollTop = 0;
}
function cerrarProcPanel() { $id('modal-proc').classList.add('hidden'); PANEL.onOk = null; PANEL.onCancel = null; }
$on('btn-proc-ok', 'click', () => {
  const fn = PANEL.onOk;
  if (!fn) return cerrarProcPanel();
  const r = fn($id('proc-body'));
  if (r === true) { sfx.ok(); if (PANEL.onOk === fn) cerrarProcPanel(); return; } // si abrió otro panel, se queda abierto
  if (r === 'keep') return; // el propio onOk abrió otro panel
  if (typeof r === 'string') { sfx.err(); $id('proc-msg').textContent = r; }
});
$on('btn-proc-cancel', 'click', () => { const cb = PANEL.onCancel; cerrarProcPanel(); if (cb) cb(); });
// procPanel encadenado: onOk puede abrir otro panel y devolver 'keep'
function procPanelSiguiente(o) { setTimeout(() => procPanel(o), 0); return 'keep'; }

// Utilidades de formularios dentro del panel
const val = (body, name) => { const el = body.querySelector(`[name="${name}"]`); if (!el) return ''; if (el.type === 'checkbox') return el.checked; if (el.type === 'radio') { const c = body.querySelector(`[name="${name}"]:checked`); return c ? c.value : ''; } return el.value; };
const num = (body, name) => { const v = String(val(body, name)).replace(',', '.').trim(); return v === '' ? NaN : Number(v); };
const radios = (name, opts) => opts.map(([v, t]) => `<label class="flex items-start gap-2 p-2 rounded-lg border hover:bg-slate-50 cursor-pointer"><input type="radio" name="${name}" value="${esc(v)}" class="mt-0.5 accent-[#39a900]"><span>${t}</span></label>`).join('');
const checks = (name, opts) => opts.map(([v, t]) => `<label class="flex items-start gap-2 p-2 rounded-lg border hover:bg-slate-50 cursor-pointer"><input type="checkbox" name="${name}_${esc(v)}" class="mt-0.5 accent-[#39a900]"><span>${t}</span></label>`).join('');
const chk = (body, name, v) => !!val(body, `${name}_${v}`);
const caja = (t, html, cls = 'bg-slate-50') => `<div class="rounded-xl border p-3 ${cls}"><div class="font-extrabold text-slate-800 mb-1">${t}</div>${html}</div>`;
const nota = (txt, tipo = 'info') => `<div class="p-2.5 rounded-lg text-[11px] ${tipo === 'warn' ? 'bg-amber-50 border border-amber-200 text-amber-900' : tipo === 'err' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-sky-50 border border-sky-200 text-sky-900'}">${txt}</div>`;
// Retroalimentación al cerrar una decisión: muestra qué estuvo bien y qué no, y luego sigue
function procResultado(title, items, onNext) {
  procPanel({
    title, cancel: false, ok: 'Continuar',
    html: `<ul class="space-y-1 text-[12px]">${items.map(([ok, t]) => `<li class="flex gap-2 ${ok === null ? 'text-slate-600' : ok ? 'text-[#144d14]' : 'text-red-700'}"><span>${ok === null ? '•' : ok ? '✔' : '✘'}</span><span>${t}</span></li>`).join('')}</ul>`,
    onOk: () => { setTimeout(onNext, 0); return true; }
  });
}

// ------------------------------------------------------------------ microtareas 3D
// microStart([{ label, how, pts:[{x,z,y?,...}], all?, radius?, act(pt, m) -> true | false | 'wait' }], onDone)
const MICRO = { q: [], onDone: null, marks: [] };
function microStart(list, onDone) {
  MICRO.q = list.filter(Boolean); MICRO.onDone = onDone;
  if (!MICRO.q.length) { MICRO.onDone = null; return onDone && onDone(); }
  microMarks(); updateWMSUI();
  const m = MICRO.q[0]; if ($id('wms-status-log')) $id('wms-status-log').textContent = `> ${m.label}`;
}
const microActive = () => MICRO.q.length > 0;
const microCur = () => MICRO.q[0] || null;
function microReset() { MICRO.q = []; MICRO.onDone = null; microMarks(); }
function microPend(m) { return m.pts.filter(p => !p.done); }
function microNearest(m) {
  const P = S3D.playerPos; let best = null, bd = Infinity;
  microPend(m).forEach(p => { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < bd) { bd = d; best = p; } });
  return best ? { p: best, d: bd } : null;
}
// Objetivo actual de la terminal: la microtarea (si la hay) o el paso WMS
function wmsTarget() {
  const m = microCur();
  if (m) { const n = microNearest(m); if (n) return { x: n.p.x, y: n.p.y || 0, z: n.p.z, label: n.p.label || m.label }; }
  const st = S3D.wmsSteps[S3D.wmsStepIdx];
  return st ? st.target : null;
}
function microNext() {
  MICRO.q.shift();
  if (!MICRO.q.length) { const cb = MICRO.onDone; MICRO.onDone = null; microMarks(); updateWMSUI(); if (cb) cb(); return; }
  microMarks(); updateWMSUI();
  if ($id('wms-status-log')) $id('wms-status-log').textContent = `> ${MICRO.q[0].label}`;
}
function microAct() {
  const m = microCur(); if (!m) return;
  const n = microNearest(m), rad = m.radius || 2.4;
  if (!n) { console.warn('microtarea sin puntos pendientes', m.titulo); microNext(); return; } // nunca dejar la orden trabada
  if (n.d > rad) {
    sfx.err();
    const msg = `Acércate a ${n.p.label || m.label} (estás a ${n.d.toFixed(1)} m).`;
    if ($id('wms-status-log')) $id('wms-status-log').textContent = `> ${msg}`;
    return showToast(msg, 'warn');
  }
  const r = m.act(n.p, m);
  if (r === false || r === 'wait') return;
  if (m.all) { n.p.done = true; if (microPend(m).length) { sfx.beep(900, 0.05, 'triangle'); microMarks(); updateWMSUI(); return; } }
  sfx.ok(); microNext();
}
// Marcadores en el piso de los puntos pendientes de la microtarea actual
function microMarks() {
  MICRO.marks.forEach(o => S3D.simGroup && S3D.simGroup.remove(o)); MICRO.marks = [];
  const m = microCur(); if (!m || !S3D.simGroup) return;
  microPend(m).forEach(p => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 24), new THREE.MeshBasicMaterial({ color: m.color || 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, (p.y || 0) + 0.1, p.z);
    S3D.simGroup.add(ring); MICRO.marks.push(ring);
  });
}

// ------------------------------------------------------------------ objetos 3D de los procesos
function procGroup() {
  if (!S3D.procGroup || !S3D.simGroup.children.includes(S3D.procGroup)) { S3D.procGroup = new THREE.Group(); S3D.simGroup.add(S3D.procGroup); }
  return S3D.procGroup;
}
function procLimpiar(tag) {
  const g = procGroup();
  g.children.filter(c => !tag || c.userData.tag === tag).forEach(c => g.remove(c));
}
// Letrero flotante pequeño (canvas) para rotular estibas, puntos y equipos
function letreroProc(text, bg = '#0f172a', fg = '#fff', w = 2.2) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72; const x = c.getContext('2d');
  x.fillStyle = bg; drawRoundedRectPath(x, 4, 4, 248, 64, 14); x.fill();
  x.fillStyle = fg; x.font = 'bold 26px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(text).slice(0, 18), 128, 37);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  s.scale.set(w, w * 72 / 256, 1); return s;
}
// Estiba con cajas (ancho x fondo ~1.2 x 1.0 m) en coordenadas del mundo
function estiba3D(x, z, color, n = 8, tag = 'proc', label = '') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.tag = tag;
  palletModel(g, 0, 0, 0, 0.92);
  for (let i = 0; i < n; i++) { const col = i % 2, row = Math.floor(i / 2) % 2, lay = Math.floor(i / 4); cargoBox(g, color, 0.52, 0.34, 0.44, col ? 0.28 : -0.28, 0.29 + lay * 0.35, row ? 0.24 : -0.24); }
  if (label) { const s = letreroProc(label); s.position.set(0, 0.6 + Math.ceil(n / 4) * 0.35 + 0.4, 0); g.add(s); }
  procGroup().add(g); return g;
}
// Punto dentro de la bodega frente a un elemento (lado interior), en coordenadas del mundo
function frenteDe(it, lz, lx = 0) {
  const a = localToWorld(it, lx, lz), b = localToWorld(it, lx, -lz);
  const dentro = p => Math.abs(p.x) < S3D.w / 2 - 1 && Math.abs(p.z) < S3D.d / 2 - 1;
  return dentro(a) || !dentro(b) ? a : b;
}
const itemPorRol = (...roles) => { for (const r of roles) { const it = S3D.items.find(i => i.role === r); if (it) return it; } return null; };
const itemsPorRol = (...roles) => S3D.items.filter(i => roles.includes(i.role));
// Busca un punto libre (sin chocar) cerca de (x, z)
function puntoLibre(x, z) { return typeof findFreeSpawn === 'function' ? findFreeSpawn(x, z) : { x, z }; }

// ------------------------------------------------------------------ procesos encadenados por paso
// Cada proceso: { id, orden, aplica(step, ord), hecho(), run(ord, cb) }. Los de 15-cargue,
// 17-documentos y 14-flota (plan de cargue, documentos, preoperacional) también viven aquí.
const PROC_HOOKS = [];
function registrarProceso(h) { PROC_HOOKS.push(h); PROC_HOOKS.sort((a, b) => a.orden - b.orden); }
function siguienteProceso(step, ord) { return PROC_HOOKS.find(h => h.aplica(step, ord) && !h.hecho(ord)) || null; }
// Cierre de la orden (después de la ruta o del último paso)
const CIERRE_HOOKS = [];
function registrarCierre(h) { CIERRE_HOOKS.push(h); CIERRE_HOOKS.sort((a, b) => a.orden - b.orden); }
function siguienteCierre(ord) { return CIERRE_HOOKS.find(h => h.aplica(ord) && !h.hecho(ord)) || null; }
// Ayuda: proceso que se marca hecho con su id al terminar
function proceso(id, orden, aplica, run) {
  registrarProceso({ id, orden, aplica, hecho: () => procHecho(id), run: (ord, cb) => run(ord, () => { procMarcar(id); cb(); }) });
}
function cierre(id, orden, aplica, run) {
  registrarCierre({ id, orden, aplica, hecho: () => procHecho(id), run: (ord, cb) => run(ord, () => { procMarcar(id); cb(); }) });
}

// Procesos que ya existían (orden de despacho)
registrarProceso({ id: 'plan_cargue', orden: 30, aplica: (s, o) => s.cargue && o.type === 'outbound' && typeof openCargueModal === 'function', hecho: () => !!S3D.cargueLog, run: (o, cb) => openCargueModal(o, cb) });
registrarProceso({ id: 'documentos', orden: 60, aplica: (s, o) => s.cargue && o.type === 'outbound' && typeof openDocsModal === 'function', hecho: () => !!S3D.docsLog, run: (o, cb) => openDocsModal(o, cb) });
registrarProceso({ id: 'preoperacional', orden: 90, aplica: (s, o) => s.tarea === 'porteria' && o.type === 'outbound' && typeof checklistPreoperacional === 'function', hecho: () => !!S3D.preopOk, run: (o, cb) => checklistPreoperacional(o, () => { S3D.preopOk = true; cb(); }) });

// Preparación al abrir una orden (cada módulo registra lo que necesita: estibas que llegan, etc.)
const PREP_HOOKS = [];
function alPrepararOrden(f) { PREP_HOOKS.push(f); }
function prepararProcesosOrden(ord) { PREP_HOOKS.forEach(f => { try { f(ord); } catch (e) { console.warn('prep', e); } }); }

// Reinicio al abrir una orden en simulación
function resetProcesos() {
  S3D.guiasOn = guiasActivasSim();
  S3D.proc = {}; S3D.procDone = new Set(); S3D.procT0 = Date.now();
  microReset(); if (S3D.simGroup) procLimpiar();
}

// Resumen (para la retroalimentación de 300 caracteres) y para guardar en ord.practica.proc
function resumenProcesos() {
  const p = S3D.proc || {}, f = [];
  if ('verifOk' in p && !p.verifOk) f.push('no detectó la diferencia en la verificación');
  if ('cargFis' in p && p.cargFisLifo === false) f.push('cargue físico fuera de orden LIFO');
  if ('precinto' in p && !p.precinto) f.push('precinto mal registrado');
  if ('docRec' in p && !p.docRec) f.push('cotejo documental del recibo con errores');
  if ('conteo' in p && p.conteo < p.conteoN) f.push('conteo físico con diferencias');
  if ('pickErr' in p && p.pickErr) f.push(`${p.pickErr} error(es) de picking`);
  if ('fefo' in p && !p.fefo) f.push('no aplicó FEFO/FIFO');
  if ('pallet' in p && !p.pallet) f.push('pallet mal armado');
  if ('rotulo' in p && !p.rotulo) f.push('rótulos incompletos');
  if ('formT' in p && !p.formT) f.push('formato de temperatura con errores');
  if ('bpa' in p && p.bpa < p.bpaN) f.push('auditoría BPA incompleta');
  if ('kardex' in p && !p.kardex) f.push('kardex mal calculado');
  if ('pqrs' in p && !p.pqrs) f.push('PQRS sin el protocolo');
  if ('devOk' in p && !p.devOk) f.push('disposición de la devolución equivocada');
  if (!Object.keys(p).length) return '';
  return f.length ? `Procesos: ${f.slice(0, 3).join(', ')}.` : 'Procesos de las guías bien ejecutados.';
}
function procParaGuardar() {
  const out = {};
  Object.entries(S3D.proc || {}).slice(0, 60).forEach(([k, v]) => {
    if (typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'number' && isFinite(v)) out[k] = Math.round(v * 100) / 100;
  });
  return out;
}
