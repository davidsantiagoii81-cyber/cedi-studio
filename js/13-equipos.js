'use strict';
// =========================================================================
// EQUIPOS DE MANUTENCIÓN (guía 02)
// El aprendiz elige qué equipos ubica en su bodega (pestaña "Equipos" del arquitecto).
// En la simulación camina hasta uno y se sube (E o F) y la terminal WMS le dice, en cada
// tarea, si usó el equipo adecuado. Se habilitan junto con el Cuarto de Equipos de Manutención.
// =========================================================================
// alt = altura máxima de elevación (m) · kg = capacidad · spd = velocidad en la simulación
// walk = el operario camina detrás (no va montado) · fixed = no se conduce
const EQUIPOS = [
  { id: 'eq_transpaleta_manual', name: 'Estibador manual (transpaleta)', icon: '🛒', w: 0.9, d: 1.9, alt: 0.2, kg: 2500, spd: 3.6, walk: true, forks: true,
    hint: 'Mueve estibas a ras de piso en tramos cortos y dentro del camión. No eleva. 2.500 kg.' },
  { id: 'eq_transpaleta_electrica', name: 'Estibador eléctrico', icon: '🔋', w: 0.9, d: 2.1, alt: 0.2, kg: 2000, spd: 6.0, walk: true, forks: true, electric: true,
    hint: 'Transpaleta con motor: recorridos largos de estibas a ras de piso y cargue de camiones. 2.000 kg.' },
  { id: 'eq_apilador', name: 'Apilador eléctrico', icon: '🗼', w: 1.0, d: 2.0, alt: 3.5, kg: 1200, spd: 4.8, walk: true, forks: true, electric: true,
    hint: 'Eleva hasta 3,5 m en pasillos de 2,5 m. Sirve para los niveles bajos y medios del rack. 1.200 kg.' },
  { id: 'eq_montacargas_electrico', name: 'Montacargas eléctrico', icon: '🚜', w: 1.3, d: 2.6, alt: 4.8, kg: 2000, spd: 8.0, forks: true, electric: true, color: 0xf59e0b,
    hint: 'Contrabalanceado sin emisiones: sirve dentro de la bodega, en el cuarto frío y en el muelle. Eleva 4,8 m. 2.000 kg.' },
  { id: 'eq_montacargas_glp', name: 'Montacargas a gas (GLP)', icon: '⛽', w: 1.4, d: 2.8, alt: 5.0, kg: 3000, spd: 8.5, forks: true, combustion: true, color: 0xdc2626,
    hint: 'Más potente y para patios, pero emite gases: no se usa en espacios cerrados ni en el cuarto frío. 3.000 kg.' },
  { id: 'eq_retractil', name: 'Montacargas retráctil', icon: '🏗️', w: 1.2, d: 2.4, alt: 10, kg: 1600, spd: 7.0, forks: true, electric: true, color: 0x2563eb,
    hint: 'El mástil se desplaza hacia adelante: eleva hasta 10 m en pasillos de 2,8 m. Ideal para el rack selectivo. 1.600 kg.' },
  { id: 'eq_trilateral', name: 'Montacargas trilateral (VNA)', icon: '↔️', w: 1.4, d: 3.0, alt: 12, kg: 1200, spd: 6.0, forks: true, electric: true, color: 0x16a34a,
    hint: 'Pasillos muy angostos (1,8 m): las horquillas giran a los lados. Eleva hasta 12 m. 1.200 kg.' },
  { id: 'eq_recogepedidos', name: 'Recogepedidos (order picker)', icon: '🧺', w: 1.1, d: 2.2, alt: 6, kg: 1000, spd: 5.0, forks: true, electric: true, color: 0x7c3aed,
    hint: 'El operario sube con la plataforma para alistar unidades en altura. 1.000 kg.' },
  { id: 'eq_carro_plataforma', name: 'Carro de plataforma', icon: '🛞', w: 0.8, d: 1.3, alt: 0, kg: 500, spd: 4.6, walk: true, boxes: true,
    hint: 'Para alistar cajas y llevar pedidos pequeños a packing. 500 kg.' },
  { id: 'eq_zorra', name: 'Carretilla de carga (zorra)', icon: '🧰', w: 0.7, d: 0.9, alt: 0, kg: 250, spd: 4.8, walk: true, boxes: true,
    hint: 'Carretilla de dos ruedas para cajas sueltas y bultos. 250 kg.' },
  { id: 'eq_banda', name: 'Banda transportadora', icon: '➰', w: 6, d: 1.0, fixed: true,
    hint: 'Equipo fijo que mueve cajas entre picking, packing y despacho sin que el operario las cargue.' },
  { id: 'eq_estacion_carga', name: 'Estación de carga de baterías', icon: '🔌', w: 2.4, d: 1.2, fixed: true,
    hint: 'Punto de carga de los equipos eléctricos. Va en el cuarto de equipos, lejos de la mercancía.' }
];
const EQ_BY_ID = Object.fromEntries(EQUIPOS.map(e => [e.id, e]));
// Se suman al catálogo 3D con el rol "equipment" (bloqueados hasta que el instructor habilite la zona)
EQUIPOS.forEach(e => ASSETS_3D.push({ id: e.id, category: 'asset', name: e.name, w: e.w, d: e.d, pallets: 0, role: 'equipment', icon: e.icon, hint: e.hint }));
const isEquipmentItem = it => it && it.role === 'equipment' && !!EQ_BY_ID[it.typeId];

