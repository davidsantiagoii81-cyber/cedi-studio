'use strict';
// =========================================================================
// RUTEO: salida a la ciudad 3D para entregar los pedidos.
// El aprendiz conduce su camión (W/S acelera y frena, A/D gira, B cinturón, E entrega),
// respeta 50 km/h urbanos y 30 km/h en zona escolar (Ley 2251 de 2022) y los semáforos.
// Cada infracción queda como un comparendo de referencia (Ley 769 de 2002, art. 131):
//   C.29 exceso de velocidad · D.04 no detenerse ante el semáforo en rojo · C.06 sin cinturón.
// Al entregar se revisa el cargue: si otra entrega tapa la estiba (LIFO roto) hay que reacomodar.
// =========================================================================
const CITY_B = 36, CITY_RW = 12, CITY_N = 3; // tamaño de manzana, ancho de vía y calles a cada lado del centro
const CITY_DEPOT = { x: 0, z: CITY_N * CITY_B + 34 };
const ESCUELA = { x0: -CITY_B - 7, x1: 7, z0: -CITY_B - 7, z1: 7 }; // manzana del colegio y sus vías
const LIGHTS = ['-2,-2', '0,-2', '2,-2', '-1,-1', '1,-1', '-2,0', '0,0', '2,0', '-1,1', '1,1', '0,2', '-2,2', '2,2'];

// ----------------------------------------------------------------- utilidades de la ciudad
const stopGrid = s => ({ i: Math.min(s.cx, CITY_N - 1) + 0.5, j: CITY_N - s.cz });
const stopBay = s => { const g = stopGrid(s); return { x: g.i * CITY_B, z: g.j * CITY_B + CITY_RW / 2 - 2.2 }; };
// Distancia del plan en cuadras: desde el CEDI, por cada parada en el orden dado y de regreso
function distanciaRuta(stops, route) {
  let p = { i: 0, j: CITY_N + 1 }, d = 0;
  for (const id of route) { const g = stopGrid(stops.find(s => s.id === id)); d += Math.abs(g.i - p.i) + Math.abs(g.j - p.j); p = g; }
  return d + Math.abs(p.i) + Math.abs(CITY_N + 1 - p.j);
}
function rutaOptima(stops) {
  let best = null; const perm = (a, k) => {
    if (k === a.length) { const d = distanciaRuta(stops, a); if (!best || d < best.d) best = { d, r: a.slice() }; return; }
    for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; }
  };
  perm(stops.map(s => s.id), 0); return best;
}
const nearLine = c => Math.abs(c - Math.round(c / CITY_B) * CITY_B);
const EXT = CITY_N * CITY_B + CITY_RW / 2;
let CITY_CIERRE = null; // tramo cerrado por obra (novedad de la orden)
function cierrePara(s) { const g = stopGrid(s), i0 = g.i - 0.5; return { x0: i0 * CITY_B + CITY_RW / 2 + 1, x1: (i0 + 0.5) * CITY_B - 6, z0: g.j * CITY_B - CITY_RW / 2 - 1.5, z1: g.j * CITY_B + CITY_RW / 2 + 1.5 }; }
function enVia(x, z, m = 0) {
  const lim = CITY_RW / 2 + 1.2 + m;
  if (CITY_CIERRE && x > CITY_CIERRE.x0 && x < CITY_CIERRE.x1 && z > CITY_CIERRE.z0 && z < CITY_CIERRE.z1) return false;
  if (Math.abs(x) <= lim && z >= CITY_N * CITY_B - 2 && z <= CITY_DEPOT.z + 14) return true; // acceso al CEDI
  if (Math.abs(x) <= 22 && z >= CITY_DEPOT.z - 8 && z <= CITY_DEPOT.z + 14) return true; // patio del CEDI
  if (Math.abs(x) > EXT + m || Math.abs(z) > EXT + m) return false;
  return nearLine(x) <= lim || nearLine(z) <= lim;
}
function luz(eje, t) {
  const c = t % 16;
  return eje === 'x' ? (c < 6 ? 'verde' : c < 8 ? 'amarillo' : 'rojo') : (c < 8 ? 'rojo' : c < 14 ? 'verde' : 'amarillo');
}
const limiteEn = (x, z) => (x > ESCUELA.x0 && x < ESCUELA.x1 && z > ESCUELA.z0 && z < ESCUELA.z1) ? NORMA_CO.velEscolar : NORMA_CO.velUrbana;

// ----------------------------------------------------------------- texturas
function fachadaTexture(seed) {
  const r = rngOf('fach' + seed), c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d'), base = ['#e2e8f0', '#fde68a', '#fecaca', '#c7d2fe', '#d9f99d', '#fed7aa', '#e7e5e4', '#94a3b8'][Math.floor(r() * 8)];
  x.fillStyle = base; x.fillRect(0, 0, 128, 256);
  for (let fy = 10; fy < 250; fy += 24) for (let fx = 8; fx < 120; fx += 30) { x.fillStyle = r() < 0.25 ? '#fef9c3' : '#1e293b'; x.fillRect(fx, fy, 20, 14); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function letreroSprite(text, bg = '#0b3c6e', w = 6) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; drawRoundedRectPath(x, 6, 10, 500, 108, 18); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 38px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = 38; while (s > 20 && x.measureText(text).width > 480) { s -= 2; x.font = `bold ${s}px Inter, sans-serif`; }
  x.fillText(text, 256, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); sp.scale.set(w, w / 4, 1); return sp;
}
function senalVelocidad(g, lim, x, z, rotY) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = rotY;
  cyl(s, 0.06, 2.6, M3(0x9ca3af, { metalness: 0.7 }), 0, 1.3, 0);
  const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d');
  k.fillStyle = '#fff'; k.beginPath(); k.arc(64, 64, 60, 0, 7); k.fill(); k.strokeStyle = '#dc2626'; k.lineWidth = 14; k.beginPath(); k.arc(64, 64, 52, 0, 7); k.stroke();
  k.fillStyle = '#111'; k.font = 'bold 58px Inter, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(String(lim), 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), new THREE.MeshStandardMaterial({ map: t })); d.position.set(0, 2.7, 0.01); s.add(d);
  const dr = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), M3(0x9ca3af, { metalness: 0.6 })); dr.position.set(0, 2.7, -0.01); dr.rotation.y = Math.PI; s.add(dr);
  g.add(s);
}

