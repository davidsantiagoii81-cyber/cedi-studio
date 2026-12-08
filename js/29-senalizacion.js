'use strict';
// =========================================================================
// SEÑALIZACIÓN Y DEMARCACIÓN: la ubica el APRENDIZ (cuándo y dónde quiera, según lo visto en clase).
// La plataforma no la pone sola; el validador solo recuerda qué tipos aún no hay.
// Colores según la NTC 1461 / ISO 7010: verde = salvamento, rojo = contra incendio/prohibición,
// azul = obligación, amarillo = advertencia.
// =========================================================================
const SENALES = [
  { id: 'senal_area', name: 'Letrero de área (colgante)', icon: '🪧', w: 2.8, d: 0.3, grupo: 'area', label: 'ÁREA', hint: 'Letrero colgado del techo con el nombre del área. Cambia el texto en "Objeto seleccionado".' },
  { id: 'senal_salida', name: 'Señal "Salida" luminosa', icon: '🟩', w: 1.2, d: 0.3, grupo: 'emergencia', poste: true, hint: 'Señal verde luminosa de salida de emergencia, con flecha. Gírala con R para orientar la flecha.' },
  { id: 'puerta_emergencia', name: 'Puerta de emergencia (barra antipánico)', icon: '🚪', w: 2, d: 1, grupo: 'emergencia', wallCut: true, openW: 1.8, hint: 'Ubícala sobre un muro perimetral. Abre hacia afuera con barra antipánico (tecla E).' },
  { id: 'ruta_evacuacion', name: 'Flecha de ruta de evacuación (piso)', icon: '➡️', w: 1.2, d: 0.6, grupo: 'emergencia', piso: true, hint: 'Flecha verde pintada en el piso que guía hacia la salida. Gírala con R.' },
  { id: 'punto_encuentro', name: 'Punto de encuentro', icon: '🧍', w: 1.2, d: 0.6, grupo: 'emergencia', poste: true, hint: 'Señal del punto de encuentro, normalmente afuera de la bodega.' },
  { id: 'senal_extintor', name: 'Extintor + señal + demarcación', icon: '🧯', w: 0.9, d: 0.9, grupo: 'incendio', hint: 'Extintor sobre su base, señal roja arriba y cuadro rojo en el piso que no se puede obstruir.' },
  { id: 'senal_botiquin', name: 'Botiquín / primeros auxilios', icon: '⛑️', w: 0.9, d: 0.5, grupo: 'auxilios', poste: true, hint: 'Señal verde de primeros auxilios con el botiquín.' },
  { id: 'senal_epp', name: 'Señal: uso obligatorio de EPP', icon: '🔵', w: 0.8, d: 0.3, grupo: 'obligacion', poste: true, hint: 'Señal azul de obligación (casco, chaleco, botas).' },
  { id: 'senal_riesgo', name: 'Señal: precaución montacargas', icon: '⚠️', w: 0.8, d: 0.3, grupo: 'advertencia', poste: true, hint: 'Triángulo amarillo de advertencia por tránsito de montacargas.' },
  { id: 'senal_prohibido', name: 'Señal: prohibido fumar', icon: '🚭', w: 0.8, d: 0.3, grupo: 'prohibicion', poste: true, hint: 'Círculo rojo de prohibición.' },
  { id: 'demarc_linea', name: 'Línea de demarcación amarilla', icon: '📏', w: 6, d: 0.12, grupo: 'piso', piso: true, medible: true, hint: 'Línea de 10–12 cm para pasillos y áreas. Ajusta largo (Ancho) y grosor (Fondo).' },
  { id: 'demarc_peatonal', name: 'Sendero peatonal', icon: '🚶', w: 4, d: 1.2, grupo: 'piso', piso: true, medible: true, hint: 'Paso peatonal demarcado, separado del tránsito de equipos.' },
  { id: 'demarc_peligro', name: 'Franja de seguridad amarilla/negra', icon: '🟨', w: 3, d: 0.3, grupo: 'piso', piso: true, medible: true, hint: 'Franja de advertencia (borde de muelle, zona de giro, obstáculo).' },
  { id: 'demarc_estiba', name: 'Demarcación de ubicación de estiba', icon: '⬚', w: 1.6, d: 1.4, grupo: 'piso', piso: true, medible: true, hint: 'Esquineros pintados para la posición de una estiba en el piso.' },
  { id: 'guardaescoba', name: 'Guardaescoba curvo sanitario', icon: '◟', w: 4, d: 0.2, grupo: 'sanitario', medible: true, hint: 'Media caña entre piso y muro: evita acumulación de suciedad (BPM). Pégalo al muro y ajusta el largo.' }
];
SENALES.forEach(s => ASSETS_3D.push(Object.assign({ category: 'asset', pallets: 0, role: s.id, senal: true }, s)));
// La demarcación de pasillo que ya existía también es señalización
{ const dl = ASSETS_3D.find(a => a.id === 'asset_demarc_lane'); if (dl) { dl.senal = true; dl.grupo = 'piso'; dl.medible = true; dl.name = 'Demarcación de pasillo (doble línea)'; } }