// ----------------------------------------------------------------- modelos 3D
function eqForks(g, len, z0, color) {
  const forks = new THREE.Group(); forks.name = 'forks'; forks.position.set(0, 0.12, z0); g.add(forks);
  [-0.28, 0.28].forEach(x => bx(forks, 0.14, 0.06, len, M3(color || 0x9ca3af, { metalness: 0.7 }), x, 0, len / 2));
  const fkCargo = new THREE.Group(); fkCargo.name = 'fkCargo'; fkCargo.visible = false;
  palletModel(fkCargo, 0, 0.04, len / 2, 0.85);
  cargoBox(fkCargo, '#f59e0b', 0.92, 0.68, 0.82, 0, 0.5, len / 2);
  forks.add(fkCargo);
  return forks;
}
function eqWheel(g, idx, r, wdt, x, y, z) {
  const w = new THREE.Group(); w.position.set(x, y, z); w.name = `wheel_${idx}`;
  cyl(w, r, wdt, M3(0x111827, { roughness: 0.9 }), 0, 0, 0, 0, Math.PI / 2);
  cyl(w, r * 0.45, wdt + 0.02, M3(0x9ca3af, { metalness: 0.7 }), 0, 0, 0, 0, Math.PI / 2);
  g.add(w);
}
function eqMast(g, h, z, color) {
  const dk = M3(color || 0x1f2937, { metalness: 0.5 });
  [-0.32, 0.32].forEach(x => bx(g, 0.09, h, 0.12, dk, x, h / 2, z));
  bx(g, 0.74, 0.08, 0.12, dk, 0, h, z);
}
function eqTiller(g, z, color) {
  const arm = bx(g, 0.06, 1.05, 0.06, M3(0x1f2937), 0, 0.6, z); arm.rotation.x = -0.45;
  bx(g, 0.42, 0.07, 0.12, M3(color || 0xef4444), 0, 1.06, z - 0.42);
}
function eqBeacon(g, y, z) {
  const b = cyl(g, 0.07, 0.13, new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.9 }), 0, y, z);
  b.name = 'beacon';
}
function buildEquipmentModel(typeId) {
  const g = new THREE.Group(), e = EQ_BY_ID[typeId] || EQUIPOS[0];
  const dk = M3(0x1f2937), steel = M3(0x94a3b8, { metalness: 0.65, roughness: 0.35 }), yellow = M3(0xfacc15);
  const body = M3(e.color || 0xf59e0b, { metalness: 0.35, roughness: 0.5 });
  switch (typeId) {
    case 'eq_transpaleta_manual':
    case 'eq_transpaleta_electrica': {
      const el = typeId === 'eq_transpaleta_electrica';
      bx(g, 0.62, el ? 0.75 : 0.32, 0.45, M3(el ? 0x16a34a : 0xdc2626, { metalness: 0.3 }), 0, el ? 0.45 : 0.28, -0.55);
      if (el) bx(g, 0.5, 0.06, 0.4, dk, 0, 0.84, -0.55);
      eqWheel(g, 0, 0.12, 0.1, 0, 0.12, -0.6);
      eqTiller(g, -0.65, el ? 0x16a34a : 0xdc2626);
      eqForks(g, 1.15, -0.3, 0xdc2626);
      break;
    }
    case 'eq_apilador':
      bx(g, 0.8, 0.9, 0.55, M3(0x0ea5e9, { metalness: 0.3 }), 0, 0.55, -0.6);
      eqWheel(g, 0, 0.13, 0.1, 0, 0.13, -0.65);
      eqTiller(g, -0.75, 0x0ea5e9);
      eqMast(g, 2.2, -0.28);
      [-0.36, 0.36].forEach(x => bx(g, 0.1, 0.1, 1.1, dk, x, 0.06, 0.3)); // patas de apoyo
      eqForks(g, 1.0, -0.2);
      break;
    case 'eq_retractil':
      bx(g, 1.1, 1.0, 0.9, body, 0, 0.65, -0.7);
      bx(g, 0.5, 1.1, 0.45, M3(0x334155), -0.3, 1.4, -0.75); // puesto del operario
      [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z]) => bx(g, 0.06, 1.2, 0.06, dk, x, 1.8, -0.7 + z));
      bx(g, 1.1, 0.06, 0.8, dk, 0, 2.4, -0.7);
      [-0.45, 0.45].forEach(x => bx(g, 0.14, 0.14, 1.4, dk, x, 0.1, 0.4)); // brazos estabilizadores
      eqWheel(g, 0, 0.16, 0.12, -0.45, 0.16, 1.0); eqWheel(g, 1, 0.16, 0.12, 0.45, 0.16, 1.0);
      eqMast(g, 3.4, 0.05);
      eqForks(g, 1.05, 0.15);
      eqBeacon(g, 2.5, -0.7);
      break;
    case 'eq_trilateral': {
      bx(g, 1.2, 0.8, 2.2, body, 0, 0.55, -0.4);
      bx(g, 1.0, 1.6, 0.9, M3(0x334155), 0, 1.55, -1.0);
      bx(g, 1.05, 0.08, 0.95, dk, 0, 2.4, -1.0);
      eqMast(g, 4.2, 0.6);
      // Cabezal giratorio: las horquillas salen hacia el lado
      const head = new THREE.Group(); head.position.set(0, 0, 0.75); head.rotation.y = Math.PI / 2; g.add(head);
      eqForks(head, 1.0, 0.1);
      [[-0.5, -1.2], [0.5, -1.2], [-0.5, 0.5], [0.5, 0.5]].forEach(([x, z], i) => eqWheel(g, i, 0.18, 0.14, x, 0.18, z));
      eqBeacon(g, 2.5, -1.0);
      break;
    }
    case 'eq_recogepedidos': {
      bx(g, 1.0, 0.7, 0.9, body, 0, 0.45, -0.6);
      eqMast(g, 3.0, -0.1);
      // La plataforma con barandas sube con las horquillas (el operario va en ella)
      const forks = eqForks(g, 0.9, 0.0);
      bx(forks, 0.9, 0.08, 0.8, steel, 0, 0.1, -0.35);
      [[-0.42, -0.7], [0.42, -0.7], [-0.42, 0.0], [0.42, 0.0]].forEach(([x, z]) => bx(forks, 0.05, 1.0, 0.05, yellow, x, 0.6, z));
      bx(forks, 0.9, 0.05, 0.05, yellow, 0, 1.1, -0.7); bx(forks, 0.05, 0.05, 0.7, yellow, -0.42, 1.1, -0.35); bx(forks, 0.05, 0.05, 0.7, yellow, 0.42, 1.1, -0.35);
      bx(forks, 0.5, 0.3, 0.1, M3(0x0f172a, { emissive: 0x39a900, emissiveIntensity: 0.6 }), 0, 1.15, -0.7);
      [[-0.4, -0.85], [0.4, -0.85], [-0.4, 0.6], [0.4, 0.6]].forEach(([x, z], i) => eqWheel(g, i, 0.14, 0.1, x, 0.14, z));
      eqBeacon(g, 3.1, -0.1);
      break;
    }
    case 'eq_carro_plataforma': {
      bx(g, 0.75, 0.06, 1.2, M3(0x2563eb, { metalness: 0.3 }), 0, 0.28, 0);
      [-0.33, 0.33].forEach(x => bx(g, 0.04, 0.95, 0.04, steel, x, 0.75, -0.58)); bx(g, 0.7, 0.04, 0.04, steel, 0, 1.2, -0.58);
      [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.5], [0.3, 0.5]].forEach(([x, z], i) => eqWheel(g, i, 0.1, 0.06, x, 0.1, z));
      const c = new THREE.Group(); c.name = 'fkCargo'; c.visible = false; g.add(c);
      cargoBox(c, '#f59e0b', 0.6, 0.34, 0.5, 0, 0.48, 0.25); cargoBox(c, '#c28546', 0.6, 0.34, 0.5, 0, 0.48, -0.28); cargoBox(c, '#10b981', 0.5, 0.3, 0.45, 0, 0.8, 0);
      break;
    }
    case 'eq_zorra': {
      const fr = new THREE.Group(); fr.rotation.x = -0.32; g.add(fr);
      [-0.24, 0.24].forEach(x => bx(fr, 0.05, 1.3, 0.05, M3(0xdc2626, { metalness: 0.4 }), x, 0.7, 0));
      bx(fr, 0.52, 0.04, 0.04, M3(0xdc2626), 0, 1.35, 0); bx(fr, 0.52, 0.04, 0.04, M3(0xdc2626), 0, 0.6, 0);
      bx(fr, 0.55, 0.04, 0.3, steel, 0, 0.05, 0.15); // pala
      const c = new THREE.Group(); c.name = 'fkCargo'; c.visible = false; fr.add(c);
      cargoBox(c, '#c28546', 0.48, 0.4, 0.34, 0, 0.3, 0.2); cargoBox(c, '#f59e0b', 0.44, 0.36, 0.32, 0, 0.7, 0.2);
      eqWheel(g, 0, 0.13, 0.06, -0.3, 0.13, -0.05); eqWheel(g, 1, 0.13, 0.06, 0.3, 0.13, -0.05);
      break;
    }
    case 'eq_banda': {
      const L = 6;
      bx(g, L, 0.1, 0.9, M3(0x1f2937, { roughness: 0.95 }), 0, 0.85, 0);
      [-0.47, 0.47].forEach(z => bx(g, L, 0.16, 0.06, steel, 0, 0.9, z));
      for (let x = -L / 2 + 0.3; x <= L / 2 - 0.3; x += 1.2) [-0.4, 0.4].forEach(z => bx(g, 0.06, 0.8, 0.06, dk, x, 0.4, z));
      for (let x = -L / 2 + 0.15; x < L / 2; x += 0.3) cyl(g, 0.045, 0.86, steel, x, 0.8, 0, Math.PI / 2, 0);
      cargoBox(g, '#c28546', 0.5, 0.34, 0.5, -1.5, 1.08, 0); cargoBox(g, '#10b981', 0.45, 0.3, 0.45, 1.2, 1.06, 0);
      bx(g, 0.3, 0.3, 0.3, M3(0x0f172a, { emissive: 0x39a900, emissiveIntensity: 0.6 }), L / 2 - 0.2, 1.3, 0.55);
      break;
    }
    case 'eq_estacion_carga':
      bx(g, 2.2, 1.6, 0.5, M3(0x334155, { metalness: 0.4 }), 0, 0.8, -0.3);
      bx(g, 0.6, 0.4, 0.05, M3(0x0f172a, { emissive: 0x22c55e, emissiveIntensity: 0.7 }), -0.5, 1.2, -0.04);
      [-0.2, 0.4, 0.9].forEach(x => { bx(g, 0.18, 0.1, 0.05, M3(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.5 }), x, 1.3, -0.04); const c = bx(g, 0.04, 0.04, 0.9, dk, x, 0.6, 0.2); c.rotation.x = 0.6; });
      bx(g, 2.4, 0.02, 1.2, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.35 }), 0, 0.012, 0);
      break;
    default: { // montacargas contrabalanceado (eléctrico o a gas)
      const gas = typeId === 'eq_montacargas_glp';
      bx(g, 1.2, 0.5, 1.7, body, 0, 0.62, -0.1); bx(g, 1.2, 0.7, 0.7, M3(0x374151), 0, 0.78, -0.85);
      bx(g, 0.7, 0.12, 0.6, dk, 0, 0.98, -0.1); bx(g, 0.7, 0.5, 0.1, dk, 0, 1.25, -0.4);
      [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.4], [0.55, 0.4]].forEach(([x, z]) => bx(g, 0.06, 1.2, 0.06, dk, x, 1.6, z));
      bx(g, 1.2, 0.06, 1.0, dk, 0, 2.2, -0.08);
      if (gas) { cyl(g, 0.22, 0.9, M3(0xe5e7eb, { metalness: 0.5 }), 0, 1.35, -1.0, 0, Math.PI / 2); cyl(g, 0.04, 0.5, dk, 0.5, 1.5, -1.1); }
      else bx(g, 0.8, 0.3, 0.5, M3(0x16a34a), 0, 1.1, -0.85); // batería
      eqBeacon(g, 2.3, -0.08);
      [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.55], [0.62, -0.55]].forEach(([x, z], i) => eqWheel(g, i, 0.3, 0.24, x, 0.3, z));
      eqMast(g, 2.45, 0.95);
      eqForks(g, 1.1, 1.05);
    }
  }
  return castAll(g);
}

