'use strict';
// EDITOR 3D: fantasma de colocación, arrastrar, flechas, girar, duplicar, propiedades y Deshacer/Rehacer (Ctrl+Z / Ctrl+Y)
const snap5 = v => Math.round(v * 2) / 2;
const isArch = () => Session.studioMode === 'architect';
const selItem = () => S3D.items.find(i => i.id === S3D.selectedId);
const ext = (o, rot) => { const sw = Math.round(((Number(rot) || 0) % 180) / 90) % 2 === 1; return { ew: sw ? o.d : o.w, ed: sw ? o.w : o.d }; };

const EditorHistory = { undo: [], redo: [], limit: 25 };
function resetEditorHistory() {
  EditorHistory.undo = [];
  EditorHistory.redo = [];
  updateUndoRedoButtons();
}
function pushUndoState() {
  EditorHistory.undo.push(JSON.stringify(S3D.items));
  if (EditorHistory.undo.length > EditorHistory.limit) EditorHistory.undo.shift();
  EditorHistory.redo = [];
  updateUndoRedoButtons();
}
function undoEditor() {
  if (!isArch() || !EditorHistory.undo.length) return;
  EditorHistory.redo.push(JSON.stringify(S3D.items));
  S3D.items = JSON.parse(EditorHistory.undo.pop());
  if (!selItem()) S3D.selectedId = null;
  sync3DItems();
  updateUndoRedoButtons();
  showToast('↶ Acción deshecha.', 'info');
}
function redoEditor() {
  if (!isArch() || !EditorHistory.redo.length) return;
  EditorHistory.undo.push(JSON.stringify(S3D.items));
  S3D.items = JSON.parse(EditorHistory.redo.pop());
  if (!selItem()) S3D.selectedId = null;
  sync3DItems();
  updateUndoRedoButtons();
  showToast('↷ Acción rehecha.', 'info');
}
function updateUndoRedoButtons() {
  const u = $id('btn-3d-undo'), r = $id('btn-3d-redo');
  if (u) u.disabled = EditorHistory.undo.length === 0;
  if (r) r.disabled = EditorHistory.redo.length === 0;
}

function spotBusy(x, z, t, rot, ignoreId) {
  if (t.category === 'zone') return false;
  const a = ext(t, rot);
  return S3D.items.some(o => { if (o.id === ignoreId || o.category === 'zone') return false; const b = ext(o, o.rotation); return Math.abs(x - o.x) < (a.ew + b.ew) / 2 - 0.05 && Math.abs(z - o.z) < (a.ed + b.ed) / 2 - 0.05; });
}
function updateGhost(pt) {
  const t = S3D.activeTool;
  if (!t || !isArch()) { if (S3D.ghostMesh) S3D.ghostMesh.visible = false; return; }
  if (!S3D.ghostMesh) { S3D.ghostMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false })); S3D.scene.add(S3D.ghostMesh); }
  if (pt) S3D.ghostPt = { x: snap5(pt.x), z: snap5(pt.z) };
  if (pt && t.role === 'cold_room' && typeof snapGhostAnexo === 'function') S3D.ghostPt = snapGhostAnexo(S3D.ghostPt, t, S3D.previewRot);
  if (!S3D.ghostPt) return;
  const g = S3D.ghostMesh, h = t.category === 'zone' ? 0.08 : t.role === 'rack' ? 2.2 : t.role === 'picking_rack' ? 1.3 : t.role === 'mezzanine' ? 3.4 : 0.8;
  g.scale.set(t.w, h, t.d); g.position.set(S3D.ghostPt.x, h / 2, S3D.ghostPt.z); g.rotation.y = (S3D.previewRot * Math.PI) / 180;
  S3D.ghostBusy = spotBusy(S3D.ghostPt.x, S3D.ghostPt.z, t, S3D.previewRot, null);
  g.material.color.set(S3D.ghostBusy ? 0xef4444 : 0x1565c0); g.visible = true;
}
const deleteSelected = () => {
  if (!S3D.selectedId) return;
  pushUndoState();
  S3D.items = S3D.items.filter(x => x.id !== S3D.selectedId);
  S3D.selectedId = null;
  sync3DItems();
  if (typeof window.updateArchitectActionBar === 'function') window.updateArchitectActionBar();
};
function duplicateSelected() {
  const it = selItem(); if (!it) return;
  pushUndoState();
  const c = JSON.parse(JSON.stringify(it)); c.id = uid('it'); c.x = Math.min(S3D.w / 2, it.x + 1.5); c.z = it.z + 1.5;
  S3D.items.push(c); S3D.selectedId = c.id; sync3DItems(); showToast('Duplicado. Arrástralo a su lugar.', 'info');
}
function rotateSelectedOrGhost() {
  const it = selItem();
  if (it) { pushUndoState(); it.rotation = ((Number(it.rotation) || 0) + 90) % 360; sync3DItems(); }
  else { S3D.previewRot = (S3D.previewRot + 90) % 360; updateGhost(null); }
}

