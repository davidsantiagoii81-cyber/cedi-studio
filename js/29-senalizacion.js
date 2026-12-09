'use strict';
// =========================================================================
// SEÑALIZACIÓN Y DEMARCACIÓN: la ubica el GRUPO de aprendices (cuándo y dónde quiera, según lo visto en clase).
// Es una opción que el instructor habilita por bodega o por ficha («🪧 Habilitar señalización»).
// La plataforma no pone ninguna; el validador solo recuerda qué tipos aún no hay.
// Colores y formas según NTC 1461 / ISO 7010: rojo = prohibición y contra incendio, azul = obligación,
// amarillo = advertencia, verde = salvamento. Las informativas de área van en azul.
// =========================================================================

// ---------- Biblioteca de avisos (como los que se compran para una bodega) ----------
// [clave, categoría, pictograma, texto, texto en inglés]
const AVISOS_DEF = [
  // Salvamento / emergencia (verde)
  ['salida_emergencia', 'salvamento', '🏃', 'SALIDA DE EMERGENCIA', 'EMERGENCY EXIT'],
  ['ruta_evacuacion', 'salvamento', '➡️', 'RUTA DE EVACUACIÓN', 'EVACUATION ROUTE'],
  ['salida', 'salvamento', '🚪', 'SALIDA', 'EXIT'],
  ['punto_encuentro', 'salvamento', '👥', 'PUNTO DE ENCUENTRO', 'MEETING POINT'],
  ['botiquin', 'salvamento', '✚', 'BOTIQUÍN', 'FIRST AID KIT'],
  ['camilla', 'salvamento', '🛏️', 'CAMILLA', 'STRETCHER'],
  ['lavaojos', 'salvamento', '👁️', 'LAVAOJOS', 'EYE WASH'],
  ['ducha_emergencia', 'salvamento', '🚿', 'DUCHA DE EMERGENCIA', 'SAFETY SHOWER'],
  // Contra incendio (rojo)
  ['extintor', 'incendio', '🧯', 'EXTINTOR', 'FIRE EXTINGUISHER'],
  ['gabinete', 'incendio', '🔥', 'GABINETE CONTRA INCENDIO', 'FIRE HOSE'],
  ['alarma', 'incendio', '🔔', 'ALARMA CONTRA INCENDIO', 'FIRE ALARM'],
  // Prohibición (rojo, círculo tachado)
  ['no_fumar', 'prohibicion', '🚬', 'PROHIBIDO FUMAR', 'NO SMOKING'],
  ['no_parquear', 'prohibicion', '🚗', 'PROHIBIDO PARQUEAR', 'NO PARKING'],
  ['no_paso', 'prohibicion', '🚶', 'PROHIBIDO EL PASO A PERSONAL NO AUTORIZADO', 'NO ENTRY'],
  ['no_celular', 'prohibicion', '📱', 'PROHIBIDO USAR CELULAR', 'NO PHONES'],
  ['no_alimentos', 'prohibicion', '🍔', 'PROHIBIDO CONSUMIR ALIMENTOS', 'NO FOOD'],
  ['no_bolsas', 'prohibicion', '🛍️', 'PROHIBIDO EL INGRESO DE BOLSAS', 'NO BAGS'],
  ['no_montacargas_peaton', 'prohibicion', '🚜', 'PROHIBIDO TRANSPORTAR PERSONAS EN EL MONTACARGAS', 'NO RIDERS'],
  ['area_restringida', 'prohibicion', '⛔', 'ÁREA RESTRINGIDA', 'RESTRICTED AREA'],
  // Obligación (azul, círculo)
  ['uso_epp', 'obligacion', '🦺', 'ES OBLIGATORIO EL USO DE EPP', 'PPE REQUIRED'],
  ['uso_casco', 'obligacion', '⛑️', 'USO OBLIGATORIO DE CASCO', 'HARD HAT REQUIRED'],
  ['uso_gafas', 'obligacion', '🥽', 'ES OBLIGATORIO EL USO DE GAFAS', 'GOGGLES REQUIRED'],
  ['uso_guantes', 'obligacion', '🧤', 'USO OBLIGATORIO DE GUANTES', 'GLOVES REQUIRED'],
  ['uso_botas', 'obligacion', '🥾', 'USO OBLIGATORIO DE BOTAS', 'BOOTS REQUIRED'],
  ['uso_tapabocas', 'obligacion', '😷', 'USO OBLIGATORIO DE TAPABOCAS', 'MASK REQUIRED'],
  ['uso_traje_termico', 'obligacion', '🧥', 'USO OBLIGATORIO DE TRAJE TÉRMICO', 'THERMAL SUIT REQUIRED'],
  ['lavarse_manos', 'obligacion', '🧼', 'LÁVESE LAS MANOS', 'WASH YOUR HANDS'],
  // Advertencia (amarillo, triángulo)
  ['riesgo_electrico', 'advertencia', '⚡', 'PELIGRO RIESGO ELÉCTRICO', 'ELECTRICAL HAZARD'],
  ['alto_voltaje', 'advertencia', '⚡', 'PELIGRO ALTO VOLTAJE', 'HIGH VOLTAGE'],
  ['montacargas', 'advertencia', '🚜', 'PRECAUCIÓN TRÁNSITO DE MONTACARGAS', 'FORKLIFT TRAFFIC'],
  ['zona_carga', 'advertencia', '📦', 'PRECAUCIÓN ZONA DE CARGA Y DESCARGA', 'LOADING AREA'],
  ['sustancias_quimicas', 'advertencia', '☣️', 'PELIGRO SUSTANCIAS QUÍMICAS', 'CHEMICALS'],
  ['riesgo_quimico', 'advertencia', '🧪', 'PELIGRO RIESGO QUÍMICO', 'CHEMICAL HAZARD'],
  ['piso_resbaloso', 'advertencia', '💧', 'PRECAUCIÓN PISO RESBALOSO', 'WET FLOOR'],
  ['carga_suspendida', 'advertencia', '🏗️', 'PELIGRO CARGA SUSPENDIDA', 'OVERHEAD LOAD'],
  ['baja_temperatura', 'advertencia', '❄️', 'PRECAUCIÓN BAJA TEMPERATURA', 'LOW TEMPERATURE'],
  ['riesgo_caida', 'advertencia', '⚠️', 'PRECAUCIÓN RIESGO DE CAÍDA', 'FALL HAZARD'],
  ['zona_trabajo', 'advertencia', '👷', 'PRECAUCIÓN ZONA DE TRABAJO', 'WORK AREA'],
  // Informativas de área (azul)
  ['bodega', 'informativa', '🏭', 'BODEGA', 'STORAGE'],
  ['almacenamiento', 'informativa', '📦', 'ALMACENAMIENTO', 'STORAGE'],
  ['recibo', 'informativa', '📥', 'RECIBO DE MERCANCÍA', 'RECEIVING'],
  ['despacho', 'informativa', '📤', 'DESPACHO', 'SHIPPING'],
  ['picking', 'informativa', '🛒', 'ALISTAMIENTO / PICKING', 'PICKING'],
  ['packing', 'informativa', '🎁', 'EMPAQUE / PACKING', 'PACKING'],
  ['control_calidad', 'informativa', '🔍', 'CONTROL DE CALIDAD', 'QUALITY CONTROL'],
  ['devoluciones', 'informativa', '↩️', 'DEVOLUCIONES', 'RETURNS'],
  ['cuarto_frio', 'informativa', '❄️', 'CUARTO FRÍO', 'COLD ROOM'],
  ['area_trabajo', 'informativa', '🛠️', 'ÁREA DE TRABAJO', 'WORK AREA'],
  ['oficina', 'informativa', '🖥️', 'OFICINA', 'OFFICE'],
  ['administracion', 'informativa', '💼', 'ADMINISTRACIÓN', 'ADMINISTRATION'],
  ['archivo', 'informativa', '🗂️', 'ARCHIVO', 'FILES'],
  ['caja', 'informativa', '💵', 'CAJA', 'CASH REGISTER'],
  ['bano', 'informativa', '🚻', 'BAÑO', 'BATHROOM'],
  ['bano_hombres', 'informativa', '🚹', 'BAÑO HOMBRES', 'MEN'],
  ['bano_damas', 'informativa', '🚺', 'BAÑO DAMAS', 'WOMEN'],
  ['vestier', 'informativa', '👕', 'VESTIER', 'DRESSING ROOM'],
  ['cafeteria', 'informativa', '☕', 'CAFETERÍA', 'COFFEE SHOP'],
  ['cocina', 'informativa', '🍳', 'COCINA', 'KITCHEN'],
  ['cuarto_aseo', 'informativa', '🧹', 'CUARTO DE ASEO', 'CLEANING ROOM'],
  ['basura', 'informativa', '🗑️', 'BASURA', 'TRASH'],
  ['herramientas', 'informativa', '🔧', 'HERRAMIENTAS', 'TOOLS'],
  ['escalera', 'informativa', '🪜', 'ESCALERA', 'STAIRS'],
  ['parqueadero', 'informativa', '🅿️', 'PARQUEADERO', 'PARKING'],
  ['parqueadero_motos', 'informativa', '🏍️', 'PARQUEADERO MOTOS', 'MOTORCYCLE PARKING'],
  ['entrada', 'informativa', '➡️', 'ENTRADA', 'ENTRANCE'],
  ['hale', 'informativa', '👈', 'HALE', 'PULL'],
  ['empuje', 'informativa', '👉', 'EMPUJE', 'PUSH'],
  ['cerrado', 'informativa', '🔒', 'CERRADO', 'CLOSED']
];
const AVISOS = Object.fromEntries(AVISOS_DEF.map(([k, cat, ico, txt, en]) => [k, { k, cat, ico, txt, en }]));
const AVISO_CATS = {
  salvamento: { t: 'Salvamento y emergencia', c: '#15803d', h: '' },
  incendio: { t: 'Contra incendio', c: '#dc2626', h: '' },
  prohibicion: { t: 'Prohibición', c: '#dc2626', h: 'PROHIBIDO' },
  obligacion: { t: 'Obligación', c: '#1d4ed8', h: 'USO OBLIGATORIO' },
  advertencia: { t: 'Advertencia', c: '#facc15', h: 'PRECAUCIÓN' },
  informativa: { t: 'Informativas de área', c: '#1d4ed8', h: '' }
};
const MONTAJES = { pared: 'En la pared (1,8 m)', poste: 'En poste', colgante: 'Colgado del techo' };

