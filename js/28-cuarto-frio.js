'use strict';
// =========================================================================
// CUARTO FRÍO COMO ANEXO: va AFUERA de la bodega, pegado a un muro perimetral, y se entra desde la bodega
// por una puerta corrediza abierta en ese muro (3,2 m: pasan los equipos de manutención).
// Cada cuarto frío tiene sus muros aislados (con colisión) y el aprendiz decide si le pone:
//   unidad de refrigeración (evaporador + condensadora), cortina PVC en la puerta y termómetro.
// =========================================================================
const ANEXO = { T: 0.21, PUERTA: 3.2, ALTO: 4.2, MURO: 0.2, AMB: 14, MIN_L: 5, MIN_D: 4 };
const snapMedio = v => Math.round(v * 2) / 2;

// Lado del muro al que se pega, giro del interior (grados, convención de 07-fisica3d) y medidas
function anexoGeom(it) {
  const lado = it.lado || 'E';
  const th = { S: 0, N: 180, E: 90, W: -90 }[lado];
  const alongX = lado === 'N' || lado === 'S';
  const L = alongX ? it.w : it.d, D = alongX ? it.d : it.w;
  const o = { x: it.x, z: it.z, rot: th };
  const puerta = localToWorld(o, 0, -D / 2 - ANEXO.T); // centro de la puerta, sobre el eje del muro de la bodega
  return { lado, th, L, D, o, puerta, a: alongX ? puerta.x : puerta.z };
}
// Pega el cuarto frío por fuera del muro más cercano (y lo normaliza: sin giro, medidas mínimas)
function ajustarAnexo(it, W, Dd) {
  const hw = (W || S3D.w) / 2, hd = (Dd || S3D.d) / 2, T = ANEXO.T;
  const rot = ((Math.round((Number(it.rotation) || 0) / 90) % 4) + 4) % 4;
  if (rot % 2 === 1) { const t = it.w; it.w = it.d; it.d = t; }
  it.rotation = 0;
  it.w = Math.max(ANEXO.MIN_L, Number(it.w) || 10); it.d = Math.max(ANEXO.MIN_D, Number(it.d) || 7);
  const dist = { N: Math.abs(it.z + hd), S: Math.abs(it.z - hd), W: Math.abs(it.x + hw), E: Math.abs(it.x - hw) };
  const lado = Object.keys(dist).sort((a, b) => dist[a] - dist[b])[0];
  const lim = (v, half, e) => (e >= half ? 0 : Math.max(-half + e, Math.min(half - e, snapMedio(v))));
  if (lado === 'N' || lado === 'S') {
    it.x = lim(it.x, hw, it.w / 2);
    it.z = (lado === 'N' ? -1 : 1) * (hd + T + it.d / 2);
  } else {
    it.z = lim(it.z, hd, it.d / 2);
    it.x = (lado === 'W' ? -1 : 1) * (hw + T + it.w / 2);
  }
  it.lado = lado;
  return it;
}
// Bodegas antiguas: el cuarto frío estaba DENTRO (encima de lo que hubiera) con una puerta suelta.
// Se saca al muro más cercano; la puerta suelta se quita (ahora va en el muro) y una cortina suelta pasa al cuarto.
function migrarFrio(items) {
  const frios = items.filter(i => i.role === 'cold_room');
  if (!frios.length) return items.filter(i => i.role !== 'cold_door' && i.role !== 'cold_curtain');
  if (items.some(i => i.role === 'cold_curtain')) frios.forEach(f => { if (f.cortina === undefined) f.cortina = true; });
  return items.filter(i => i.role !== 'cold_door' && i.role !== 'cold_curtain');
}
function ajustarAnexos() {
  if (S3D.items.some(i => i.role === 'cold_door' || i.role === 'cold_curtain')) S3D.items = migrarFrio(S3D.items);
  S3D.items.forEach(i => { if (i.role === 'cold_room') ajustarAnexo(i); });
  S3D._coldPrev = S3D.coldRT || {};
  S3D.coldRT = {};
}
// Vista previa al colocar: el fantasma ya aparece pegado al muro
function snapGhostAnexo(pt, t, rot) {
  const tmp = ajustarAnexo({ x: pt.x, z: pt.z, w: t.w, d: t.d, rotation: rot });
  return { x: tmp.x, z: tmp.z };
}
// Vano en el muro de la bodega para cada cuarto frío
function vanosFrio(W, Dd) {
  return S3D.items.filter(i => i.role === 'cold_room').map(it => {
    const g = anexoGeom(it);
    return { side: g.lado, min: g.a - ANEXO.PUERTA / 2, max: g.a + ANEXO.PUERTA / 2, itemId: it.id };
  });
}
// ¿El punto está dentro de un cuarto frío? (para poder llevar racks y estibas adentro)
function dentroAnexo(x, z, exceptId) {
  return S3D.items.some(r => r.role === 'cold_room' && r.id !== exceptId && Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.d / 2);
}

