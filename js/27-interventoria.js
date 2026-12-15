'use strict';
// INTERVENTORÍA DOCENTE: el instructor recorre la bodega (modo inspección) y deja hallazgos ubicados en 3D.
// El grupo los ve como pines y en su portal, los corrige y responde; el instructor verifica y cierra (o reabre).
// Los hallazgos viven en lms_hallazgos (no en la bodega), así el aprendiz no puede alterar el texto del instructor.
const INTV_TIPOS = {
  ubicacion: '📦 Estiba / mercancía mal ubicada',
  senalizacion: '🪧 Señalización o demarcación',
  seguridad: '🦺 Seguridad / EPP / pasillos',
  orden: '🧹 Orden y aseo (5S)',
  almacenamiento: '🏗️ Almacenamiento (racks, apilado, FEFO)',
  documentos: '📄 Documentos y registros',
  otro: '📝 Otro'
};
const INTV_GRAV = { leve: { t: 'Leve', c: 'bg-sky-100 text-sky-800' }, moderada: { t: 'Moderada', c: 'bg-amber-100 text-amber-800' }, critica: { t: 'Crítica', c: 'bg-red-100 text-red-800' } };
const INTV_EST = {
  abierto: { t: 'Abierto', c: 'bg-red-100 text-red-700', hex: 0xef4444, css: '#ef4444' },
  corregido: { t: 'Corregido · por verificar', c: 'bg-amber-100 text-amber-800', hex: 0xf59e0b, css: '#f59e0b' },
  cerrado: { t: 'Cerrado ✔', c: 'bg-emerald-100 text-emerald-800', hex: 0x22c55e, css: '#22c55e' }
};
const INTV = { placing: false, pending: null, sig: '' };

const intvWhId = () => { const o = Session.activeWarehouseOwnerId; if (!o) return null; try { return ensureWarehouse(o).id; } catch (e) { return null; } };
const hallazgosDe = whId => (DB.hallazgos || []).filter(h => h.whId === whId).sort((a, b) => (a.num || 0) - (b.num || 0));
const intvFecha = t => t ? new Date(t).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' }) : '';

// ---------------- Pines 3D ----------------
function intvPinSprite(text, css) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = css; drawRoundedRectPath(ctx, 4, 4, 120, 56, 16); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(1.6, 0.8, 1); sp.renderOrder = 999;
  return sp;
}
function intvSyncPins(force) {
  if (!S3D.scene) return;
  if (!S3D.intvGroup) { S3D.intvGroup = new THREE.Group(); S3D.intvGroup.name = 'intv-pins'; S3D.scene.add(S3D.intvGroup); }
  const whId = $id('view-3d') && !$id('view-3d').classList.contains('hidden') && !S3D.city ? intvWhId() : null;
  const list = whId ? hallazgosDe(whId) : [];
  const sig = whId + '|' + list.map(h => [h.id, h.estado, h.x, h.z, h.num].join(':')).join(',');
  if (!force && sig === INTV.sig) return;
  INTV.sig = sig;
  while (S3D.intvGroup.children.length) S3D.intvGroup.remove(S3D.intvGroup.children[0]);
  list.forEach(h => {
    const e = INTV_EST[h.estado] || INTV_EST.abierto, y0 = Number(h.y) || 0;
    const g = new THREE.Group(); g.position.set(Number(h.x) || 0, y0, Number(h.z) || 0); g.userData.hallazgoId = h.id;
    const mat = new THREE.MeshStandardMaterial({ color: e.hex, emissive: e.hex, emissiveIntensity: 0.55 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), mat); pole.position.y = 1.7; g.add(pole);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mat); head.position.y = 3.55; g.add(head);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 24), new THREE.MeshBasicMaterial({ color: e.hex, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    const sp = intvPinSprite('H' + (h.num || '?'), e.css); sp.position.y = 4.35; g.add(sp);
    S3D.intvGroup.add(g);
  });
}
function intvFocus(h) {
  if (!h || !S3D.camera) return;
  const x = Number(h.x) || 0, z = Number(h.z) || 0;
  if (Session.studioMode !== 'architect' && typeof set3DCamMode === 'function') set3DCamMode('aerial');
  S3D.controls.enabled = true;
  S3D.controls.target.set(x, 0, z);
  S3D.camera.position.set(x, 16, z + 14);
  S3D.controls.update();
  showToast(`📍 Hallazgo H${h.num}: ${String(h.texto || '').slice(0, 80)}`, 'info');
}