// ---------- Elementos físicos de señalización ----------
const SENALES = [
  { id: 'senal_aviso', name: 'Aviso / señal (biblioteca)', icon: '🪧', w: 1.0, d: 0.3, grupo: 'aviso', oculto: true, hint: 'Elige el aviso en la galería de la pestaña Señales.' },
  { id: 'senal_area', name: 'Letrero de área colgante (texto propio)', icon: '🏷️', w: 2.8, d: 0.3, grupo: 'area', label: 'ÁREA', hint: 'Letrero colgado del techo con el nombre del área. Cambia el texto en "Objeto seleccionado".' },
  { id: 'puerta_emergencia', name: 'Puerta de emergencia (barra antipánico)', icon: '🚪', w: 2, d: 1, grupo: 'emergencia', wallCut: true, openW: 1.8, hint: 'Ubícala sobre un muro perimetral. Abre con barra antipánico (tecla E).' },
  { id: 'ruta_evacuacion', name: 'Flecha de ruta de evacuación (piso)', icon: '➡️', w: 1.2, d: 0.6, grupo: 'emergencia', piso: true, hint: 'Flecha verde pintada en el piso que guía hacia la salida. Gírala con R.' },
  { id: 'senal_extintor', name: 'Extintor + base + demarcación', icon: '🧯', w: 0.9, d: 0.9, grupo: 'incendio', hint: 'Extintor sobre su base y el cuadro rojo del piso que no se puede obstruir. Agrega su aviso desde la galería.' },
  { id: 'demarc_linea', name: 'Línea de demarcación amarilla', icon: '📏', w: 6, d: 0.12, grupo: 'piso', piso: true, medible: true, hint: 'Línea para pasillos y áreas. Ajusta largo (Ancho) y grosor (Fondo).' },
  { id: 'demarc_peatonal', name: 'Sendero peatonal', icon: '🚶', w: 4, d: 1.2, grupo: 'piso', piso: true, medible: true, hint: 'Paso peatonal demarcado, separado del tránsito de equipos.' },
  { id: 'demarc_peligro', name: 'Franja de seguridad amarilla/negra', icon: '🟨', w: 3, d: 0.3, grupo: 'piso', piso: true, medible: true, hint: 'Franja de advertencia (borde de muelle, zona de giro, obstáculo).' },
  { id: 'demarc_estiba', name: 'Demarcación de ubicación de estiba', icon: '⬚', w: 1.6, d: 1.4, grupo: 'piso', piso: true, medible: true, hint: 'Esquineros pintados para la posición de una estiba en el piso.' },
  { id: 'guardaescoba', name: 'Guardaescoba curvo sanitario', icon: '◟', w: 4, d: 0.2, grupo: 'sanitario', medible: true, hint: 'Media caña entre piso y muro: evita acumulación de suciedad (BPM). Pégalo al muro y ajusta el largo.' }
];
SENALES.forEach(s => ASSETS_3D.push(Object.assign({ category: 'asset', pallets: 0, role: s.id, senal: true }, s)));
{ const dl = ASSETS_3D.find(a => a.id === 'asset_demarc_lane'); if (dl) { dl.senal = true; dl.grupo = 'piso'; dl.medible = true; dl.name = 'Demarcación de pasillo (doble línea)'; } }
// Señales sueltas de la versión anterior → avisos de la biblioteca
const AVISO_LEGADO = { senal_salida: 'salida_emergencia', punto_encuentro: 'punto_encuentro', senal_botiquin: 'botiquin', senal_epp: 'uso_epp', senal_riesgo: 'montacargas', senal_prohibido: 'no_fumar' };