// Equipo estacionado en la bodega (lo llama build3DAsset)
function buildEquipmentAsset(g, item) {
  const m = buildEquipmentModel(item.typeId);
  if (item.typeId === 'eq_banda') m.scale.x = Math.max(0.5, (item.w || 6) / 6);
  g.add(m);
  // Placa con el nombre del equipo en el piso (se reconoce desde la vista aérea)
  const e = EQ_BY_ID[item.typeId];
  bx(g, Math.max(0.6, item.w), 0.02, Math.max(0.6, item.d), new THREE.MeshBasicMaterial({ color: e.fixed ? 0x64748b : 0xf59e0b, transparent: true, opacity: 0.22 }), 0, 0.011, 0);
  S3D.colliders.push({ x: item.x, z: item.z, w: item.w, d: item.d, rot: Number(item.rotation) || 0, itemId: item.id });
}

// ----------------------------------------------------------------- simulación
// Qué equipo conviene para cada tarea del flujo. nivel: ok | regular | mal
const EQ_TAREAS = { muelle: 'el cargue o descargue en muelle', rack: 'ubicar la estiba en el rack', picking: 'el alistamiento', packing: 'packing', porteria: 'la salida por portería' };
function evaluarEquipo(tarea, e) {
  const id = e ? e.id : 'a_pie';
  const R = (nivel, msg) => ({ nivel, msg });
  const elevadores = ['eq_montacargas_electrico', 'eq_retractil', 'eq_trilateral'];
  const transpaletas = ['eq_transpaleta_manual', 'eq_transpaleta_electrica'];
  const cajas = ['eq_carro_plataforma', 'eq_zorra'];
  if (tarea === 'muelle') {
    if (transpaletas.includes(id)) return R('ok', `${e.name}: ideal para entrar al camión.`);
    if (id === 'eq_montacargas_electrico' || id === 'eq_montacargas_glp') return R('ok', `${e.name} con rampa niveladora: adecuado.`);
    if (id === 'eq_apilador') return R('regular', 'El apilador sirve, pero es lento para el muelle: mejor un estibador.');
    if (cajas.includes(id)) return R('regular', `${e.name}: solo sirve para cajas sueltas, no para estibas.`);
    if (id === 'a_pie') return R('mal', 'Una estiba no se mueve a mano: usa un estibador o un montacargas.');
    return R('mal', `${e.name}: es para pasillos y estanterías, no para el muelle.`);
  }
  if (tarea === 'rack') {
    if (elevadores.includes(id)) return R('ok', `${e.name}: eleva la estiba hasta el nivel del rack.`);
    if (id === 'eq_montacargas_glp') return R('regular', 'El montacargas a gas eleva, pero no se recomienda bajo techo por los gases.');
    if (id === 'eq_apilador') return R('regular', 'El apilador llega a 3,5 m: no alcanza el último nivel del rack (3,8 m).');
    if (id === 'eq_recogepedidos') return R('regular', 'El recogepedidos es para alistar unidades, no para ubicar estibas.');
    if (transpaletas.includes(id)) return R('mal', `${e.name}: no eleva, solo mueve a ras de piso.`);
    return R('mal', 'Para ubicar en el rack necesitas un equipo que eleve (montacargas, retráctil o apilador).');
  }
  if (tarea === 'picking') {
    if (id === 'eq_recogepedidos' || cajas.includes(id)) return R('ok', `${e.name}: adecuado para alistar.`);
    if (transpaletas.includes(id)) return R('regular', 'El estibador sirve para estibas completas; para unidades usa carro o recogepedidos.');
    if (id === 'a_pie') return R('regular', 'A pie el alistamiento es lento: un carro o un recogepedidos ayuda.');
    return R('regular', `${e.name}: sobredimensionado para alistar unidades.`);
  }
  if (tarea === 'packing') {
    if (id === 'a_pie' || cajas.includes(id)) return R('ok', '');
    return R('regular', 'En packing no hace falta un equipo de elevación.');
  }
  if (tarea === 'porteria') {
    if (id === 'a_pie' || id === 'eq_montacargas_glp') return R('ok', '');
    return R('regular', `${e.name}: los equipos de bodega no salen al patio.`);
  }
  return R('ok', '');
}