// ---------------- Instructor: registrar en el 3D ----------------
function intvStopPlacing() {
  INTV.placing = false;
  const b = $id('btn-intv-add'); if (b) b.textContent = '📍 Registrar hallazgo';
  const c = $id('viewport-canvas'); if (c) c.style.cursor = '';
}
function intvStartPlacing() {
  if (Session.studioMode !== 'inspection') return intvStopPlacing();
  INTV.placing = !INTV.placing;
  const b = $id('btn-intv-add');
  if (b) b.textContent = INTV.placing ? '✖ Cancelar ubicación' : '📍 Registrar hallazgo';
  const c = $id('viewport-canvas'); if (c) c.style.cursor = INTV.placing ? 'crosshair' : '';
  if (INTV.placing) showToast('Haz clic en la bodega sobre el lugar o la estiba donde encontraste el hallazgo.', 'info');
}
function intvPickAt(e) {
  const canvas = $id('viewport-canvas'), r = canvas.getBoundingClientRect();
  const ray = new THREE.Raycaster(), m = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(m, S3D.camera);
  const hits = ray.intersectObjects(S3D.itemsGroup.children, true);
  let item = null, pt = null;
  if (hits.length) {
    let o = hits[0].object; while (o && !o.userData.itemId) o = o.parent;
    if (o) { item = S3D.items.find(i => i.id === o.userData.itemId) || null; pt = hits[0].point; }
  }
  if (!pt) { const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null; pt = p; }
  const hw = (S3D.w || 44) / 2, hd = (S3D.d || 32) / 2;
  const x = Math.round(Math.max(-hw, Math.min(hw, item ? item.x : pt.x)) * 10) / 10, z = Math.round(Math.max(-hd, Math.min(hd, item ? item.z : pt.z)) * 10) / 10;
  return { x, z, y: item && item.role === 'mezzanine' ? 3.4 : 0, itemId: item ? item.id : '', itemLabel: item ? String(item.label || '').slice(0, 120) : '' };
}
function intvBindCanvas() {
  const canvas = $id('viewport-canvas');
  if (!canvas || canvas._intvBound) return;
  canvas._intvBound = true;
  let down = null;
  // Solo el instructor, en inspección, registra hallazgos. Si el modo quedó prendido (p. ej. cerró sesión
  // como instructor y entró como aprendiz en el mismo navegador), se apaga y el clic sigue siendo del diseñador.
  const puedeUbicar = () => {
    const ok = INTV.placing && Session.studioMode === 'inspection' && Session.currentUser && Session.currentUser.role === 'instructor';
    if (INTV.placing && !ok) intvStopPlacing();
    return ok;
  };
  canvas.addEventListener('pointerdown', e => { if (e.button === 0 && puedeUbicar()) down = { x: e.clientX, y: e.clientY }; }, true);
  window.addEventListener('pointerup', e => {
    if (!down || !puedeUbicar()) { down = null; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved > 6) return; // arrastrar gira la cámara; solo el clic ubica
    const p = intvPickAt(e); if (!p) return;
    setTimeout(() => { S3D.playerTarget = null; }, 0); // el clic no mueve al operario
    intvStopPlacing(); // sale del modo ubicación
    intvOpenForm(p);
  }, true);
}
function intvModal() {
  let m = $id('modal-hallazgo');
  if (m) return m;
  m = document.createElement('div');
  m.id = 'modal-hallazgo';
  m.className = 'hidden fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4';
  m.innerHTML = `<div class="bg-white rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-3 text-slate-800">
    <div class="flex items-center justify-between"><h3 class="font-extrabold text-sm text-[#0b3c6e]">🔎 Registrar hallazgo de interventoría</h3><button type="button" data-intv-close class="text-slate-400 text-lg leading-none">✕</button></div>
    <div id="hz-where" class="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2"></div>
    <label class="block text-xs font-bold">Tipo de hallazgo<select id="hz-tipo" class="mt-1 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs">${Object.entries(INTV_TIPOS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
    <label class="block text-xs font-bold">Gravedad<select id="hz-grav" class="mt-1 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs"><option value="leve">Leve: mejora sugerida</option><option value="moderada" selected>Moderada: debe corregirse</option><option value="critica">Crítica: riesgo o error grave</option></select></label>
    <label class="block text-xs font-bold">Qué encontraste y qué deben mejorar<textarea id="hz-texto" rows="4" maxlength="600" placeholder="Ej.: La estiba de químicos está en el rack de alimentos. Reubíquenla en la zona de químicos y actualicen el kárdex." class="mt-1 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs"></textarea></label>
    <p id="hz-msg" class="text-xs text-red-600"></p>
    <div class="flex gap-2 justify-end"><button type="button" data-intv-close class="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold">Cancelar</button><button type="button" id="btn-hz-save" class="px-4 py-1.5 rounded-lg bg-[#1565c0] text-white text-xs font-extrabold">Guardar hallazgo</button></div>
  </div>`;
  document.body.appendChild(m);
  m.querySelectorAll('[data-intv-close]').forEach(b => b.addEventListener('click', () => m.classList.add('hidden')));
  $id('btn-hz-save').addEventListener('click', intvSaveForm);
  return m;
}
function intvOpenForm(p) {
  const m = intvModal();
  INTV.pending = p;
  $id('hz-where').innerHTML = p.itemLabel ? `📍 Sobre <strong>${esc(p.itemLabel)}</strong> (x ${p.x}, z ${p.z})` : `📍 Punto del piso (x ${p.x}, z ${p.z})`;
  $id('hz-tipo').value = p.itemId ? 'ubicacion' : 'senalizacion';
  $id('hz-grav').value = 'moderada';
  $id('hz-texto').value = '';
  $id('hz-msg').textContent = '';
  m.classList.remove('hidden');
  setTimeout(() => $id('hz-texto').focus(), 30);
}
async function intvSaveForm() {
  const p = INTV.pending, me = Session.currentUser, whId = intvWhId();
  const texto = $id('hz-texto').value.trim();
  if (!p || !me || !whId) return;
  if (texto.length < 5) { $id('hz-msg').textContent = 'Describe el hallazgo (mínimo 5 caracteres).'; return; }
  const num = hallazgosDe(whId).reduce((a, h) => Math.max(a, h.num || 0), 0) + 1;
  const id = uid('hz');
  const h = { id, whId, instructorId: me.id, studentId: Session.activeWarehouseOwnerId, x: p.x, z: p.z, y: p.y, tipo: $id('hz-tipo').value, gravedad: $id('hz-grav').value, texto: texto.slice(0, 600), estado: 'abierto', creadoAt: Date.now(), num };
  if (p.itemId) { h.itemId = p.itemId; h.itemLabel = p.itemLabel; }
  $id('btn-hz-save').disabled = true;
  // Si la bodega nunca se ha guardado en la nube, se guarda primero (el servidor exige que exista y sea del instructor)
  // (leer una bodega de grupo que no existe da error de permisos, así que el error también cuenta como "no existe")
  let existe = false; try { existe = (await FB.getDoc(docRef('lms_warehouses', whId))).exists(); } catch (e) { existe = false; }
  if (!existe) await saveDocCloud('lms_warehouses', whId, ensureWarehouse(Session.activeWarehouseOwnerId));
  const ok = await saveDocCloud('lms_hallazgos', id, h);
  $id('btn-hz-save').disabled = false;
  if (!ok) return;
  setPart('hallazgos', 'local', [...((_parts.hallazgos || {}).local || []).filter(x => x.id !== id), h]);
  $id('modal-hallazgo').classList.add('hidden');
  showToast(`🔎 Hallazgo H${num} registrado. El grupo lo verá en su bodega.`, 'success');
  intvRefresh(true);
}
async function intvSetEstado(id, estado) {
  const h = (DB.hallazgos || []).find(x => x.id === id); if (!h) return;
  const n = Object.assign({}, h, { estado });
  if (estado === 'cerrado') n.cerradoAt = Date.now(); else delete n.cerradoAt;
  if (await saveDocCloud('lms_hallazgos', id, n)) {
    setPart('hallazgos', 'local', [...((_parts.hallazgos || {}).local || []).filter(x => x.id !== id), n]);
    showToast(estado === 'cerrado' ? `✔ Hallazgo H${h.num} verificado y cerrado.` : `↺ Hallazgo H${h.num} reabierto: el grupo debe corregirlo de nuevo.`, estado === 'cerrado' ? 'success' : 'warn');
  }
}
async function intvDelete(id) {
  const h = (DB.hallazgos || []).find(x => x.id === id); if (!h) return;
  if (!confirm(`¿Eliminar el hallazgo H${h.num}?`)) return;
  try {
    await FB.deleteDoc(docRef('lms_hallazgos', id));
    if (_parts.hallazgos && _parts.hallazgos.local) _parts.hallazgos.local = _parts.hallazgos.local.filter(x => x.id !== id);
    Object.keys(_parts.hallazgos || {}).forEach(k => { _parts.hallazgos[k] = _parts.hallazgos[k].filter(x => x.id !== id); });
    DB.hallazgos = DB.hallazgos.filter(x => x.id !== id);
    showToast('Hallazgo eliminado.', 'info'); intvRefresh(true);
  } catch (e) { showToast('No se pudo eliminar el hallazgo.', 'error'); }
}