// ----------------------------------------------------------------- construcción de la ciudad
function buildCity(stops) {
  const g = new THREE.Group(); g.name = 'city';
  const r = rngOf('ciudad-cedi');
  const pasto = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), M3(0x4d7c0f, { roughness: 1 })); pasto.rotation.x = -Math.PI / 2; pasto.position.set(0, -0.02, 40); pasto.receiveShadow = true; g.add(pasto);
  const asf = M3(0x2b2f36, { roughness: 0.92 }), linea = M3(0xf8fafc, { roughness: 0.6 }), amarilla = M3(0xfacc15, { roughness: 0.6 });
  const L = 2 * EXT;
  for (let k = -CITY_N; k <= CITY_N; k++) {
    const vx = new THREE.Mesh(new THREE.PlaneGeometry(CITY_RW, L), asf); vx.rotation.x = -Math.PI / 2; vx.position.set(k * CITY_B, 0.01, 0); vx.receiveShadow = true; g.add(vx);
    const vz = new THREE.Mesh(new THREE.PlaneGeometry(L, CITY_RW), asf); vz.rotation.x = -Math.PI / 2; vz.position.set(0, 0.012, k * CITY_B); vz.receiveShadow = true; g.add(vz);
  }
  // Línea central discontinua amarilla (doble sentido): una sola malla instanciada
  const dashes = [];
  for (let k = -CITY_N; k <= CITY_N; k++) for (let s = -EXT; s < EXT; s += 6) {
    if (nearLine(s + 1.5) < CITY_RW / 2 + 1) continue;
    dashes.push([k * CITY_B, s + 1.5, 0], [s + 1.5, k * CITY_B, Math.PI / 2]);
  }
  const dm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.02, 3), amarilla, dashes.length), o3 = new THREE.Object3D();
  dashes.forEach(([x, z, ry], n) => { o3.position.set(x, 0.025, z); o3.rotation.set(0, ry, 0); o3.updateMatrix(); dm.setMatrixAt(n, o3.matrix); });
  dm.name = 'marcas'; g.add(dm);
  // Acceso y patio del CEDI
  const acc = new THREE.Mesh(new THREE.PlaneGeometry(CITY_RW, CITY_DEPOT.z - CITY_N * CITY_B + 6), asf); acc.rotation.x = -Math.PI / 2; acc.position.set(0, 0.011, (CITY_DEPOT.z + CITY_N * CITY_B) / 2); g.add(acc);
  const patio = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), M3(0x52525b, { roughness: 0.9 })); patio.rotation.x = -Math.PI / 2; patio.position.set(0, 0.013, CITY_DEPOT.z + 3); g.add(patio);
  const cedi = bx(g, 40, 9, 16, M3(0xf1f5f9), 0, 4.5, CITY_DEPOT.z + 22); cedi.castShadow = true;
  bx(g, 40.4, 1.2, 16.4, M3(0x1565c0), 0, 8.6, CITY_DEPOT.z + 22);
  const lc = letreroSprite('CEDI · Tu bodega', '#0b3c6e', 10); lc.position.set(0, 11.5, CITY_DEPOT.z + 14); g.add(lc);
  // Manzanas: andén y edificios
  const andenM = M3(0x9ca3af, { roughness: 0.95 });
  const clientes = {}; stops.forEach(s => { const gg = stopGrid(s); clientes[`${gg.i - 0.5},${gg.j}`] = s; });
  for (let i = -CITY_N; i < CITY_N; i++) for (let j = -CITY_N; j < CITY_N; j++) {
    const cx = (i + 0.5) * CITY_B, cz = (j + 0.5) * CITY_B, inner = CITY_B - CITY_RW;
    const an = bx(g, inner, 0.18, inner, andenM, cx, 0.09, cz); an.receiveShadow = true;
    if (i === -1 && j === -1) { // colegio
      const col = bx(g, inner - 8, 7, inner - 10, M3(0xfef3c7), cx, 3.6, cz - 2); col.castShadow = true;
      bx(g, inner - 7.6, 0.6, inner - 9.6, M3(0xb91c1c), cx, 7.3, cz - 2);
      const ls = letreroSprite('🏫 Colegio · Zona escolar 30 km/h', '#b45309', 9); ls.position.set(cx, 10, cz); g.add(ls);
      continue;
    }
    const cl = clientes[`${i},${j}`]; // cliente con fachada hacia la calle norte de la manzana
    const n = 2 + Math.floor(r() * 3);
    for (let b = cl ? 2 : 0; b < (cl ? 4 : n); b++) {
      const w = 7 + r() * 6, d = 7 + r() * 6, h = 6 + Math.floor(r() * 7) * 3;
      const bxp = cx + (b % 2 ? 1 : -1) * (inner / 4), bzp = cz + (b < 2 ? -1 : 1) * (inner / 4);
      const tex = fachadaTexture(`${i}${j}${b}`); tex.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 9)));
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
      m.position.set(bxp, h / 2 + 0.18, bzp); m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
    if (cl) {
      const t = bx(g, 12, 4.2, 6, M3(0xffffff), cx, 2.3, cz - inner / 2 + 3.5); t.castShadow = true;
      bx(g, 12.4, 0.8, 1.6, M3(stopColor(cl.id)), cx, 3.8, cz - inner / 2 + 0.4);
      const ls = letreroSprite(cl.n, stopColor(cl.id), 7); ls.position.set(cx, 7, cz - inner / 2 + 1); g.add(ls);
    }
  }
  // Señales de velocidad: 50 en las entradas de la ciudad y 30 alrededor del colegio
  senalVelocidad(g, 50, 7.5, CITY_N * CITY_B + 10, 0);
  [[-CITY_B - 7.5, -CITY_B + 12, 0], [7.5, -12, 0], [-CITY_B + 12, -7.5, Math.PI / 2], [-12, -CITY_B - 7.5, -Math.PI / 2]].forEach(([x, z, ry]) => senalVelocidad(g, 30, x, z, ry));
  for (let k = 0; k < 4; k++) bx(g, CITY_RW - 1, 0.02, 0.5, amarilla, -CITY_B / 2, 0.03, 0.5 + k * 1.2 - 3); // cebra frente al colegio
  // Semáforos
  const semaforos = [];
  LIGHTS.forEach(key => {
    const [i, j] = key.split(',').map(Number), x = i * CITY_B, z = j * CITY_B;
    const heads = {};
    [['x', x - CITY_RW / 2 - 0.8, z + CITY_RW / 2 + 0.8, -Math.PI / 2], ['z', x + CITY_RW / 2 + 0.8, z + CITY_RW / 2 + 0.8, 0]].forEach(([eje, px, pz, ry]) => {
      const p = new THREE.Group(); p.position.set(px, 0, pz); p.rotation.y = ry;
      cyl(p, 0.09, 4.2, M3(0x374151, { metalness: 0.6 }), 0, 2.1, 0);
      bx(p, 0.45, 1.3, 0.35, M3(0x111827), 0, 4.4, 0.1);
      const lamps = ['rojo', 'amarillo', 'verde'].map((c, k) => {
        const col = { rojo: 0xef4444, amarillo: 0xfacc15, verde: 0x22c55e }[c];
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05 }));
        m.position.set(0, 4.82 - k * 0.4, 0.3); p.add(m); return { c, m };
      });
      g.add(p); heads[eje] = lamps;
    });
    // Línea de pare
    bx(g, CITY_RW / 2, 0.02, 0.4, linea, x + CITY_RW / 4, 0.03, z + CITY_RW / 2 + 0.6);
    bx(g, 0.4, 0.02, CITY_RW / 2, linea, x - CITY_RW / 2 - 0.6, 0.03, z + CITY_RW / 4);
    semaforos.push({ key, x, z, heads });
  });
  // Vía cerrada por obra
  if (CITY_CIERRE) {
    const K = CITY_CIERRE, cx = (K.x0 + K.x1) / 2, cz = (K.z0 + K.z1) / 2;
    for (let z = K.z0 + 1; z < K.z1; z += 2.2) {
      const cono = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 12), M3(0xf97316)); cono.position.set(K.x0 + 0.5, 0.45, z); g.add(cono);
      const c2 = cono.clone(); c2.position.x = K.x1 - 0.5; g.add(c2);
    }
    [-1, 1].forEach(sd => { const bar = bx(g, 0.3, 1.1, K.z1 - K.z0 - 2, M3(0xfacc15), cx + sd * (K.x1 - K.x0) / 2.6, 0.9, cz); bar.name = 'barrera'; });
    const ls = letreroSprite('⛔ VÍA CERRADA · OBRA', '#c2410c', 6); ls.position.set(cx, 4.2, cz); g.add(ls);
  }
  // Puntos de entrega
  const bahias = stops.map(s => {
    const p = stopBay(s), m = new THREE.Group(); m.position.set(p.x, 0, p.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 40), new THREE.MeshBasicMaterial({ color: stopColor(s.id), transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; m.add(ring);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 12, 1, true), new THREE.MeshBasicMaterial({ color: stopColor(s.id), transparent: true, opacity: 0.35 })); pil.position.y = 4.5; m.add(pil);
    g.add(m); return { s, p, m };
  });
  castAll(g); g.traverse(o => { if (o.isMesh && o.position.y < 0.2 && !(o.geometry && o.geometry.parameters && o.geometry.parameters.height > 1)) o.castShadow = false; });
  return { g, semaforos, bahias };
}