function resetEquipmentSim() {
  S3D.equip = null; S3D.equipItemId = null; S3D.eqLog = []; S3D.eqGasWarned = false;
  updateEquipmentUI();
}
function equipmentGroupOf(itemId) { return S3D.itemsGroup.children.find(c => c.userData.itemId === itemId); }
function nearestEquipment(maxDist = 2.8) {
  let best = null, bd = maxDist;
  S3D.items.forEach(it => {
    if (!isEquipmentItem(it) || EQ_BY_ID[it.typeId].fixed || it.id === S3D.equipItemId) return;
    const dd = Math.hypot(it.x - S3D.playerPos.x, it.z - S3D.playerPos.z) - Math.max(it.w, it.d) / 2;
    if (dd < bd) { bd = dd; best = it; }
  });
  return best;
}
function mountEquipment(it) {
  if (S3D.playerPos.y > 1) { showToast('Baja al primer piso para usar un equipo.', 'warn'); return false; }
  const e = EQ_BY_ID[it.typeId];
  const g = equipmentGroupOf(it.id); if (g) g.visible = false;
  S3D.colliders = S3D.colliders.filter(c => c.itemId !== it.id);
  if (S3D.forkliftMesh) S3D.simGroup.remove(S3D.forkliftMesh);
  S3D.forkliftMesh = buildEquipmentModel(it.typeId); S3D.simGroup.add(S3D.forkliftMesh);
  S3D.equip = e; S3D.equipItemId = it.id; S3D.inForklift = true; S3D.forkHeight = 0.12;
  if (!e.walk) { S3D.playerPos.set(it.x, 0, it.z); S3D.playerRot = ((Number(it.rotation) || 0) * Math.PI) / 180; }
  sfx.beep(600, 0.08, 'triangle');
  showToast(`${e.icon} Vas en: ${e.name}. ${e.alt > 0.3 ? 'Q/Z suben y bajan las horquillas. ' : ''}F para bajarte.`, 'success');
  if (e.combustion && playerInColdRoom()) warnGas();
  updateEquipmentUI();
  return true;
}
function dismountEquipment() {
  const it = S3D.items.find(x => x.id === S3D.equipItemId);
  const e = S3D.equip;
  S3D.equip = null; S3D.equipItemId = null; S3D.inForklift = false;
  if (it) {
    // Se estaciona donde quedó; el operario se baja a un lado
    const fwd = e && e.walk ? 1.1 : 0;
    it.x = Number((S3D.playerPos.x + Math.sin(S3D.playerRot) * fwd).toFixed(2));
    it.z = Number((S3D.playerPos.z + Math.cos(S3D.playerRot) * fwd).toFixed(2));
    it.rotation = Math.round((S3D.playerRot * 180) / Math.PI);
    const g = equipmentGroupOf(it.id);
    if (g) { g.position.set(it.x, 0, it.z); g.rotation.y = S3D.playerRot; g.visible = true; }
    S3D.colliders.push({ x: it.x, z: it.z, w: it.w, d: it.d, rot: it.rotation, itemId: it.id });
    const side = { x: it.x + Math.cos(S3D.playerRot) * (it.w / 2 + 0.7), z: it.z - Math.sin(S3D.playerRot) * (it.w / 2 + 0.7) };
    const sp = findFreeSpawn(side.x, side.z); S3D.playerPos.x = sp.x; S3D.playerPos.z = sp.z;
  }
  if (S3D.forkliftMesh) S3D.forkliftMesh.visible = false;
  sfx.beep(420, 0.08, 'triangle');
  showToast(e ? `Dejaste el ${e.name} estacionado.` : 'Vas a pie.', 'info');
  updateEquipmentUI();
}
// Botón 🚜 / tecla F: subir al equipo más cercano o bajarse
function toggleEquipment() {
  if (S3D.equip) { dismountEquipment(); return true; }
  const it = nearestEquipment(3.2);
  if (it) return mountEquipment(it);
  const hay = S3D.items.some(i => isEquipmentItem(i) && !EQ_BY_ID[i.typeId].fixed);
  sfx.err();
  showToast(hay ? '🚜 Camina hasta uno de tus equipos de manutención y pulsa F (o E).' : '🚜 Tu bodega no tiene equipos de manutención. Ubícalos en el diseño (pestaña Equipos) cuando tu instructor habilite la guía 02.', 'warn');
  return false;
}
function playerInColdRoom() {
  return S3D.items.some(z => z.role === 'cold_room' && (() => { const { lx, lz } = worldToLocal({ x: z.x, z: z.z, rot: z.rotation }, S3D.playerPos.x, S3D.playerPos.z); return Math.abs(lx) < z.w / 2 && Math.abs(lz) < z.d / 2; })());
}
function warnGas() {
  if (S3D.eqGasWarned) return;
  S3D.eqGasWarned = true;
  S3D.eqLog.push({ tarea: 'frio', nivel: 'mal', msg: 'Entró al cuarto frío con un montacargas a gas (gases en un espacio cerrado).' });
  sfx.err(); showToast('⛽ Un montacargas a gas no debe entrar al cuarto frío: los gases se acumulan. Usa uno eléctrico.', 'warn');
}
// Se llama en cada paso completado de la terminal WMS
function registrarEquipoEnPaso(step) {
  if (!step || !step.tarea) return null;
  const ev = evaluarEquipo(step.tarea, S3D.equip);
  S3D.eqLog.push({ tarea: step.tarea, nivel: ev.nivel, msg: ev.msg, equipo: S3D.equip ? S3D.equip.name : 'A pie' });
  if (ev.msg) {
    const icon = ev.nivel === 'ok' ? '✅' : ev.nivel === 'regular' ? '⚠️' : '❌';
    if ($id('wms-equip-eval')) $id('wms-equip-eval').innerHTML = `${icon} ${esc(ev.msg)}`;
    if (ev.nivel !== 'ok') showToast(`${icon} ${ev.msg}`, 'warn');
  }
  return ev;
}
// Resumen corto para la retroalimentación de la orden
function resumenEquipos() {
  const t = (S3D.eqLog || []).filter(x => x.tarea !== 'frio');
  if (!t.length) return '';
  const ok = t.filter(x => x.nivel === 'ok').length;
  const peor = (S3D.eqLog || []).find(x => x.nivel === 'mal') || (S3D.eqLog || []).find(x => x.nivel === 'regular');
  return `Equipos: ${ok}/${t.length} tareas con el adecuado.${peor ? ' ' + peor.msg : ''}`;
}
function updateEquipmentUI() {
  const b = $id('btn-toggle-forklift');
  if (b) b.textContent = S3D.equip ? `⬇️ Bajar del ${S3D.equip.name.split(' (')[0].toLowerCase()}` : '🚜 Usar equipo';
  const box = $id('wms-equip-current');
  if (box) {
    const disp = S3D.items.filter(i => isEquipmentItem(i) && !EQ_BY_ID[i.typeId].fixed);
    box.innerHTML = S3D.equip
      ? `<strong class="text-amber-300">${S3D.equip.icon} ${esc(S3D.equip.name)}</strong> · eleva ${S3D.equip.alt} m · ${S3D.equip.kg.toLocaleString('es-CO')} kg`
      : disp.length ? `<strong class="text-slate-200">🚶 A pie.</strong> En tu bodega: ${disp.map(i => esc(EQ_BY_ID[i.typeId].icon + ' ' + EQ_BY_ID[i.typeId].name)).join(', ')}. Camina hasta uno y pulsa F.`
        : '<strong class="text-slate-200">🚶 A pie.</strong> Tu bodega no tiene equipos de manutención (se habilitan con la guía 02).';
  }
}
// Sugerencias del validador en el modo arquitecto
function sugerenciasEquipos(wh) {
  if (!zoneUnlocked(wh, 'handling_room')) return [];
  const eqs = S3D.items.filter(isEquipmentItem).map(i => i.typeId);
  const out = [];
  if (!eqs.length) return ['🚜 Elige tus equipos de manutención en la pestaña Equipos (estibadores, montacargas, retráctil…).'];
  if (S3D.items.some(i => i.role === 'rack') && !eqs.some(t => ['eq_montacargas_electrico', 'eq_retractil', 'eq_trilateral', 'eq_montacargas_glp', 'eq_apilador'].includes(t)))
    out.push('ℹ️ Tienes racks pero ningún equipo que eleve estibas (montacargas, retráctil o apilador).');
  if (!eqs.some(t => t === 'eq_transpaleta_manual' || t === 'eq_transpaleta_electrica'))
    out.push('ℹ️ Sugerencia: un estibador (transpaleta) para el cargue en el muelle.');
  if (eqs.some(t => EQ_BY_ID[t].electric) && !eqs.includes('eq_estacion_carga'))
    out.push('ℹ️ Tus equipos eléctricos necesitan una estación de carga de baterías.');
  return out;
}