function intvItemHTML(h, rol) {
  const e = INTV_EST[h.estado] || INTV_EST.abierto, g = INTV_GRAV[h.gravedad] || INTV_GRAV.moderada;
  const acc = [];
  acc.push(`<button type="button" data-hz-ver="${esc(h.id)}" class="px-2 py-0.5 rounded bg-slate-700 text-white">📍 ${rol === 'apr' ? 'Ver en la bodega' : 'Ver'}</button>`);
  if (rol === 'inst') {
    if (h.estado !== 'cerrado') acc.push(`<button type="button" data-hz-cerrar="${esc(h.id)}" class="px-2 py-0.5 rounded bg-emerald-600 text-white">✔ Verificar y cerrar</button>`);
    if (h.estado !== 'abierto') acc.push(`<button type="button" data-hz-reabrir="${esc(h.id)}" class="px-2 py-0.5 rounded bg-amber-600 text-white">↺ Reabrir</button>`);
    acc.push(`<button type="button" data-hz-del="${esc(h.id)}" class="px-2 py-0.5 rounded bg-red-700/80 text-white">🗑</button>`);
  }
  const resp = h.respuesta ? `<div class="mt-1 pl-2 border-l-2 border-amber-400"><span class="font-bold">Respuesta${h.respPor ? ' de ' + esc(h.respPor) : ''}:</span> ${esc(h.respuesta)}${h.respAt ? ` <span class="opacity-60">(${esc(intvFecha(h.respAt))})</span>` : ''}</div>` : '';
  const corr = rol === 'apr' && h.estado === 'abierto'
    ? `<div class="mt-2 space-y-1"><textarea data-hz-resp="${esc(h.id)}" rows="2" maxlength="600" placeholder="¿Qué hicieron para corregirlo?" class="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs text-slate-800"></textarea><button type="button" data-hz-corr="${esc(h.id)}" class="px-3 py-1 rounded-lg bg-[#1565c0] text-white font-bold">✅ Marcar corregido</button></div>` : '';
  const dark = rol === 'inst';
  return `<div data-hz-card="${esc(h.id)}" class="rounded-xl border ${dark ? 'border-slate-700 bg-slate-900/80 text-slate-200' : 'border-slate-200 bg-white text-slate-700'} p-2.5 text-[11px] space-y-1">
    <div class="flex flex-wrap items-center gap-1"><span class="font-extrabold font-mono" style="color:${e.css}">H${h.num || '?'}</span><span class="px-1.5 rounded-full text-[10px] font-bold ${e.c}">${e.t}</span><span class="px-1.5 rounded-full text-[10px] font-bold ${g.c}">${g.t}</span></div>
    <div class="font-bold">${INTV_TIPOS[h.tipo] || esc(h.tipo)}${h.itemLabel ? ` · <span class="opacity-80">${esc(h.itemLabel)}</span>` : ''}</div>
    <div>${esc(h.texto)}</div>
    <div class="opacity-60 text-[10px]">${esc(intvFecha(h.creadoAt))}${h.cerradoAt ? ' · cerrado ' + esc(intvFecha(h.cerradoAt)) : ''}</div>
    ${resp}${corr}
    <div class="flex flex-wrap gap-1 pt-1 text-[10px] font-bold">${acc.join('')}</div>
  </div>`;
}
const intvResumen = list => { const c = k => list.filter(h => h.estado === k).length; return `${c('abierto')} abiertos · ${c('corregido')} por verificar · ${c('cerrado')} cerrados`; };