// ----------------------------------------------------------------- tráfico
function crearTrafico(g) {
  const r = rngOf('trafico'), cars = [];
  const colores = [0xdc2626, 0xf8fafc, 0x1d4ed8, 0x111827, 0xfacc15, 0x6b7280, 0x0f766e];
  for (let n = 0; n < 12; n++) {
    const eje = n % 2 ? 'x' : 'z', k = Math.floor(r() * (2 * CITY_N + 1)) - CITY_N, dir = r() < 0.5 ? 1 : -1;
    const m = new THREE.Group(), col = colores[n % colores.length];
    const amarillo = n % 5 === 0; // taxi
    bx(m, 1.8, 0.7, 4.2, M3(amarillo ? 0xfacc15 : col, { metalness: 0.5, roughness: 0.35 }), 0, 0.65, 0);
    bx(m, 1.6, 0.6, 2.2, M3(0x0f172a, { metalness: 0.6, roughness: 0.1 }), 0, 1.25, -0.2);
    [-0.8, 0.8].forEach(x => [-1.3, 1.3].forEach(z => cyl(m, 0.34, 0.25, M3(0x0b0f19), x, 0.34, z, 0, Math.PI / 2)));
    bx(m, 1.4, 0.12, 0.04, M3(0xffffff, { emissive: 0xfff7cc, emissiveIntensity: 0.8 }), 0, 0.7, 2.11);
    castAll(m); g.add(m);
    cars.push({ m, eje, k, dir, s: (r() * 2 - 1) * EXT, v: 8, vmax: 7 + r() * 4 });
  }
  return cars;
}
function moverTrafico(C, dt) {
  const T = C.truck;
  C.cars.forEach(c => {
    const off = 3 * c.dir; // carril derecho
    const fx = c.eje === 'x' ? c.dir : 0, fz = c.eje === 'z' ? c.dir : 0;
    let x = c.eje === 'x' ? c.s : c.k * CITY_B - off, z = c.eje === 'z' ? c.s : c.k * CITY_B + off;
    // Semáforo adelante
    let objetivo = c.vmax;
    const sig = c.dir > 0 ? Math.ceil((c.s + 8) / CITY_B) * CITY_B : Math.floor((c.s - 8) / CITY_B) * CITY_B;
    const dist = (sig - c.s) * c.dir - 8.5;
    const ii = c.eje === 'x' ? sig / CITY_B : c.k, jj = c.eje === 'x' ? c.k : sig / CITY_B;
    if (LIGHTS.includes(`${ii},${jj}`) && luz(c.eje, C.t) !== 'verde' && dist > 0 && dist < 12) objetivo = 0;
    // No chocar al camión que va adelante
    const tx = T.x - x, tz = T.z - z, adel = tx * fx + tz * fz, lat = Math.abs(tx * fz - tz * fx);
    if (adel > 0 && adel < 13 && lat < 3.5) objetivo = 0;
    c.v += Math.sign(objetivo - c.v) * Math.min(Math.abs(objetivo - c.v), (objetivo < c.v ? 9 : 3) * dt);
    c.s += c.v * c.dir * dt;
    if (c.s > EXT + 20) c.s = -EXT - 20; if (c.s < -EXT - 20) c.s = EXT + 20;
    x = c.eje === 'x' ? c.s : c.k * CITY_B - off; z = c.eje === 'z' ? c.s : c.k * CITY_B + off;
    c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(fx, fz);
  });
}