// ---------------- Modelo 3D del anexo ----------------
function buildColdAnnex(g, it) {
  const G = anexoGeom(it), L = G.L, D = G.D, M = ANEXO.MURO, H = ANEXO.ALTO, P = ANEXO.PUERTA, T = ANEXO.T;
  const a = new THREE.Group(); a.rotation.y = (G.th * Math.PI) / 180; g.add(a);
  const panel = M3(0xf1f5f9, { roughness: 0.45, metalness: 0.1 }), azul = M3(0x0284c7, { metalness: 0.4, roughness: 0.35 });
  const acero = M3(0x94a3b8, { metalness: 0.65, roughness: 0.35 }), oscuro = M3(0x1e293b);
  // Losa (afuera el patio está más bajo) y muros de panel aislado
  bx(a, L, 0.2, D, M3(0xcbd5e1, { roughness: 0.7 }), 0, -0.1, 0);
  const muro = (lx, lz, w, d) => { bx(a, w, H, d, panel, lx, H / 2, lz); bx(a, w + 0.02, 0.18, d + 0.02, azul, lx, H - 0.09, lz); bx(a, w + 0.02, 0.25, d + 0.02, azul, lx, 0.125, lz);
    const p = localToWorld(G.o, lx, lz); addBoxCollider(p.x, p.z, w, d, G.th); };
  muro(-L / 2 + M / 2, 0, M, D);
  muro(L / 2 - M / 2, 0, M, D);
  muro(0, D / 2 - M / 2, L, M);
  // Juntas verticales de los paneles (por fuera)
  for (let x = -L / 2 + 1.2; x < L / 2 - 0.4; x += 1.2) bx(a, 0.03, H - 0.4, 0.02, M3(0xcbd5e1), x, H / 2, D / 2 + 0.005);
  // Marco de la puerta en el muro de la bodega
  const zw = -D / 2 - T;
  [-1, 1].forEach(s => bx(a, 0.22, 3.95, 0.5, azul, s * (P / 2 + 0.11), 1.975, zw));
  bx(a, P + 0.66, 0.24, 0.5, azul, 0, 3.97, zw);
  // Puerta corrediza aislada del lado de la bodega (se desliza sobre su riel)
  const zp = -D / 2 - 0.42 - 0.12;
  bx(a, 2 * P + 0.8, 0.12, 0.16, acero, P / 2, 3.86, zp - 0.02);
  const slide = new THREE.Group(); slide.position.set(0, 0, zp); a.add(slide);
  bx(slide, P + 0.24, 3.7, 0.14, M3(0xe0f2fe, { roughness: 0.3 }), 0, 1.86, 0);
  bx(slide, P + 0.28, 0.14, 0.18, azul, 0, 3.7, 0); bx(slide, P + 0.28, 0.3, 0.18, M3(0xfacc15), 0, 0.16, 0);
  bx(slide, 0.6, 0.45, 0.16, M3(0x7dd3fc, { metalness: 0.7, roughness: 0.1 }), 0, 2.2, 0);
  bx(slide, 0.08, 0.9, 0.12, oscuro, P / 2 - 0.25, 1.3, -0.12);
  const door = { itemId: it.id, mesh: slide, type: 'cold_door', slide: P + 0.2, isOpen: false, pos: new THREE.Vector3(G.puerta.x, 0, G.puerta.z), label: 'Puerta ' + (it.label || 'Cuarto Frío') };
  S3D.doors.push(door);
  const rt = { item: it, door, doorPos: G.puerta, strips: null, termo: null };
  // Cortina PVC por dentro de la puerta (se cruza caminando o con el equipo)
  if (it.cortina) {
    const zc = -D / 2 + 0.18;
    bx(a, P + 0.3, 0.12, 0.14, acero, 0, 3.78, zc);
    const strips = new THREE.Group(); a.add(strips);
    const mat = new THREE.MeshStandardMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.4, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const n = Math.round(P / 0.2);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Group(); p.position.set(-P / 2 + (i + 0.5) * (P / n), 3.72, zc + (i % 2) * 0.03); strips.add(p);
      const m = new THREE.Mesh(new THREE.BoxGeometry(P / n + 0.03, 3.66, 0.006), mat); m.position.y = -1.83; p.add(m);
    }
    rt.strips = strips;
  }
  // Unidad de refrigeración: evaporador adentro (con ventiladores) y condensadora afuera, unidos por tubería
  if (it.unidadFrio) {
    const ew = Math.min(3.2, L - 1.2);
    bx(a, ew, 0.75, 0.9, M3(0xf8fafc, { roughness: 0.4 }), 0, H - 0.75, D / 2 - M - 0.45);
    for (let k = -1; k <= 1; k++) {
      const f = cyl(a, 0.26, 0.06, M3(0x334155), k * (ew / 3), H - 0.75, D / 2 - M - 0.92, Math.PI / 2, 0);
      void f;
    }
    bx(a, 2.4, 1.3, 1.1, M3(0x9ca3af, { metalness: 0.5, roughness: 0.4 }), 0, 0.65, D / 2 + 0.75);
    [-0.55, 0.55].forEach(x => cyl(a, 0.42, 0.05, M3(0x111827), x, 1.33, D / 2 + 0.75));
    bx(a, 0.12, 0.12, 0.9, M3(0xb45309, { metalness: 0.7 }), 0.8, 2.6, D / 2 + 0.3);
    bx(a, 0.12, 1.4, 0.12, M3(0xb45309, { metalness: 0.7 }), 0.8, 1.95, D / 2 + 0.75);
    const p = localToWorld(G.o, 0, D / 2 + 0.75); addBoxCollider(p.x, p.z, 2.4, 1.1, G.th);
    const lab = typeof makeTargetLabelSprite === 'function' ? makeTargetLabelSprite('Unidad de frío') : null;
    if (lab) { lab.scale.set(2.6, 0.65, 1); lab.position.set(0, 2.1, D / 2 + 0.75); a.add(lab); }
  }
  // Termómetro digital junto a la puerta, del lado de la bodega
  if (it.termometro) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    bx(a, 0.82, 0.48, 0.06, oscuro, -P / 2 - 0.85, 1.7, -D / 2 - 0.42 - 0.03);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.37), new THREE.MeshBasicMaterial({ map: tex }));
    pl.rotation.y = Math.PI; pl.position.set(-P / 2 - 0.85, 1.7, -D / 2 - 0.42 - 0.07); a.add(pl);
    rt.termo = { c, ctx: c.getContext('2d'), tex, t: 0 };
  }
  const prev = (S3D._coldPrev || {})[it.id];
  rt.temp = prev ? prev.temp : (it.unidadFrio ? COLD.SET : ANEXO.AMB);
  rt.max = prev ? prev.max : rt.temp;
  rt.alarmed = prev ? prev.alarmed : false;
  S3D.coldRT[it.id] = rt;
  dibujarTermo(rt);
}
function dibujarTermo(rt) {
  if (!rt.termo) return;
  const { ctx, tex } = rt.termo, t = rt.temp;
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = t > COLD.QUIEBRE ? '#f87171' : t > COLD.ALARMA ? '#fbbf24' : '#7dd3fc';
  ctx.font = 'bold 64px JetBrains Mono, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${t.toFixed(1)}°`, 128, 58);
  ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText(`${String(rt.item.label || 'CUARTO FRÍO').toUpperCase().slice(0, 18)} · META ${COLD.SET}°C`, 128, 108);
  tex.needsUpdate = true;
}