// ---------------- Panel de inspección ----------------
function intvRenderInspection() {
  const panel = $id('studio-teacher-panel'); if (!panel) return;
  let box = $id('insp-intv');
  if (!box) {
    box = document.createElement('div');
    box.id = 'insp-intv';
    box.className = 'bg-slate-950/80 border border-red-500/40 rounded-xl p-2.5 space-y-2 text-[11px]';
    const anchor = $id('insp-validator-summary');
    panel.insertBefore(box, anchor || null);
    box.addEventListener('click', intvClick);
  }
  const whId = intvWhId(), list = whId ? hallazgosDe(whId) : [];
  box.innerHTML = `<div><div class="font-bold text-red-300 uppercase text-[10px]">🔎 Interventoría</div><div class="text-[10px] text-slate-400">${intvResumen(list)}</div></div>
    <p class="text-[10px] text-slate-400 leading-snug">Recorre la bodega y deja hallazgos donde encuentres algo por mejorar: una estiba mal ubicada, un pasillo obstruido, falta de señalización… El grupo los verá como pines en su bodega.</p>
    <button type="button" id="btn-intv-add" class="w-full py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold">${INTV.placing ? '✖ Cancelar ubicación' : '📍 Registrar hallazgo'}</button>
    <div id="insp-intv-list" class="space-y-1.5">${list.length ? list.map(h => intvItemHTML(h, 'inst')).join('') : '<div class="text-slate-500 italic">Sin hallazgos registrados en esta bodega.</div>'}</div>`;
}

