'use strict';
// =========================================================================
// MOTOR 3D BASE: ESCENA PBR REALISTA, CUADRÍCULA ÚNICA, FACHADA 3D Y CARGA MULTI-SKU
// =========================================================================
const ZONES_3D = [
  { id: 'zone_recepcion', category: 'zone', name: 'Recepción IN', color: '#eab308', w: 8, d: 7, role: 'recepcion', hint: 'Zona de arribo y descarga de vehículos de proveedores.' },
  { id: 'zone_qc', category: 'zone', name: 'Control Calidad', color: '#f97316', w: 6, d: 5, role: 'qc', hint: 'Área de verificación física y reporte de averías QC.' },
  { id: 'zone_almacen', category: 'zone', name: 'Carga General', color: '#3b82f6', w: 14, d: 10, role: 'almacen', hint: 'Almacenamiento de carga seca / general con racks y estibas.' },
  { id: 'zone_cuarto_frio', category: 'zone', name: 'Cuarto Frío', color: '#0ea5e9', w: 10, d: 8, role: 'cold_room', hint: 'Cámara refrigerada/congelada: requiere EPP puesto para ingresar.' },
  { id: 'zone_manutencion', category: 'zone', name: 'Equipos Manutención', color: '#f59e0b', w: 9, d: 7, role: 'handling_room', hint: 'Parqueo, carga y resguardo de montacargas y estibadores.' },
  { id: 'zone_picking', category: 'zone', name: 'Picking ABC', color: '#06b6d4', w: 10, d: 7, role: 'picking', hint: 'Área de alistamiento ágil para pedidos de alta rotación.' },
  { id: 'zone_packing', category: 'zone', name: 'Packing y Guías', color: '#10b981', w: 8, d: 6, role: 'packing', hint: 'Estación de embalaje, pesaje y rotulado de envíos.' },
  { id: 'zone_despacho', category: 'zone', name: 'Despacho OUT', color: '#22c55e', w: 8, d: 6, role: 'despacho', hint: 'Área de consolidación y cargue hacia clientes.' }
];
const ASSETS_3D = [
  { id: 'asset_pallet', category: 'asset', name: 'Estiba / Pallet Vacío (0-12)', w: 1.4, d: 1.2, pallets: 1, role: 'pallet', icon: '🪵', storage: true, hint: 'Se coloca vacía. Selecciónala para agregarle tus propios SKUs.' },
  { id: 'asset_rack_heavy', category: 'asset', name: 'Rack Selectivo (24 pal)', w: 7, d: 2, pallets: 24, role: 'rack', icon: '🏗️', storage: true, hint: 'Estantería selectiva de 4 niveles compatible con carga multi-SKU.' },
  { id: 'asset_rack_picking', category: 'asset', name: 'Flow Rack Picking (12 pal)', w: 6, d: 2, pallets: 12, role: 'picking_rack', icon: '📦', storage: true, hint: 'Estantería dinámica de 3 niveles para alistamiento rápido.' },
  { id: 'asset_dock_in', category: 'asset', name: 'Muelle Entrada + Camión', w: 4, d: 4, pallets: 0, role: 'dock_in', icon: '🚛', wallCut: true, openW: 4.0, hint: 'Ubícalo sobre el muro perimetral para abrir el muelle de ingreso.' },
  { id: 'asset_dock_out', category: 'asset', name: 'Muelle Salida + Camión', w: 4, d: 4, pallets: 0, role: 'dock_out', icon: '🚚', wallCut: true, openW: 4.0, hint: 'Ubícalo sobre el muro perimetral para abrir el muelle de despacho.' },
  { id: 'asset_gate_motor', category: 'asset', name: 'Portón Motorizado', w: 5, d: 1, pallets: 0, role: 'gate', icon: '🚧', wallCut: true, openW: 5.0, hint: 'Portón seccional vehicular hacia el patio exterior (se abre con E).' },
  { id: 'asset_door_ped', category: 'asset', name: 'Puerta Peatonal', w: 2, d: 1, pallets: 0, role: 'door', icon: '🚪', wallCut: true, openW: 2.0, hint: 'Puerta de acceso peatonal hacia el patio exterior (se abre con E).' },
  { id: 'asset_qc_table', category: 'asset', name: 'Mesa Control Calidad', w: 3, d: 2, pallets: 0, role: 'qc_table', icon: '🔍', hint: 'Mesa de inspección con monitor WMS y área de muestras.' },
  { id: 'asset_packing_station', category: 'asset', name: 'Mesa Packing + Báscula', w: 3, d: 2, pallets: 0, role: 'packing_table', icon: '⚖️', hint: 'Estación de embalaje con báscula digital e impresora.' },
  { id: 'asset_mezzanine', category: 'asset', name: 'Mezanine 2N + Escalera', w: 8, d: 6, pallets: 0, role: 'mezzanine', icon: '🪜', hint: 'Plataforma de 2do nivel (3.4 m) con escalera funcional en cualquier giro.' },
  { id: 'asset_cold_door', category: 'asset', name: 'Puerta Cuarto Frío + EPP', w: 2.4, d: 1.2, pallets: 0, role: 'cold_door', icon: '❄️', hint: 'Bloquea el acceso al Cuarto Frío si el operario no tiene puestos los EPP.' },
  { id: 'asset_demarc_lane', category: 'asset', name: 'Demarcación / Señalización', w: 6, d: 1.5, pallets: 0, role: 'demarcation', icon: '🚧', hint: 'Señalización de pasillos, seguridad y demarcación de piso.' }
];