// ----------------------------------------------------------------- inicio y fin de la ruta
function startCityRoute(ord, onDone) {
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId), vid = S3D.wmsVehicle, cfg = vehiculoCfg(wh, vid);
  const log = S3D.cargueLog || { stops: paradasDeOrden(ord), route: paradasDeOrden(ord).map(s => s.id), slots: [], pallets: [] };
  const nov = novedadOrden(ord, log.stops);
  CITY_CIERRE = nov && nov.tipo === 'cerrada' ? cierrePara(log.stops.find(x => x.id === nov.stop)) : null;
  const city = buildCity(log.stops);
  const truck = buildTruckModel(vid, cfg, wh), D = truck.userData;
  city.g.add(truck);
  const C = S3D.city = {
    active: true, ord, onDone, t: 0, g: city.g, semaforos: city.semaforos, bahias: city.bahias, cars: crearTrafico(city.g), cam: 'chase',
    truck: { m: truck, x: CITY_DEPOT.x + 3, z: CITY_DEPOT.z - 2, h: Math.PI, v: 0, steer: 0, front: D.bedZ0 + D.bedL / 2 + D.D.cabL + 0.4, rear: D.bedZ0 - D.bedL / 2, w: D.bedW, L: vid === 'tracto' ? 6.5 : vid === 'doble' ? 5.2 : 4 },
    kgCarga: log.kg || 0, cap: (VEHICLES.find(v => v.id === vid) || { ton: 5 }).ton * 1000,
    cinturon: false, entregadas: [], reacomodos: 0, choques: 0, infracciones: [], odo: 0, inter: null, excesoT: 0, ultimaMulta: {}, log, plan: log.route.slice(), started: Date.now(),
    nov, frio: crearFrio(ord, vid), amarre: log.amarre || { ok: false }, corrida: 0, dev: 0, vPrev: 0, cargaIni: (log.kg || 0) / Math.max(1, (VEHICLES.find(v => v.id === vid) || { ton: 5 }).ton * 1000), vid
  };
  C.hidden = [S3D.shellGroup, S3D.signGroup, S3D.itemsGroup, S3D.simGroup, S3D.scene.getObjectByName('cedi-grid')].filter(Boolean);
  C.hidden.forEach(o => { o.userData._vis = o.visible; o.visible = false; });
  S3D.scene.add(city.g);
  C.fog = S3D.scene.fog && S3D.scene.fog.density; if (S3D.scene.fog) S3D.scene.fog.density = 0.0038;
  if (S3D.sun && !S3D.sun.target.parent) S3D.scene.add(S3D.sun.target);
  // Flecha guía
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 4), new THREE.MeshBasicMaterial({ color: 0xffa726 })); arrow.rotation.x = Math.PI / 2;
  C.arrow = new THREE.Group(); C.arrow.add(arrow); city.g.add(C.arrow);
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // que las teclas manejen el camión
  $id('city-hud').classList.remove('hidden');
  ['studio-wms-panel', 'studio-sim-hud', 'guide-mission-banner', 'hud-3d-main', 'btn-3d-context-action'].forEach(id => { const el = $id(id); if (el) { el.dataset.cityHid = el.classList.contains('hidden') ? '1' : ''; el.classList.add('hidden'); } });
  $id('city-temp-box').classList.toggle('hidden', !C.frio.activo);
  renderCityHUD();
  showToast(`🚚 Sales a la ciudad. Ponte el cinturón${tecla('B')}, respeta 50 km/h y 30 km/h en zona escolar, y para en rojo.` + (C.frio.activo ? ` Llevas carga refrigerada: enciende el equipo de frío${tecla('R')}.` : ''), 'info');
  if (S3D.salida && !S3D.salida.ok) multa('C.14', 'transitar en horas o sitios restringidos: ' + S3D.salida.txt);
  handle3DResize();
}
function endCityRoute() {
  const C = S3D.city; if (!C) return;
  S3D.scene.remove(C.g);
  C.g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  C.hidden.forEach(o => { o.visible = o.userData._vis !== false; });
  if (S3D.scene.fog && C.fog) S3D.scene.fog.density = C.fog;
  if (S3D.sun) { S3D.sun.position.copy(SUN_DIR).multiplyScalar(66); S3D.sun.target.position.set(0, 0, 0); }
  $id('city-hud').classList.add('hidden'); $id('city-result').classList.add('hidden'); $id('city-panel').classList.add('hidden');
  CITY_CIERRE = null;
  ['studio-wms-panel', 'studio-sim-hud', 'guide-mission-banner', 'hud-3d-main', 'btn-3d-context-action'].forEach(id => { const el = $id(id); if (el && el.dataset.cityHid === '') el.classList.remove('hidden'); });
  S3D.city = null;
}

// ----------------------------------------------------------------- comparendos
function multa(cod, txt) {
  const C = S3D.city, now = C.t;
  if (C.ultimaMulta[cod] !== undefined && (cod === 'C.06' || now - C.ultimaMulta[cod] < 10)) return;
  C.ultimaMulta[cod] = now; C.infracciones.push({ cod, txt });
  sfx.err(); showToast(`🚓 Comparendo ${cod} (referencia, Ley 769 art. 131): ${txt}`, 'warn');
  renderCityHUD();
}

