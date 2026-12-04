'use strict';
// MODELOS 3D REALISTAS: texturas PBR procedurales, portón seccional completo, operario articulado y montacargas con carga
const _mc = {};
const _tex = { boxes: {} };
const M3 = (c, o) => { const k = c + JSON.stringify(o || {}); return _mc[k] || (_mc[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.1 }, o || {}))); };
function bx(p, w, h, d, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; }
function cyl(p, r, h, m, x, y, z, rx, rz) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), m); o.position.set(x, y, z); o.rotation.x = rx || 0; o.rotation.z = rz || 0; p.add(o); return o; }
const castAll = g => { g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g; };

// Mapa de relieve procedural (ruido) reutilizable
function noiseBump(kind, rep) {
  const key = 'bump_' + kind + '_' + (rep || 1);
  if (_tex[key]) return _tex[key];
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, N, N);
  if (kind === 'carton') {
    for (let py = 0; py < N; py += 6) { x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(0, py, N, 2); }
  }
  const dots = kind === 'asfalto' ? 26000 : 14000;
  for (let i = 0; i < dots; i++) {
    const v = Math.random() > 0.5 ? 255 : 0;
    x.fillStyle = `rgba(${v},${v},${v},${kind === 'concreto' ? 0.05 : 0.12})`;
    const s = 1 + Math.random() * (kind === 'asfalto' ? 3 : 2);
    x.fillRect(Math.random() * N, Math.random() * N, s, s);
  }
  const t = finishTex(new THREE.CanvasTexture(c), false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep || 1, rep || 1);
  return (_tex[key] = t);
}

function boxMaterial(accentColor) {
  const key = accentColor || '#c28546';
  if (_tex.boxes[key]) return _tex.boxes[key];
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d'); x.scale(2, 2);
  x.fillStyle = '#c89b66'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 450; i++) { x.fillStyle = 'rgba(80,50,20,0.08)'; x.fillRect(Math.random() * 256, Math.random() * 256, 4, 2); }
  x.fillStyle = 'rgba(232,202,154,0.8)'; x.fillRect(0, 114, 256, 26); // cinta de embalaje
  x.fillStyle = key; x.fillRect(0, 0, 256, 26); x.fillRect(0, 230, 256, 26); // banda SKU
  x.fillStyle = '#ffffff'; x.fillRect(20, 40, 108, 60);
  x.fillStyle = '#0f172a';
  for (let b = 28; b < 120; b += 5) x.fillRect(b, 48, (b % 3 === 0 ? 3 : 1.5), 32);
  x.font = 'bold 11px monospace'; x.fillText('WMS-SKU', 30, 94);
  x.fillStyle = '#1e293b'; x.font = 'bold 24px sans-serif'; x.fillText('↑↑', 194, 78);
  x.strokeStyle = 'rgba(65,40,18,0.4)'; x.lineWidth = 5; x.strokeRect(2, 2, 252, 252);
  const t = finishTex(new THREE.CanvasTexture(c));
  return (_tex.boxes[key] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, bumpMap: noiseBump('carton'), bumpScale: 0.6 }));
}

function asphaltMaterial() {
  if (_tex.asphalt) return _tex.asphalt;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#252d3a'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5500; i++) {
    x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const t = finishTex(new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
  return (_tex.asphalt = new THREE.MeshStandardMaterial({ map: t, roughness: 0.94, bumpMap: noiseBump('asfalto', 16), bumpScale: 1.4 }));
}

function industrialWallMaterial() {
  if (_tex.wall) return _tex.wall;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#cbd5e1'; x.fillRect(0, 0, 512, 340);
  for (let px = 0; px < 512; px += 16) {
    x.fillStyle = 'rgba(15,23,42,0.08)'; x.fillRect(px, 0, 6, 340);
    x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(px + 6, 0, 3, 340);
  }
  x.fillStyle = '#39a900'; x.fillRect(0, 330, 512, 12);
  x.fillStyle = '#64748b'; x.fillRect(0, 342, 512, 130);
  x.fillStyle = '#facc15'; x.fillRect(0, 472, 512, 40);
  x.fillStyle = '#0f172a';
  for (let px = -40; px < 560; px += 48) {
    x.beginPath(); x.moveTo(px, 512); x.lineTo(px + 24, 512); x.lineTo(px + 48, 472); x.lineTo(px + 24, 472); x.closePath(); x.fill();
  }
  const t = finishTex(new THREE.CanvasTexture(c));
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(4, 1);
  return (_tex.wall = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.35, bumpMap: t, bumpScale: 0.8 }));
}