function bind3DCanvasEvents(canvas) {
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let drag = null;
  const pick = e => { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, S3D.camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; };
  canvas.addEventListener('pointermove', e => {
    if (!isArch()) return;
    const pt = pick(e); if (!pt) return;
    if (drag) {
      const it = selItem(); if (!it) return;
      const nx = snap5(pt.x - drag.ox), nz = snap5(pt.z - drag.oz);
      // Se puede llevar mercancía, racks y equipos dentro de un cuarto frío anexo (que está afuera del muro)
      if (typeof dentroAnexo === 'function' && dentroAnexo(nx, nz, it.id)) { it.x = nx; it.z = nz; }
      else { it.x = Math.max(-S3D.w / 2, Math.min(S3D.w / 2, nx)); it.z = Math.max(-S3D.d / 2, Math.min(S3D.d / 2, nz)); }
      const grp = S3D.itemsGroup.children.find(c => c.userData.itemId === it.id); if (grp) grp.position.set(it.x, 0, it.z);
      drag.moved = true; return;
    }
    updateGhost(pt);
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const pt = pick(e); if (!pt) return;
    if (!isArch()) return; // en simulación el clic-para-caminar lo maneja bindMouseCameraControls (distingue clic de arrastre)
    if (S3D.activeTool) {
      updateGhost(pt);
      if (S3D.ghostBusy) return showToast('Ese espacio está ocupado.', 'warn');
      pushUndoState();
      const t = S3D.activeTool;
      const it = { id: uid('it'), category: t.category, typeId: t.id, role: t.role, label: t.name, color: t.color || '#3b82f6', x: S3D.ghostPt.x, z: S3D.ghostPt.z, w: t.w, d: t.d, pallets: t.pallets || 0, rotation: S3D.previewRot };
      if (t.aviso) { it.aviso = t.aviso; it.montaje = t.montaje || 'poste'; }
      if (t.storage) it.cargo = { lines: [] };
      S3D.items.push(it); S3D.selectedId = it.id; sfx.beep(520, 0.06, 'triangle');
      if (!e.shiftKey) { S3D.activeTool = null; updateGhost(null); showToast('Colocado ✔ Arrástralo para moverlo · Shift+clic para seguir colocando.', 'success'); }
      sync3DItems(); return;
    }
    const hits = ray.intersectObjects(S3D.itemsGroup.children, true);
    let id = null; if (hits.length) { let o = hits[0].object; while (o && !o.userData.itemId) o = o.parent; id = o ? o.userData.itemId : null; }
    S3D.selectedId = id; sync3DItems();
    const it = selItem();
    if (it) { drag = { ox: pt.x - it.x, oz: pt.z - it.z, x0: it.x, z0: it.z, snapBefore: JSON.stringify(S3D.items), moved: false }; S3D.controls.enabled = false; canvas.style.cursor = 'grabbing'; }
  });
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag, it = selItem(); drag = null; S3D.controls.enabled = true; canvas.style.cursor = '';
    if (it && d.moved) {
      if (spotBusy(it.x, it.z, it, it.rotation, it.id)) {
        it.x = d.x0; it.z = d.z0; showToast('Espacio ocupado: volvió a su lugar.', 'warn');
      } else {
        EditorHistory.undo.push(d.snapBefore);
        if (EditorHistory.undo.length > EditorHistory.limit) EditorHistory.undo.shift();
        EditorHistory.redo = [];
        updateUndoRedoButtons();
      }
      sync3DItems();
    }
  });
}

window.addEventListener('keydown', e => {
  if (!isArch() || $id('view-3d').classList.contains('hidden') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const it = selItem(), k = e.key;
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redoEditor(); else undoEditor();
  } else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'y') {
    e.preventDefault(); redoEditor();
  } else if (k === 'Escape') {
    S3D.activeTool = null; updateGhost(null); S3D.selectedId = null; sync3DItems();
  } else if (k === 'r' || k === 'R') rotateSelectedOrGhost();
  else if ((k === 'Delete' || k === 'Backspace') && it) deleteSelected();
  else if ((e.ctrlKey || e.metaKey) && (k === 'd' || k === 'D')) { e.preventDefault(); duplicateSelected(); }
  else if (it && k.startsWith('Arrow')) {
    e.preventDefault(); pushUndoState();
    const st = e.shiftKey ? 2 : 0.5;
    it.x += k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0; it.z += k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0; sync3DItems();
  }
});

$on('btn-3d-rotate', 'click', rotateSelectedOrGhost);
$on('btn-3d-delete', 'click', deleteSelected);
$on('btn-3d-undo', 'click', undoEditor);
$on('btn-3d-redo', 'click', redoEditor);
$on('btn-prop-dup', 'click', duplicateSelected);
$on('btn-prop-del', 'click', deleteSelected);
$on('btn-3d-select-tool', 'click', () => updateGhost(null));