const sfx = {
  ctx: null,
  beep(f = 1400, d = 0.08, t = 'square') {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = t; o.frequency.value = f; g.gain.setValueAtTime(0.06, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + d);
      o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + d);
    } catch (e) {}
  },
  ok() { this.beep(1480, 0.07); setTimeout(() => this.beep(1960, 0.1), 80); },
  err() { this.beep(220, 0.2, 'sawtooth'); }
};

const S3D = {
  init: false, renderer: null, scene: null, camera: null, controls: null,
  shellGroup: null, signGroup: null, itemsGroup: null, simGroup: null, roofMesh: null, ghostMesh: null,
  w: 44, d: 32, items: [], selectedId: null, activeTool: null, previewRot: 0,
  doors: [], wallOpenings: [], colliders: [], mezzanines: [],
  camMode: 'third', camYaw: 0, camPitch: 0.62, camDist: 12.2, roofVisible: false, inForklift: false,
  playerPos: new THREE.Vector3(0, 0, 8), playerRot: 0, playerTarget: null, forkHeight: 0.22, keys: {},
  operatorMesh: null, forkliftMesh: null, guideArrow: null, beaconRing: null,
  targetPillar: null, targetLabelSprite: null, pathChevrons: [],
  carryingCargo: false, walkPhase: 0, lastCollisionAlert: 0,
  wmsSteps: [], wmsStepIdx: 0, wmsDamageReported: false, wmsErrors: 0
};

// Cielo físico (dispersión atmosférica) del addon Sky de Three.js
const SUN_DIR = new THREE.Vector3(30, 48, 28).normalize();
function buildSkyDome() {
  const sky = new THREE.Sky();
  sky.scale.setScalar(300);
  const u = sky.material.uniforms;
  u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
  u.sunPosition.value.copy(SUN_DIR);
  sky.name = 'cedi-sky';
  return sky;
}

// ===================== CALIDAD GRÁFICA (Baja → 4K Ultra) =====================
const QUALITY_PRESETS = {
  baja:  { pr: 1,   shadow: 1024, ao: false, bloom: false, smaa: false },
  media: { pr: 1.5, shadow: 2048, ao: false, bloom: false, smaa: true },
  alta:  { pr: 2,   shadow: 4096, ao: true,  bloom: false, smaa: true },
  ultra: { pr: 0,   shadow: 4096, ao: true,  bloom: false, smaa: true } // pr 0 = ajusta a 3840 px de ancho (4K)
};
function getQuality() {
  let q = null; try { q = localStorage.getItem('cedi3dQuality'); } catch (e) {}
  if (QUALITY_PRESETS[q]) return q;
  // Por defecto: celulares en media, computadores en alta
  return (window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent)) ? 'media' : 'alta';
}
function qualityPixelRatio(q) {
  const p = QUALITY_PRESETS[q], dpr = window.devicePixelRatio || 1;
  // 4K: la pantalla completa se dibuja a 3840 px de ancho (en una pantalla Full HD = 2x)
  if (p.pr === 0) return Math.min(3, Math.max(dpr, 3840 / Math.max(window.innerWidth || 1920, 1)));
  return Math.min(dpr, p.pr);
}
// Texturas nítidas en ángulos rasantes (piso, muros)
function finishTex(t, srgb) {
  if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = S3D.maxAniso || 8;
  return t;
}