// Cajas con aristas redondeadas (geometría en caché por tamaño)
const _rbx = {};
function cargoBox(p, color, w, h, d, x, y, z) {
  const k = w + '|' + h + '|' + d;
  const g = _rbx[k] || (_rbx[k] = (typeof THREE.RoundedBoxGeometry === 'function')
    ? new THREE.RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.06)
    : new THREE.BoxGeometry(w, h, d));
  const o = new THREE.Mesh(g, boxMaterial(color)); o.position.set(x, y, z); p.add(o); return o;
}

function palletModel(p, x, y, z, sx) {
  const k = new THREE.Group(), wd = M3(0xb7791f, { roughness: 0.9 }); k.position.set(x, y, z); k.scale.set(sx || 1, 1, 1);
  [-0.46, 0, 0.46].forEach(rz => bx(k, 1.3, 0.085, 0.14, wd, 0, 0.042, rz));
  for (let i = 0; i < 5; i++) bx(k, 0.16, 0.03, 1.1, wd, -0.54 + i * 0.27, 0.105, 0);
  p.add(k); return k;
}

function floorMaterial(w, d) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = Math.min(4096, Math.max(512, Math.round(2048 * d / w))); const x = c.getContext('2d');
  x.fillStyle = '#5d6672'; x.fillRect(0, 0, c.width, c.height);
  // Manchas suaves de concreto (variación de tono a gran escala)
  for (let i = 0; i < 90; i++) {
    const cx = Math.random() * c.width, cy = Math.random() * c.height, r = 60 + Math.random() * 220;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const v = Math.random() < 0.5 ? '255,255,255' : '0,0,0';
    g.addColorStop(0, `rgba(${v},0.05)`); g.addColorStop(1, `rgba(${v},0)`);
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // Agregado fino (grano gris, sin colores)
  for (let i = 0; i < 26000; i++) {
    const v = Math.random() < 0.5 ? 255 : 0;
    x.fillStyle = `rgba(${v},${v},${v},0.045)`;
    x.fillRect(Math.random() * c.width, Math.random() * c.height, 1.5, 1.5);
  }
  x.strokeStyle = 'rgba(15,23,42,0.42)'; x.lineWidth = 2;
  for (let px = 0; px <= c.width; px += c.width / (w / 5)) { x.beginPath(); x.moveTo(px, 0); x.lineTo(px, c.height); x.stroke(); }
  for (let py = 0; py <= c.height; py += c.height / (d / 5)) { x.beginPath(); x.moveTo(0, py); x.lineTo(c.width, py); x.stroke(); }
  x.strokeStyle = '#facc15'; x.lineWidth = 10; x.strokeRect(16, 16, c.width - 32, c.height - 32);
  const t = finishTex(new THREE.CanvasTexture(c));
  // Concreto pulido con laca epóxica: reflejos suaves y micro-relieve
  return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: noiseBump('concreto', Math.max(4, Math.round(w / 6))), bumpScale: 0.35 });
}

