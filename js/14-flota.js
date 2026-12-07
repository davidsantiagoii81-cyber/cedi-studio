'use strict';
// =========================================================================
// MI FLOTA: cada aprendiz personaliza sus vehículos (color, logo, rótulo y placas)
// y debe tenerlos al día con la normativa colombiana antes de salir a ruta.
// Se guarda en lms_warehouses/{id}.fleet (sin lecturas extra: ya viene con la bodega).
// Referencias (valores para la práctica; verificar siempre la norma vigente):
//   · Ley 769 de 2002 (Código Nacional de Tránsito), art. 30: equipo de prevención y seguridad
//   · Ley 2251 de 2022: 50 km/h en vías urbanas y 30 km/h en zonas escolares y residenciales
//   · Resolución 4100 de 2004, art. 8 (modificado): peso bruto vehicular máximo por configuración
//   · Resolución 1500 de 2005: licencias C2 (camiones rígidos) y C3 (articulados) de servicio público
//   · Placa amarilla = servicio particular; placa blanca = servicio público (3 letras y 3 números)
// =========================================================================
const NORMA_CO = {
  velUrbana: 50, velEscolar: 30,
  // Configuración, peso bruto vehicular máximo legal (kg) y tara aproximada de cada vehículo del simulador
  config: {
    van: { conf: 'C2', pbvMax: 17000, tara: 2600, articulado: false },
    sencillo: { conf: 'C2', pbvMax: 17000, tara: 3500, articulado: false },
    refri: { conf: 'C2', pbvMax: 17000, tara: 6500, articulado: false },
    doble: { conf: 'C3', pbvMax: 28000, tara: 9500, articulado: false },
    tracto: { conf: '3S3', pbvMax: 52000, tara: 15000, articulado: true }
  },
  kit: [['gato', 'Gato'], ['cruceta', 'Cruceta'], ['senales', '2 señales triangulares reflectivas'], ['botiquin', 'Botiquín'], ['extintor', 'Extintor cargado y vigente'],
    ['tacos', '2 tacos para bloquear el vehículo'], ['herramientas', 'Caja de herramientas básica'], ['repuesto', 'Llanta de repuesto'], ['linterna', 'Linterna']],
  placaRe: /^[A-Z]{3}[0-9]{3}$/
};
const KG_POR_UNIDAD = 12; // peso de referencia por unidad de producto (incluye empaque)
const LICENCIAS = ['B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
// Licencia que pide cada vehículo según el servicio
function licenciaRequerida(vid, servicio) {
  const art = NORMA_CO.config[vid] && NORMA_CO.config[vid].articulado;
  return (servicio === 'particular' ? 'B' : 'C') + (art ? '3' : '2');
}
function licenciaSirve(lic, req) { return !!lic && lic[0] === req[0] && Number(lic[1]) >= Number(req[1]); }

function flotaDe(wh) { if (!Array.isArray(wh.fleet)) wh.fleet = []; return wh.fleet; }
function vehiculoCfg(wh, vid) {
  return flotaDe(wh).find(f => f.veh === vid) || {
    veh: vid, color: '#1d4ed8', placa: '', municipio: 'BOGOTÁ D.C.', servicio: 'publico', rotulo: (wh.company && wh.company.name) || '', logo: true,
    licencia: '', soat: false, rtm: false, reflectiva: false, cinturon: true, kit: {}, modelo: 2018
  };
}
// Revisión preoperacional: lo que impide salir (bloquea) y lo que solo genera comparendo o recomendación
function revisarCumplimiento(vid, cfg, kgCarga) {
  const v = VEHICLES.find(x => x.id === vid), n = NORMA_CO.config[vid];
  const out = [];
  const add = (ok, bloquea, txt, norma) => out.push({ ok, bloquea, txt, norma });
  add(NORMA_CO.placaRe.test(cfg.placa || ''), true, cfg.placa ? `Placa ${cfg.placa}` : 'Placa registrada', 'Placa de 3 letras y 3 números (Ley 769, art. 45)');
  add(cfg.servicio === 'publico' || cfg.servicio === 'particular', true, `Placa ${cfg.servicio === 'particular' ? 'amarilla (particular)' : 'blanca (servicio público)'}`, 'Color de placa según el servicio');
  add(!!cfg.soat, true, 'SOAT vigente', 'Seguro obligatorio para circular');
  add(!!cfg.rtm, true, 'Revisión técnico-mecánica y de emisiones vigente', 'Ley 769 de 2002');
  const req = licenciaRequerida(vid, cfg.servicio);
  add(licenciaSirve(cfg.licencia, req), true, `Licencia del conductor: ${cfg.licencia || 'sin registrar'} (requiere ${req} o superior)`, 'Resolución 1500 de 2005');
  const faltan = NORMA_CO.kit.filter(([k]) => !(cfg.kit && cfg.kit[k])).map(([, t]) => t);
  add(!faltan.length, false, faltan.length ? `Equipo de carretera incompleto: falta ${faltan.join(', ')}` : 'Equipo de carretera completo', 'Ley 769 de 2002, art. 30');
  add(!!cfg.reflectiva, false, cfg.reflectiva ? 'Cinta retrorreflectiva en la carrocería' : 'Sin cinta retrorreflectiva', 'Visibilidad del vehículo de carga de noche');
  if (v && n) {
    const pbv = n.tara + kgCarga;
    add(kgCarga <= v.ton * 1000, true, `Carga ${fmtKg(kgCarga)} de ${fmtKg(v.ton * 1000)} que soporta el vehículo`, 'Capacidad del fabricante');
    add(pbv <= n.pbvMax, true, `Peso bruto ${fmtKg(pbv)} ≤ ${fmtKg(n.pbvMax)} (${n.conf})`, 'Resolución 4100 de 2004, art. 8');
  }
  return out;
}
const fmtKg = kg => `${Math.round(kg).toLocaleString('es-CO')} kg`;

// ----------------------------------------------------------------- textura de placa
function placaTexture(cfg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = cfg.servicio === 'particular' ? '#facc15' : '#f8fafc'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#111827'; x.lineWidth = 14; x.strokeRect(10, 10, 492, 236);
  x.fillStyle = '#111827'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const p = (cfg.placa || '------').toUpperCase();
  x.font = 'bold 150px "JetBrains Mono", monospace'; x.fillText(`${p.slice(0, 3)} ${p.slice(3)}`, 256, 112);
  x.font = 'bold 40px Inter, sans-serif'; x.fillText((cfg.municipio || 'COLOMBIA').toUpperCase().slice(0, 18), 256, 212);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Lado del furgón: color, logo de la empresa y rótulo
const _logoImg = {};
function carroceriaTexture(cfg, wh, onReady) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const draw = img => {
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e2e8f0');
    x.fillStyle = cfg.veh === 'refri' ? '#f8fafc' : g; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = cfg.color || '#1d4ed8'; x.fillRect(0, 380, 1024, 132); x.fillRect(0, 0, 1024, 26);
    if (img) { const s = Math.min(300 / img.width, 300 / img.height); x.drawImage(img, 60, 50 + (300 - img.height * s) / 2, img.width * s, img.height * s); }
    x.fillStyle = cfg.color || '#1d4ed8'; x.font = 'bold 78px Inter, sans-serif'; x.textBaseline = 'middle';
    const txt = (cfg.rotulo || '').slice(0, 40), left = img ? 400 : 60;
    let size = 78; while (size > 34 && x.measureText(txt).width > 1000 - left) { size -= 4; x.font = `bold ${size}px Inter, sans-serif`; }
    x.fillText(txt, left, 200);
    x.fillStyle = '#ffffff'; x.font = 'bold 40px Inter, sans-serif'; x.fillText(cfg.veh === 'refri' ? '❄ CARGA REFRIGERADA' : 'TRANSPORTE DE MERCANCÍAS', 60, 446);
    if (cfg.reflectiva) for (let i = 0; i < 1024; i += 64) { x.fillStyle = (i / 64) % 2 ? '#ffffff' : '#dc2626'; x.fillRect(i, 366, 64, 16); }
    tex.needsUpdate = true; if (onReady) onReady();
  };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const url = cfg.logo && wh && wh.company && wh.company.logoDataUrl;
  if (url) {
    if (_logoImg[url] && _logoImg[url].complete) draw(_logoImg[url]);
    else { const im = _logoImg[url] || (_logoImg[url] = new Image()); im.onload = () => draw(im); im.onerror = () => draw(null); if (!im.src) im.src = url; draw(null); }
  } else draw(null);
  return tex;
}

// ----------------------------------------------------------------- modelo 3D del camión
// Frente hacia +z. Medidas aproximadas en metros. userData.bed = plataforma de carga para el cargue.
const TRUCK_DIMS = {
  van: { w: 2.0, cabL: 1.7, boxL: 3.4, boxH: 2.1, ejes: [1, 1] },
  sencillo: { w: 2.2, cabL: 1.9, boxL: 5.0, boxH: 2.4, ejes: [1, 1] },
  refri: { w: 2.3, cabL: 1.9, boxL: 5.6, boxH: 2.5, ejes: [1, 1] },
  doble: { w: 2.45, cabL: 2.1, boxL: 7.6, boxH: 2.6, ejes: [1, 2] },
  tracto: { w: 2.5, cabL: 2.6, boxL: 12.2, boxH: 2.7, ejes: [1, 2, 3] }
};
function buildTruckModel(vid, cfg, wh) {
  const D = TRUCK_DIMS[vid] || TRUCK_DIMS.sencillo, g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: cfg.color || '#1d4ed8', metalness: 0.55, roughness: 0.35 });
  const dk = M3(0x111827), chrome = M3(0xe5e7eb, { metalness: 0.9, roughness: 0.15 }), glass = M3(0x0f172a, { metalness: 0.6, roughness: 0.08 });
  const side = new THREE.MeshStandardMaterial({ map: carroceriaTexture(cfg, wh), roughness: 0.55, metalness: 0.1 });
  const white = M3(0xf1f5f9, { roughness: 0.5 });
  const H0 = 0.95; // altura del chasis
  const boxZ0 = -D.boxL / 2 - 0.2, cabZ = D.boxL / 2 + D.cabL / 2 - 0.1 + (vid === 'tracto' ? 0.6 : 0);
  // Cabina
  bx(g, D.w, 1.9, D.cabL, paint, 0, H0 + 0.95, cabZ);
  bx(g, D.w - 0.1, 0.8, 0.06, glass, 0, H0 + 1.4, cabZ + D.cabL / 2 + 0.01);
  [-1, 1].forEach(s => bx(g, 0.06, 0.6, D.cabL * 0.55, glass, s * (D.w / 2 + 0.005), H0 + 1.45, cabZ + D.cabL * 0.1));
  bx(g, D.w * 0.8, 0.35, 0.08, chrome, 0, H0 + 0.25, cabZ + D.cabL / 2 + 0.03); // rejilla
  [-1, 1].forEach(s => bx(g, 0.3, 0.16, 0.05, M3(0xffffff, { emissive: 0xfff7cc, emissiveIntensity: 0.9 }), s * (D.w / 2 - 0.3), H0 + 0.35, cabZ + D.cabL / 2 + 0.04));
  [-1, 1].forEach(s => { bx(g, 0.05, 0.4, 0.2, dk, s * (D.w / 2 + 0.2), H0 + 1.5, cabZ + D.cabL / 2 - 0.2); }); // espejos
  bx(g, D.w + 0.04, 0.22, 0.25, dk, 0, H0 - 0.05, cabZ + D.cabL / 2 + 0.05); // bómper
  if (vid === 'tracto') { [-0.7, 0.7].forEach(x => cyl(g, 0.07, 1.6, chrome, x, H0 + 2.2, cabZ - D.cabL / 2 + 0.2)); }
  // Placas: delantera y trasera
  const plMat = new THREE.MeshBasicMaterial({ map: placaTexture(cfg) });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.26), plMat); pf.position.set(0, H0 + 0.05, cabZ + D.cabL / 2 + 0.19); g.add(pf);
  const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.26), plMat); pr.position.set(0, H0 - 0.25, boxZ0 - D.boxL / 2 - 0.08); pr.rotation.y = Math.PI; g.add(pr);
  // Chasis y carrocería (furgón)
  bx(g, D.w * 0.7, 0.25, D.boxL + D.cabL, dk, 0, H0 - 0.25, (cabZ + boxZ0) / 2);
  const caja = new THREE.Mesh(new THREE.BoxGeometry(D.w + 0.1, D.boxH, D.boxL), [side, side, white, white, white, white]);
  caja.position.set(0, H0 + 0.1 + D.boxH / 2, boxZ0); g.add(caja);
  if (vid === 'refri') bx(g, D.w * 0.7, 0.7, 0.35, M3(0xe2e8f0, { metalness: 0.4 }), 0, H0 + D.boxH - 0.3, boxZ0 + D.boxL / 2 + 0.2); // equipo de frío
  // Puertas traseras
  [-1, 1].forEach(s => bx(g, (D.w + 0.1) / 2 - 0.02, D.boxH - 0.1, 0.05, white, s * (D.w + 0.1) / 4, H0 + 0.1 + D.boxH / 2, boxZ0 - D.boxL / 2 - 0.03));
  [-1, 1].forEach(s => bx(g, 0.04, D.boxH - 0.2, 0.06, chrome, s * 0.12, H0 + 0.1 + D.boxH / 2, boxZ0 - D.boxL / 2 - 0.07));
  [-1, 1].forEach(s => bx(g, 0.22, 0.14, 0.04, M3(0xdc2626, { emissive: 0x7f1d1d, emissiveIntensity: 0.9 }), s * (D.w / 2 - 0.1), H0 - 0.15, boxZ0 - D.boxL / 2 - 0.07));
  if (cfg.reflectiva) [-1, 1].forEach(s => bx(g, 0.02, 0.05, D.boxL, M3(0xffffff, { emissive: 0xdc2626, emissiveIntensity: 0.35 }), s * (D.w / 2 + 0.07), H0 + 0.2, boxZ0));
  // Ruedas: delantera bajo la cabina y ejes traseros bajo la carga
  const wheels = [];
  const wheel = (x, z) => { const w = new THREE.Group(); w.position.set(x, 0.5, z); cyl(w, 0.5, 0.34, M3(0x0b0f19, { roughness: 0.95 }), 0, 0, 0, 0, Math.PI / 2); cyl(w, 0.25, 0.36, chrome, 0, 0, 0, 0, Math.PI / 2); g.add(w); wheels.push(w); };
  [-1, 1].forEach(s => wheel(s * (D.w / 2 - 0.15), cabZ));
  const nTras = D.ejes.length - 1 + (D.ejes[D.ejes.length - 1] > 1 ? 1 : 0);
  for (let i = 0; i < Math.max(1, nTras); i++) [-1, 1].forEach(s => wheel(s * (D.w / 2 - 0.15), boxZ0 - D.boxL / 2 + 1.0 + i * 1.15));
  if (vid === 'tracto') [-1, 1].forEach(s => wheel(s * (D.w / 2 - 0.15), cabZ - D.cabL / 2 - 0.6));
  g.userData = { wheels, D, bedZ0: boxZ0, bedY: H0 + 0.12, bedL: D.boxL, bedW: D.w };
  return castAll(g);
}