function setupPostProcessing() {
  const q = getQuality(), p = QUALITY_PRESETS[q];
  S3D.quality = q;
  const sun = S3D.sun;
  if (sun && sun.shadow.mapSize.x !== p.shadow) {
    sun.shadow.mapSize.set(p.shadow, p.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  if (S3D.composer) { S3D.composer.dispose(); S3D.composer = null; }
  if (!p.ao && !p.smaa) return; // Baja: render directo, más rápido
  const box = $id('viewport-canvas').parentElement;
  const w = Math.max(box?.clientWidth || 800, 1), h = Math.max(box?.clientHeight || 600, 1);
  const c = new THREE.EffectComposer(S3D.renderer);
  c.addPass(new THREE.RenderPass(S3D.scene, S3D.camera));
  if (p.ao) {
    const ao = new THREE.GTAOPass(S3D.scene, S3D.camera, w, h);
    ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: q === 'ultra' ? 16 : 12 });
    ao.blendIntensity = 0.85;
    c.addPass(ao); S3D.aoPass = ao;
  }
  // Sin bloom: el cielo físico tiene valores HDR muy altos y el resplandor lavaba toda la imagen
  c.addPass(new THREE.OutputPass());
  if (p.smaa) c.addPass(new THREE.SMAAPass());
  S3D.composer = c;
}

function setQuality(q) {
  if (!QUALITY_PRESETS[q]) return;
  try { localStorage.setItem('cedi3dQuality', q); } catch (e) {}
  if (!S3D.init) return;
  setupPostProcessing();
  handle3DResize();
  showToast(q === 'ultra' ? 'Calidad 4K Ultra activada (requiere buena tarjeta gráfica)' : 'Calidad gráfica: ' + q, 'info');
}

function render3DFrame() {
  if (S3D.composer) S3D.composer.render(); else S3D.renderer.render(S3D.scene, S3D.camera);
}

function init3DEngine() {
  if (S3D.init) return;
  const canvas = $id('viewport-canvas');
  S3D.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  S3D.renderer.setPixelRatio(qualityPixelRatio(getQuality()));
  S3D.renderer.shadowMap.enabled = true; S3D.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  S3D.renderer.outputColorSpace = THREE.SRGBColorSpace;
  S3D.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  S3D.renderer.toneMappingExposure = 1.0;
  S3D.maxAniso = Math.min(16, S3D.renderer.capabilities.getMaxAnisotropy());
  S3D.scene = new THREE.Scene();
  // Mapa de entorno PBR (antes se asignaba cuando la escena aún no existía y fallaba en silencio)
  if (typeof THREE.PMREMGenerator === 'function' && typeof THREE.RoomEnvironment === 'function') {
    try {
      const pmrem = new THREE.PMREMGenerator(S3D.renderer);
      S3D.scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
      S3D.scene.environmentIntensity = 0.55;
      pmrem.dispose();
    } catch (e) { console.warn('RoomEnvironment:', e); }
  }
  S3D.scene.background = new THREE.Color('#9fb6cc');
  S3D.scene.fog = new THREE.FogExp2('#b9c8d6', 0.0026);
  S3D.scene.add(buildSkyDome());

  S3D.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 360);
  S3D.camera.position.set(0, 34, 38);
  S3D.controls = new THREE.OrbitControls(S3D.camera, canvas);
  S3D.controls.enableDamping = true;
  S3D.controls.dampingFactor = 0.08;
  S3D.controls.rotateSpeed = 0.85;
  S3D.controls.zoomSpeed = 1.05;
  S3D.controls.maxPolarAngle = Math.PI / 2 - 0.03;
  S3D.controls.minDistance = 3; S3D.controls.maxDistance = 140;
  S3D.controls.screenSpacePanning = true;

  // Única cuadrícula de referencia (y = 0.015, debajo de las zonas en y = 0.025)
  const floorGrid = new THREE.GridHelper(120, 60, 0x39a900, 0x334155);
  floorGrid.name = 'cedi-grid';
  floorGrid.position.y = 0.015;
  floorGrid.material.transparent = true;
  floorGrid.material.opacity = 0.26;
  S3D.scene.add(floorGrid);

  // Iluminación física (r170): intensidades reales, sombras de alta resolución
  S3D.scene.add(new THREE.HemisphereLight(0xdbe7f5, 0x3b3328, 1.35));
  const sun = new THREE.DirectionalLight(0xfff1d6, 3.4);
  sun.position.copy(SUN_DIR).multiplyScalar(66); sun.castShadow = true;
  sun.shadow.mapSize.set(QUALITY_PRESETS[getQuality()].shadow, QUALITY_PRESETS[getQuality()].shadow);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 170 });
  const fill = new THREE.DirectionalLight(0xc8e0ff, 0.7); fill.position.set(-30, 24, -22);
  S3D.scene.add(sun, fill);
  S3D.sun = sun;

  S3D.shellGroup = new THREE.Group();
  S3D.signGroup = new THREE.Group();
  S3D.itemsGroup = new THREE.Group();
  S3D.simGroup = new THREE.Group();
  S3D.scene.add(S3D.shellGroup, S3D.signGroup, S3D.itemsGroup, S3D.simGroup);

  bind3DCanvasEvents(canvas);
  // El lienzo se ajusta solo cuando aparecen/desaparecen los paneles laterales
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => handle3DResize()).observe(canvas.parentElement);
  render3DCatalog('zones');
  S3D.init = true;
  setupPostProcessing();
  const qs = $id('studio-quality-select');
  if (qs) { qs.value = getQuality(); qs.onchange = () => setQuality(qs.value); }
  animate3D();
}