// ----------------------------------------------------------------- bucle de conducción
function truckPuntos(T, x, z, h) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx, w = T.w / 2;
  return [[T.front, w], [T.front, -w], [T.rear, w], [T.rear, -w], [(T.front + T.rear) / 2, w], [(T.front + T.rear) / 2, -w]]
    .map(([a, b]) => ({ x: x + fx * a + rx * b, z: z + fz * a + rz * b }));
}
function updateCity(dt) {
  const C = S3D.city, T = C.truck, K = S3D.keys;
  C.t += dt;
  actualizarFrio(C, dt);
  if (C.pausa) { T.v = 0; C.hudT = (C.hudT || 0) + dt; if (C.hudT > 0.25) { C.hudT = 0; renderCityHUD(); } return; }
  // Mandos
  const carga = Math.min(1, C.kgCarga / Math.max(1, C.cap));
  const acel = 3.2 * (1 - 0.45 * carga);
  if (K['w'] || K['arrowup']) T.v += (T.v < 0 ? 9 : acel) * dt;
  else if (K['s'] || K['arrowdown']) T.v -= (T.v > 0.2 ? 5 : 1.6) * dt; // freno normal; Espacio = freno de emergencia
  else T.v -= Math.sign(T.v) * Math.min(Math.abs(T.v), 0.9 * dt);
  if (K[' ']) T.v -= Math.sign(T.v) * Math.min(Math.abs(T.v), 14 * dt);
  T.v = Math.max(-4, Math.min(25, T.v));
  const st = (K['a'] || K['arrowleft'] ? 1 : 0) - (K['d'] || K['arrowright'] ? 1 : 0);
  T.steer += (st * 0.6 - T.steer) * Math.min(1, dt * 5);
  const nh = T.h + (T.v / T.L) * Math.tan(T.steer) * dt;
  const nx = T.x + Math.sin(nh) * T.v * dt, nz = T.z + Math.cos(nh) * T.v * dt;
  // Choques con edificios / andenes y con otros vehículos
  const fuera = truckPuntos(T, nx, nz, nh).some(p => !enVia(p.x, p.z));
  const carro = C.cars.find(c => truckPuntos(T, nx, nz, nh).some(p => Math.hypot(p.x - c.m.position.x, p.z - c.m.position.z) < 2.1));
  if (fuera || carro) {
    if (Math.abs(T.v) > 1.5 && C.t - (C.ultimoChoque || -9) > 2) {
      C.choques++; C.ultimoChoque = C.t; sfx.err();
      showToast(carro ? '💥 Chocaste con otro vehículo: mantén la distancia y frena a tiempo.' : '💥 Te subiste al andén o golpeaste una fachada. Abre más la curva.', 'warn');
    }
    T.v = -T.v * 0.15;
  } else {
    C.odo += Math.hypot(nx - T.x, nz - T.z); T.x = nx; T.z = nz; T.h = nh;
  }
  // Frenazo o choque con la carga sin asegurar: las estibas se corren
  const decel = (Math.abs(C.vPrev) - Math.abs(T.v)) / Math.max(dt, 1e-3);
  if ((decel > 6 && Math.abs(C.vPrev) * 3.6 > 25) || (fuera || carro) && Math.abs(C.vPrev) > 4) {
    if (!C.amarre.ok && C.t - (C.ultimaCorrida || -9) > 4) { C.corrida++; C.ultimaCorrida = C.t; showToast('📦 ¡La carga se corrió en el frenazo! Sin un buen amarre las estibas se golpean.', 'warn'); }
  }
  C.vPrev = T.v;
  if (CITY_CIERRE && !C.avisoCierre && Math.hypot(T.x - (CITY_CIERRE.x0 + CITY_CIERRE.x1) / 2, T.z - (CITY_CIERRE.z0 + CITY_CIERRE.z1) / 2) < 40) {
    C.avisoCierre = true; showToast('⛔ Novedad: vía cerrada por obra. Busca otra ruta para llegar al cliente.', 'warn');
  }
  T.m.position.set(T.x, 0, T.z); T.m.rotation.y = T.h;
  T.m.userData.wheels.forEach(w => { w.rotation.x += T.v * dt / 0.5; });
  // Velocidad y zona
  const kmh = Math.abs(T.v) * 3.6, lim = limiteEn(T.x, T.z);
  if (kmh > lim + 3) { C.excesoT += dt; if (C.excesoT > 1.2) multa('C.29', `exceso de velocidad: ${Math.round(kmh)} km/h donde el límite es ${lim} km/h.`); }
  else C.excesoT = 0;
  if (kmh > 8 && !C.cinturon) multa('C.06', `conducir sin el cinturón de seguridad abrochado${ES_TACTIL ? ' (toca Cinturón)' : ' (pulsa B)'}.`);
  // Semáforos: entrar a la intersección con la luz en rojo para tu dirección
  const ii = Math.round(T.x / CITY_B), jj = Math.round(T.z / CITY_B);
  const enCruce = Math.abs(T.x - ii * CITY_B) < CITY_RW / 2 && Math.abs(T.z - jj * CITY_B) < CITY_RW / 2 ? `${ii},${jj}` : null;
  if (enCruce && enCruce !== C.inter && LIGHTS.includes(enCruce) && kmh > 3) {
    const eje = Math.abs(Math.sin(T.h)) > Math.abs(Math.cos(T.h)) ? 'x' : 'z';
    if (luz(eje, C.t) === 'rojo') multa('D.04', 'no detenerse ante la luz roja del semáforo.');
  }
  C.inter = enCruce;
  // Semáforos visibles
  const fase = `${luz('x', C.t)}|${luz('z', C.t)}`;
  if (fase !== C.fase) {
    C.fase = fase;
    C.semaforos.forEach(s => ['x', 'z'].forEach(e => s.heads[e].forEach(l => { l.m.material.emissiveIntensity = l.c === luz(e, C.t) ? 2.4 : 0.04; })));
  }
  moverTrafico(C, dt);
  // Guía hacia el siguiente objetivo
  const obj = siguienteObjetivo();
  C.arrow.position.set(T.x, 6.2, T.z);
  C.arrow.rotation.y = Math.atan2(obj.x - T.x, obj.z - T.z);
  C.bahias.forEach(b => { b.m.visible = !C.entregadas.includes(b.s.id); b.m.children[0].scale.setScalar(1 + Math.sin(C.t * 4) * 0.08); });
  // Sombra que sigue al camión
  if (S3D.sun) { S3D.sun.position.set(T.x + SUN_DIR.x * 66, SUN_DIR.y * 66, T.z + SUN_DIR.z * 66); S3D.sun.target.position.set(T.x, 0, T.z); S3D.sun.target.updateMatrixWorld(); }
  // Cámara
  const fx = Math.sin(T.h), fz = Math.cos(T.h);
  if (C.cam === 'cab') {
    S3D.camera.position.set(T.x + fx * (T.front - 1.0), 2.55, T.z + fz * (T.front - 1.0));
    S3D.camera.lookAt(T.x + fx * 30, 1.8, T.z + fz * 30);
  } else {
    const back = Math.max(14, -T.rear + 9);
    S3D.camera.position.lerp(new THREE.Vector3(T.x - fx * back, 7.5, T.z - fz * back), 0.12);
    S3D.camera.lookAt(T.x + fx * 6, 1.5, T.z + fz * 6);
  }
  C.hudT = (C.hudT || 0) + dt; if (C.hudT > 0.12) { C.hudT = 0; renderCityHUD(); }
}
function siguienteObjetivo() {
  const C = S3D.city, pend = C.plan.filter(id => !C.entregadas.includes(id));
  if (!pend.length) return { x: CITY_DEPOT.x, z: CITY_DEPOT.z, label: 'Regresa al CEDI', depot: true };
  const s = C.log.stops.find(x => x.id === pend[0]), p = stopBay(s);
  return { x: p.x, z: p.z, label: `Entrega ${C.plan.indexOf(s.id) + 1}: ${s.n}`, s };
}