// ---------------- Simulación: temperatura por cuarto ----------------
function resetColdSim() {
  Object.values(S3D.coldRT || {}).forEach(rt => { rt.temp = rt.item.unidadFrio ? COLD.SET : ANEXO.AMB; rt.max = rt.temp; rt.alarmed = false; dibujarTermo(rt); });
  S3D.coldTemp = COLD.SET; S3D.coldMax = COLD.SET; S3D.coldOpenSecs = 0; S3D.coldAlarmed = false;
}
function coldCurtainNearDoor() { const r = Object.values(S3D.coldRT || {}); return r.length > 0 && r.every(x => x.item.cortina); }
function updateColdRoom(dt) {
  const hud = $id('hud-3d-cold'), rts = Object.values(S3D.coldRT || {});
  if (!rts.length) { if (hud) hud.classList.add('hidden'); return; }
  const P = S3D.playerPos;
  let cerca = null, dmin = Infinity, maxAll = -Infinity;
  rts.forEach(rt => {
    const it = rt.item, open = !!(rt.door && rt.door.isOpen);
    if (open) { S3D.coldOpenSecs = (S3D.coldOpenSecs || 0) + dt; rt.temp = Math.min(ANEXO.AMB, rt.temp + dt * (it.cortina ? 0.03 : 0.25)); }
    if (it.unidadFrio) { if (!open) rt.temp = Math.max(COLD.SET, rt.temp - dt * 0.12); }
    else rt.temp = Math.min(ANEXO.AMB, rt.temp + dt * 0.05); // sin unidad de refrigeración no hay frío
    rt.max = Math.max(rt.max, rt.temp); maxAll = Math.max(maxAll, rt.max);
    if (it.unidadFrio && it.termometro && rt.temp > COLD.ALARMA && !rt.alarmed && Session.studioMode === 'simulation') {
      rt.alarmed = true; sfx.err();
      showToast(`🌡️ ${it.label} subió a ${rt.temp.toFixed(1)} °C: cierra la puerta${it.cortina ? '' : ' (una cortina PVC evita esta pérdida)'}.`, 'warn');
    }
    if (rt.strips) {
      const near = Math.hypot(rt.doorPos.x - P.x, rt.doorPos.z - P.z) < 2.4;
      rt.strips.children.forEach((p, i) => { p.rotation.x += ((near ? 0.55 * (i % 2 ? 1 : -1) : Math.sin(simTime * 2 + i) * 0.02) - p.rotation.x) * 0.15; });
    }
    if (rt.termo && (rt.termo.t += dt) > 0.5) { rt.termo.t = 0; dibujarTermo(rt); }
    const d = Math.hypot(it.x - P.x, it.z - P.z); if (d < dmin) { dmin = d; cerca = rt; }
  });
  S3D.coldTemp = cerca.temp; S3D.coldMax = maxAll; S3D.coldAlarmed = rts.some(r => r.alarmed);
  if (hud) {
    const it = cerca.item, open = cerca.door && cerca.door.isOpen, t = cerca.temp;
    const c = t > COLD.QUIEBRE ? 'text-red-400' : t > COLD.ALARMA ? 'text-amber-300' : 'text-sky-300';
    hud.classList.remove('hidden');
    hud.innerHTML = (it.termometro ? `❄️ <strong class="${c}">${t.toFixed(1)} °C</strong>` : '🌡️ <span class="text-amber-300">sin termómetro</span>')
      + ` ${open ? '🚪<strong class="text-amber-300">abierta</strong>' : '🚪cerrada'}`
      + (it.cortina ? ' · 🎐' : ' · <span class="text-amber-300">sin cortina</span>')
      + (it.unidadFrio ? '' : ' · <span class="text-red-400">sin unidad de frío</span>');
    hud.title = `${it.label}: meta ${COLD.SET} °C. Sin termómetro no puedes controlar la temperatura; sin unidad de refrigeración el cuarto no enfría; la cortina PVC frena la pérdida de frío con la puerta abierta.`;
  }
  if (S3D.equip && S3D.equip.combustion && playerInColdRoom()) warnGas();
}