function buildCompanyFacadeSign(wh) {
  const token = (S3D.signToken = (S3D.signToken || 0) + 1);
  while (S3D.signGroup.children.length) S3D.signGroup.remove(S3D.signGroup.children[0]);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#144d14'); grad.addColorStop(1, '#1b5e20');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#8ef55c'; ctx.lineWidth = 12; ctx.strokeRect(8, 8, 1008, 240);
  const drawBanner = (hasLogo) => {
    const tx = hasLogo ? 256 : 512;
    ctx.textAlign = hasLogo ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 52px Inter, sans-serif';
    ctx.fillText((wh.company?.name || 'CEDI LOGÍSTICO').toUpperCase().slice(0, 26), tx, 95);
    ctx.fillStyle = '#bef264'; ctx.font = 'bold 28px JetBrains Mono, monospace';
    ctx.fillText((wh.company?.sector || 'OPERACIONES LOGÍSTICAS').toUpperCase(), tx, 152);
    ctx.fillStyle = '#e2f7dc'; ctx.font = 'italic 20px Inter, sans-serif';
    ctx.fillText((wh.company?.mission || '').slice(0, 56), tx, 198);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (token !== S3D.signToken) return;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.5, 0.42), M3(0x1e293b, { metalness: 0.65, roughness: 0.3 }));
    frame.position.set(0, 7.8, S3D.d / 2 + 0.25); frame.castShadow = true; S3D.signGroup.add(frame);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 3.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }));
    board.position.set(0, 7.8, S3D.d / 2 + 0.48); S3D.signGroup.add(board);
    [-5, 0, 5].forEach(lx => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.32), M3(0x0f172a, { emissive: 0xfef9c3, emissiveIntensity: 0.65 }));
      lamp.position.set(lx, 9.7, S3D.d / 2 + 0.75); S3D.signGroup.add(lamp);
    });
  };
  if (wh.company?.logoDataUrl) {
    const img = new Image();
    img.onload = () => { ctx.fillStyle = '#ffffff'; ctx.fillRect(36, 36, 184, 184); ctx.drawImage(img, 42, 42, 172, 172); drawBanner(true); };
    img.onerror = () => drawBanner(false);
    img.src = wh.company.logoDataUrl;
  } else drawBanner(false);
}