// Piezas que el aprendiz puede redimensionar (además de zonas y señales). Las puertas, muelles, estibas y
// equipos tienen medidas reales fijas; se mueven, giran y colorean.
const REDIMENSIONABLES = { asset_rack_heavy: [2, 30, 1, 4], asset_rack_picking: [2, 30, 1, 4], asset_mezzanine: [3, 20, 3, 20], asset_qc_table: [1, 6, 0.6, 3], asset_packing_station: [1, 6, 0.6, 3], asset_demarc_lane: [1, 60, 0.6, 6] };
const esMedible = it => it.category === 'zone' || !!REDIMENSIONABLES[it.typeId] || (typeof senalRedimensionable === 'function' && senalRedimensionable(it));
// Color: todo menos los equipos de manutención (modelos de fábrica), las señales (colores NTC) y el cuarto frío
const esColoreable = it => !(typeof isEquipmentItem === 'function' && isEquipmentItem(it)) && !(typeof isSenal === 'function' && isSenal(it)) && it.role !== 'cold_room';
// Las zonas guardan su color en «color»; las piezas 3D en «tinte» (si no tiene, conserva el de fábrica)
const campoColor = it => it.category === 'zone' ? 'color' : 'tinte';
const colorDeFabrica = it => { const t = typeof ASSETS_3D !== 'undefined' && ASSETS_3D.find(a => a.id === it.typeId); return (t && t.color) || ''; };
const aHex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#94a3b8';

function updateItemPanel() {
  const p = $id('item-props-panel'), it = selItem(); if (!p) return;
  actualizarPanelEdificio();
  if (!it || !isArch()) return p.classList.add('hidden');
  p.classList.remove('hidden');
  $id('prop-label').value = it.label; $id('prop-x').value = it.x; $id('prop-z').value = it.z; $id('prop-w').value = it.w; $id('prop-d').value = it.d;
  $id('prop-w').disabled = $id('prop-d').disabled = !esMedible(it);
  $id('prop-color-box').classList.toggle('hidden', !esColoreable(it));
  $id('prop-color').value = aHex(it[campoColor(it)]);
  if (typeof panelFrioProps === 'function') panelFrioProps(it);
  if (typeof panelSenalProps === 'function') panelSenalProps(it);
}
['prop-label', 'prop-x', 'prop-z', 'prop-w', 'prop-d'].forEach(id => $on(id, 'change', () => {
  const it = selItem(); if (!it) return;
  pushUndoState();
  it.label = $id('prop-label').value.trim() || it.label; it.x = Number($id('prop-x').value) || 0; it.z = Number($id('prop-z').value) || 0;
  const lim = REDIMENSIONABLES[it.typeId], acot = (v, a, b, def) => Math.min(b, Math.max(a, Number(v) || def));
  if (it.category === 'zone') { it.w = Math.max(2, Number($id('prop-w').value) || it.w); it.d = Math.max(2, Number($id('prop-d').value) || it.d); }
  else if (lim) {
    it.w = acot($id('prop-w').value, lim[0], lim[1], it.w); it.d = acot($id('prop-d').value, lim[2], lim[3], it.d);
    // La capacidad del rack crece con su largo (posiciones de estiba por nivel)
    const t = ASSETS_3D.find(a => a.id === it.typeId);
    if (t && t.storage && t.pallets) it.pallets = Math.max(1, Math.round(t.pallets * it.w / t.w));
  }
  else if (typeof senalRedimensionable === 'function' && senalRedimensionable(it)) { it.w = Math.max(0.1, Number($id('prop-w').value) || it.w); it.d = Math.max(0.05, Number($id('prop-d').value) || it.d); }
  sync3DItems();
}));
$on('prop-color', 'change', () => {
  const it = selItem(); if (!it || !esColoreable(it)) return;
  pushUndoState(); it[campoColor(it)] = $id('prop-color').value; sync3DItems();
});
$on('btn-prop-color-reset', 'click', e => {
  e.preventDefault();
  const it = selItem(); if (!it || !esColoreable(it)) return;
  pushUndoState();
  const def = it.category === 'zone' ? colorDeFabrica(it) : '';
  if (def) it.color = def; else delete it[campoColor(it)];
  sync3DItems();
});

// ---- Tamaño del edificio: lo decide el aprendiz (16 a 120 m por lado) ----
function actualizarPanelEdificio() {
  const box = $id('edificio-panel'); if (!box) return;
  box.classList.toggle('hidden', !isArch());
  const w = $id('edif-w'), d = $id('edif-d');
  if (document.activeElement !== w) w.value = S3D.w;
  if (document.activeElement !== d) d.value = S3D.d;
  $id('edif-area').textContent = `Área: ${(S3D.w * S3D.d).toLocaleString('es-CO')} m²`;
}
['edif-w', 'edif-d'].forEach(id => $on(id, 'change', () => {
  const v = Math.round(Number($id(id).value));
  if (!(v >= 16 && v <= 120)) { showToast('El edificio debe medir entre 16 y 120 m por lado.', 'warn'); return actualizarPanelEdificio(); }
  if (id === 'edif-w') S3D.w = v; else S3D.d = v;
  const fuera = S3D.items.filter(it => it.role !== 'cold_room' && (Math.abs(it.x) > S3D.w / 2 + 0.5 || Math.abs(it.z) > S3D.d / 2 + 0.5)).length;
  if (fuera) showToast(`${fuera} objeto(s) quedaron por fuera del edificio: muévelos adentro.`, 'warn');
  sync3DItems();
}));