// =========================================================================
// CUARTO FRÍO: cortina PVC opcional, temperatura y traje térmico
// La cortina NO se pone sola con la puerta: el aprendiz decide si la ubica.
// Sin cortina, cada segundo con la puerta abierta el cuarto pierde frío.
// =========================================================================
ASSETS_3D.push({ id: 'asset_cold_curtain', category: 'asset', name: 'Cortina PVC Cuarto Frío (opcional)', w: 2.6, d: 0.3, pallets: 0, role: 'cold_curtain', icon: '🎐',
  hint: 'Tiras de PVC transparentes de 3–4 mm que se cruzan caminando o con el equipo. Ubícala junto a la puerta del cuarto frío para que no se escape el frío.' });
function buildColdCurtain(g, item) {
  const w = item.w || 2.6;
  bx(g, w + 0.2, 0.14, 0.18, M3(0x94a3b8, { metalness: 0.6 }), 0, 2.75, 0);
  const strips = new THREE.Group(); strips.name = 'curtainStrips'; g.add(strips);
  const mat = new THREE.MeshStandardMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const n = Math.max(6, Math.round(w / 0.2));
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(); p.position.set(-w / 2 + (i + 0.5) * (w / n), 2.7, (i % 2) * 0.03); strips.add(p);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w / n + 0.03, 2.66, 0.006), mat); m.position.y = -1.33; p.add(m);
  }
  // Sin colisión: se cruza caminando o con el equipo
}
// Temperatura del cuarto frío durante la simulación
const COLD = { SET: -18, ALARMA: -15, QUIEBRE: -12 };
function resetColdSim() { S3D.coldTemp = COLD.SET; S3D.coldMax = COLD.SET; S3D.coldOpenSecs = 0; S3D.coldAlarmed = false; }
function coldCurtainNearDoor() {
  const doors = S3D.items.filter(i => i.role === 'cold_door');
  return doors.length > 0 && doors.every(d => S3D.items.some(c => c.role === 'cold_curtain' && Math.hypot(c.x - d.x, c.z - d.z) < 3.2));
}
function updateColdRoom(dt) {
  const hud = $id('hud-3d-cold');
  if (!S3D.items.some(i => i.role === 'cold_room')) { if (hud) hud.classList.add('hidden'); return; }
  if (S3D.coldTemp === undefined) resetColdSim();
  const open = S3D.doors.some(d => d.type === 'cold_door' && d.isOpen);
  const cortina = coldCurtainNearDoor();
  if (open) {
    S3D.coldOpenSecs += dt;
    S3D.coldTemp = Math.min(8, S3D.coldTemp + dt * (cortina ? 0.03 : 0.25)); // la cortina frena el intercambio de aire
  } else S3D.coldTemp = Math.max(COLD.SET, S3D.coldTemp - dt * 0.12); // el equipo de frío recupera
  S3D.coldMax = Math.max(S3D.coldMax, S3D.coldTemp);
  if (S3D.coldTemp > COLD.ALARMA && !S3D.coldAlarmed && Session.studioMode === 'simulation') {
    S3D.coldAlarmed = true; sfx.err();
    showToast(`🌡️ El cuarto frío subió a ${S3D.coldTemp.toFixed(1)} °C: cierra la puerta${cortina ? '' : ' (una cortina PVC evita esta pérdida)'}.`, 'warn');
  }
  if (hud) {
    hud.classList.remove('hidden');
    const t = S3D.coldTemp, c = t > COLD.QUIEBRE ? 'text-red-400' : t > COLD.ALARMA ? 'text-amber-300' : 'text-sky-300';
    hud.innerHTML = `❄️ <strong class="${c}">${t.toFixed(1)} °C</strong> ${open ? '🚪<strong class="text-amber-300">abierta</strong>' : '🚪cerrada'}${cortina ? ' · 🎐' : ' · <span class="text-amber-300">sin cortina</span>'}`;
    hud.title = 'Temperatura del cuarto frío (meta −18 °C). La cortina PVC frena la pérdida de frío con la puerta abierta.';
  }
  // Las tiras se abren al pasar
  S3D.itemsGroup.children.forEach(gp => {
    const st = gp.getObjectByName('curtainStrips'); if (!st) return;
    const near = Math.hypot(gp.position.x - S3D.playerPos.x, gp.position.z - S3D.playerPos.z) < 1.6;
    st.children.forEach((p, i) => { p.rotation.x += ((near ? 0.9 * (i % 2 ? 1 : -1) * 0.6 : Math.sin(simTime * 2 + i) * 0.02) - p.rotation.x) * 0.15; });
  });
  if (S3D.equip && S3D.equip.combustion && playerInColdRoom()) warnGas();
}
function resumenFrio() {
  if (S3D.coldMax === undefined || S3D.coldMax <= COLD.ALARMA) return '';
  return S3D.coldMax > COLD.QUIEBRE ? `Cuarto frío llegó a ${S3D.coldMax.toFixed(0)} °C: riesgo de romper la cadena de frío.` : `Cuarto frío subió a ${S3D.coldMax.toFixed(0)} °C con la puerta abierta.`;
}
// Traje de cuarto frío (EN 342, para menos de −5 °C): las cuatro piezas son obligatorias
const EPP_FRIO = ['termica', 'guantes_t', 'gorro_t', 'botas_t'];
const EPP_FRIO_NAMES = { termica: 'traje térmico (chaqueta y pantalón)', guantes_t: 'guantes térmicos', gorro_t: 'pasamontañas', botas_t: 'botas térmicas' };
const coldSuitMissing = () => EPP_FRIO.filter(k => !(S3D.epp && S3D.epp[k])).map(k => EPP_FRIO_NAMES[k]);
const coldSuitComplete = () => coldSuitMissing().length === 0;
// Nadie entra al cuarto frío sin el traje completo, aunque la puerta esté abierta
function coldRoomBlocks(nx, nz) {
  if (Session.studioMode !== 'simulation' || coldSuitComplete()) return false;
  const inside = (x, z) => S3D.items.some(r => r.role === 'cold_room' && (() => { const { lx, lz } = worldToLocal({ x: r.x, z: r.z, rot: r.rotation }, x, z); return Math.abs(lx) < r.w / 2 && Math.abs(lz) < r.d / 2; })());
  if (inside(nx, nz) && !inside(S3D.playerPos.x, S3D.playerPos.z)) {
    if (!S3D._coldWarnAt || Date.now() - S3D._coldWarnAt > 3000) {
      S3D._coldWarnAt = Date.now(); sfx.err();
      showToast('🧥 No puedes entrar al cuarto frío sin el traje completo. Te falta: ' + coldSuitMissing().join(', ') + '.', 'warn');
    }
    return true;
  }
  return false;
}