function buildWarehouseShell(w, d) {
  while (S3D.shellGroup.children.length) S3D.shellGroup.remove(S3D.shellGroup.children[0]);
  S3D.doors = []; // se reconstruyen todas (antes la talanquera se duplicaba en cada redibujado)
  S3D.wallOpenings = [];

  // Patio exterior asfaltado con demarcación vial y áreas verdes
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(w + 68, d + 68), asphaltMaterial());
  yard.rotation.x = -Math.PI / 2; yard.position.y = -0.06; yard.receiveShadow = true;
  S3D.shellGroup.add(yard);

  const grassMat = M3(0x2d6a32, { roughness: 0.95 });
  const poleMat = M3(0x475569, { metalness: 0.7, roughness: 0.35 });
  [[-w / 2 - 22, 0], [w / 2 + 22, 0]].forEach(([gx, gz]) => {
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(18, d + 50), grassMat);
    grass.rotation.x = -Math.PI / 2; grass.position.set(gx, -0.04, gz); grass.receiveShadow = true;
    S3D.shellGroup.add(grass);
    for (let tz = -d / 2 - 12; tz <= d / 2 + 12; tz += 12) {
      cyl(S3D.shellGroup, 0.25, 2.4, M3(0x6b4226, { roughness: 0.9 }), gx, 1.2, tz);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.2, 9), M3(0x1e6b34, { roughness: 0.85 }));
      c1.position.set(gx, 3.3, tz); c1.castShadow = true; S3D.shellGroup.add(c1);
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 9), M3(0x2e8540, { roughness: 0.85 }));
      c2.position.set(gx, 4.8, tz); c2.castShadow = true; S3D.shellGroup.add(c2);
    }
  });
  [[-w / 2 - 8, d / 2 + 12], [w / 2 + 8, d / 2 + 12], [-w / 2 - 8, -d / 2 - 10], [w / 2 + 8, -d / 2 - 10]].forEach(([px, pz]) => {
    cyl(S3D.shellGroup, 0.12, 8.5, poleMat, px, 4.25, pz);
    bx(S3D.shellGroup, 0.9, 0.18, 0.4, M3(0x1e293b, { emissive: 0xfef3c7, emissiveIntensity: 0.8 }), px, 8.5, pz);
  });

  // Paso cebra y carriles hacia portería
  const paintW = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const paintY = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let zx = -3.2; zx <= 3.2; zx += 0.9) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.4), paintW);
    st.rotation.x = -Math.PI / 2; st.position.set(zx, -0.02, d / 2 + 5.5); S3D.shellGroup.add(st);
  }
  [-3.8, 3.8].forEach(lx => {
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 16), paintY);
    lane.rotation.x = -Math.PI / 2; lane.position.set(lx, -0.02, d / 2 + 10); S3D.shellGroup.add(lane);
  });

  // Portería exterior detallada + talanquera rayada
  const gz = d / 2 + 15;
  bx(S3D.shellGroup, 3.6, 3.1, 3.6, M3(0xe2e8f0, { roughness: 0.5 }), -5.4, 1.55, gz);
  bx(S3D.shellGroup, 4.4, 0.35, 4.4, M3(0x1b5e20, { roughness: 0.4 }), -5.4, 3.25, gz);
  bx(S3D.shellGroup, 3.72, 1.15, 2.2, M3(0x38bdf8, { roughness: 0.15, metalness: 0.8 }), -5.4, 2.1, gz);
  bx(S3D.shellGroup, 0.6, 1.2, 0.6, M3(0xf59e0b, { roughness: 0.4 }), -3.1, 0.6, gz);
  const bp = new THREE.Group(); bp.position.set(-3.0, 1.05, gz);
  for (let seg = 0; seg < 6; seg++) bx(bp, 1.0, 0.14, 0.14, M3(seg % 2 === 0 ? 0xef4444 : 0xffffff), 0.5 + seg, 0, 0);
  S3D.shellGroup.add(bp);
  S3D.doors.push({ mesh: bp, type: 'barrier', isOpen: false, pos: new THREE.Vector3(0, 0, gz), label: 'Talanquera Portería' });

  // Losa epóxica interior (sin segundo GridHelper)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), floorMaterial(w, d));
  floor.position.y = -0.1; floor.receiveShadow = true; S3D.shellGroup.add(floor);

  // Calcular vanos reales en muros según puertas/muelles colocados
  const ops = { N: [], S: [], W: [], E: [] };
  S3D.items.forEach(it => {
    const cat = ASSETS_3D.find(c => c.id === it.typeId);
    if (!cat || !cat.wallCut) return;
    const ow = cat.openW || it.w;
    if (Math.abs(it.z + d / 2) < 2.6) ops.N.push({ min: it.x - ow / 2, max: it.x + ow / 2, itemId: it.id, side: 'N' });
    else if (Math.abs(it.z - d / 2) < 2.6) ops.S.push({ min: it.x - ow / 2, max: it.x + ow / 2, itemId: it.id, side: 'S' });
    else if (Math.abs(it.x + w / 2) < 2.6) ops.W.push({ min: it.z - ow / 2, max: it.z + ow / 2, itemId: it.id, side: 'W' });
    else if (Math.abs(it.x - w / 2) < 2.6) ops.E.push({ min: it.z - ow / 2, max: it.z + ow / 2, itemId: it.id, side: 'E' });
  });
  ['N', 'S', 'W', 'E'].forEach(s => { ops[s].sort((a, b) => a.min - b.min); S3D.wallOpenings.push(...ops[s]); });

  const wallMat = industrialWallMaterial();
  const lintelMat = M3(0x94a3b8, { roughness: 0.55, metalness: 0.3 });
  const wallH = 6.2;
  const buildWall = (side, len, fixed, list) => {
    let cur = -len / 2;
    const addSeg = (a, b, yb, yt, mat) => {
      if (b - a <= 0.1 || yt - yb <= 0.1) return;
      const m = new THREE.Mesh((side === 'N' || side === 'S') ? new THREE.BoxGeometry(b - a, yt - yb, 0.42) : new THREE.BoxGeometry(0.42, yt - yb, b - a), mat);
      if (side === 'N' || side === 'S') m.position.set((a + b) / 2, (yb + yt) / 2, fixed);
      else m.position.set(fixed, (yb + yt) / 2, (a + b) / 2);
      m.castShadow = true; m.receiveShadow = true; S3D.shellGroup.add(m);
    };
    list.forEach(o => {
      const s = Math.max(-len / 2, o.min), e = Math.min(len / 2, o.max);
      addSeg(cur, s, 0, wallH, wallMat);
      addSeg(s, e, 3.85, wallH, lintelMat);
      cur = Math.max(cur, e);
    });
    addSeg(cur, len / 2, 0, wallH, wallMat);
  };
  buildWall('N', w, -d / 2, ops.N);
  buildWall('S', w, d / 2, ops.S);
  buildWall('W', d, -w / 2, ops.W);
  buildWall('E', d, w / 2, ops.E);

  // Columnas estructurales + Techo con cerchas y luminarias LED High-Bay
  const colMat = M3(0x334155, { metalness: 0.65, roughness: 0.35 });
  const ledMat = M3(0xffffff, { emissive: 0xf8fafc, emissiveIntensity: 0.9 });
  const roofGroup = new THREE.Group();
  for (let cx = -w / 2 + 4; cx <= w / 2 - 4; cx += 11) {
    [-d / 2 + 0.32, d / 2 - 0.32].forEach(cz => bx(S3D.shellGroup, 0.34, wallH, 0.34, colMat, cx, wallH / 2, cz));
    bx(roofGroup, 0.28, 0.34, d, colMat, cx, wallH - 0.15, 0);
    for (let lz = -d / 2 + 6; lz <= d / 2 - 6; lz += 10) {
      cyl(roofGroup, 0.45, 0.22, colMat, cx, wallH - 0.44, lz);
      cyl(roofGroup, 0.36, 0.06, ledMat, cx, wallH - 0.56, lz);
    }
  }
  bx(roofGroup, w + 0.9, 0.28, d + 0.9, M3(0x334155, { roughness: 0.6, metalness: 0.35 }), 0, wallH + 0.15, 0);
  roofGroup.visible = S3D.roofVisible;
  S3D.roofMesh = roofGroup;
  S3D.shellGroup.add(roofGroup);
}