function build3DAsset(g, item, wh) {
  const lines = getCargoLines(item), total = cargoTotal(item);
  const colorOfUnit = idx => {
    let acc = 0;
    for (const l of lines) { acc += l.qty; if (idx < acc) { const p = wh.catalog.find(x => x.sku === l.sku); return (p && p.color) || '#c28546'; } }
    return '#c28546';
  };
  const blue = M3(0x1d4ed8, { metalness: 0.5 }), orange = M3(0xf97316), steel = M3(0x94a3b8, { metalness: 0.65, roughness: 0.35 }), dark = M3(0x1e293b), yellow = M3(0xfacc15);
  const t = item.typeId;
  if (typeof isEquipmentItem === 'function' && isEquipmentItem(item)) return buildEquipmentAsset(g, item);
  if (t === 'asset_cold_curtain') return buildColdCurtain(g, item);

  if (t === 'asset_pallet') {
    palletModel(g, 0, 0, 0);
    for (let i = 0; i < Math.min(total, 12); i++) {
      const col = i % 2, row = Math.floor(i / 2) % 2, layer = Math.floor(i / 4);
      cargoBox(g, colorOfUnit(i), 0.56, 0.34, 0.48, col ? 0.3 : -0.3, 0.29 + layer * 0.35, row ? 0.26 : -0.26);
    }
    addItemCollider(item);
  } else if (t === 'asset_rack_heavy' || t === 'asset_rack_picking') {
    const heavy = t === 'asset_rack_heavy', h = heavy ? 4.4 : 2.6, levels = heavy ? 4 : 3;
    const bays = Math.max(1, Math.round(item.w / 2.3)), bw = item.w / bays, zf = item.d / 2 - 0.06;
    for (let f = 0; f <= bays; f++) {
      const fx = -item.w / 2 + f * bw;
      [-zf, zf].forEach(z => { bx(g, 0.09, h, 0.09, blue, fx, h / 2, z); bx(g, 0.26, 0.4, 0.26, yellow, fx, 0.2, z); });
      for (let yy = 0.5, n = 0; yy < h - 0.9; yy += 1.0, n++) { const br = bx(g, 0.03, 2.1, 0.03, M3(0x1e40af), fx, yy + 0.5, 0); br.rotation.x = (n % 2 ? 1 : -1) * Math.atan((2 * zf) / 1.0); }
    }
    const perLevel = cargoCapacity(item) / levels;
    for (let lv = 0; lv < levels; lv++) {
      const y = 0.4 + lv * ((h - 0.8) / (levels - 1));
      [-zf, zf].forEach(z => bx(g, item.w, 0.12, 0.07, orange, 0, y, z));
      const filled = total > lv * perLevel ? Math.ceil((Math.min(perLevel, total - lv * perLevel) / perLevel) * bays) : 0;
      for (let b = 0; b < bays; b++) {
        const cx = -item.w / 2 + (b + 0.5) * bw;
        palletModel(g, cx, y + 0.06, 0, bw / 1.45);
        if (b < filled) for (let k = 0; k < 2; k++) for (let s = 0; s < 2; s++) cargoBox(g, colorOfUnit(Math.floor(lv * perLevel + ((b * 2 + k) * perLevel) / (bays * 2))), bw * 0.36, 0.46, item.d * 0.62, cx + (k ? 1 : -1) * bw * 0.2, y + 0.4 + s * 0.48, 0);
      }
    }
    addItemCollider(item);
  } else if (t === 'asset_dock_in' || t === 'asset_dock_out') {
    const acc = t === 'asset_dock_in' ? 0xf59e0b : 0x39a900;
    bx(g, 3.8, 0.4, 0.5, M3(acc), 0, 3.6, 0);
    bx(g, 3.4, 0.12, 1.4, steel, 0, 0.06, -0.3);
    [-1.5, 1.5].forEach(x => bx(g, 0.3, 0.6, 0.25, dark, x, 0.9, 0.1));
    bx(g, 2.8, 3.2, 4.5, M3(0xe2e8f0), 0, 1.8, -2.8); bx(g, 2.9, 0.15, 4.5, dark, 0, 0.25, -2.8);
    bx(g, 2.84, 0.32, 4.52, M3(acc), 0, 2.35, -2.8);
    bx(g, 2.3, 1.9, 1.6, M3(t === 'asset_dock_in' ? 0x1d4ed8 : 0x16a34a), 0, 1.15, -5.7); bx(g, 2.0, 0.7, 0.05, M3(0x7dd3fc, { metalness: 0.8 }), 0, 1.7, -6.52);
    [-1.3, 1.3].forEach(x => [-1.8, -3.2, -5.6].forEach(z => cyl(g, 0.45, 0.35, M3(0x111827), x, 0.45, z, 0, Math.PI / 2)));
    [-1.2, 1.2].forEach(x => bx(g, 0.2, 0.2, 0.05, M3(0xef4444, { emissive: 0x7f1d1d }), x, 0.9, -0.5));
  } else if (t === 'asset_gate_motor') {
    // Marco fijo + hoja seccional agrupada (panel + 6 franjas + zócalo suben juntos sin flotar)
    [-2.6, 2.6].forEach(x => bx(g, 0.3, 4.2, 0.4, dark, x, 2.1, 0)); bx(g, 5.5, 0.3, 0.4, dark, 0, 4.1, 0);
    const leaf = new THREE.Group();
    bx(leaf, 4.8, 3.8, 0.22, M3(0xf59e0b, { metalness: 0.4 }), 0, 1.9, 0);
    for (let i = 0; i < 6; i++) bx(leaf, 4.8, 0.05, 0.25, M3(0xb45309), 0, 0.4 + i * 0.6, 0);
    bx(leaf, 4.82, 0.32, 0.24, yellow, 0, 0.16, 0);
    g.add(leaf);
    S3D.doors.push({ itemId: item.id, mesh: leaf, type: 'gate', isOpen: false, pos: new THREE.Vector3(item.x, 0, item.z), label: item.label });
  } else if (t === 'asset_door_ped') {
    [-1.0, 1.0].forEach(x => bx(g, 0.14, 2.6, 0.2, dark, x, 1.3, 0)); bx(g, 2.14, 0.14, 0.2, dark, 0, 2.6, 0);
    bx(g, 0.9, 0.26, 0.12, M3(0x16a34a, { emissive: 0x4ade80, emissiveIntensity: 0.7 }), 0, 2.95, 0);
    const pivot = new THREE.Group(); pivot.position.set(-0.9, 0, 0);
    bx(pivot, 1.8, 2.5, 0.12, M3(0x39a900), 0.9, 1.25, 0);
    bx(pivot, 0.5, 0.72, 0.14, M3(0x7dd3fc, { metalness: 0.75, roughness: 0.15 }), 0.9, 1.72, 0);
    bx(pivot, 1.05, 0.07, 0.16, steel, 0.9, 1.05, 0.06);
    g.add(pivot);
    S3D.doors.push({ itemId: item.id, mesh: pivot, type: 'door', isOpen: false, pos: new THREE.Vector3(item.x, 0, item.z), label: item.label });
  } else if (t === 'asset_mezzanine') {
    const w = item.w, d = item.d;
    bx(g, w, 0.22, d, steel, 0, 3.4, 0); bx(g, w - 0.2, 0.03, d - 0.2, M3(0x64748b, { roughness: 0.9 }), 0, 3.52, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => bx(g, 0.22, 3.4, 0.22, dark, sx * (w / 2 - 0.2), 1.7, sz * (d / 2 - 0.2)));
    [[0, d / 2, w, 0.05], [0, -d / 2, w, 0.05], [w / 2, 0, 0.05, d]].forEach(([x, z, bw, bd]) => {
      bx(g, bw, 0.06, bd, yellow, x, 4.45, z); bx(g, bw, 0.05, bd, yellow, x, 4.0, z);
      for (let i = 0; i <= 4; i++) bx(g, 0.06, 1.05, 0.06, yellow, bw > bd ? -w / 2 + (i * w) / 4 : x, 3.97, bw > bd ? z : -d / 2 + (i * d) / 4);
    });
    for (let s = 0; s < PHYS.STEPS; s++) bx(g, PHYS.STAIR_W, 0.08, PHYS.STEP_D - 0.04, M3(0x475569, { metalness: 0.5 }), -w / 2 - 0.9, PHYS.STEP_H * (s + 1), d / 2 - 0.5 - s * PHYS.STEP_D);
    [-w / 2 - 1.8, -w / 2].forEach(x => { const r = bx(g, 0.06, 0.06, 4.9, yellow, x, 2.3, d / 2 - 2.75); r.rotation.x = Math.atan(3.4 / 4.5) * -1; });
    // Estación de auditoría en el 2do nivel
    bx(g, 2.0, 0.85, 0.95, steel, 0.8, 3.95, 0);
    bx(g, 0.65, 0.42, 0.07, M3(0x0f172a, { emissive: 0x39a900, emissiveIntensity: 0.7 }), 0.8, 4.6, -0.2);
    S3D.mezzanines.push({ x: item.x, z: item.z, w, d, rot: item.rotation });
    addMezzanineColliders(item);
  } else if (t === 'asset_cold_door') {
    [-1.2, 1.2].forEach(x => bx(g, 0.22, 2.8, 0.35, M3(0x0284c7, { metalness: 0.4 }), x, 1.4, 0));
    bx(g, 2.62, 0.22, 0.35, M3(0x0284c7), 0, 2.8, 0);
    bx(g, 0.52, 0.32, 0.1, M3(0x0f172a, { emissive: 0x0ea5e9, emissiveIntensity: 0.75 }), 0, 3.12, 0.08);
    bx(g, 0.55, 0.9, 0.45, M3(0xe0f2fe), -1.65, 0.45, 0.2);
    bx(g, 0.35, 0.24, 0.32, M3(0x38bdf8), -1.65, 1.02, 0.2);
    const pivot = new THREE.Group(); pivot.position.set(-1.1, 0, 0);
    bx(pivot, 2.2, 2.65, 0.18, M3(0xbae6fd, { roughness: 0.25, metalness: 0.2 }), 1.1, 1.325, 0);
    bx(pivot, 1.9, 0.14, 0.22, M3(0x0369a1), 1.1, 1.3, 0);
    g.add(pivot);
    S3D.doors.push({ itemId: item.id, mesh: pivot, type: 'cold_door', isOpen: false, pos: new THREE.Vector3(item.x, 0, item.z), label: item.label });
  } else if (t === 'asset_demarc_lane') {
    bx(g, item.w, 0.025, item.d, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.32 }), 0, 0.014, 0);
    [-item.d / 2 + 0.08, item.d / 2 - 0.08].forEach(z => bx(g, item.w, 0.03, 0.14, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), 0, 0.018, z));
    for (let cx = -item.w / 2 + 1.2; cx <= item.w / 2 - 1.2; cx += 2.4) {
      bx(g, 0.9, 0.03, 0.16, new THREE.MeshBasicMaterial({ color: 0x39a900 }), cx, 0.018, 0);
    }
  } else {
    const qc = t === 'asset_qc_table', top = qc ? orange : steel;
    bx(g, item.w, 0.1, item.d, top, 0, 0.95, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => bx(g, 0.08, 0.9, 0.08, dark, sx * (item.w / 2 - 0.1), 0.45, sz * (item.d / 2 - 0.1)));
    bx(g, item.w - 0.2, 0.06, item.d - 0.2, dark, 0, 0.3, 0);
    bx(g, 0.55, 0.36, 0.05, M3(0x0f172a, { emissive: qc ? 0xf59e0b : 0x38bdf8, emissiveIntensity: 0.55 }), -item.w / 4, 1.3, -item.d / 4);
    bx(g, 0.1, 0.2, 0.1, dark, -item.w / 4, 1.12, -item.d / 4);
    cargoBox(g, qc ? '#f97316' : '#10b981', 0.5, 0.32, 0.42, item.w / 4, 1.16, item.d / 6);
    if (!qc) bx(g, 0.7, 0.05, 0.6, M3(0x22c55e), item.w / 4 + 0.3, 1.03, -item.d / 5);
    addItemCollider(item);
  }
}