// ---------------- Validador y panel de propiedades ----------------
function alertasFrio() {
  const out = [], frios = S3D.items.filter(i => i.role === 'cold_room');
  frios.forEach(it => {
    const n = it.label || 'Cuarto frío';
    if (!it.unidadFrio) out.push(`🚨 ${n}: sin unidad de refrigeración no enfría (agrégala en sus propiedades).`);
    if (!it.termometro) out.push(`⚠️ ${n}: sin termómetro no puedes controlar ni registrar la temperatura.`);
    if (!it.cortina) out.push(`ℹ️ ${n}: sin cortina PVC se escapa el frío cada vez que abres la puerta. Tú decides si la pones.`);
    const g = anexoGeom(it), v = { min: g.a - ANEXO.PUERTA / 2, max: g.a + ANEXO.PUERTA / 2 };
    if (S3D.wallOpenings.some(o => o.itemId !== it.id && o.side === g.lado && o.min < v.max && o.max > v.min)) out.push(`🚨 ${n}: su puerta queda sobre otro vano del muro (muelle, portón o puerta). Muévelo.`);
    if (frios.some(o => o !== it && Math.abs(o.x - it.x) < (o.w + it.w) / 2 && Math.abs(o.z - it.z) < (o.d + it.d) / 2)) out.push(`🚨 ${n}: se superpone con otro cuarto frío.`);
  });
  return out;
}
function panelFrioProps(it) {
  const p = $id('item-props-panel'); if (!p) return;
  let box = $id('prop-frio');
  if (!box) {
    box = document.createElement('div'); box.id = 'prop-frio'; box.className = 'space-y-1 text-[11px] text-slate-200 border-t border-slate-800 pt-2';
    const hint = p.querySelector('p'); p.insertBefore(box, hint || null);
    box.addEventListener('change', e => {
      const k = e.target.dataset.frio, cur = S3D.items.find(x => x.id === S3D.selectedId); if (!k || !cur) return;
      if (typeof pushUndoState === 'function') pushUndoState();
      cur[k] = e.target.checked; sync3DItems();
    });
  }
  if (!it || it.role !== 'cold_room') { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const row = (k, t, d) => `<label class="flex items-start gap-2 cursor-pointer"><input type="checkbox" data-frio="${k}" ${it[k] ? 'checked' : ''} class="mt-0.5 accent-sky-400"><span><strong>${t}</strong><br><span class="text-slate-400 text-[10px]">${d}</span></span></label>`;
  box.innerHTML = `<div class="font-bold text-sky-300 uppercase text-[10px]">❄️ Equipamiento de este cuarto frío</div>
    ${row('unidadFrio', 'Unidad de refrigeración', 'Evaporador adentro y condensadora afuera. Sin ella no enfría.')}
    ${row('cortina', 'Cortina PVC en la puerta', 'Frena la pérdida de frío al abrir. Se cruza caminando o con el equipo.')}
    ${row('termometro', 'Termómetro / registrador', 'Muestra la temperatura junto a la puerta.')}
    <div class="text-[10px] text-slate-500">Va afuera, pegado al muro: arrástralo a otro muro o a lo largo de él. La puerta corrediza de 3,2 m queda en el muro, con acceso desde la bodega y paso para los equipos de manutención.</div>`;
}