// ----------------------------------------------------------------- modal "Mi flota"
const FlotaUI = { veh: 'sencillo', ownerId: null, preview: null, onClose: null };
function openFleetModal(ownerId, vid, onClose) {
  FlotaUI.ownerId = ownerId || (Session.currentUser && Session.currentUser.id);
  FlotaUI.veh = vid || FlotaUI.veh; FlotaUI.onClose = onClose || null;
  $id('modal-fleet').classList.remove('hidden');
  renderFleetModal();
}
function fleetForm() { return $id('form-fleet'); }
function renderFleetModal() {
  const wh = ensureWarehouse(FlotaUI.ownerId), cfg = vehiculoCfg(wh, FlotaUI.veh);
  $id('fleet-tabs').innerHTML = VEHICLES.map(v => {
    const has = flotaDe(wh).some(f => f.veh === v.id);
    return `<button type="button" data-fleet-veh="${v.id}" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${v.id === FlotaUI.veh ? 'bg-[#39a900] border-[#39a900] text-white' : 'bg-white text-slate-700 hover:border-[#39a900]'}">${v.cold ? '❄️' : '🚚'} ${esc(v.name.split(' (')[0])}${has ? ' ✔' : ''}</button>`;
  }).join('');
  $id('fleet-tabs').querySelectorAll('[data-fleet-veh]').forEach(b => b.onclick = () => { FlotaUI.veh = b.dataset.fleetVeh; renderFleetModal(); });
  const f = fleetForm(), v = VEHICLES.find(x => x.id === FlotaUI.veh), n = NORMA_CO.config[FlotaUI.veh];
  f.color.value = cfg.color || '#1d4ed8'; f.placa.value = cfg.placa || ''; f.municipio.value = cfg.municipio || '';
  f.servicio.value = cfg.servicio || 'publico'; f.rotulo.value = cfg.rotulo || ''; f.logo.checked = cfg.logo !== false;
  f.licencia.value = cfg.licencia || ''; f.modelo.value = cfg.modelo || 2018; f.soat.checked = !!cfg.soat; f.rtm.checked = !!cfg.rtm; f.reflectiva.checked = !!cfg.reflectiva;
  $id('fleet-kit').innerHTML = NORMA_CO.kit.map(([k, t]) => `<label class="flex items-center gap-2 text-[11px] text-slate-700"><input type="checkbox" name="kit_${k}" ${cfg.kit && cfg.kit[k] ? 'checked' : ''} class="w-4 h-4 accent-[#39a900]">${esc(t)}</label>`).join('');
  $id('fleet-ficha').innerHTML = `<strong>${esc(v.name)}</strong> · configuración <strong>${n.conf}</strong> · carga útil ${fmtKg(v.ton * 1000)} · hasta ${v.pallets} estibas · peso bruto máx. legal ${fmtKg(n.pbvMax)} (Res. 4100/2004)${v.cold ? ' · ❄️ con equipo de frío' : ''}`;
  f.oninput = () => { updateFleetChecks(); drawFleetPreview(); };
  updateFleetChecks(); drawFleetPreview();
}
function readFleetForm() {
  const f = fleetForm(), wh = ensureWarehouse(FlotaUI.ownerId), prev = vehiculoCfg(wh, FlotaUI.veh);
  const kit = {}; NORMA_CO.kit.forEach(([k]) => { kit[k] = !!f[`kit_${k}`] && f[`kit_${k}`].checked; });
  return Object.assign({}, prev, {
    veh: FlotaUI.veh, color: /^#[0-9a-f]{6}$/i.test(f.color.value) ? f.color.value : '#1d4ed8',
    placa: f.placa.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), municipio: f.municipio.value.trim().toUpperCase().slice(0, 24),
    servicio: f.servicio.value === 'particular' ? 'particular' : 'publico', rotulo: f.rotulo.value.trim().slice(0, 40), logo: f.logo.checked,
    licencia: LICENCIAS.includes(f.licencia.value) ? f.licencia.value : '', modelo: Math.max(1980, Math.min(new Date().getFullYear() + 1, Math.round(Number(f.modelo.value) || 2018))), soat: f.soat.checked, rtm: f.rtm.checked, reflectiva: f.reflectiva.checked, kit
  });
}
function updateFleetChecks() {
  const cfg = readFleetForm(), f = fleetForm();
  if (f.placa.value !== cfg.placa) f.placa.value = cfg.placa;
  $id('fleet-lic-hint').textContent = `Este vehículo con servicio ${cfg.servicio === 'particular' ? 'particular' : 'público'} exige licencia ${licenciaRequerida(cfg.veh, cfg.servicio)} o superior.`;
  const items = revisarCumplimiento(cfg.veh, cfg, 0).filter(x => !/^Carga |^Peso bruto/.test(x.txt));
  $id('fleet-checks').innerHTML = items.map(x => `<li class="flex gap-1.5 ${x.ok ? 'text-[#144d14]' : x.bloquea ? 'text-red-700' : 'text-amber-700'}"><span>${x.ok ? '✔' : x.bloquea ? '✘' : '⚠'}</span><span>${esc(x.txt)} <span class="text-slate-400">· ${esc(x.norma)}</span></span></li>`).join('');
}
// Vista previa 3D que gira sola
function drawFleetPreview() {
  const cv = $id('fleet-preview'); if (!cv || typeof THREE === 'undefined') return;
  const P = FlotaUI.preview || (FlotaUI.preview = (() => {
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(6, 10, 8); sc.add(sun);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })); fl.rotation.x = -Math.PI / 2; sc.add(fl);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    const st = { r, sc, cam, truck: null, a: 0.75 };
    const loop = () => { if ($id('modal-fleet').classList.contains('hidden')) { st.raf = 0; return; } st.a += 0.006; const L = st.truck ? st.truck.userData.D.boxL + st.truck.userData.D.cabL + 3 : 10; cam.position.set(Math.sin(st.a) * L * 1.55, L * 0.5, Math.cos(st.a) * L * 1.55); cam.lookAt(0, 1.6, st.truck ? st.truck.userData.bedZ0 / 2 + 1 : 0); r.render(sc, cam); st.raf = requestAnimationFrame(loop); };
    st.start = () => { if (!st.raf) st.raf = requestAnimationFrame(loop); };
    return st;
  })());
  const w = cv.clientWidth || 420, h = cv.clientHeight || 240; P.r.setSize(w, h, false); P.cam.aspect = w / h; P.cam.updateProjectionMatrix();
  if (P.truck) P.sc.remove(P.truck);
  P.truck = buildTruckModel(FlotaUI.veh, readFleetForm(), ensureWarehouse(FlotaUI.ownerId)); P.sc.add(P.truck);
  P.start();
}
$id('form-fleet').addEventListener('submit', async e => {
  e.preventDefault();
  const wh = ensureWarehouse(FlotaUI.ownerId), cfg = readFleetForm();
  if (cfg.placa && !NORMA_CO.placaRe.test(cfg.placa)) return showToast('La placa debe tener 3 letras y 3 números (ej. SXT482).', 'warn');
  const otra = flotaDe(wh).find(f => f.veh !== cfg.veh && f.placa && f.placa === cfg.placa);
  if (otra) return showToast('Esa placa ya la tiene otro vehículo de tu flota.', 'warn');
  wh.fleet = [...flotaDe(wh).filter(f => f.veh !== cfg.veh), cfg];
  const ok = await saveDocCloud('lms_warehouses', wh.id, wh);
  if (!ok) return;
  showToast(`🚚 ${cfg.placa || 'Vehículo'} guardado en tu flota.`, 'success');
  renderFleetModal();
});
$id('btn-fleet-close').addEventListener('click', () => { $id('modal-fleet').classList.add('hidden'); if (FlotaUI.onClose) { const cb = FlotaUI.onClose; FlotaUI.onClose = null; cb(); } });