// ----------------------------------------------------------------- entregar (E)
function cityAction() {
  const C = S3D.city, T = C.truck;
  const enDepot = Math.hypot(T.x - CITY_DEPOT.x, T.z - CITY_DEPOT.z) < 12;
  const b = C.bahias.find(x => !C.entregadas.includes(x.s.id) && Math.hypot(T.x - x.p.x, T.z - x.p.z) < 8);
  if (!b && !enDepot) return showToast('Acércate al círculo de color del cliente (o al patio del CEDI) para usar E.', 'info');
  if (Math.abs(T.v) > 0.6) return showToast('🛑 Detén el camión por completo antes de descargar.', 'warn');
  if (b) {
    const L = C.log, rows = idx => Math.floor(idx / 2);
    const mias = [];
    (L.slots || []).forEach((pid, idx) => { const p = pid && L.pallets.find(x => x.id === pid); if (p && p.stop === b.s.id) mias.push(idx); });
    // LIFO: estibas de otras entregas pendientes que están detrás (más cerca de las puertas) en la misma columna
    const tapan = new Set();
    mias.forEach(idx => (L.slots || []).forEach((pid, j) => {
      const p = pid && L.pallets.find(x => x.id === pid);
      if (p && p.stop !== b.s.id && !C.entregadas.includes(p.stop) && j % 2 === idx % 2 && rows(j) > rows(idx)) tapan.add(j);
    }));
    C.reacomodos += tapan.size;
    C.entregadas.push(b.s.id);
    const fueraPlan = C.plan.filter(id => !C.entregadas.slice(0, -1).includes(id))[0] !== b.s.id;
    const estibas = mias.map(idx => L.pallets.find(x => x.id === L.slots[idx]));
    const cerrar = (devolver, novedad) => {
      const dev = estibas.slice(0, devolver), ent = estibas.slice(devolver), entregado = {};
      Object.keys((S3D.docsLog && S3D.docsLog.rem && S3D.docsLog.rem[b.s.id]) || {}).forEach(k => { entregado[k] = 0; });
      estibas.forEach(p => { entregado[p.sku] = entregado[p.sku] || 0; });
      ent.forEach(p => { entregado[p.sku] += p.units; });
      C.dev += dev.length;
      C.kgCarga = Math.max(0, C.kgCarga - ent.reduce((a, p) => a + p.kg, 0));
      const nota = [novedad, C.corrida && !C.notaCorrida ? 'cajas golpeadas porque la carga se corrió en el viaje' : ''].filter(Boolean).join('; ');
      if (C.corrida) C.notaCorrida = true;
      sfx.ok();
      showToast(estibas.length
        ? `📦 ${b.s.n}: ${ent.length} estiba(s) entregadas${dev.length ? `, ${dev.length} vuelven al CEDI` : ''}.${tapan.size ? ` Tuviste que bajar y volver a subir ${tapan.size} estiba(s) de otros clientes (LIFO).` : ''}${fueraPlan ? ' Ojo: no seguiste tu plan de ruta.' : ''}`
        : `⚠️ Llegaste a ${b.s.n}, pero su mercancía no se cargó en el camión.`, estibas.length && !tapan.size ? 'success' : 'warn');
      if (estibas.length && mostrarRemisionFirmada(b.s, entregado, nota)) C.difRem = (C.difRem || 0) + 1;
      renderCityHUD();
    };
    const nv = C.nov;
    if (nv && nv.stop === b.s.id && NOV_OPCIONES[nv.tipo] && estibas.length) {
      const O = NOV_OPCIONES[nv.tipo];
      cityPanel(`<div class="text-base font-extrabold">⚠️ Novedad en la entrega</div><p class="text-[12px] mt-1">${O.titulo}. ¿Qué haces?</p>
        <div class="space-y-1.5 mt-2">${O.op.map(([k, t]) => `<button type="button" data-cp-ok="${k}" class="w-full text-left p-2 rounded-lg border hover:border-[#1565c0] text-[11px]"><strong>${k.toUpperCase()}.</strong> ${esc(t)}</button>`).join('')}</div>`, k => {
        const ok = O.op.find(o => o[0] === k)[2];
        nv.resuelta = true; nv.ok = ok; nv.eleccion = k;
        showToast((ok ? '✅ ' : '❌ ') + O.fb[k], ok ? 'success' : 'warn');
        const devolver = nv.tipo === 'averia' ? (k === 'b' ? 1 : k === 'c' ? estibas.length : 0) : (k === 'b' ? estibas.length : 0);
        const novedad = nv.tipo === 'averia' ? (k === 'b' ? '1 estiba devuelta por avería (cajas aplastadas)' : k === 'c' ? 'todo el pedido devuelto' : '') : (k === 'b' ? 'cliente ausente: pedido devuelto al CEDI para reprogramar' : '');
        setTimeout(() => cerrar(devolver, novedad), 50);
      });
    } else {
      if (nv && nv.stop === b.s.id && nv.tipo === 'cerrada') { nv.resuelta = true; nv.ok = true; }
      cerrar(0, '');
    }
    return;
  }
  // En el CEDI: cerrar la ruta si ya entregó todo
  const pend = C.plan.filter(id => !C.entregadas.includes(id));
  if (pend.length) return showToast(`Aún tienes ${pend.length} entrega(s) pendientes.`, 'warn');
  finishCityRoute();
}
function resumenRuta() {
  const C = S3D.city || S3D.rutaLog; if (!C) return '';
  const r = C.resumen || {};
  const multas = C.infracciones.length ? `${C.infracciones.length} comparendo(s) ${[...new Set(C.infracciones.map(x => x.cod))].join('/')}` : 'sin comparendos';
  return `Ruta ${C.entregadas.length}/${C.plan.length} entregas, ${multas}${C.choques ? `, ${C.choques} choque(s)` : ''}${C.reacomodos ? `, ${C.reacomodos} reacomodo(s)` : ''}${r.planOk === false ? ', ruta no óptima' : ''}${C.frio && C.frio.roto ? ', cadena de frío rota' : ''}${C.nov && C.nov.ok === false ? ', novedad mal manejada' : ''}.`;
}
function finishCityRoute() {
  const C = S3D.city, opt = rutaOptima(C.log.stops), plan = distanciaRuta(C.log.stops, C.plan);
  C.resumen = { planOk: plan <= opt.d + 0.01, plan, opt: opt.d };
  const mins = Math.round((Date.now() - C.started) / 60000 * 10) / 10;
  const km = C.odo / CITY_B * KM_POR_CUADRA, cost = costoRuta(C.vid, km, C.cargaIni), costPlan = costoRuta(C.vid, plan * KM_POR_CUADRA, C.cargaIni), costOpt = costoRuta(C.vid, opt.d * KM_POR_CUADRA, C.cargaIni);
  C.costo = cost;
  const nv = C.nov, novTxt = !nv ? 'ninguna' : nv.tipo === 'cerrada' ? 'vía cerrada por obra: encontraste otra ruta ✔' : nv.resuelta ? `${nv.tipo === 'averia' ? 'estiba averiada' : 'cliente ausente'}: ${nv.ok ? 'bien manejada ✔' : 'mal manejada ✘'}` : 'sin resolver';
  $id('city-result').innerHTML = `
    <div class="text-lg font-extrabold">🏁 Ruta terminada</div>
    <ul class="mt-2 space-y-1 text-[12px]">
      <li>📦 Entregas: <strong>${C.entregadas.length}/${C.plan.length}</strong>${C.reacomodos ? ` · ${C.reacomodos} estiba(s) reacomodadas por LIFO` : ' · sin reacomodos'}</li>
      <li>🗺️ Tu plan: <strong>${plan} cuadras</strong> · el más corto: ${opt.d} cuadras${C.resumen.planOk ? ' ✔' : ` (orden sugerido: ${opt.r.map(id => C.plan.indexOf(id) + 1).join(' → ')} de tu lista)`}</li>
      <li>🛣️ Recorrido real: ${(C.odo / 1000).toFixed(2)} km en ${mins} min</li>
      <li>🚓 Comparendos: ${C.infracciones.length ? C.infracciones.map(x => `<strong>${esc(x.cod)}</strong> ${esc(x.txt)}`).join('<br>') : 'ninguno ✔'}</li>
      <li>💥 Choques: ${C.choques || 'ninguno ✔'}${C.corrida ? ` · 📦 la carga se corrió ${C.corrida} vez/veces (amarre insuficiente)` : ''}</li>
      <li>⚠️ Novedad: ${novTxt}${C.dev ? ` · ${C.dev} estiba(s) de regreso al CEDI (logística inversa)` : ''}</li>
      ${C.frio.activo ? `<li>🌡️ Cadena de frío: máxima ${C.frio.max.toFixed(1)} °C ${C.frio.roto ? '✘ rota (límite 8 °C)' : '✔'}</li>` : ''}
      <li>⛽ ACPM: ${cost.gal.toFixed(2)} gal ≈ <strong>${fmtCOP(cost.costo)}</strong> (${km.toFixed(1)} km equivalentes) · tu plan: ${fmtCOP(costPlan.costo)} · ruta más corta: ${fmtCOP(costOpt.costo)}</li>
      ${C.difRem ? `<li>🧾 ${C.difRem} remisión(es) con diferencias frente a lo entregado</li>` : ''}
    </ul>
    <button type="button" id="btn-city-close" class="mt-3 w-full py-2 rounded-xl bg-[#1565c0] hover:bg-[#0d47a1] text-white font-extrabold">Cerrar la orden</button>`;
  $id('city-result').classList.remove('hidden');
  C.active = false; // detiene la conducción; la escena queda visible detrás del resumen
  S3D.rutaLog = { entregadas: C.entregadas.slice(), plan: C.plan.slice(), infracciones: C.infracciones.slice(), choques: C.choques, reacomodos: C.reacomodos, resumen: C.resumen,
    km, gal: cost.gal, costo: cost.costo, corrida: C.corrida, dev: C.dev, nov: C.nov, frio: C.frio, difRem: C.difRem || 0, mins };
  $id('btn-city-close').onclick = () => { const cb = C.onDone; endCityRoute(); if (cb) cb(); };
}