const SENAL_BY_ID = Object.fromEntries(SENALES.map(s => [s.id, s]));
const isSenal = it => !!SENAL_BY_ID[it.typeId] || !!AVISO_LEGADO[it.typeId];
const senalRedimensionable = it => { const c = ASSETS_3D.find(a => a.id === it.typeId); return !!(c && c.medible); };
const avisoDe = it => AVISOS[it.aviso] || AVISOS[AVISO_LEGADO[it.typeId]] || AVISOS.salida_emergencia;

// ¿El instructor habilitó la señalización en la bodega abierta? (lo ya ubicado se conserva aunque la desactive)
function senalHabilitada() {
  const id = Session.activeWarehouseOwnerId;
  return !!id && zoneUnlocked(ensureWarehouse(id), 'senalizacion');
}

// ---------- Dibujo de los avisos ----------
const _senTex = {};
function placaTex(key, draw, w = 256, h = 256) {
  if (_senTex[key]) return _senTex[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (_senTex[key] = t);
}
const txt = (ctx, s, x, y, size, color, bold = true) => { ctx.fillStyle = color; ctx.font = `${bold ? 'bold ' : ''}${size}px Inter, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
function txtAjustado(ctx, s, x, y, maxW, size, color) {
  // Parte el texto en hasta 3 líneas y reduce la letra hasta que quepa
  const words = s.split(' ');
  const minSz = Math.max(8, Math.round(size * 0.4));
  for (let sz = size; sz >= minSz; sz -= 1) {
    ctx.font = `bold ${sz}px Inter, Arial, sans-serif`;
    const lines = []; let cur = '';
    words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    lines.push(cur);
    if (lines.length <= 4 && lines.every(l => ctx.measureText(l).width <= maxW)) {
      const lh = sz * 1.1; lines.forEach((l, i) => txt(ctx, l, x, y + (i - (lines.length - 1) / 2) * lh, sz, color)); return;
    }
  }
  txt(ctx, s.slice(0, 18), x, y, minSz, color);
}
// Aviso de 2:1 como los comerciales: pictograma a la izquierda, texto a la derecha
function dibujarAviso(c, W, H, a) {
  const cat = AVISO_CATS[a.cat], col = cat.c, s = H, cx = s / 2, cy = H / 2;
  const fondoColor = a.cat === 'salvamento' || a.cat === 'incendio';
  c.fillStyle = fondoColor ? col : '#ffffff'; c.fillRect(0, 0, W, H);
  c.strokeStyle = fondoColor ? '#ffffff' : '#111827'; c.lineWidth = Math.max(4, H * 0.025); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth);
  // Pictograma con la forma de su categoría
  const r = s * 0.38;
  if (a.cat === 'prohibicion') {
    txt(c, a.ico, cx, cy, s * 0.42, '#111');
    c.strokeStyle = col; c.lineWidth = s * 0.08; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(cx - r * 0.7, cy - r * 0.7); c.lineTo(cx + r * 0.7, cy + r * 0.7); c.stroke();
  } else if (a.cat === 'obligacion') {
    c.fillStyle = col; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); txt(c, a.ico, cx, cy + 2, s * 0.4, '#fff');
  } else if (a.cat === 'advertencia') {
    c.fillStyle = col; c.strokeStyle = '#111'; c.lineWidth = s * 0.04;
    c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r * 1.08, cy + r * 0.78); c.lineTo(cx - r * 1.08, cy + r * 0.78); c.closePath(); c.fill(); c.stroke();
    txt(c, a.ico, cx, cy + r * 0.2, s * 0.32, '#111');
  } else if (fondoColor) {
    c.fillStyle = '#ffffff'; c.fillRect(cx - r, cy - r, r * 2, r * 2); c.fillStyle = col; c.fillRect(cx - r + 6, cy - r + 6, r * 2 - 12, r * 2 - 12);
    if (a.k === 'botiquin') { c.fillStyle = '#fff'; c.fillRect(cx - r * 0.18, cy - r * 0.6, r * 0.36, r * 1.2); c.fillRect(cx - r * 0.6, cy - r * 0.18, r * 1.2, r * 0.36); }
    else txt(c, a.ico, cx, cy + 2, s * 0.42, '#fff');
  } else {
    c.fillStyle = col; c.fillRect(cx - r, cy - r, r * 2, r * 2); txt(c, a.ico, cx, cy + 2, s * 0.42, '#fff');
  }
  // Texto: franja de encabezado (si la categoría la lleva), texto principal y traducción
  const x0 = s, tw = W - s - H * 0.08, tx = x0 + (W - x0) / 2 - H * 0.03;
  const fg = fondoColor ? '#ffffff' : '#111827';
  let top = H * 0.1;
  const head = a.cat === 'advertencia' && /^PELIGRO/.test(a.txt) ? 'PELIGRO' : cat.h;
  if (head) {
    c.fillStyle = a.cat === 'advertencia' ? (head === 'PELIGRO' ? '#dc2626' : '#facc15') : col;
    c.fillRect(x0, H * 0.08, tw, H * 0.22);
    txt(c, head, tx, H * 0.19, H * 0.14, a.cat === 'advertencia' && head !== 'PELIGRO' ? '#111' : '#fff');
    top = H * 0.32;
  }
  let main = a.txt.replace(/^(PROHIBIDO|PELIGRO|PRECAUCIÓN|USO OBLIGATORIO DE|ES OBLIGATORIO EL USO DE)\s+/, m => (head ? '' : m));
  if (!main) main = a.txt;
  txtAjustado(c, main, tx, top + (H * 0.8 - top) / 2, tw - 12, H * (head ? 0.15 : 0.2), a.cat === 'informativa' ? col : fg);
  txt(c, a.en, tx, H * 0.88, H * 0.085, fondoColor ? '#e2e8f0' : '#475569', false);
}
const avisoTex = a => placaTex('aviso:' + a.k, (c, w, h) => dibujarAviso(c, w, h, a), 512, 256);
const _thumbs = {};
function avisoThumb(a) {
  if (_thumbs[a.k]) return _thumbs[a.k];
  const c = document.createElement('canvas'); c.width = 240; c.height = 120; dibujarAviso(c.getContext('2d'), 240, 120, a);
  return (_thumbs[a.k] = c.toDataURL('image/png'));
}

// ---------- Modelos 3D ----------
function placaAviso(g, a, y, z = 0, w = 0.9) {
  const tex = avisoTex(a), h = w / 2, emis = a.cat === 'salvamento';
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: emis ? 0xffffff : 0x000000, emissiveMap: emis ? tex : null, emissiveIntensity: emis ? 0.55 : 0 });
  bx(g, w + 0.05, h + 0.05, 0.03, M3(0x334155), 0, y, z);
  [1, -1].forEach(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(0, y, z + s * 0.02); if (s < 0) m.rotation.y = Math.PI; g.add(m); });
}
const pintura = (color, op = 1) => new THREE.MeshBasicMaterial({ color, transparent: op < 1, opacity: op });
function letreroArea(item) {
  const texto = String(item.label || 'ÁREA').toUpperCase().slice(0, 22);
  return placaTex('area:' + texto, (c, w, h) => { c.fillStyle = '#1d4ed8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); txt(c, texto, w / 2, h / 2, texto.length > 14 ? 40 : 54, '#fff'); }, 512, 128);
}
function buildSenal(g, item) {
  const t = item.typeId, W = item.w, D = item.d;
  if (t === 'senal_aviso' || AVISO_LEGADO[t]) {
    const a = avisoDe(item), m = item.montaje || 'poste';
    if (m === 'pared') placaAviso(g, a, 1.8);
    else if (m === 'colgante') {
      placaAviso(g, a, 3.6, 0, 1.2);
      [-0.45, 0.45].forEach(x => bx(g, 0.015, 6.2 - 3.9, 0.015, M3(0x94a3b8), x, (3.9 + 6.2) / 2, 0));
    } else {
      cyl(g, 0.04, 2.3, M3(0x64748b, { metalness: 0.6 }), 0, 1.15, 0); cyl(g, 0.22, 0.04, M3(0x334155), 0, 0.02, 0);
      placaAviso(g, a, 2.05, 0.06);
      addBoxCollider(item.x, item.z, 0.25, 0.25, item.rotation);
    }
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
      const pivot = new THREE.Group(); pivot.position.set(-0.85, 0, 0);
      bx(pivot, 1.7, 2.4, 0.1, M3(0x94a3b8, { metalness: 0.5 }), 0.85, 1.2, 0);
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
      addBoxCollider(item.x, item.z, 0.4, 0.4, item.rotation);
      break;
    }
    case 'demarc_linea': bx(g, W, 0.02, D, pintura(0xfacc15), 0, 0.016, 0); break;
    case 'demarc_peatonal': {
      bx(g, W, 0.018, D, pintura(0x16a34a, 0.55), 0, 0.014, 0);
      [-D / 2 + 0.05, D / 2 - 0.05].forEach(z => bx(g, W, 0.022, 0.1, pintura(0xf8fafc), 0, 0.017, z));
      const tx = placaTex('ped', (c, w, h) => { c.clearRect(0, 0, w, h); txt(c, '🚶', w / 2, h / 2, 100, '#fff'); });
      for (let x = -W / 2 + 0.6; x <= W / 2 - 0.4; x += 1.6) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.8, D * 0.7), Math.min(0.8, D * 0.7)), new THREE.MeshBasicMaterial({ map: tx, transparent: true }));
        m.rotation.x = -Math.PI / 2; m.position.set(x, 0.024, 0); g.add(m);
      }
      break;
    }
    case 'demarc_peligro': {
      const tx = placaTex('peligro', (c, w, h) => { c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; for (let k = -h; k < w; k += 48) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + 24, h); c.lineTo(k + 24 + h, 0); c.lineTo(k + h, 0); c.closePath(); c.fill(); } }, 256, 64);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tx }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.02; g.add(m);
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
      const r = Math.max(0.08, Math.min(0.3, D)), mat = M3(0xe5e7eb, { roughness: 0.35, side: THREE.DoubleSide });
      const cov = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W, 14, 1, true, Math.PI, Math.PI / 2), mat);
      cov.rotation.z = Math.PI / 2; cov.position.set(0, r, -D / 2 + r); g.add(cov);
      bx(g, W, 0.02, 0.02, M3(0x94a3b8), 0, 2 * r, -D / 2 + 0.01);
      break;
    }
  }
}

// ---------- Pestaña 🪧 Señales: galería de avisos + elementos físicos ----------
function renderSenalesTab(box) {
  if (!senalHabilitada()) {
    box.innerHTML = `<div class="p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-300 space-y-2">
      <div class="font-bold text-amber-300">🔒 Señalización bloqueada</div>
      <p>Los avisos, la demarcación de piso, las salidas de emergencia y el guardaescoba se habilitan cuando tu instructor active la opción <strong>🪧 Señalización y demarcación</strong>.</p>
      <p class="text-slate-400">Cuando la active, con tu grupo deciden qué señalización lleva la bodega y dónde va, según lo visto en clase.</p></div>`;
    return;
  }
  const fisicos = ASSETS_3D.filter(a => a.senal && !a.oculto);
  const q = (box.dataset.q || '').toLowerCase();
  const lista = AVISOS_DEF.map(d => AVISOS[d[0]]).filter(a => !q || (a.txt + ' ' + a.en + ' ' + AVISO_CATS[a.cat].t).toLowerCase().includes(q));
  box.innerHTML = `
    <input id="senal-buscar" value="${esc(box.dataset.q || '')}" placeholder="Buscar aviso (baño, salida, casco…)" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
    ${Object.keys(AVISO_CATS).map(cat => { const it = lista.filter(a => a.cat === cat); return it.length ? `
      <div class="text-[10px] font-bold uppercase mt-1" style="color:${AVISO_CATS[cat].c === '#facc15' ? '#fde047' : '#cbd5e1'}">${AVISO_CATS[cat].t}</div>
      <div class="grid grid-cols-2 gap-1">${it.map(a => `<button data-aviso="${a.k}" title="${esc(a.txt)}" class="rounded-md overflow-hidden border border-slate-700 hover:border-[#8ef55c] bg-white"><img src="${avisoThumb(a)}" alt="${esc(a.txt)}" class="w-full block"></button>`).join('')}</div>` : ''; }).join('')}
    <div class="text-[10px] font-bold uppercase text-slate-300 mt-2">Demarcación, emergencia y acabados</div>
    ${fisicos.map(it => `<button data-cat-id="${esc(it.id)}" class="cat3d-btn w-full text-left p-2 rounded-xl border flex items-center gap-2 text-xs bg-slate-800 hover:bg-slate-700 border-slate-700" title="${esc(it.hint || '')}"><span>${esc(it.icon)}</span><span class="truncate text-slate-200 font-medium flex-1">${esc(it.name)}</span></button>`).join('')}`;
  const bus = box.querySelector('#senal-buscar');
  bus.addEventListener('input', () => { box.dataset.q = bus.value; renderSenalesTab(box); const b = box.querySelector('#senal-buscar'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); });
  box.querySelectorAll('[data-aviso]').forEach(b => b.addEventListener('click', () => {
    const a = AVISOS[b.dataset.aviso], base = ASSETS_3D.find(x => x.id === 'senal_aviso');
    S3D.activeTool = Object.assign({}, base, { aviso: a.k, montaje: S3D.ultimoMontaje || 'poste', name: a.txt });
    showToast(`Colocando aviso: ${a.txt}. Haz clic en el plano (R gira · Shift+clic repite). Luego elige si va en pared, poste o colgado.`, 'info');
  }));
  box.querySelectorAll('.cat3d-btn').forEach(b => b.addEventListener('click', () => {
    S3D.activeTool = ASSETS_3D.find(x => x.id === b.dataset.catId);
    showToast(`Colocando: ${S3D.activeTool.name}. Haz clic en el plano (R gira · Shift+clic repite).`, 'info');
  }));
}

// Propiedades del aviso seleccionado: cambiar el aviso y el montaje
function panelSenalProps(it) {
  const p = $id('item-props-panel'); if (!p) return;
  let box = $id('prop-senal');
  if (!box) {
    box = document.createElement('div'); box.id = 'prop-senal'; box.className = 'space-y-1.5 text-[11px] text-slate-200 border-t border-slate-800 pt-2';
    const hint = p.querySelector('p'); p.insertBefore(box, hint || null);
    box.addEventListener('change', e => {
      const cur = S3D.items.find(x => x.id === S3D.selectedId); if (!cur) return;
      if (typeof pushUndoState === 'function') pushUndoState();
      if (e.target.id === 'prop-aviso-montaje') { cur.montaje = e.target.value; S3D.ultimoMontaje = cur.montaje; }
      if (e.target.id === 'prop-aviso-tipo') { cur.aviso = e.target.value; cur.label = AVISOS[cur.aviso].txt; }
      sync3DItems();
    });
  }
  const es = it && (it.typeId === 'senal_aviso' || AVISO_LEGADO[it.typeId]);
  if (!es) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const a = avisoDe(it);
  box.innerHTML = `<div class="font-bold text-amber-300 uppercase text-[10px]">🪧 Aviso</div>
    <img src="${avisoThumb(a)}" alt="" class="w-full rounded border border-slate-700">
    <select id="prop-aviso-tipo" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">${Object.keys(AVISO_CATS).map(c => `<optgroup label="${AVISO_CATS[c].t}">${AVISOS_DEF.filter(d => d[1] === c).map(d => `<option value="${d[0]}" ${d[0] === a.k ? 'selected' : ''}>${esc(d[3])}</option>`).join('')}</optgroup>`).join('')}</select>
    <select id="prop-aviso-montaje" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">${Object.entries(MONTAJES).map(([k, t]) => `<option value="${k}" ${k === (it.montaje || 'poste') ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
}

// Recordatorio del validador: solo dice qué TIPOS faltan, no dónde ponerlos
function alertasSenal() {
  if (!senalHabilitada()) return ['🔒 Señalización: aún no la habilita el instructor.'];
  const cats = new Set(), grupos = new Set();
  S3D.items.forEach(i => {
    if (i.typeId === 'senal_aviso' || AVISO_LEGADO[i.typeId]) cats.add(avisoDe(i).cat);
    const c = SENAL_BY_ID[i.typeId]; if (c) grupos.add(c.grupo);
    if (i.typeId === 'asset_demarc_lane') grupos.add('piso');
  });
  const faltan = [];
  if (!cats.has('informativa') && !grupos.has('area')) faltan.push('avisos de las áreas');
  if (!grupos.has('piso')) faltan.push('demarcación de piso');
  if (!cats.has('salvamento') && !grupos.has('emergencia')) faltan.push('salidas y rutas de emergencia');
  if (!cats.has('incendio') && !grupos.has('incendio')) faltan.push('extintores');
  if (!cats.has('obligacion')) faltan.push('señales de obligación');
  if (!cats.has('advertencia')) faltan.push('señales de advertencia');
  if (!cats.has('prohibicion')) faltan.push('señales de prohibición');
  if (!grupos.has('sanitario')) faltan.push('guardaescoba curvo');
  return faltan.length ? [`ℹ️ Señalización por ubicar (pestaña 🪧 Señales): ${faltan.join(', ')}.`] : ['✅ Señalización: hay elementos de todos los tipos. Revisa con tu grupo que estén donde corresponde.'];
}