const SENAL_BY_ID = Object.fromEntries(SENALES.map(s => [s.id, s]));
const isSenal = it => !!SENAL_BY_ID[it.typeId];
const senalRedimensionable = it => { const c = ASSETS_3D.find(a => a.id === it.typeId); return !!(c && c.medible); };

// Texturas de las placas (se guardan para no redibujarlas en cada cambio)
const _senTex = {};
function placaTex(key, draw, w = 256, h = 256) {
  if (_senTex[key]) return _senTex[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (_senTex[key] = t);
}
const txt = (ctx, s, x, y, size, color, bold = true) => { ctx.fillStyle = color; ctx.font = `${bold ? 'bold ' : ''}${size}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
const PLACAS = {
  senal_salida: (c, w, h) => { c.fillStyle = '#15803d'; c.fillRect(0, 0, w, h); txt(c, '🏃 SALIDA ➜', w / 2, h / 2, 58, '#fff'); },
  punto_encuentro: (c, w, h) => { c.fillStyle = '#15803d'; c.fillRect(0, 0, w, h); txt(c, '👥', w / 2, h * 0.38, 110, '#fff'); txt(c, 'PUNTO DE', w / 2, h * 0.74, 34, '#fff'); txt(c, 'ENCUENTRO', w / 2, h * 0.88, 34, '#fff'); },
  senal_extintor: (c, w, h) => { c.fillStyle = '#dc2626'; c.fillRect(0, 0, w, h); txt(c, '🧯', w / 2, h * 0.42, 120, '#fff'); txt(c, 'EXTINTOR', w / 2, h * 0.84, 40, '#fff'); },
  senal_botiquin: (c, w, h) => { c.fillStyle = '#15803d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(w * 0.4, h * 0.14, w * 0.2, h * 0.5); c.fillRect(w * 0.25, h * 0.29, w * 0.5, h * 0.2); txt(c, 'PRIMEROS', w / 2, h * 0.76, 30, '#fff'); txt(c, 'AUXILIOS', w / 2, h * 0.89, 30, '#fff'); },
  senal_epp: (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d4ed8'; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.34, 0, Math.PI * 2); c.fill(); txt(c, '⛑️', w / 2, h * 0.43, 92, '#fff'); txt(c, 'USO OBLIGATORIO DE EPP', w / 2, h * 0.9, 21, '#1d4ed8'); },
  senal_riesgo: (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.strokeStyle = '#111'; c.lineWidth = 10; c.beginPath(); c.moveTo(w / 2, h * 0.06); c.lineTo(w * 0.93, h * 0.76); c.lineTo(w * 0.07, h * 0.76); c.closePath(); c.fill(); c.stroke(); txt(c, '🚜', w / 2, h * 0.52, 74, '#111'); txt(c, 'PRECAUCIÓN MONTACARGAS', w / 2, h * 0.9, 20, '#111'); },
  senal_prohibido: (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); txt(c, '🚬', w / 2, h * 0.42, 90, '#111'); c.strokeStyle = '#dc2626'; c.lineWidth = 18; c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.33, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(w * 0.27, h * 0.19); c.lineTo(w * 0.73, h * 0.65); c.stroke(); txt(c, 'PROHIBIDO FUMAR', w / 2, h * 0.9, 26, '#dc2626'); }
};
function placa(g, key, pw, ph, y, z = 0) {
  const tex = placaTex(key, PLACAS[key], 256, key === 'senal_salida' ? 128 : 256);
  const emis = key === 'senal_salida';
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: emis ? 0x16a34a : 0x000000, emissiveMap: emis ? tex : null, emissiveIntensity: emis ? 0.9 : 0 });
  bx(g, pw + 0.06, ph + 0.06, 0.04, M3(0x334155), 0, y, z);
  [1, -1].forEach(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat); m.position.set(0, y, z + s * 0.025); if (s < 0) m.rotation.y = Math.PI; g.add(m); });
}
function poste(g, item, h = 2.2) {
  cyl(g, 0.04, h, M3(0x64748b, { metalness: 0.6 }), 0, h / 2, 0);
  cyl(g, 0.22, 0.04, M3(0x334155), 0, 0.02, 0);
  addBoxCollider(item.x, item.z, 0.25, 0.25, item.rotation);
}
const pintura = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op });
function letreroArea(item) {
  const texto = String(item.label || 'ÁREA').toUpperCase().slice(0, 22);
  return placaTex('area:' + texto, (c, w, h) => { c.fillStyle = '#14532d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#facc15'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); txt(c, texto, w / 2, h / 2, texto.length > 14 ? 40 : 54, '#fff'); }, 512, 128);
}

function buildSenal(g, item) {
  const t = item.typeId, W = item.w, D = item.d;
  if (SENAL_BY_ID[t] && SENAL_BY_ID[t].poste && PLACAS[t]) {
    poste(g, item);
    if (t === 'senal_salida') placa(g, t, 1.0, 0.5, 2.35);
    else placa(g, t, 0.6, 0.6, 2.0);
    if (t === 'senal_botiquin') { bx(g, 0.5, 0.36, 0.18, M3(0xf8fafc), 0, 1.35, 0.12); bx(g, 0.08, 0.24, 0.02, M3(0x16a34a), 0, 1.35, 0.22); bx(g, 0.24, 0.08, 0.02, M3(0x16a34a), 0, 1.35, 0.22); }
    return;
  }
  switch (t) {
    case 'senal_area': {
      const y = 3.6, tex = letreroArea(item), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
      bx(g, W + 0.08, 0.72, 0.06, M3(0x1e293b), 0, y, 0);
      [1, -1].forEach(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.64), mat); m.position.set(0, y, s * 0.035); if (s < 0) m.rotation.y = Math.PI; g.add(m); });
      [-W / 2 + 0.2, W / 2 - 0.2].forEach(x => bx(g, 0.02, 6.2 - y - 0.36, 0.02, M3(0x94a3b8), x, (y + 0.36 + 6.2) / 2, 0));
      break;
    }
    case 'puerta_emergencia': {
      const dark = M3(0x1e293b);
      [-0.95, 0.95].forEach(x => bx(g, 0.14, 2.5, 0.22, dark, x, 1.25, 0)); bx(g, 2.04, 0.14, 0.22, dark, 0, 2.5, 0);
      placa(g, 'senal_salida', 0.9, 0.42, 2.9, 0.1);
      const pivot = new THREE.Group(); pivot.position.set(-0.85, 0, 0);
      bx(pivot, 1.7, 2.4, 0.1, M3(0x16a34a), 0.85, 1.2, 0);
      bx(pivot, 1.3, 0.08, 0.1, M3(0xcbd5e1, { metalness: 0.8 }), 0.85, 1.05, -0.1);
      g.add(pivot);
      S3D.doors.push({ itemId: item.id, mesh: pivot, type: 'door', isOpen: false, pos: new THREE.Vector3(item.x, 0, item.z), label: item.label || 'Puerta de emergencia' });
      break;
    }
    case 'ruta_evacuacion': {
      const m = pintura(0x16a34a);
      bx(g, W * 0.6, 0.02, D * 0.35, m, -W * 0.15, 0.02, 0);
      const sh = new THREE.Shape(); sh.moveTo(0, -D / 2); sh.lineTo(W * 0.4, 0); sh.lineTo(0, D / 2); sh.closePath();
      const tri = new THREE.Mesh(new THREE.ShapeGeometry(sh), m); tri.rotation.x = -Math.PI / 2; tri.position.set(W * 0.1, 0.022, 0); g.add(tri);
      break;
    }
    case 'senal_extintor': {
      bx(g, W, 0.02, D, pintura(0xdc2626, 0.85), 0, 0.016, 0);
      bx(g, W - 0.16, 0.022, D - 0.16, pintura(0xf8fafc, 0.9), 0, 0.018, 0);
      cyl(g, 0.13, 0.62, M3(0xdc2626, { roughness: 0.3 }), 0, 0.42, 0);
      cyl(g, 0.05, 0.12, M3(0x111827), 0, 0.79, 0);
      bx(g, 0.3, 0.06, 0.3, M3(0x334155), 0, 0.09, 0);
      bx(g, 0.05, 2.2, 0.05, M3(0x64748b), 0, 1.1, -D / 2 + 0.05);
      placa(g, 'senal_extintor', 0.5, 0.5, 2.0, -D / 2 + 0.1);
      addBoxCollider(item.x, item.z, 0.4, 0.4, item.rotation);
      break;
    }
    case 'demarc_linea': bx(g, W, 0.02, D, pintura(0xfacc15), 0, 0.016, 0); break;
    case 'demarc_peatonal': {
      bx(g, W, 0.018, D, pintura(0x16a34a, 0.55), 0, 0.014, 0);
      [-D / 2 + 0.05, D / 2 - 0.05].forEach(z => bx(g, W, 0.022, 0.1, pintura(0xf8fafc), 0, 0.017, z));
      for (let x = -W / 2 + 0.6; x <= W / 2 - 0.4; x += 1.6) {
        const tx = placaTex('ped', (c, w, h) => { c.clearRect(0, 0, w, h); txt(c, '🚶', w / 2, h / 2, 100, '#fff'); });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.8, D * 0.7), Math.min(0.8, D * 0.7)), new THREE.MeshBasicMaterial({ map: tx, transparent: true }));
        m.rotation.x = -Math.PI / 2; m.position.set(x, 0.024, 0); g.add(m);
      }
      break;
    }
    case 'demarc_peligro': {
      const tx = placaTex('peligro', (c, w, h) => { c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; for (let k = -h; k < w; k += 48) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + 24, h); c.lineTo(k + 24 + h, 0); c.lineTo(k + h, 0); c.closePath(); c.fill(); } }, 256, 64);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tx }));
      m.material.map.wrapS = THREE.RepeatWrapping; m.rotation.x = -Math.PI / 2; m.position.y = 0.02; g.add(m);
      break;
    }
    case 'demarc_estiba': {
      const m = pintura(0xfacc15), L = Math.min(0.45, W / 3, D / 3), k = 0.08;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        bx(g, L, 0.02, k, m, sx * (W / 2 - L / 2), 0.016, sz * (D / 2 - k / 2));
        bx(g, k, 0.02, L, m, sx * (W / 2 - k / 2), 0.016, sz * (D / 2 - L / 2));
      });
      break;
    }
    case 'guardaescoba': {
      // Media caña cóncava: el lado plano contra el muro (local −z) y el piso
      const r = Math.max(0.08, Math.min(0.3, D)), mat = M3(0xe5e7eb, { roughness: 0.35, side: THREE.DoubleSide });
      const cov = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W, 14, 1, true, Math.PI, Math.PI / 2), mat);
      cov.rotation.z = Math.PI / 2; cov.position.set(0, r, -D / 2 + r); g.add(cov);
      bx(g, W, 0.02, 0.02, M3(0x94a3b8), 0, 2 * r, -D / 2 + 0.01);
      break;
    }
  }
}

// Recordatorio del validador: solo dice qué TIPOS faltan, no dónde ponerlos
function alertasSenal() {
  const has = g => S3D.items.some(i => { const c = SENAL_BY_ID[i.typeId]; return (c && c.grupo === g) || (g === 'piso' && i.typeId === 'asset_demarc_lane'); });
  const faltan = [];
  if (!has('area')) faltan.push('letreros de área');
  if (!has('piso')) faltan.push('demarcación de piso');
  if (!has('emergencia')) faltan.push('salidas y rutas de emergencia');
  if (!has('incendio')) faltan.push('extintores');
  if (!has('auxilios')) faltan.push('primeros auxilios');
  if (!has('obligacion') && !has('advertencia') && !has('prohibicion')) faltan.push('señales de obligación, advertencia o prohibición');
  if (!has('sanitario')) faltan.push('guardaescoba curvo');
  return faltan.length ? [`ℹ️ Señalización por ubicar (pestaña 🪧 Señales): ${faltan.join(', ')}.`] : ['✅ Señalización: hay elementos de todos los tipos. Revisa que estén donde corresponde.'];
}