// ---------------- Portal del aprendiz ----------------
function intvRenderPortal() {
  const u = Session.currentUser;
  if (!u || u.role !== 'apprentice') return;
  let box = $id('apr-hallazgos');
  if (!box) {
    const anchor = $id('apr-zones-notice'); if (!anchor) return;
    box = document.createElement('div'); box.id = 'apr-hallazgos';
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    box.addEventListener('click', intvClick);
  }
  if (box.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return; // no borrar lo que el aprendiz está escribiendo
  const list = hallazgosDe(bodegaIdDe(u));
  if (!list.length) { box.className = 'hidden'; box.innerHTML = ''; return; }
  const abiertos = list.filter(h => h.estado === 'abierto').length;
  box.className = `mt-3 p-3 rounded-xl border text-xs ${abiertos ? 'bg-red-50 border-red-200 text-red-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`;
  const orden = { abierto: 0, corregido: 1, cerrado: 2 };
  box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 mb-2"><strong>🔎 Hallazgos de interventoría del instructor</strong><span class="text-[11px]">${intvResumen(list)}</span></div>
    <p class="text-[11px] mb-2">${abiertos ? 'Tu instructor revisó la bodega y encontró aspectos por mejorar. Corríjanlos en la bodega 3D (aparecen como pines rojos), escriban qué hicieron y márquenlos como corregidos; el instructor los verificará.' : 'No hay hallazgos pendientes por corregir. ¡Buen trabajo!'}</p>
    <div class="grid gap-2 md:grid-cols-2">${list.slice().sort((a, b) => orden[a.estado] - orden[b.estado] || a.num - b.num).map(h => intvItemHTML(h, 'apr')).join('')}</div>`;
}
async function intvMarcarCorregido(id) {
  const u = Session.currentUser, h = (DB.hallazgos || []).find(x => x.id === id); if (!u || !h) return;
  const ta = document.querySelector(`[data-hz-resp="${CSS.escape(id)}"]`), resp = ta ? ta.value.trim() : '';
  if (resp.length < 5) { showToast('Cuéntale al instructor qué hicieron para corregirlo (mínimo 5 caracteres).', 'warn'); if (ta) ta.focus(); return; }
  const cambio = { estado: 'corregido', respuesta: resp.slice(0, 600), respAt: Date.now(), respPor: String(u.name || '').slice(0, 120) };
  try {
    await FB.updateDoc(docRef('lms_hallazgos', id), cambio);
    Object.assign(h, cambio);
    if (ta) ta.blur();
    showToast(`✅ Hallazgo H${h.num} marcado como corregido. El instructor lo verificará.`, 'success');
    intvRefresh(true);
  } catch (e) {
    console.warn('hallazgo', e);
    showToast(e.code === 'permission-denied' ? 'El servidor rechazó el cambio.' : 'No se pudo guardar la corrección.', 'error');
  }
}
function intvVer(id) {
  const h = (DB.hallazgos || []).find(x => x.id === id); if (!h) return;
  const u = Session.currentUser;
  if ($id('view-3d').classList.contains('hidden')) {
    if (!u || u.role !== 'apprentice') return;
    open3DStudio('architect', u.id, null);
    setTimeout(() => intvFocus(h), 400);
  } else intvFocus(h);
}
function intvClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'btn-intv-add') return intvStartPlacing();
  const d = t.dataset;
  if (d.hzVer) intvVer(d.hzVer);
  else if (d.hzCerrar) intvSetEstado(d.hzCerrar, 'cerrado');
  else if (d.hzReabrir) intvSetEstado(d.hzReabrir, 'abierto');
  else if (d.hzDel) intvDelete(d.hzDel);
  else if (d.hzCorr) intvMarcarCorregido(d.hzCorr);
}

// Se llama al abrir el estudio 3D y cada vez que cambian los datos
function intvRefresh(force) {
  try {
    if (Session.studioMode !== 'inspection' && INTV.placing) intvStopPlacing();
    intvSyncPins(force);
    if (Session.studioMode === 'inspection' && $id('view-3d') && !$id('view-3d').classList.contains('hidden')) { intvBindCanvas(); intvRenderInspection(); }
    intvRenderPortal();
  } catch (e) { console.warn('interventoría', e); }
}
window.addEventListener('keydown', e => { if (e.key === 'Escape' && INTV.placing) intvStartPlacing(); });