// ----------------------------------------------------------------- HUD y minimapa
function renderCityHUD() {
  const C = S3D.city; if (!C) return;
  const T = C.truck, kmh = Math.round(Math.abs(T.v) * 3.6), lim = limiteEn(T.x, T.z), obj = siguienteObjetivo();
  $id('city-speed').textContent = kmh;
  $id('city-speed').className = `text-3xl font-extrabold font-mono ${kmh > lim ? 'text-red-400' : 'text-white'}`;
  $id('city-limit').textContent = lim;
  $id('city-belt').textContent = C.cinturon ? '✅ Cinturón puesto' : `⚠️ Sin cinturón${tecla('B')}`;
  $id('city-belt').className = `text-[11px] font-bold ${C.cinturon ? 'text-emerald-300' : 'text-amber-300 animate-pulse'}`;
  $id('city-next').textContent = obj.label;
  if (C.frio && C.frio.activo) {
    const F = C.frio;
    $id('city-temp').textContent = `${F.temp.toFixed(1)} °C`;
    $id('city-temp').className = `font-mono font-extrabold ${F.temp > FRIO.MAX ? 'text-red-400' : F.temp > 6 ? 'text-amber-300' : 'text-sky-300'}`;
    $id('btn-city-frio').textContent = !F.equipo ? 'Sin equipo de frío' : F.on ? `❄️ Equipo ON${tecla('R')}` : `❄️ Encender${tecla('R')}`;
  }
  $id('city-stats').textContent = `Entregas ${C.entregadas.length}/${C.plan.length} · Comparendos ${C.infracciones.length} · Choques ${C.choques}`;
  const cv = $id('city-map'); if (!cv) return;
  const x = cv.getContext('2d'), S = cv.width, sc = S / (2 * EXT + 50), ox = S / 2, oz = S / 2 - 22 * sc;
  const P = (wx, wz) => [ox + wx * sc, oz + wz * sc];
  x.fillStyle = '#082c52'; x.fillRect(0, 0, S, S);
  x.strokeStyle = '#475569'; x.lineWidth = CITY_RW * sc;
  for (let k = -CITY_N; k <= CITY_N; k++) {
    x.beginPath(); x.moveTo(...P(k * CITY_B, -EXT)); x.lineTo(...P(k * CITY_B, EXT)); x.stroke();
    x.beginPath(); x.moveTo(...P(-EXT, k * CITY_B)); x.lineTo(...P(EXT, k * CITY_B)); x.stroke();
  }
  x.beginPath(); x.moveTo(...P(0, CITY_N * CITY_B)); x.lineTo(...P(0, CITY_DEPOT.z)); x.stroke();
  x.fillStyle = 'rgba(250,204,21,0.35)'; const [ex, ez] = P(ESCUELA.x0, ESCUELA.z0); x.fillRect(ex, ez, (ESCUELA.x1 - ESCUELA.x0) * sc, (ESCUELA.z1 - ESCUELA.z0) * sc);
  x.fillStyle = '#1565c0'; const [dx, dz] = P(CITY_DEPOT.x, CITY_DEPOT.z); x.fillRect(dx - 6, dz - 3, 12, 8);
  C.bahias.forEach(b => {
    const [bx2, bz2] = P(b.p.x, b.p.z), done = C.entregadas.includes(b.s.id);
    x.fillStyle = done ? '#64748b' : stopColor(b.s.id); x.beginPath(); x.arc(bx2, bz2, 7, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 9px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(done ? '✓' : String(C.plan.indexOf(b.s.id) + 1), bx2, bz2 + 0.5);
  });
  C.semaforos.forEach(s => { const [sx, sz] = P(s.x, s.z); x.fillStyle = luz('z', C.t) === 'verde' ? '#22c55e' : '#ef4444'; x.fillRect(sx - 1.5, sz - 1.5, 3, 3); });
  const [tx, tz] = P(T.x, T.z); x.save(); x.translate(tx, tz); x.rotate(-T.h + Math.PI);
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 6); x.lineTo(-5, 6); x.closePath(); x.fill(); x.restore();
}