function sync3DItems() {
  buildWarehouseShell(S3D.w, S3D.d);
  while (S3D.itemsGroup.children.length) S3D.itemsGroup.remove(S3D.itemsGroup.children[0]);
  S3D.colliders = [];
  S3D.mezzanines = [];

  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);

  S3D.items.forEach(item => {
    const g = new THREE.Group();
    g.position.set(item.x, 0, item.z);
    g.rotation.y = (item.rotation * Math.PI) / 180;
    g.userData.itemId = item.id;

    if (item.category === 'zone') {
      const isCold = item.role === 'cold_room';
      const isHandling = item.role === 'handling_room';
      const baseHex = isCold ? '#0284c7' : (item.color || '#3b82f6');
      const c = document.createElement('canvas'); c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = isCold ? 'rgba(14, 165, 233, 0.24)' : ((item.color || '#3b82f6') + '26');
      ctx.fillRect(0, 0, 512, 512);
      if (isCold) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
        ctx.lineWidth = 2;
        for (let gp = 0; gp <= 512; gp += 64) {
          ctx.beginPath(); ctx.moveTo(gp, 0); ctx.lineTo(gp, 512); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, gp); ctx.lineTo(512, gp); ctx.stroke();
        }
      }
      ctx.strokeStyle = isCold ? '#38bdf8' : (item.color || '#3b82f6');
      ctx.lineWidth = isCold ? 18 : 14;
      if (!isCold && !isHandling) ctx.setLineDash([28, 14]);
      ctx.strokeRect(10, 10, 492, 492);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(32, 206, 448, isCold ? 100 : 84);
      ctx.strokeStyle = isCold ? '#38bdf8' : (item.color || '#3b82f6');
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 206, 448, isCold ? 100 : 84);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 32px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label.toUpperCase().slice(0, 20), 256, isCold ? 242 : 248);
      if (isCold) {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 20px JetBrains Mono, monospace';
        ctx.fillText('❄️ ZAF-1 • -18°C • REQUIERE EPP', 256, 278);
      } else if (isHandling) {
        ctx.fillStyle = '#fcd34d';
        ctx.font = 'bold 18px JetBrains Mono, monospace';
        ctx.fillText('🚜 PARQUEO EQUIPOS MANUTENCIÓN', 256, 276);
      }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(item.w, item.d), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.025; g.add(m);
      if (isCold) {
        // Muro perimetral bajo acristalado de cámara fría
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, roughness: 0.15, metalness: 0.4, side: THREE.DoubleSide });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.35 });
        const mh = 1.6;
        const nWall = new THREE.Mesh(new THREE.BoxGeometry(item.w, mh, 0.1), glassMat); nWall.position.set(0, mh / 2, -item.d / 2); g.add(nWall);
        const sWall = new THREE.Mesh(new THREE.BoxGeometry(item.w, mh, 0.1), glassMat); sWall.position.set(0, mh / 2, item.d / 2); g.add(sWall);
        const wWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, mh, item.d), glassMat); wWall.position.set(-item.w / 2, mh / 2, 0); g.add(wWall);
        const eWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, mh, item.d), glassMat); eWall.position.set(item.w / 2, mh / 2, 0); g.add(eWall);
        const topTrim = new THREE.Mesh(new THREE.BoxGeometry(item.w, 0.07, item.d), trimMat);
        // Hollow border frame around top of cold room
        const fN = new THREE.Mesh(new THREE.BoxGeometry(item.w, 0.07, 0.12), trimMat); fN.position.set(0, mh, -item.d / 2); g.add(fN);
        const fS = new THREE.Mesh(new THREE.BoxGeometry(item.w, 0.07, 0.12), trimMat); fS.position.set(0, mh, item.d / 2); g.add(fS);
        const fW = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, item.d), trimMat); fW.position.set(-item.w / 2, mh, 0); g.add(fW);
        const fE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, item.d), trimMat); fE.position.set(item.w / 2, mh, 0); g.add(fE);
        void topTrim;
      }
    } else {
      build3DAsset(g, item, wh);
    }

    if (S3D.selectedId === item.id && Session.studioMode === 'architect') {
      const hBox = item.category === 'zone' ? 0.35 : 3.6;
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(item.w + 0.22, hBox, item.d + 0.22));
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x8ef55c }));
      line.position.y = hBox / 2; g.add(line);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = item.category !== 'zone'; o.receiveShadow = true; } });
    S3D.itemsGroup.add(g);
  });

  updateCargoPanel();
  if (typeof updateItemPanel === 'function') updateItemPanel();
  run3DValidator();
  if (typeof window.updateArchitectGuide === 'function') window.updateArchitectGuide();
}