// Operario articulado con EPP por piezas (cada pieza se ve al ponérsela):
// epp_casco, epp_chaleco, epp_botas, epp_guantes y eppColdGear (chaqueta térmica + pasamontañas)
function capsule(p, r, len, m, x, y, z) {
  const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), m); o.position.set(x, y, z); p.add(o); return o;
}
function rbox(p, w, h, d, r, m, x, y, z) {
  const g = typeof THREE.RoundedBoxGeometry === 'function' ? new THREE.RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o;
}
function buildOperatorModel() {
  const o = new THREE.Group();
  const skin = M3(0xc99a77, { roughness: 0.6 }), hair = M3(0x2b1d14, { roughness: 0.9 });
  const shirt = M3(0x475569, { roughness: 0.85 }), pants = M3(0x1e3a5f, { roughness: 0.9 });
  const sneaker = M3(0xe2e8f0, { roughness: 0.7 }), sole = M3(0x111827, { roughness: 0.9 });
  const vest = M3(0xc6f432, { roughness: 0.6, emissive: 0x4d6b00, emissiveIntensity: 0.25 });
  const reflect = M3(0xe5e7eb, { roughness: 0.25, metalness: 0.6, emissive: 0x777777, emissiveIntensity: 0.3 });
  const helmetM = M3(0xfacc15, { roughness: 0.3, metalness: 0.05 });
  const bootM = M3(0x3f2a1d, { roughness: 0.75 }), glove = M3(0x1f2937, { roughness: 0.8 });
  const thermal = M3(0x1d4ed8, { roughness: 0.7 }), thermalTrim = M3(0x0f172a, { roughness: 0.9 });

  // Piernas (pivote en la cadera)
  ['legL', 'legR'].forEach((name, i) => {
    const leg = new THREE.Group(); leg.name = name; leg.position.set(i ? 0.11 : -0.11, 0.9, 0);
    capsule(leg, 0.075, 0.62, pants, 0, -0.42, 0);
    const tp = capsule(leg, 0.09, 0.6, thermal, 0, -0.42, 0); tp.name = 'eppColdPants'; tp.visible = false;
    const shoes = new THREE.Group(); shoes.name = 'calzado';
    rbox(shoes, 0.13, 0.08, 0.27, 0.03, sneaker, 0, -0.84, 0.04);
    bx(shoes, 0.135, 0.02, 0.28, sole, 0, -0.875, 0.04);
    leg.add(shoes);
    const boots = new THREE.Group(); boots.name = 'epp_botas'; boots.visible = false;
    rbox(boots, 0.15, 0.24, 0.3, 0.04, bootM, 0, -0.77, 0.04);
    bx(boots, 0.155, 0.035, 0.31, sole, 0, -0.87, 0.04);
    bx(boots, 0.156, 0.04, 0.12, M3(0x9ca3af, { metalness: 0.8, roughness: 0.3 }), 0, -0.82, 0.14); // puntera de acero
    leg.add(boots);
    o.add(leg);
  });
  // Torso, cadera y cuello
  rbox(o, 0.38, 0.16, 0.22, 0.05, pants, 0, 0.94, 0);
  rbox(o, 0.42, 0.56, 0.24, 0.09, shirt, 0, 1.22, 0);
  cyl(o, 0.055, 0.1, skin, 0, 1.53, 0);
  // Chaleco reflectivo
  const vestG = new THREE.Group(); vestG.name = 'epp_chaleco'; vestG.visible = false;
  rbox(vestG, 0.45, 0.46, 0.27, 0.08, vest, 0, 1.24, 0);
  [1.12, 1.3].forEach(y => rbox(vestG, 0.46, 0.04, 0.28, 0.015, reflect, 0, y, 0));
  bx(vestG, 0.04, 0.42, 0.005, reflect, -0.08, 1.25, 0.137); bx(vestG, 0.04, 0.42, 0.005, reflect, 0.08, 1.25, 0.137);
  o.add(vestG);
  // Brazos (pivote en el hombro); el derecho lleva la terminal RF
  ['armL', 'armR'].forEach((name, i) => {
    const arm = new THREE.Group(); arm.name = name; arm.position.set(i ? 0.27 : -0.27, 1.45, 0);
    capsule(arm, 0.052, 0.44, shirt, 0, -0.26, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), skin); hand.position.set(0, -0.54, 0.01); hand.name = 'mano'; arm.add(hand);
    const gl = new THREE.Group(); gl.name = 'epp_guantes'; gl.visible = false;
    capsule(gl, 0.062, 0.06, glove, 0, -0.53, 0.01);
    arm.add(gl);
    if (i) {
      const rf = rbox(arm, 0.08, 0.15, 0.035, 0.012, M3(0x0f172a, { roughness: 0.4 }), 0, -0.55, 0.09);
      rf.rotation.x = -0.5;
      bx(arm, 0.06, 0.07, 0.004, M3(0x0f172a, { emissive: 0x22c55e, emissiveIntensity: 1.2 }), 0, -0.53, 0.112).rotation.x = -0.5;
    }
    o.add(arm);
  });
  // Cabeza
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 18), skin); head.scale.set(1, 1.12, 1.02); head.position.y = 1.7; o.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hairM.position.set(0, 1.72, -0.008); hairM.name = 'cabello'; o.add(hairM);
  [-0.045, 0.045].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), M3(0x111827)); e.position.set(x, 1.71, 0.115); o.add(e); });
  bx(o, 0.05, 0.012, 0.01, M3(0x7f1d1d), 0, 1.645, 0.12);
  // Casco con gafas de seguridad
  const helmet = new THREE.Group(); helmet.name = 'epp_casco'; helmet.visible = false;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.155, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), helmetM); shell.position.y = 1.74; helmet.add(shell);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.175, 0.018, 28), helmetM); brim.position.set(0, 1.745, 0.025); helmet.add(brim);
  bx(helmet, 0.03, 0.03, 0.27, helmetM, 0, 1.885, 0);
  const goggles = rbox(helmet, 0.21, 0.05, 0.04, 0.015, M3(0x7dd3fc, { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55 }), 0, 1.71, 0.12);
  goggles.name = 'gafas';
  o.add(helmet);
  // EPP térmico para cuarto frío: chaqueta acolchada y pasamontañas
  const eppGear = new THREE.Group(); eppGear.name = 'eppColdGear'; eppGear.visible = false;
  rbox(eppGear, 0.5, 0.6, 0.31, 0.11, thermal, 0, 1.22, 0);
  [1.02, 1.17, 1.32].forEach(y => rbox(eppGear, 0.51, 0.02, 0.32, 0.01, thermalTrim, 0, y, 0));
  rbox(eppGear, 0.3, 0.09, 0.27, 0.04, thermalTrim, 0, 1.52, 0); // cuello alto
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.14, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), M3(0x1e293b, { roughness: 0.95 }));
  hood.position.set(0, 1.705, -0.005); eppGear.add(hood);
  o.add(eppGear);
  // Caja en manos (visible al transportar mercancía en WMS)
  const cBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.42), boxMaterial('#39a900'));
  cBox.position.set(0, 1.14, 0.42); cBox.visible = false; cBox.name = 'carriedBox'; o.add(cBox);
  return castAll(o);
}