// ----------------------------------------------------------------- teclas y botones táctiles
window.addEventListener('keydown', e => {
  if (!S3D.city || !S3D.city.active || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'b') { S3D.city.cinturon = !S3D.city.cinturon; sfx.beep(S3D.city.cinturon ? 900 : 400, 0.08, 'triangle'); renderCityHUD(); }
  if (k === 'c') S3D.city.cam = S3D.city.cam === 'cab' ? 'chase' : 'cab';
  if (k === 'e' && !S3D.city.pausa) cityAction();
  if (k === 'r') toggleFrio();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
}, true);
document.querySelectorAll('#city-touch [data-key]').forEach(b => {
  const k = b.dataset.key;
  b.addEventListener('pointerdown', e => { e.preventDefault(); S3D.keys[k] = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => { S3D.keys[k] = false; }));
});
$on('btn-city-belt', 'click', () => { if (S3D.city) { S3D.city.cinturon = !S3D.city.cinturon; renderCityHUD(); } });
$on('btn-city-cam', 'click', () => { if (S3D.city) S3D.city.cam = S3D.city.cam === 'cab' ? 'chase' : 'cab'; });
$on('btn-city-deliver', 'click', () => { if (S3D.city && S3D.city.active && !S3D.city.pausa) cityAction(); });
$on('btn-city-frio', 'click', () => toggleFrio());
$on('btn-city-reset', 'click', () => {
  const C = S3D.city; if (!C || !C.active) return;
  const T = C.truck, i = Math.max(-CITY_N, Math.min(CITY_N, Math.round(T.x / CITY_B))), j = Math.max(-CITY_N, Math.min(CITY_N, Math.round(T.z / CITY_B)));
  T.x = i * CITY_B; T.z = j * CITY_B; T.v = 0; T.steer = 0;
  if (T.z > CITY_N * CITY_B - 1) { T.x = CITY_DEPOT.x + 3; T.z = CITY_DEPOT.z - 2; T.h = Math.PI; }
  showToast('🔄 Camión reubicado en el cruce más cercano.', 'info');
});

// ----------------------------------------------------------------- práctica libre de ruta
// El aprendiz sale directo a la ciudad sin hacer una orden: camión cargado en orden LIFO
// (la primera entrega junto a las puertas). No crea ni califica ninguna orden.
function practicarRuta() {
  const yo = Session.currentUser; if (!yo) return;
  open3DStudio('simulation', yo.id, null);
  if (Session.studioMode !== 'simulation') return; // la bodega del grupo aún no llega
  if ($id('studio-epp-panel')) $id('studio-epp-panel').classList.add('hidden');
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  const flota = typeof flotaDe === 'function' ? flotaDe(wh) : [];
  const vid = (flota.find(f => VEHICLES.some(v => v.id === f.veh && !v.cold && v.pallets >= 4)) || {}).veh || 'sencillo';
  const v = VEHICLES.find(x => x.id === vid);
  const cat = (wh.catalog || []).filter(p => !COLD_PRODUCT_RE.test(p.name || ''));
  const n = Math.max(2, Math.min(3, Math.floor(v.pallets / 2)));
  const items = Array.from({ length: n }, (_, i) => {
    const p = cat[i % Math.max(1, cat.length)];
    return { skuCode: p ? p.sku : `PRA-${i + 1}`, skuName: p ? p.name : `Caja de práctica ${i + 1}`, qty: UNITS_PER_PALLET };
  });
  const ord = { id: 'practica_' + Date.now(), code: 'PRÁCTICA', type: 'outbound', practica: true, items, partner: '' };
  const stops = paradasDeOrden(ord), pallets = estibasDeOrden(ord, stops), slots = Array(v.pallets).fill(null);
  // La última entrega va junto a la cabina; la primera, junto a las puertas
  stops.slice().reverse().flatMap(s => pallets.filter(p => p.stop === s.id)).forEach((p, i) => { slots[i] = p.id; });
  S3D.cargueLog = { stops, route: stops.map(s => s.id), slots, pallets, kg: pallets.reduce((a, p) => a + p.kg, 0), amarre: { ok: true }, todo: true };
  S3D.rutaLog = null; S3D.docsLog = null; S3D.salida = null; S3D.wmsVehicle = vid;
  startCityRoute(ord, () => {
    showView('view-apprentice'); renderApprenticePortal();
    showToast('Práctica de ruta terminada. No cuenta como orden: practica las veces que quieras.', 'info');
  });
  showToast(`🚚 Práctica de ruta con tu ${v.name}: ${stops.length} entregas. No cuenta como orden.`, 'info');
}