// Peso de la carga de una orden
function kgOrden(ord) { return orderLines(ord).reduce((a, l) => a + (Number(l.qty) || 0) * KG_POR_UNIDAD, 0); }
// Lista de chequeo preoperacional en portería. Devuelve true si puede salir.
function checklistPreoperacional(ord, onOk) {
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId), vid = S3D.wmsVehicle, cfg = vehiculoCfg(wh, vid);
  const items = revisarCumplimiento(vid, cfg, S3D.cargueLog ? S3D.cargueLog.kg : kgOrden(ord));
  const bloquea = items.filter(x => !x.ok && x.bloquea), avisos = items.filter(x => !x.ok && !x.bloquea);
  S3D.normaLog = { placa: cfg.placa, bloqueos: bloquea.map(x => x.txt), avisos: avisos.map(x => x.txt) };
  $id('pre-title').textContent = `Revisión preoperacional · ${(VEHICLES.find(v => v.id === vid) || {}).name || ''} ${cfg.placa ? '· ' + cfg.placa : ''}`;
  $id('pre-list').innerHTML = items.map(x => `<li class="flex gap-2 p-2 rounded-lg ${x.ok ? 'bg-[#f3f9f1] text-[#144d14]' : x.bloquea ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'}"><span class="font-bold">${x.ok ? '✔' : x.bloquea ? '✘' : '⚠'}</span><span>${esc(x.txt)}<br><span class="text-[10px] opacity-70">${esc(x.norma)}</span></span></li>`).join('');
  $id('pre-verdict').innerHTML = bloquea.length
    ? `<strong class="text-red-700">🚫 El vehículo no puede salir:</strong> corrige ${bloquea.length} requisito(s) en <em>Mi flota</em>.`
    : avisos.length ? `<strong class="text-amber-700">⚠️ Puede salir, pero</strong> un agente de tránsito te pondría un comparendo por lo marcado en amarillo.` : '<strong class="text-[#144d14]">✅ Todo en regla. ¡Buen viaje!</strong>';
  $id('btn-pre-continue').disabled = bloquea.length > 0;
  if (typeof prepararSalida === 'function') prepararSalida(ord);
  $id('btn-pre-continue').onclick = () => { $id('modal-preop').classList.add('hidden'); onOk(); };
  $id('btn-pre-fleet').onclick = () => { $id('modal-preop').classList.add('hidden'); openFleetModal(Session.activeWarehouseOwnerId, vid, () => checklistPreoperacional(ord, onOk)); };
  $id('modal-preop').classList.remove('hidden');
}
function resumenNorma() {
  const n = S3D.normaLog; if (!n) return '';
  const pl = n.placa || 'Vehículo sin placa';
  return n.avisos.length ? `${pl}: ${n.avisos.length} pendiente(s) de normativa.` : `${pl} al día con la normativa.`;
}
$on('btn-apr-fleet', 'click', () => openFleetModal(Session.currentUser.id));
$on('btn-3d-fleet', 'click', () => openFleetModal(Session.activeWarehouseOwnerId, S3D.wmsVehicle || undefined));