// Muestra en el modelo las piezas de EPP puestas
function applyEPPToOperator(op, epp) {
  if (!op || !epp) return;
  const show = (name, v) => op.traverse(n => { if (n.name === name) n.visible = v; });
  show('epp_casco', !!epp.casco);
  show('epp_chaleco', !!epp.chaleco && !epp.termica);
  show('epp_botas', !!epp.botas); show('calzado', !epp.botas);
  show('epp_guantes', !!epp.guantes); show('mano', !epp.guantes);
  show('eppColdGear', !!epp.termica); show('eppColdPants', !!epp.termica);
  show('cabello', !epp.casco && !epp.termica);
}

function buildForkliftModel() {
  const f = new THREE.Group(), or = M3(0xf59e0b), dk = M3(0x1f2937), gy = M3(0x9ca3af, { metalness: 0.7 });
  bx(f, 1.2, 0.5, 1.7, or, 0, 0.62, -0.1); bx(f, 1.2, 0.7, 0.7, M3(0x374151), 0, 0.78, -0.85);
  bx(f, 0.7, 0.12, 0.6, dk, 0, 0.98, -0.1); bx(f, 0.7, 0.5, 0.1, dk, 0, 1.25, -0.4);
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.4], [0.55, 0.4]].forEach(([x, z]) => bx(f, 0.06, 1.2, 0.06, dk, x, 1.6, z));
  bx(f, 1.2, 0.06, 1.0, dk, 0, 2.2, -0.08);
  const bcn = cyl(f, 0.075, 0.14, new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 }), 0, 2.3, -0.08);
  bcn.name = 'beacon';
  [-0.42, 0.42].forEach(lx => bx(f, 0.16, 0.1, 0.07, M3(0xffffff, { emissive: 0xfef08a, emissiveIntensity: 0.9 }), lx, 0.85, 0.76));
  [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.55], [0.62, -0.55]].forEach(([x, z], idx) => {
    const wGrp = new THREE.Group(); wGrp.position.set(x, 0.3, z); wGrp.name = `wheel_${idx}`;
    cyl(wGrp, 0.3, 0.24, M3(0x111827, { roughness: 0.9 }), 0, 0, 0, 0, Math.PI / 2);
    cyl(wGrp, 0.12, 0.26, gy, 0, 0, 0, 0, Math.PI / 2);
    f.add(wGrp);
  });
  [-0.3, 0.3].forEach(x => bx(f, 0.08, 2.4, 0.1, dk, x, 1.3, 0.95)); bx(f, 0.7, 0.08, 0.1, dk, 0, 2.45, 0.95);
  const forks = new THREE.Group(); forks.name = 'forks'; forks.position.set(0, 0.22, 1.05); f.add(forks);
  bx(forks, 1.0, 0.75, 0.06, dk, 0, 0.3, -0.1); [-0.3, 0.3].forEach(x => bx(forks, 0.12, 0.06, 1.1, gy, x, 0, 0.45));
  // Carga visible sobre horquillas al transportar en simulación
  const fkCargo = new THREE.Group(); fkCargo.name = 'fkCargo'; fkCargo.visible = false;
  palletModel(fkCargo, 0, 0.04, 0.55, 0.85);
  cargoBox(fkCargo, '#f59e0b', 0.92, 0.68, 0.82, 0, 0.5, 0.55);
  forks.add(fkCargo);
  return castAll(f);
}