// ---- Mercancía en estibas/racks: varias líneas {sku, qty} tomadas del catálogo propio ----
function getCargoLines(item) {
  const c = item.cargo;
  if (!c) return [];
  if (Array.isArray(c.lines)) return c.lines.filter(l => l && l.sku && Number(l.qty) > 0).map(l => ({ sku: l.sku, qty: Number(l.qty) }));
  if (c.sku && Number(c.qty) > 0) return [{ sku: c.sku, qty: Number(c.qty) }];
  return [];
}
const cargoTotal = item => getCargoLines(item).reduce((a, l) => a + l.qty, 0);
const cargoCapacity = item => (item.role === 'pallet' ? 12 : Math.max(1, item.pallets || 12) * 12);
function cargoLinesRef(it) {
  if (!it.cargo || !Array.isArray(it.cargo.lines)) it.cargo = { lines: getCargoLines(it) };
  return it.cargo.lines;
}

function updateCargoPanel() {
  const panel = $id('cargo-manager-panel');
  const it = S3D.items.find(x => x.id === S3D.selectedId);
  const cat = it ? ASSETS_3D.find(a => a.id === it.typeId) : null;
  if (!it || !cat || !cat.storage || Session.studioMode !== 'architect') { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  const lines = getCargoLines(it), cap = cargoCapacity(it);
  $id('cargo-asset-type').textContent = it.role === 'pallet' ? 'ESTIBA' : 'RACK';
  $id('cargo-asset-label').textContent = it.label;
  $id('cargo-total-display').textContent = `${cargoTotal(it)} / ${cap} cajas`;
  const sel = $id('cargo-product-select'), prev = sel.value;
  sel.innerHTML = wh.catalog.length
    ? wh.catalog.map(p => `<option value="${esc(p.sku)}">${esc(p.sku)} · ${esc(p.name)}</option>`).join('')
    : '<option value="">(Tu catálogo está vacío: créalo en Mi Empresa)</option>';
  if (prev && wh.catalog.some(p => p.sku === prev)) sel.value = prev;
  $id('cargo-lines-list').innerHTML = lines.length ? lines.map((l, i) => {
    const p = wh.catalog.find(x => x.sku === l.sku);
    return `<div class="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1">
      <span class="w-2.5 h-2.5 rounded shrink-0" style="background:${esc((p && p.color) || '#c28546')}"></span>
      <span class="flex-1 truncate text-[11px] text-slate-200">${esc(l.sku)} · ${p ? esc(p.name) : 'producto eliminado'}</span>
      <button data-cargo-act="dec" data-idx="${i}" class="w-5 h-5 rounded bg-slate-700 text-white text-xs font-bold">−</button>
      <span class="w-7 text-center font-mono text-xs text-amber-300">${l.qty}</span>
      <button data-cargo-act="inc" data-idx="${i}" class="w-5 h-5 rounded bg-slate-700 text-white text-xs font-bold">+</button>
      <button data-cargo-act="del" data-idx="${i}" class="w-5 h-5 rounded bg-red-900/60 text-red-200 text-xs font-bold">✕</button></div>`;
  }).join('') : '<div class="text-[11px] text-slate-500 italic text-center py-1.5">Vacía. Agrega mercancía de tu catálogo.</div>';
}

$on('btn-cargo-add', 'click', () => {
  const it = S3D.items.find(x => x.id === S3D.selectedId); if (!it) return;
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  const sku = $id('cargo-product-select').value;
  if (!sku || !wh.catalog.some(p => p.sku === sku)) return showToast('Primero crea productos en tu catálogo (Mi Empresa).', 'warn');
  const room = cargoCapacity(it) - cargoTotal(it);
  if (room <= 0) return showToast('Está llena. Quita mercancía para agregar más.', 'warn');
  if (typeof pushUndoState === 'function') pushUndoState();
  const add = Math.min(room, Math.max(1, Math.floor(Number($id('cargo-qty-input').value) || 1)));
  const lines = cargoLinesRef(it), ex = lines.find(l => l.sku === sku);
  if (ex) ex.qty += add; else lines.push({ sku, qty: add });
  sync3DItems();
  sfx.ok();
  showToast(`+${add} ${sku}${add < Number($id('cargo-qty-input').value) ? ' (capacidad máxima alcanzada)' : ''}`, 'success');
});
$on('cargo-lines-list', 'click', e => {
  const b = e.target.closest('[data-cargo-act]'); if (!b) return;
  const it = S3D.items.find(x => x.id === S3D.selectedId); if (!it) return;
  const lines = cargoLinesRef(it), i = Number(b.dataset.idx), l = lines[i]; if (!l) return;
  if (typeof pushUndoState === 'function') pushUndoState();
  if (b.dataset.cargoAct === 'inc' && cargoTotal(it) < cargoCapacity(it)) l.qty += 1;
  else if (b.dataset.cargoAct === 'dec') l.qty -= 1;
  else if (b.dataset.cargoAct === 'del') l.qty = 0;
  it.cargo.lines = lines.filter(x => x.qty > 0);
  sync3DItems();
});
$on('btn-cargo-empty', 'click', () => {
  const it = S3D.items.find(x => x.id === S3D.selectedId); if (!it) return;
  if (typeof pushUndoState === 'function') pushUndoState();
  it.cargo = { lines: [] };
  sync3DItems();
  showToast('Vaciada: quedó sin mercancía.', 'info');
});

function run3DValidator() {
  const alerts = [];
  const zones = S3D.items.filter(i => i.category === 'zone');
  const assets = S3D.items.filter(i => i.category === 'asset');
  const pallets = assets.reduce((a, b) => a + (b.pallets || 0), 0);
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);

  if (!zones.some(z => z.role === 'recepcion')) alerts.push('🚨 Falta Zona de Recepción IN');
  if (!assets.some(a => a.role === 'rack')) alerts.push('🚨 Faltan Racks de Almacenamiento');
  if (!zones.some(z => z.role === 'packing')) alerts.push('⚠️ Falta Zona de Packing');
  if (!zones.some(z => z.role === 'despacho')) alerts.push('🚨 Falta Zona de Despacho OUT');
  if (!assets.some(a => a.role === 'mezzanine')) alerts.push('ℹ️ Sugerencia: agrega un Mezanine 2do Nivel');
  const coldEnabled = zoneUnlocked(wh, 'cold_room');
  const handEnabled = zoneUnlocked(wh, 'handling_room');
  if (!coldEnabled) alerts.push('🔒 Cuarto Frío bloqueado: tu instructor lo activa cuando corresponda.');
  else if (!zones.some(z => z.role === 'cold_room')) alerts.push('❄️ Cuarto Frío habilitado: colócalo en el plano y agrega su Puerta EPP.');
  if (!handEnabled) alerts.push('🔒 Cuarto de Equipos de Manutención bloqueado: tu instructor lo activa cuando corresponda.');
  else if (!zones.some(z => z.role === 'handling_room')) alerts.push('🚜 Equipos de Manutención habilitado: colócalo en el plano para parquear equipos.');
  if (typeof sugerenciasEquipos === 'function') alerts.push(...sugerenciasEquipos(wh));
  if (coldEnabled && zones.some(z => z.role === 'cold_room') && !assets.some(a => a.role === 'cold_curtain'))
    alerts.push('ℹ️ Cuarto frío sin cortina PVC: cada vez que abras la puerta se escapará el frío. Tú decides si la pones.');
  if (!alerts.some(a => a.startsWith('🚨'))) alerts.push('✅ Diseño óptimo: flujo logístico y demarcación listos.');

  // Sin nota: el validador solo cuenta lo que falta o se puede mejorar
  const issues = alerts.filter(a => /^(🚨|⚠️|ℹ️)/.test(a)).length;
  $id('val-grade-pill').textContent = issues ? `${issues} por mejorar` : '✅ Completo';
  $id('val-pallets').textContent = `${pallets} pal`;
  $id('val-zones').textContent = `${zones.length} / ${wh.catalog.length}`;
  $id('val-alerts-list').innerHTML = alerts.map(a => `<div class="p-2 rounded-lg bg-slate-800 border border-slate-700">${esc(a)}</div>`).join('');
  return { issues, pallets, alerts };
}
