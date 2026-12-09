'use strict';
function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

function makeTargetLabelSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  drawRoundedRectPath(ctx, 12, 16, 488, 96, 22); ctx.fill();
  ctx.strokeStyle = '#ffa726'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px Inter, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 28), 256, 64);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(5.2, 1.3, 1);
  return sp;
}

function createSimEntities() {
  while (S3D.simGroup.children.length) S3D.simGroup.remove(S3D.simGroup.children[0]);
  S3D.pathChevrons = [];
  S3D.targetLabelSprite = null;

  S3D.operatorMesh = buildOperatorModel(); S3D.simGroup.add(S3D.operatorMesh);
  const fk = buildForkliftModel(); fk.visible = false; S3D.forkliftMesh = fk; S3D.simGroup.add(fk);

  const arrow = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.82, 4), new THREE.MeshBasicMaterial({ color: 0xffa726 }));
  cone.rotation.x = Math.PI / 2; cone.position.set(0, 0.28, 1.6); arrow.add(cone);
  S3D.guideArrow = arrow; S3D.simGroup.add(arrow);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.55, 32),
    new THREE.MeshBasicMaterial({ color: 0xffa726, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
  S3D.beaconRing = ring; S3D.simGroup.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.85, 7.2, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x1565c0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  pillar.position.y = 3.6; pillar.visible = false;
  S3D.targetPillar = pillar; S3D.simGroup.add(pillar);

  for (let i = 0; i < 9; i++) {
    const ch = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.56, 3),
      new THREE.MeshBasicMaterial({ color: 0xffa726, transparent: true, opacity: 0.72, depthWrite: false })
    );
    ch.rotation.x = Math.PI / 2; ch.visible = false;
    S3D.pathChevrons.push(ch); S3D.simGroup.add(ch);
  }
}

function updateInspectionCompanyBox(wh) {
  $id('insp-company-box').innerHTML = `
    <div class="font-bold text-sky-300">🏢 ${esc(wh.company.name || 'Sin empresa todavía')}</div>
    <div class="text-slate-400">Sector: ${esc(wh.company.sector || '—')} · ${wh.catalog.length} SKUs propios</div>
    ${wh.company.mission ? `<div class="text-[10px] text-slate-300 italic mt-1">"${esc(wh.company.mission)}"</div>` : ''}`;
}

function open3DStudio(mode, ownerId, orderId) {
  if (typeof reiniciarMedicionRendimiento === 'function') reiniciarMedicionRendimiento();
  // Bodega del grupo: esperar a que llegue de la nube para no pisar el trabajo de los compañeros con una bodega vacía
  const yo = Session.currentUser;
  if (yo && yo.role === 'apprentice' && typeof WhLive !== 'undefined' && !WhLive.ready) {
    // No se abre con datos viejos (se podría sobrescribir el trabajo del grupo), pero tampoco se espera en silencio
    const lleva = Date.now() - (WhLive.desde || Date.now());
    showToast(lleva > 10000 ? 'No llega la bodega de tu grupo desde la nube. Revisa tu internet y recarga la página.' : 'Cargando la bodega de tu grupo… intenta de nuevo en un momento.', 'warn'); return;
  }
  if (S3D.city && typeof endCityRoute === 'function') endCityRoute();
  Session.studioMode = mode;
  Session.activeWarehouseOwnerId = ownerId;
  Session.activeOrderId = orderId;
  showView('view-3d');
  init3DEngine();
  handle3DResize();

  const wh = ensureWarehouse(ownerId);
  S3D.w = wh.w || 44; S3D.d = wh.d || 32;
  S3D.items = JSON.parse(JSON.stringify(wh.items || []));
  S3D.selectedId = null; S3D.activeTool = null; S3D.carryingCargo = false;
  if (typeof resetEditorHistory === 'function') resetEditorHistory();
  if (typeof updateGhost === 'function') updateGhost(null);

  buildCompanyFacadeSign(wh);
  sync3DItems();

  const owner = DB.users.find(u => u.id === ownerId);
  $id('studio-owner-label').textContent = `${wh.company.name || 'Sin empresa todavía'} • ${esBodegaGrupo(wh) ? `👥 Grupo ${wh.grupo} · ` : ''}${owner ? owner.name : 'Aprendiz'}`;

  const isArchMode = mode === 'architect', isSim = mode === 'simulation', isInsp = mode === 'inspection';
  $id('studio-mode-badge').textContent = isArchMode ? 'ARQUITECTO CAD' : (isSim ? 'SIMULACIÓN WMS' : 'INSPECCIÓN DOCENTE');
  $id('studio-arch-tools').classList.toggle('hidden', !isArchMode);
  $id('studio-left-catalog').classList.toggle('hidden', !isArchMode);
  $id('studio-right-validator').classList.toggle('hidden', !isArchMode);
  $id('studio-sim-tools').classList.toggle('hidden', isArchMode);
  $id('studio-sim-tools').classList.toggle('flex', !isArchMode);
  $id('studio-sim-hud').classList.toggle('hidden', isArchMode);
  $id('studio-wms-panel').classList.toggle('hidden', !isSim);
  if (isSim) setWmsMin(matchMedia('(max-width: 640px)').matches);
  $id('studio-teacher-panel').classList.toggle('hidden', !isInsp);
  $id('btn-creator-switch-edit').classList.toggle('hidden', !(isInsp && isSuperAdmin()));

  if ($id('guide-arch-checklist')) $id('guide-arch-checklist').classList.toggle('hidden', !isArchMode);
  if ($id('guide-arch-actionbar')) $id('guide-arch-actionbar').classList.toggle('hidden', !isArchMode);
  if ($id('guide-mission-banner')) $id('guide-mission-banner').classList.toggle('hidden', !isSim);
  if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.add('hidden');

  // Cada operario entra SIN EPP y debe ponérselo en el punto de control (solo en simulación).
  // En inspección el docente ve al operario con el EPP completo.
  S3D.epp = isInsp
    ? { casco: true, chaleco: true, botas: true, guantes: true, termica: false, guantes_t: false, gorro_t: false, botas_t: false }
    : { casco: false, chaleco: false, botas: false, guantes: false, termica: false, guantes_t: false, gorro_t: false, botas_t: false };
  S3D.eppLog = [];

  if (!isArchMode) {
    bindMouseCameraControls();
    createSimEntities();
    { const sp = findFreeSpawn(0, 12); S3D.playerPos.set(sp.x, 0, sp.z); }
    S3D.playerTarget = null; S3D.inForklift = false;
    if (typeof resetEquipmentSim === 'function') resetEquipmentSim();
    if (typeof resetColdSim === 'function') resetColdSim();
    // Cámara detrás del operario mirando hacia el sur (dentro de la bodega, no detrás del letrero de la fachada)
    S3D.camYaw = Math.PI; S3D.camPitch = 0.62; S3D.camDist = 12.2;
    S3D.camera.position.set(S3D.playerPos.x, 9, S3D.playerPos.z - 10);
    if (isInsp) { S3D.camera.position.set(0, 44, 24); set3DCamMode('aerial'); } // el docente inspecciona con vista general
    else set3DCamMode('third');
    syncEPP();
    if (isSim) openEPPPanel(true);
  } else {
    if ($id('btn-3d-context-action')) $id('btn-3d-context-action').classList.add('hidden');
    if ($id('studio-epp-panel')) $id('studio-epp-panel').classList.add('hidden');
    while (S3D.simGroup.children.length) S3D.simGroup.remove(S3D.simGroup.children[0]);
    S3D.controls.enabled = true;
    S3D.camera.position.set(0, 34, 38); S3D.controls.target.set(0, 0, 0);
    $id('studio-tab-zones')?.click();
    if (typeof window.updateArchitectGuide === 'function') window.updateArchitectGuide();
  }

  if (isSim && orderId) setupWMSSimulation(orderId);
  if (isInsp) {
    if (S3D.guideArrow) S3D.guideArrow.visible = false;
    if (S3D.beaconRing) S3D.beaconRing.visible = false;
    if (S3D.targetPillar) S3D.targetPillar.visible = false;
    if ($id('insp-toggle-cold-room')) $id('insp-toggle-cold-room').checked = zoneUnlocked(wh, 'cold_room');
    if ($id('insp-toggle-handling-room')) $id('insp-toggle-handling-room').checked = zoneUnlocked(wh, 'handling_room');
    if ($id('insp-toggle-senal')) $id('insp-toggle-senal').checked = zoneUnlocked(wh, 'senalizacion');
    refreshInspectionValidatorUI(wh);
    updateInspectionCompanyBox(wh);
  }
  if (typeof intvRefresh === 'function') intvRefresh(true); // pines y panel de interventoría
  requestAnimationFrame(handle3DResize); // tamaño final tras mostrar/ocultar paneles
}

function findPointByRole(roles, fallback) {
  for (const r of roles) {
    const it = S3D.items.find(i => i.role === r);
    if (it) return { x: it.x, y: r === 'mezzanine' ? 3.4 : 0, z: it.z, label: it.label };
  }
  return fallback;
}

function setupWMSSimulation(orderId) {
  const ord = DB.orders.find(o => o.id === orderId);
  if (!ord) return;
  setupVehicleSelector(ord);
  const pIn = findPointByRole(['dock_in', 'recepcion'], { x: -14, y: 0, z: -10, label: 'Muelle Recepción' });
  const pQC = findPointByRole(['qc_table', 'qc'], { x: -14, y: 0, z: -2, label: 'Control Calidad' });
  const pRack = findPointByRole(['rack', 'almacen'], { x: 4, y: 0, z: -8, label: 'Rack Selectivo' });
  const pPick = findPointByRole(['picking_rack', 'picking'], { x: 5, y: 0, z: 4, label: 'Picking ABC' });
  const pPack = findPointByRole(['packing_table', 'packing'], { x: -6, y: 0, z: 10, label: 'Mesa Packing' });
  const pOut = findPointByRole(['dock_out', 'despacho'], { x: -15, y: 0, z: 10, label: 'Muelle Despacho' });
  const pExt = { x: 0, y: 0, z: S3D.d / 2 + 13, label: 'Portería Exterior' };
  const pMez = findPointByRole(['mezzanine'], { x: 16, y: 3.4, z: 7, label: 'Mezanine 2do Nivel' });

  const qcNote = ord.hasDamage
    ? '⚠️ ALERTA: Esta carga tiene avería. Pulsa primero "Reportar Avería QC" y luego escanea.'
    : 'Verifica embalaje y cantidades contra la orden.';

  S3D.wmsSteps = ord.type === 'inbound'
    ? [
      { title: '1. Recepción ASN', desc: `Recibe la carga de ${ord.partner || 'proveedor'} en [${pIn.label}]. Antes, elige el vehículo en la terminal.`, how: `Camina ${COMO_CAMINAR} hasta el círculo verde y pulsa ${TECLA_E}.`, tip: 'El ASN valida que proveedor, SKU y cantidad coincidan al ingresar.', target: pIn, carriesAfter: true, tarea: 'muelle' },
      { title: '2. Control Calidad', desc: `Inspecciona la carga en [${pQC.label}]. ${qcNote}`, how: ord.hasDamage ? 'Pulsa el botón rojo "Reportar Avería QC" y luego pulsa E.' : 'Acércate a la mesa QC y pulsa E para aprobar.', tip: 'Detectar averías en recepción evita ingresar inventario defectuoso.', target: pQC, isQC: true, carriesAfter: true },
      { title: '3. Put-away en Rack', desc: `Ubica el pallet en [${pRack.label}].`, how: 'Rodea las estanterías por los pasillos hasta el rack iluminado y pulsa E.', tip: 'El Put-away registra la posición exacta en el WMS para futuros pedidos.', target: pRack, carriesAfter: false, tarea: 'rack' }
    ]
    : ord.type === 'outbound'
    ? [
      { title: '1. Picking de Pedido', desc: `Recolecta ${ord.skuQty} un. de ${ord.skuCode} en [${pPick.label}].`, how: 'Sigue las flechas luminosas hasta Picking ABC y pulsa E para recoger.', tip: 'La zona ABC acerca los SKUs de alta rotación para agilizar despachos.', target: pPick, carriesAfter: true, tarea: 'picking' },
      { title: '2. Packing y Guías', desc: `Embala, pesa y rotula en [${pPack.label}].`, how: 'Lleva el pedido a la mesa de Packing y pulsa E para sellar y etiquetar.', tip: 'El pesaje de control y rotulado correcto previenen devoluciones.', target: pPack, carriesAfter: true, tarea: 'packing' },
      { title: '3. Cargue en Muelle', desc: `Carga el vehículo en [${pOut.label}].`, how: 'Lleva el pedido sellado al muelle de despacho y pulsa E.', tip: 'Verificar el manifiesto de carga cierra la trazabilidad interna.', target: pOut, carriesAfter: false, tarea: 'muelle', cargue: true },
      { title: '4. Salida Portería', desc: `Abre el portón/puerta con E, sal al patio y valida en [${pExt.label}].`, how: 'Acércate a la puerta o portón, pulsa E para abrirlo, ve a portería y pulsa E.', tip: 'Portería registra la hora de salida real para calcular el cumplimiento del tiempo límite.', target: pExt, isExterior: true, carriesAfter: false, tarea: 'porteria' }
    ]
    : [
      { title: '1. Recepción Integral', desc: `Escanea llegada de ${ord.skuCode} en [${pIn.label}].`, how: 'Camina al muelle de entrada y pulsa E para recibir la mercancía.', tip: 'Todo flujo integral arranca validando el arribo en muelle.', target: pIn, carriesAfter: true, tarea: 'muelle' },
      { title: '2. Almacenamiento', desc: `Ubica la mercancía en [${pRack.label}].`, how: 'Rodea las estanterías hasta el rack iluminado y pulsa E.', tip: 'Respetar los pasillos garantiza seguridad industrial en el CEDI.', target: pRack, carriesAfter: false, tarea: 'rack' },
      { title: '3. Auditoría 2do Nivel', desc: `Sube por la escalera al Mezanine [${pMez.label}] (3.4 m). ${qcNote}`, how: 'Camina por la escalera del Mezanine hasta el 2do piso (3.4 m) y pulsa E.', tip: 'La auditoría cíclica en altura valida existencias físicas vs. WMS.', target: pMez, isMezzanine: true, isQC: true, carriesAfter: false },
      { title: '4. Cierre y Despacho', desc: `Baja al 1er nivel y confirma salida en [${pOut.label}].`, how: 'Desciende por la escalera, camina al muelle de salida y pulsa E.', tip: 'Cumplir el ciclo dentro del tiempo límite garantiza la máxima calificación.', target: pOut, carriesAfter: false, tarea: 'muelle' }
    ];

  S3D.wmsStepIdx = 0; S3D.wmsDamageReported = false; S3D.wmsErrors = 0; S3D.carryingCargo = false;
  S3D.cargueLog = null; S3D.preopOk = false; S3D.normaLog = null; S3D.rutaLog = null; S3D.docsLog = null; S3D.salida = null; S3D.eqLog = S3D.eqLog || [];
  if (typeof resetProcesos === 'function') resetProcesos();
  if (typeof prepararProcesosOrden === 'function') prepararProcesosOrden(ord);
  updateWMSUI();
}

// ===================== VEHÍCULO ELEGIDO POR EL APRENDIZ =====================
const VEHICLES = [
  { id: 'van', name: 'Furgón pequeño (NHR)', ton: 1.5, pallets: 4 },
  { id: 'sencillo', name: 'Camión sencillo (NPR)', ton: 4.5, pallets: 8 },
  { id: 'refri', name: 'Camión refrigerado (termoking)', ton: 8, pallets: 10, cold: true },
  { id: 'doble', name: 'Camión doble troque', ton: 15, pallets: 14 },
  { id: 'tracto', name: 'Tractocamión con semirremolque', ton: 34, pallets: 24 }
];
const UNITS_PER_PALLET = 40;
const COLD_PRODUCT_RE = /refriger|congel|helad|l[aá]cte|leche|yogur|queso|carne|pollo|pescad|vacuna|fr[ií]o/i;
function orderLines(ord) {
  return (Array.isArray(ord.items) && ord.items.length) ? ord.items : [{ skuCode: ord.skuCode, skuName: ord.skuName, qty: ord.skuQty }];
}
function orderLoad(ord) {
  const units = orderLines(ord).reduce((a, l) => a + (Number(l.qty) || 0), 0);
  return { units, pallets: Math.max(1, Math.ceil(units / UNITS_PER_PALLET)), cold: orderLines(ord).some(l => COLD_PRODUCT_RE.test(l.skuName || '')) };
}
// Califica la elección: capacidad suficiente, sin sobredimensionar y cadena de frío
function evaluateVehicle(ord, vid) {
  const v = VEHICLES.find(x => x.id === vid), L = orderLoad(ord);
  if (!v) return { penalty: 0.5, note: 'No eligió vehículo.' };
  if (L.cold && !v.cold) return { penalty: 0.6, note: `Rompió la cadena de frío: los productos refrigerados requieren camión refrigerado.` };
  if (v.pallets < L.pallets) return { penalty: 0.5, note: `${v.name}: capacidad insuficiente (${v.pallets} estibas para ${L.pallets}).` };
  const ideal = VEHICLES.filter(x => x.pallets >= L.pallets && (!L.cold || x.cold)).sort((a, b) => a.pallets - b.pallets)[0];
  if (ideal && VEHICLES.indexOf(v) - VEHICLES.indexOf(ideal) >= 2 && !v.cold) return { penalty: 0.2, note: `${v.name}: vehículo sobredimensionado (bastaba ${ideal.name}).` };
  return { penalty: 0, note: `Vehículo adecuado: ${v.name}.` };
}
// En el celular la terminal WMS se pliega para dejar ver la bodega
function setWmsMin(min) {
  const p = $id('studio-wms-panel'), b = $id('btn-wms-min'); if (!p) return;
  p.classList.toggle('wms-min', !!min);
  if (b) { b.textContent = min ? '▴ Detalles' : '▾ Ocultar'; b.setAttribute('aria-expanded', String(!min)); }
}
$on('btn-wms-min', 'click', () => setWmsMin(!$id('studio-wms-panel').classList.contains('wms-min')));
function setupVehicleSelector(ord) {
  const sel = $id('wms-vehicle'); if (!sel) return;
  const L = orderLoad(ord);
  S3D.wmsVehicle = '';
  sel.innerHTML = '<option value="">— Elige el vehículo —</option>' + VEHICLES.map(v => `<option value="${v.id}">${esc(v.name)} · ${v.ton} t · hasta ${v.pallets} estibas${v.cold ? ' · frío' : ''}</option>`).join('');
  sel.disabled = false;
  $id('studio-wms-panel').classList.add('wms-veh-pend');
  sel.onchange = () => {
    S3D.wmsVehicle = sel.value;
    $id('studio-wms-panel').classList.toggle('wms-veh-pend', !sel.value);
    const v = VEHICLES.find(x => x.id === sel.value);
    if (v) { sfx.beep(760, 0.06, 'triangle'); $id('wms-status-log').textContent = `> 🚚 Vehículo asignado: ${v.name}.`; }
  };
  $id('wms-vehicle-hint').textContent = `Carga: ${L.units} unidades ≈ ${L.pallets} estiba(s) de ${UNITS_PER_PALLET} un.${L.cold ? ' ❄️ Incluye productos refrigerados.' : ''} Elige el vehículo adecuado: ni corto ni sobredimensionado.`;
}

function updateWMSUI() {
  const ord = DB.orders.find(o => o.id === Session.activeOrderId);
  const step = S3D.wmsSteps[S3D.wmsStepIdx];
  if (!ord || !step) return;
  // Si hay una microtarea en curso (proceso de una guía), la terminal muestra esa tarea
  const micro = typeof microCur === 'function' ? microCur() : null;
  const T = (typeof wmsTarget === 'function' && wmsTarget()) || step.target;
  $id('wms-order-code').textContent = ord.code;
  $id('wms-step-label').textContent = `Paso ${S3D.wmsStepIdx + 1} / ${S3D.wmsSteps.length}`;
  $id('wms-step-title').textContent = micro ? `${step.title} · ${micro.titulo || 'Proceso'}` : step.title;
  $id('wms-step-desc').textContent = micro ? micro.label : step.desc;
  if ($id('wms-how-box')) $id('wms-how-box').innerHTML = `<strong>👉 ¿Qué hacer?</strong> ${micro ? (micro.how || 'Camina al punto amarillo y pulsa E.') : step.how}`;
  if ($id('wms-tip-box')) $id('wms-tip-box').innerHTML = `<strong>💡 Tip Logístico:</strong> ${step.tip}`;
  if ($id('wms-progress-dots')) {
    $id('wms-progress-dots').innerHTML = S3D.wmsSteps.map((s, idx) => {
      const done = idx < S3D.wmsStepIdx, cur = idx === S3D.wmsStepIdx;
      return `<div class="flex-1 h-2 rounded-full ${done ? 'bg-[#1565c0]' : cur ? 'bg-amber-400 animate-pulse' : 'bg-slate-700'}" title="${esc(s.title)}"></div>`;
    }).join('');
  }
  const lines = orderLines(ord);
  $id('wms-sku-box').innerHTML = `
    <div class="flex justify-between"><span class="text-slate-400">PRODUCTOS:</span><span class="text-white">${lines.length} · ${esc(lines.reduce((a, l) => a + (Number(l.qty) || 0), 0))} un</span></div>
    <div class="pt-1 border-t border-slate-800 space-y-0.5">${lines.map(it => `<div class="flex justify-between gap-2 text-[10px]"><span class="text-sky-300 truncate"><span class="text-slate-500">${esc(it.skuCode)}</span> ${esc(it.skuName)}</span><span class="text-white font-bold shrink-0">${esc(it.qty)} un</span></div>`).join('')}</div>
    <div class="flex justify-between pt-1 border-t border-slate-800"><span class="text-slate-400">DESTINO:</span><span class="text-amber-300 font-bold">${esc(T.label)}</span></div>`;

  if (S3D.beaconRing) { S3D.beaconRing.visible = true; S3D.beaconRing.position.set(T.x, T.y + 0.08, T.z); }
  if (S3D.targetPillar) { S3D.targetPillar.visible = true; S3D.targetPillar.position.set(T.x, T.y + 3.6, T.z); }
  if (S3D.targetLabelSprite) { S3D.simGroup.remove(S3D.targetLabelSprite); S3D.targetLabelSprite = null; }
  S3D.targetLabelSprite = makeTargetLabelSprite(micro ? `📍 ${T.label}` : `📍 PASO ${S3D.wmsStepIdx + 1}: ${T.label}`);
  S3D.targetLabelSprite.position.set(T.x, T.y + 5.1, T.z);
  S3D.simGroup.add(S3D.targetLabelSprite);

  if (typeof window.updateSimGuideBanner === 'function') window.updateSimGuideBanner(99, false);
}

// fromProc = true cuando lo llama un proceso al terminar (no se vuelve a exigir la distancia)
async function executeWMSStep(fromProc) {
  if (!requireEPP()) return;
  if (typeof microActive === 'function' && microActive()) return microAct();
  const ord = DB.orders.find(o => o.id === Session.activeOrderId);
  if (ord && !S3D.wmsVehicle) {
    sfx.err(); showToast('🚚 Primero elige el vehículo para esta orden en la terminal WMS.', 'warn');
    $id('wms-status-log').textContent = '> 🚚 Falta elegir el vehículo.'; setWmsMin(false); $id('wms-vehicle')?.focus();
    return;
  }
  if ($id('wms-vehicle')) $id('wms-vehicle').disabled = true;
  const step = S3D.wmsSteps[S3D.wmsStepIdx];
  if (!ord || !step) return;
  const dist = Math.hypot(S3D.playerPos.x - step.target.x, S3D.playerPos.z - step.target.z);
  const dy = Math.abs(S3D.playerPos.y - step.target.y);
  // Validación real de distancia horizontal Y altura (obliga a subir al mezanine en 2do nivel)
  if (fromProc !== true && (dist > 4.6 || dy > 1.6)) {
    sfx.err(); S3D.wmsErrors++;
    const msg = dy > 1.6
      ? 'Debes subir al 2do nivel (3.4 m) por la escalera lateral del Mezanine.'
      : `Acércate a ${step.target.label} (estás a ${dist.toFixed(1)}m).`;
    $id('wms-status-log').textContent = `> ${msg}`;
    return showToast(msg, 'warn');
  }
  if (step.isMezzanine && S3D.equip) { sfx.err(); return showToast('Bájate del equipo (F) para subir la escalera del mezanine a pie.', 'warn'); }
  // Procesos de las guías habilitadas (20-procesos.js y siguientes), en orden, antes de cerrar el paso:
  // plan de cargue, verificación, cargue físico, documentos, preoperacional, conteo, picking...
  if (typeof siguienteProceso === 'function') {
    const h = siguienteProceso(step, ord);
    if (h) { h.run(ord, () => executeWMSStep(true)); return; }
  }
  sfx.ok();
  if (typeof registrarEquipoEnPaso === 'function') registrarEquipoEnPaso(step);
  S3D.carryingCargo = !!step.carriesAfter;
  if ($id('hud-3d-cargo-badge')) $id('hud-3d-cargo-badge').classList.toggle('hidden', !S3D.carryingCargo);

  S3D.wmsStepIdx++;
  if (S3D.wmsStepIdx >= S3D.wmsSteps.length) {
    // Despacho: después de portería sale a la ciudad a entregar
    if (ord.type === 'outbound' && !S3D.rutaLog && typeof startCityRoute === 'function') { startCityRoute(ord, () => finishWMSOrder(ord)); return; }
    await finishWMSOrder(ord);
  } else {
    $id('wms-status-log').textContent = `> Paso completado. Sigue la ruta verde hacia ${S3D.wmsSteps[S3D.wmsStepIdx].target.label}.`;
    updateWMSUI();
  }
}

// Cierre de la orden: retroalimentación concreta (máx. 300 caracteres) y regreso al portal
async function finishWMSOrder(ord) {
  // Cierre de la orden según las guías: devoluciones, PQRS, indicadores, costos
  if (typeof siguienteCierre === 'function') {
    const h = siguienteCierre(ord);
    if (h) { h.run(ord, () => finishWMSOrder(ord)); return; }
  }
  {
    const veh = evaluateVehicle(ord, S3D.wmsVehicle);
    const aTiempo = Date.now() <= ord.deadlineAt;
    // Práctica sin nota: el cierre deja una retroalimentación concreta para mejorar
    // Por prioridad; cada frase entra completa solo si cabe en los 300 caracteres
    const notas = [
      aTiempo ? 'Completada a tiempo en el CEDI 3D.' : 'Terminada fuera del tiempo límite.',
      S3D.wmsErrors ? `${S3D.wmsErrors} escaneo(s) fuera de lugar.` : 'Sin errores de escaneo.',
      veh.note,
      ord.hasDamage ? (S3D.wmsDamageReported ? 'Avería reportada a calidad.' : 'No reportó la avería a calidad.') : '',
      typeof resumenCargue === 'function' ? resumenCargue() : '',
      typeof resumenDocs === 'function' ? resumenDocs() : '',
      typeof resumenRuta === 'function' ? resumenRuta() : '',
      typeof resumenNorma === 'function' ? resumenNorma() : '',
      typeof resumenFrio === 'function' ? resumenFrio() : '',
      typeof resumenEquipos === 'function' ? resumenEquipos() : '',
      typeof resumenProcesos === 'function' ? resumenProcesos() : ''
    ];
    ord.status = aTiempo ? 'completada' : 'vencida';
    delete ord.grade;
    ord.vehicle = (VEHICLES.find(v => v.id === S3D.wmsVehicle) || {}).name || '';
    if (typeof construirPractica === 'function') ord.practica = construirPractica(ord, aTiempo);
    ord.feedback = notas.filter(Boolean).reduce((fb, n) => (fb + ' ' + n).trim().length <= 300 ? (fb + ' ' + n).trim() : fb, '');
    await saveDocCloud('lms_orders', ord.id, ord);
    moveOrderToHistory(ord);
    // Registro de entradas/salidas e inventario físico de la bodega (lo consulta el computador del CEDI)
    if (typeof registrarMovimientosOrden === 'function') await registrarMovimientosOrden(ord);
    showToast(aTiempo ? `¡Orden ${ord.code} completada a tiempo!` : `Orden ${ord.code} terminada fuera de tiempo.`, aTiempo ? 'success' : 'warn');
    setTimeout(() => { showView('view-apprentice'); renderApprenticePortal(); }, 950);
  }
}

// Catálogo & controles de cabecera 3D
// Rol de zona especial del que depende un elemento del catálogo (o null)
function specialRoleOf(it) {
  if (it.role === 'cold_room' || it.role === 'cold_door') return 'cold_room';
  if (it.role === 'handling_room' || it.role === 'equipment') return 'handling_room';
  if (it.role === 'cold_curtain') return 'cold_room';
  if (it.senal) return 'senalizacion';
  return null;
}
function isCatalogItemLocked(it, wh) {
  const r = specialRoleOf(it);
  return !!r && !zoneUnlocked(wh, r);
}

function refreshInspectionValidatorUI(wh) {
  const val = run3DValidator();
  if ($id('insp-auto-score')) $id('insp-auto-score').textContent = val.issues ? `${val.issues} por mejorar` : '✅ Completo';
  // Siempre cargar la observación del aprendiz inspeccionado (antes quedaba la del anterior)
  if ($id('insp-obs-input')) $id('insp-obs-input').value = wh.teacherObs || '';
  if ($id('insp-validator-summary')) $id('insp-validator-summary').innerHTML = val.alerts.map(a => `<div>${esc(a)}</div>`).join('');
}

async function applyInstructorZoneToggle(role, enabled) {
  const ownerId = Session.activeWarehouseOwnerId;
  if (!ownerId) return;
  const wh = setSpecialZone(ensureWarehouse(ownerId), role, enabled);
  S3D.items = JSON.parse(JSON.stringify(wh.items));
  sync3DItems();
  refreshInspectionValidatorUI(wh);
  await saveDocCloud('lms_warehouses', wh.id, wh);
  if (S3D.catalogTab) render3DCatalog(S3D.catalogTab);
  const label = SPECIAL_ZONES[role] ? SPECIAL_ZONES[role].label : 'Señalización';
  showToast(enabled ? `✅ ${label} activado: el aprendiz ya lo puede ubicar y modificar.` : `🔒 ${label} desactivado para el aprendiz.`, 'success');
}

$on('insp-toggle-cold-room', 'change', e => applyInstructorZoneToggle('cold_room', e.target.checked));
$on('insp-toggle-handling-room', 'change', e => applyInstructorZoneToggle('handling_room', e.target.checked));
$on('insp-toggle-senal', 'change', e => applyInstructorZoneToggle('senalizacion', e.target.checked));

function render3DCatalog(tab) {
  S3D.catalogTab = tab;
  if (tab === 'senales' && typeof renderSenalesTab === 'function') { renderSenalesTab($id('studio-catalog-list')); return; }
  const wh = Session.activeWarehouseOwnerId ? ensureWarehouse(Session.activeWarehouseOwnerId) : null;
  const list = tab === 'zones' ? ZONES_3D : tab === 'equipos' ? ASSETS_3D.filter(a => a.role === 'equipment') : tab === 'senales' ? ASSETS_3D.filter(a => a.senal) : ASSETS_3D.filter(a => a.role !== 'equipment' && !a.senal);
  // Las zonas especiales se ven siempre: bloqueadas (🔒) hasta que el instructor las active
  $id('studio-catalog-list').innerHTML = list.map(it => {
    const locked = isCatalogItemLocked(it, wh);
    const special = !!specialRoleOf(it);
    const tip = locked ? 'Bloqueado: tu instructor debe activarlo.' : (it.hint || '');
    return `
    <button data-cat-id="${esc(it.id)}" class="cat3d-btn w-full text-left p-2 rounded-xl border flex items-center gap-2 text-xs ${locked ? 'bg-slate-900 border-slate-800 opacity-60 cursor-not-allowed' : special ? 'bg-sky-950/60 hover:bg-sky-900/70 border-sky-500/50' : 'bg-slate-800 hover:bg-slate-700 border-slate-700'}" title="${esc(tip)}" ${locked ? 'data-locked="1"' : ''}>
      ${it.color ? `<span class="w-3.5 h-3.5 rounded shrink-0" style="background:${esc(it.color)}"></span>` : `<span>${esc(it.icon)}</span>`}
      <span class="truncate text-slate-200 font-medium flex-1">${esc(it.name)}</span>
      ${locked ? '<span class="text-[10px] text-slate-400 shrink-0">🔒 Bloqueado</span>' : special ? '<span class="text-[10px] text-sky-300 font-bold shrink-0">Habilitado</span>' : ''}
    </button>`;
  }).join('');
  document.querySelectorAll('.cat3d-btn').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.locked) { sfx.err(); showToast(tab === 'equipos' ? '🔒 Los equipos de manutención se habilitan cuando tu instructor active la guía 02 (Cuarto de Equipos de Manutención).' : '🔒 Esta zona la activa tu instructor. Cuando la active podrás ubicarla y modificarla.', 'warn'); return; }
    S3D.activeTool = [...ZONES_3D, ...ASSETS_3D].find(x => x.id === b.dataset.catId);
    showToast(`Colocando: ${S3D.activeTool.name}. Haz clic en el plano (R gira · Shift+clic repite).`, 'info');
    if (typeof window.updateArchitectActionBar === 'function') window.updateArchitectActionBar();
  }));
}
function selectCatalogTab(tab) {
  ['zones', 'assets', 'equipos', 'senales'].forEach(t => { const b = $id('studio-tab-' + t); if (b) b.className = 'py-1.5 rounded-lg text-xs font-bold ' + (t === tab ? 'bg-[#1565c0] text-white' : 'text-slate-400'); });
  render3DCatalog(tab);
}
$on('studio-tab-zones', 'click', () => selectCatalogTab('zones'));
$on('studio-tab-assets', 'click', () => selectCatalogTab('assets'));
$on('studio-tab-equipos', 'click', () => selectCatalogTab('equipos'));
$on('studio-tab-senales', 'click', () => selectCatalogTab('senales'));
$on('btn-3d-select-tool', 'click', () => { S3D.activeTool = null; if (typeof updateGhost === 'function') updateGhost(null); if (typeof window.updateArchitectActionBar === 'function') window.updateArchitectActionBar(); });

$on('btn-3d-back', 'click', () => {
  if (S3D.city && typeof endCityRoute === 'function') endCityRoute();
  if (typeof updateGhost === 'function') updateGhost(null);
  if (Session.currentUser.role === 'instructor') { showView('view-instructor'); switchNav(Session.instNav); }
  else { showView('view-apprentice'); renderApprenticePortal(); }
});
$on('btn-3d-company', 'click', () => openCompanyModal(Session.activeWarehouseOwnerId, false));
$on('btn-insp-open-company', 'click', () => openCompanyModal(Session.activeWarehouseOwnerId, false));
$on('btn-insp-export-inv', 'click', () => exportWarehouseInventoryCSV(Session.activeWarehouseOwnerId));
$on('btn-3d-export-inv', 'click', () => exportWarehouseInventoryCSV(Session.activeWarehouseOwnerId));
$on('btn-creator-switch-edit', 'click', () => open3DStudio('architect', Session.activeWarehouseOwnerId, null));
$on('btn-3d-vaciar', 'click', () => {
  if (!S3D.items.length) return showToast('Tu bodega ya está vacía.', 'info');
  if (!confirm('¿Quitar todo lo que ubicaste en la bodega? Puedes deshacerlo con ↶ antes de guardar.')) return;
  if (typeof pushUndoState === 'function') pushUndoState();
  S3D.items = []; S3D.selectedId = null; sync3DItems();
});
$on('btn-3d-save-cloud', 'click', async () => {
  const val = run3DValidator(), wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  wh.w = S3D.w; wh.d = S3D.d; wh.items = JSON.parse(JSON.stringify(S3D.items)); delete wh.layoutGrade; wh.pallets = val.pallets;
  await saveDocCloud('lms_warehouses', wh.id, wh);
  sfx.ok(); showToast(val.issues ? `Bodega guardada. El validador sugiere ${val.issues} mejora(s).` : 'Bodega guardada. ✅ Tiene todas las áreas.', 'success');
  if (typeof window.markArchitectSaved === 'function') window.markArchitectSaved();
});
$on('btn-save-teacher-eval', 'click', async () => {
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  delete wh.layoutGrade;
  wh.teacherObs = $id('insp-obs-input').value.trim();
  await saveDocCloud('lms_warehouses', wh.id, wh);
  sfx.ok(); showToast('Retroalimentación guardada.', 'success');
});

function set3DCamMode(m) {
  S3D.camMode = m;
  ['btn-cam-third', 'btn-cam-first', 'btn-cam-aerial'].forEach(id => { const el = $id(id); if (el) el.className = 'px-2 py-1 rounded text-sky-100'; });
  const act = $id(m === 'third' ? 'btn-cam-third' : m === 'first' ? 'btn-cam-first' : 'btn-cam-aerial');
  if (act) act.className = 'px-2 py-1 rounded bg-[#1565c0] text-white font-bold';
  S3D.controls.enabled = (m === 'aerial' || Session.studioMode === 'architect');
  if (m === 'aerial') {
    S3D.camera.position.set(0, 44, 24);
    S3D.controls.target.set(0, 0, 0);
    S3D.controls.update();
  } else if (m === 'third') {
    S3D.camPitch = Math.max(0.22, Math.min(1.25, S3D.camPitch || 0.62));
    S3D.camDist = Math.max(3.2, Math.min(30, S3D.camDist || 12.2));
  }
}

function bindMouseCameraControls() {
  const canvas = $id('viewport-canvas');
  if (!canvas || canvas._cediCamBound) return;
  canvas._cediCamBound = true;
  let dragging = false, movedPx = 0, lastX = 0, lastY = 0;

  canvas.addEventListener('pointerdown', e => {
    if (Session.studioMode === 'architect') return;
    if (e.button === 0 || e.button === 2) {
      dragging = true; movedPx = 0; lastX = e.clientX; lastY = e.clientY;
    }
  });

  window.addEventListener('pointermove', e => {
    if (!dragging || Session.studioMode === 'architect') return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    movedPx += Math.hypot(dx, dy);
    if (S3D.camMode === 'aerial') return; // en vista aérea gira OrbitControls; aquí solo se mide el arrastre
    const sens = 0.0065;
    if (S3D.camMode === 'third') {
      S3D.camYaw -= dx * sens;
      S3D.camPitch = Math.max(0.18, Math.min(1.32, (S3D.camPitch || 0.62) + dy * sens));
    } else if (S3D.camMode === 'first') {
      S3D.camYaw -= dx * sens;
      S3D.camPitch = Math.max(-0.85, Math.min(0.85, (S3D.camPitch || 0) - dy * sens));
      S3D.playerRot = S3D.camYaw + Math.PI;
    }
  });

  window.addEventListener('pointerup', e => {
    if (!dragging) return;
    const wasClick = movedPx < 5 && e.button === 0;
    dragging = false;
    // Solo un clic corto (sin arrastrar) mueve al operario; arrastrar solo gira la cámara
    if (wasClick && Session.studioMode !== 'architect') {
      // Clic corto sobre el piso mueve al operario hacia ese punto
      const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(S3D.playerPos.y || 0));
      const r = canvas.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, S3D.camera);
      const pt = new THREE.Vector3();
      if (ray.ray.intersectPlane(plane, pt)) S3D.playerTarget = new THREE.Vector3(pt.x, S3D.playerPos.y || 0, pt.z);
    }
  });

  canvas.addEventListener('wheel', e => {
    if (Session.studioMode === 'architect' || S3D.camMode === 'aerial') return;
    e.preventDefault();
    if (S3D.camMode === 'third') {
      const nd = (S3D.camDist || 12.2) + e.deltaY * 0.012;
      if (nd < 3.2) { set3DCamMode('first'); showToast('Cámara en 1.ª persona (rueda hacia atrás para volver).', 'info'); return; }
      S3D.camDist = Math.max(3.2, Math.min(30, nd));
    } else if (S3D.camMode === 'first' && e.deltaY > 0) {
      S3D.camDist = 4.5; set3DCamMode('third');
    }
  }, { passive: false });

  canvas.addEventListener('contextmenu', e => {
    if (Session.studioMode !== 'architect') e.preventDefault();
  });
}

$on('btn-3d-grid', 'click', () => {
  const grid = S3D.scene && S3D.scene.getObjectByName('cedi-grid');
  if (!grid) return;
  grid.visible = !grid.visible;
  const btn = $id('btn-3d-grid');
  btn.setAttribute('aria-pressed', String(grid.visible));
  btn.classList.toggle('bg-[#1565c0]', grid.visible);
  btn.classList.toggle('bg-black/30', !grid.visible);
  showToast(grid.visible ? 'Cuadrícula activada.' : 'Cuadrícula oculta.', 'info');
});

$on('btn-3d-reset-camera', 'click', () => {
  if (!S3D.camera || !S3D.controls) return;
  if (Session.studioMode === 'architect') {
    S3D.controls.enabled = true;
    S3D.camera.position.set(0, 34, 38);
    S3D.controls.target.set(0, 0, 0);
    S3D.controls.update();
  } else {
    S3D.controls.enabled = true;
    S3D.camera.position.set(0, 36, 36);
    S3D.controls.target.set(0, 0, 0);
    S3D.controls.update();
    set3DCamMode('aerial');
  }
  showToast('Vista general centrada.', 'success');
});

$on('btn-cam-third', 'click', () => set3DCamMode('third'));
$on('btn-cam-first', 'click', () => set3DCamMode('first'));
$on('btn-cam-aerial', 'click', () => set3DCamMode('aerial'));
$on('btn-toggle-roof', 'click', () => { S3D.roofVisible = !S3D.roofVisible; if (S3D.roofMesh) S3D.roofMesh.visible = S3D.roofVisible; $id('btn-toggle-roof').textContent = S3D.roofVisible ? '🏢 Techo: Completo' : '🏢 Techo: Corte'; });
$on('btn-toggle-forklift', 'click', () => { toggleEquipment(); });
$on('btn-wms-execute', 'click', executeWMSStep);
$on('btn-wms-report-damage', 'click', () => { S3D.wmsDamageReported = true; sfx.ok(); $id('wms-status-log').textContent = '> AVERÍA QC REPORTADA EN TERMINAL RF.'; showToast('Avería QC registrada.', 'success'); });

// ============================ EPP OBLIGATORIO ============================
const EPP_BASE = ['casco', 'chaleco', 'botas', 'guantes'];
const EPP_NAMES = { casco: 'casco', chaleco: 'chaleco', botas: 'botas', guantes: 'guantes', termica: 'traje térmico', guantes_t: 'guantes térmicos', gorro_t: 'pasamontañas', botas_t: 'botas térmicas' };
function eppBaseComplete() { return !!S3D.epp && EPP_BASE.every(k => S3D.epp[k]); }
function eppMissing() { return S3D.epp ? EPP_BASE.filter(k => !S3D.epp[k]).map(k => EPP_NAMES[k]) : []; }

// Sincroniza modelo 3D, botón del encabezado y tarjetas del punto de control
function syncEPP() {
  if (!S3D.epp) return;
  S3D.eppEquipped = eppBaseComplete() && coldSuitComplete(); // listo para el Cuarto Frío (traje EN 342 completo)
  if (typeof applyEPPToOperator === 'function') applyEPPToOperator(S3D.operatorMesh, S3D.epp);
  const btn = $id('btn-toggle-epp');
  if (btn) {
    const ok = eppBaseComplete();
    btn.className = ok
      ? 'px-2.5 py-1.5 rounded-lg bg-sky-400 text-slate-950 text-xs font-extrabold shadow'
      : 'px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 border border-white/30 text-white text-xs font-extrabold animate-pulse';
    btn.textContent = ok ? (coldSuitComplete() ? '🧥 EPP + Traje frío' : '🦺 EPP: Completo') : `🦺 EPP: ${EPP_BASE.length - eppMissing().length}/4`;
  }
  document.querySelectorAll('#studio-epp-panel .epp-item').forEach(el => {
    const on = !!S3D.epp[el.dataset.epp];
    const frio = EPP_FRIO.includes(el.dataset.epp);
    el.className = 'epp-item flex items-center gap-2 p-2.5 rounded-xl border-2 text-left text-xs font-bold transition ' +
      (on ? (frio ? 'border-sky-500 bg-sky-50 text-sky-900' : 'border-[#1565c0] bg-[#f1f6fd] text-[#0b3c6e]') : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-400');
    const st = el.querySelector('.epp-state'); if (st) st.textContent = on ? '✔ Puesto' : 'Toca para ponértelo';
  });
  const n = EPP_BASE.length - eppMissing().length;
  const nf = EPP_FRIO.length - coldSuitMissing().length;
  if ($id('epp-panel-count')) $id('epp-panel-count').textContent = `${n} / 4 obligatorios · traje frío ${nf}/${EPP_FRIO.length}`;
  if ($id('btn-epp-enter')) $id('btn-epp-enter').disabled = !eppBaseComplete();
}
function openEPPPanel(entering) {
  const pnl = $id('studio-epp-panel'); if (!pnl) return;
  if ($id('epp-panel-sub')) $id('epp-panel-sub').textContent = entering
    ? 'Antes de entrar a la bodega, ponte tu Equipo de Protección Personal. Toca cada elemento.'
    : 'Ajusta tu EPP. Para entrar al Cuarto Frío necesitas además el traje de cuarto frío completo (4 piezas).';
  if ($id('btn-epp-enter')) $id('btn-epp-enter').textContent = entering ? 'Entrar a la bodega' : 'Listo';
  pnl.classList.remove('hidden');
  syncEPP();
}
function closeEPPPanel() {
  if (!eppBaseComplete()) { sfx.err(); showToast('Te falta: ' + eppMissing().join(', ') + '.', 'warn'); return; }
  $id('studio-epp-panel').classList.add('hidden');
  if ($id('wms-status-log')) $id('wms-status-log').textContent = '> ✅ EPP verificado. Puedes operar en la bodega.';
}
function toggleEPPItem(k) {
  if (!S3D.epp || !(k in S3D.epp)) return;
  S3D.epp[k] = !S3D.epp[k];
  S3D.eppLog.push({ k, on: S3D.epp[k], t: Date.now() });
  sfx.beep(S3D.epp[k] ? 920 : 520, 0.07, 'triangle');
  syncEPP();
}
// Bloquea moverse/escanear sin EPP (solo en simulación del aprendiz)
function requireEPP() {
  if (Session.studioMode !== 'simulation' || eppBaseComplete()) return true;
  if (!S3D._eppWarnAt || Date.now() - S3D._eppWarnAt > 2500) {
    S3D._eppWarnAt = Date.now(); sfx.err();
    showToast('🦺 No puedes operar sin EPP. Te falta: ' + eppMissing().join(', ') + '.', 'warn');
    openEPPPanel(false);
  }
  return false;
}
document.querySelectorAll('#studio-epp-panel .epp-item').forEach(el => el.addEventListener('click', () => toggleEPPItem(el.dataset.epp)));
$on('btn-epp-enter', 'click', closeEPPPanel);
$on('btn-toggle-epp', 'click', () => openEPPPanel(false));

function toggleNearestDoor() {
  let ok = false;
  S3D.doors.forEach(d => {
    if (Math.hypot(S3D.playerPos.x - d.pos.x, S3D.playerPos.z - d.pos.z) < 5.0) {
      if (d.type === 'cold_door' && !d.isOpen && !S3D.eppEquipped && Session.studioMode === 'simulation') {
        sfx.err();
        showToast('❄️ Acceso bloqueado: para el Cuarto Frío necesitas el traje completo. Te falta: ' + coldSuitMissing().join(', ') + ' (botón 🦺 EPP).', 'warn');
        if ($id('wms-status-log')) $id('wms-status-log').textContent = '> ❄️ BLOQUEADO: ponte el traje de cuarto frío completo.';
        return;
      }
      d.isOpen = !d.isOpen; ok = true; sfx.beep(680, 0.08, 'triangle');
      showToast(d.isOpen ? `🔓 ${d.label || 'Puerta'} abierta.` : `🔒 ${d.label || 'Puerta'} cerrada.`, 'info');
    }
  });
  return ok;
}
$on('btn-3d-context-action', 'click', toggleNearestDoor);

window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  S3D.keys[k] = true;
  if (S3D.city) return; // en la ciudad manda 16-ruta.js
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) S3D.playerTarget = null;
  if (!$id('view-3d').classList.contains('hidden') && k === 'c' && Session.studioMode !== 'architect' && !e.ctrlKey && !e.metaKey) {
    const order = ['third', 'first', 'aerial'];
    set3DCamMode(order[(order.indexOf(S3D.camMode) + 1) % order.length]);
  }
  if (!$id('view-3d').classList.contains('hidden') && k === 'f' && Session.studioMode === 'simulation') toggleEquipment();
  if (!$id('view-3d').classList.contains('hidden') && k === 'e' && Session.studioMode !== 'architect') {
    if (toggleNearestDoor() || Session.studioMode !== 'simulation') return;
    // E también sirve para subirse a un equipo cercano, si no estás en el punto de la tarea
    const st = typeof wmsTarget === 'function' ? wmsTarget() : (S3D.wmsSteps[S3D.wmsStepIdx] || {}).target;
    const enPunto = st && Math.hypot(st.x - S3D.playerPos.x, st.z - S3D.playerPos.z) <= 4.6;
    if (!S3D.equip && !enPunto && nearestEquipment(2.4)) { toggleEquipment(); return; }
    executeWMSStep();
  }
});
window.addEventListener('keyup', e => { S3D.keys[e.key.toLowerCase()] = false; });

const clock3D = new THREE.Clock();
let simTime = 0;

function animate3D() {
  requestAnimationFrame(animate3D);
  const dt = Math.min(clock3D.getDelta(), 0.1);
  simTime += dt;
  const v3d = $id('view-3d');
  if (!v3d || v3d.classList.contains('hidden') || !S3D.renderer || !S3D.scene || !S3D.camera) return;
  if (typeof medirRendimiento === 'function') medirRendimiento(dt);
  try {
  if (S3D.city) { if (S3D.city.active) updateCity(dt); } else {
  if (Session.studioMode === 'architect' || S3D.camMode === 'aerial') S3D.controls.update();

  if (Session.studioMode !== 'architect' && S3D.operatorMesh) {
    let ix = 0, iz = 0;
    if (S3D.keys['w'] || S3D.keys['arrowup']) iz -= 1;
    if (S3D.keys['s'] || S3D.keys['arrowdown']) iz += 1;
    if (S3D.keys['a'] || S3D.keys['arrowleft']) ix -= 1;
    if (S3D.keys['d'] || S3D.keys['arrowright']) ix += 1;
    const spd = S3D.equip ? S3D.equip.spd : S3D.inForklift ? 8.5 : 5.2;
    let dx = 0, dz = 0;
    if ((ix !== 0 || iz !== 0 || S3D.playerTarget) && !requireEPP()) { ix = 0; iz = 0; S3D.playerTarget = null; }
    if (ix !== 0 || iz !== 0) {
      const yaw = (S3D.camMode === 'third' || S3D.camMode === 'first') ? (S3D.camYaw || 0) : 0;
      const forwardX = -Math.sin(yaw), forwardZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
      const wx = rightX * ix - forwardX * iz;
      const wz = rightZ * ix - forwardZ * iz;
      const l = Math.hypot(wx, wz) || 1;
      dx = (wx / l) * spd * dt; dz = (wz / l) * spd * dt;
      S3D.playerRot = Math.atan2(dx, dz);
    } else if (S3D.playerTarget) {
      const tx = S3D.playerTarget.x - S3D.playerPos.x, tz = S3D.playerTarget.z - S3D.playerPos.z, dist = Math.hypot(tx, tz);
      if (dist > 0.3) { dx = (tx / dist) * spd * dt; dz = (tz / dist) * spd * dt; S3D.playerRot = Math.atan2(tx, tz); }
      else S3D.playerTarget = null;
    }

    const oldX = S3D.playerPos.x, oldZ = S3D.playerPos.z;
    movePlayer(dx, dz);
    const moved = Math.hypot(S3D.playerPos.x - oldX, S3D.playerPos.z - oldZ);
    if ((Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) && moved < 0.002 && Date.now() - S3D.lastCollisionAlert > 2500) {
      S3D.lastCollisionAlert = Date.now();
      S3D.playerTarget = null;
      if ($id('wms-status-log')) $id('wms-status-log').textContent = '> 🛑 Obstáculo: rodea la estantería o abre la puerta con E.';
    }

    S3D.playerPos.x = Math.max(-S3D.w / 2 - 22, Math.min(S3D.w / 2 + 22, S3D.playerPos.x));
    S3D.playerPos.z = Math.max(-S3D.d / 2 - 22, Math.min(S3D.d / 2 + 24, S3D.playerPos.z));
    updatePlayerHeight(dt);

    // Animaciones de caminata, brazos cargando caja, ruedas giratorias y baliza
    const isMoving = moved > 0.004;
    if (isMoving) S3D.walkPhase += dt * (S3D.inForklift ? 14 : 10);
    const swing = isMoving ? Math.sin(S3D.walkPhase) * 0.52 : 0;

    const legL = S3D.operatorMesh.getObjectByName('legL'), legR = S3D.operatorMesh.getObjectByName('legR');
    const armL = S3D.operatorMesh.getObjectByName('armL'), armR = S3D.operatorMesh.getObjectByName('armR');
    const cBox = S3D.operatorMesh.getObjectByName('carriedBox');
    if (legL && legR) { legL.rotation.x = swing; legR.rotation.x = -swing; }
    if (armL && armR) {
      if (S3D.carryingCargo) { armL.rotation.x = -0.85; armR.rotation.x = -0.85; }
      else { armL.rotation.x = -swing * 0.65; armR.rotation.x = swing * 0.35 - 0.3; }
    }
    if (cBox) cBox.visible = S3D.carryingCargo;

    if (S3D.inForklift) {
      const fmax = S3D.equip ? Math.min(3.6, Math.max(0.12, S3D.equip.alt)) : 2.1;
      if (S3D.keys['q']) S3D.forkHeight = Math.min(fmax, S3D.forkHeight + dt * 1.4);
      if (S3D.keys['z']) S3D.forkHeight = Math.max(0.12, S3D.forkHeight - dt * 1.4);
      const fObj = S3D.forkliftMesh.getObjectByName('forks');
      if (fObj) {
        fObj.position.y = S3D.equip && S3D.equip.alt <= 0.3 ? 0.12 : S3D.forkHeight;
        const fkCargo = fObj.getObjectByName('fkCargo');
        if (fkCargo) fkCargo.visible = S3D.carryingCargo;
      } else { const bc = S3D.forkliftMesh.getObjectByName('fkCargo'); if (bc) bc.visible = S3D.carryingCargo; }
      if (isMoving) {
        for (let wi = 0; wi < 4; wi++) {
          const whl = S3D.forkliftMesh.getObjectByName(`wheel_${wi}`);
          if (whl) whl.rotation.x += dt * 8;
        }
      }
      const bcn = S3D.forkliftMesh.getObjectByName('beacon');
      if (bcn) bcn.material.emissiveIntensity = 0.45 + Math.abs(Math.sin(simTime * 7)) * 0.75;
    }
    if (typeof updateColdRoom === 'function') updateColdRoom(dt);

    const walkBehind = S3D.equip && S3D.equip.walk;
    S3D.operatorMesh.position.copy(S3D.playerPos); S3D.operatorMesh.rotation.y = S3D.playerRot; S3D.operatorMesh.visible = !S3D.inForklift || walkBehind;
    // Equipos de operario a pie (transpaleta, apilador, carro, zorra): van delante del operario
    const off = walkBehind ? 1.05 : 0;
    S3D.forkliftMesh.position.set(S3D.playerPos.x + Math.sin(S3D.playerRot) * off, S3D.playerPos.y, S3D.playerPos.z + Math.cos(S3D.playerRot) * off);
    S3D.forkliftMesh.rotation.y = S3D.playerRot; S3D.forkliftMesh.visible = S3D.inForklift;
    if (walkBehind && S3D.equip.boxes && armL && armR) { armL.rotation.x = -1.0; armR.rotation.x = -1.0; }

    let near = false, nearClosedDoor = false;
    S3D.doors.forEach(d => {
      if (Math.hypot(S3D.playerPos.x - d.pos.x, S3D.playerPos.z - d.pos.z) < 5.0) { near = true; if (!d.isOpen) nearClosedDoor = true; }
      // El portón es un grupo completo (leaf) que parte de y = 0 cerrado y sube a y = 3.5 abierto
      if (d.type === 'gate') d.mesh.position.y += ((d.isOpen ? 3.5 : 0) - d.mesh.position.y) * 0.12;
      else if (d.type === 'door') d.mesh.rotation.y += ((d.isOpen ? Math.PI / 2 : 0) - d.mesh.rotation.y) * 0.14;
      else if (d.type === 'barrier') d.mesh.rotation.z += ((d.isOpen ? Math.PI / 2.2 : 0) - d.mesh.rotation.z) * 0.12;
      else if (d.type === 'cold_door') d.mesh.position.x += ((d.isOpen ? d.slide : 0) - d.mesh.position.x) * (1 - Math.exp(-dt * 3.5)); // puerta corrediza del cuarto frío
    });
    $id('btn-3d-context-action').classList.toggle('hidden', !near);
    $id('hud-3d-pos').textContent = `${S3D.playerPos.x.toFixed(1)}, ${S3D.playerPos.z.toFixed(1)}`;
    $id('hud-3d-level').textContent = S3D.playerPos.y > 2.0 ? `Piso 2 (${S3D.playerPos.y.toFixed(1)}m)` : `Piso 1 (${S3D.playerPos.y.toFixed(1)}m)`;

    if (Session.studioMode === 'simulation' && S3D.wmsSteps[S3D.wmsStepIdx]) {
      const st = { target: (typeof wmsTarget === 'function' && wmsTarget()) || S3D.wmsSteps[S3D.wmsStepIdx].target };
      const dist = Math.hypot(st.target.x - S3D.playerPos.x, st.target.z - S3D.playerPos.z);
      S3D.guideArrow.visible = true; S3D.guideArrow.position.copy(S3D.playerPos);
      S3D.guideArrow.rotation.y = Math.atan2(st.target.x - S3D.playerPos.x, st.target.z - S3D.playerPos.z);
      $id('wms-dist-badge').textContent = `${dist.toFixed(1)} m`;

      if (S3D.beaconRing) { const sc = 1 + Math.sin(simTime * 5) * 0.14; S3D.beaconRing.scale.set(sc, sc, 1); }
      if (S3D.targetLabelSprite) S3D.targetLabelSprite.position.y = st.target.y + 5.0 + Math.sin(simTime * 3) * 0.2;

      const ang = Math.atan2(st.target.x - S3D.playerPos.x, st.target.z - S3D.playerPos.z);
      for (let i = 0; i < S3D.pathChevrons.length; i++) {
        const ch = S3D.pathChevrons[i];
        if (dist < 2.2) { ch.visible = false; continue; }
        const t = ((i + (simTime * 1.8) % 1) / S3D.pathChevrons.length);
        ch.visible = true;
        ch.position.set(
          S3D.playerPos.x + (st.target.x - S3D.playerPos.x) * t,
          0.09 + (st.target.y - S3D.playerPos.y) * t,
          S3D.playerPos.z + (st.target.z - S3D.playerPos.z) * t
        );
        ch.rotation.set(Math.PI / 2, 0, -ang);
        ch.material.opacity = 0.25 + (1 - Math.abs(t - 0.5) * 1.6) * 0.65;
      }

      const ord = DB.orders.find(o => o.id === Session.activeOrderId);
      if (ord) {
        const left = Math.max(0, Math.floor((ord.deadlineAt - Date.now()) / 1000));
        $id('wms-sla-timer').textContent = `⏱ ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      }
      if (typeof window.updateSimGuideBanner === 'function') window.updateSimGuideBanner(dist, nearClosedDoor);
    } else {
      S3D.pathChevrons.forEach(c => { c.visible = false; });
    }

    if (S3D.camMode === 'third') {
      const yaw = S3D.camYaw || 0;
      const pitch = S3D.camPitch || 0.62;
      const dist = S3D.camDist || 12.2;
      const horiz = Math.cos(pitch) * dist;
      const desired = new THREE.Vector3(
        S3D.playerPos.x + Math.sin(yaw) * horiz,
        S3D.playerPos.y + 1.4 + Math.sin(pitch) * dist,
        S3D.playerPos.z + Math.cos(yaw) * horiz
      );
      S3D.camera.position.lerp(desired, 0.22);
      S3D.camera.lookAt(S3D.playerPos.x, S3D.playerPos.y + 1.4, S3D.playerPos.z);
    } else if (S3D.camMode === 'first') {
      const yaw = S3D.camYaw || 0;
      const pitch = S3D.camPitch || 0;
      S3D.camera.position.set(S3D.playerPos.x, S3D.playerPos.y + 1.75, S3D.playerPos.z);
      const lx = S3D.playerPos.x - Math.sin(yaw) * Math.cos(pitch) * 8;
      const ly = S3D.playerPos.y + 1.65 + Math.sin(pitch) * 8;
      const lz = S3D.playerPos.z - Math.cos(yaw) * Math.cos(pitch) * 8;
      S3D.camera.lookAt(lx, ly, lz);
    }
  }
  }
  } catch (err) {
    console.warn('3D frame guard:', err);
  }
  render3DFrame();
}

function handle3DResize() {
  if (!S3D.init) return;
  const box = $id('viewport-canvas').parentElement;
  if (!box || !box.clientWidth) return;
  S3D.camera.aspect = box.clientWidth / box.clientHeight;
  S3D.camera.updateProjectionMatrix();
  S3D.renderer.setPixelRatio(qualityPixelRatio(S3D.quality || getQuality()));
  S3D.renderer.setSize(box.clientWidth, box.clientHeight);
  if (S3D.composer) {
    S3D.composer.setPixelRatio(S3D.renderer.getPixelRatio());
    S3D.composer.setSize(box.clientWidth, box.clientHeight);
  }
}
window.addEventListener('resize', handle3DResize);

// =========================================================================
// API GLOBAL CEDI & ARRANQUE INMEDIATO
// =========================================================================
window.open3DStudio = open3DStudio;
window.CEDI = {
  switchNav,
  closeModals,
  close3DGuide: () => { if ($id('modal-3d-guide')) $id('modal-3d-guide').classList.add('hidden'); },
  exportInventoryCSV: ownerId => exportWarehouseInventoryCSV(ownerId),
  copyCode: copyTextFallback,
  evaluateSLA: evaluateOverdueOrders,
  loadOrderHistory: async more => {
    await loadOrderHistory(more === true);
    if (Session.currentUser?.role === 'instructor') { if (Session.instNav !== 'orders') switchNav('orders'); else renderOrders(); }
    else renderApprenticePortal();
  },
  viewFichaStudents: fichaId => { switchNav('apprentices'); $id('filter-apr-ficha').value = fichaId; renderApprentices(); },
  inspectWarehouse: studentId => open3DStudio('inspection', studentId, null),
  openZonesModal: fichaId => openZonesModal(fichaId),
  openAuditModal: () => openAuditModal(),
  renewInviteCode: fichaId => renewInviteCode(fichaId),
  startOrderSim: orderId => { const o = DB.orders.find(x => x.id === orderId); if (o) open3DStudio('simulation', o.studentId, orderId); },
  openOrderModal: () => { populateOrderTargets(); updatePartnerLabel(); renderOrderLinesBuilder(); $id('modal-order').classList.remove('hidden'); },
  openOrderForStudent: studentId => { $id('ord-scope').value = 'student'; populateOrderTargets(); $id('ord-target-id').value = studentId; updatePartnerLabel(); renderOrderLinesBuilder(); $id('modal-order').classList.remove('hidden'); },
  openStudentPassModal: studentId => {
    const st = DB.users.find(u => u.id === studentId); if (!st) return;
    $id('edit-st-id').value = st.id;
    $id('edit-st-info').textContent = `${st.name} • Documento: ${st.doc}`;
    $id('modal-student-pass').classList.remove('hidden');
  },
  openMasterInstModal: instId => {
    const inst = instId ? DB.users.find(u => u.id === instId) : null;
    $id('m-inst-id').value = inst ? inst.id : '';
    $id('m-inst-name').value = inst ? inst.name : '';
    $id('m-inst-spec').value = inst ? inst.spec : 'INTEGRACIÓN DE OPERACIONES LOGÍSTICAS';
    $id('m-inst-email').value = inst ? inst.email : '';
    $id('m-inst-email').readOnly = !!inst; // el correo es la identidad en Firebase Authentication
    $id('m-inst-approved').checked = inst ? !!inst.approved || isCreatorEmail(inst.email) : true;
    $id('btn-m-inst-reset').classList.toggle('hidden', !inst);
    $id('modal-master-inst').classList.remove('hidden');
  },
  setAttendance: async (fichaId, studentId, status) => {
    const f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
    const d = todayISO();
    if (!f.attendance) f.attendance = {};
    if (!f.attendance[d]) f.attendance[d] = {};
    f.attendance[d][studentId] = { status, obs: f.attendance[d][studentId]?.obs || '' };
    await saveDocCloud('lms_fichas', f.id, f);
    if (Session.currentUser?.role === 'apprentice') renderApprenticePortal();
  },
  setAttendanceObs: async (fichaId, studentId, obs) => {
    const f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
    const d = todayISO();
    if (!f.attendance) f.attendance = {};
    if (!f.attendance[d]) f.attendance[d] = {};
    f.attendance[d][studentId] = { status: f.attendance[d][studentId]?.status || 'presente', obs };
    await saveDocCloud('lms_fichas', f.id, f);
  },
  extendOrder: async orderId => {
    const o = DB.orders.find(x => x.id === orderId); if (!o) return;
    dropFromHistory(o.id); o.status = 'pendiente'; delete o.grade; o.deadlineAt = Date.now() + 120 * 60000; o.feedback = 'Prórroga +2h.';
    await saveDocCloud('lms_orders', o.id, o);
    renderOrders(); showToast('Prórroga +2h concedida.', 'success');
  },
  removeCatalogItem: async (ownerId, idx) => {
    const wh = ensureWarehouse(ownerId);
    const delSku = wh.catalog[idx] && wh.catalog[idx].sku;
    wh.catalog.splice(idx, 1);
    const purge = it => { if (it.cargo && Array.isArray(it.cargo.lines)) it.cargo.lines = it.cargo.lines.filter(l => l.sku !== delSku); else if (it.cargo && it.cargo.sku === delSku) it.cargo = { lines: [] }; };
    if (delSku) {
      (wh.items || []).forEach(purge);
      // También en la copia abierta en el editor 3D, para que "Guardar" no reviva el SKU borrado
      if (Session.activeWarehouseOwnerId === ownerId) S3D.items.forEach(purge);
    }
    await saveDocCloud('lms_warehouses', wh.id, wh);
    renderCatalogModalTable(wh);
    if (!$id('view-3d').classList.contains('hidden')) {
      updateCargoPanel();
      if (typeof window.updateArchitectGuide === 'function') window.updateArchitectGuide();
    }
  }
};

// Delegación de clics: reemplaza los onclick="..." en línea (permite una CSP estricta sin 'unsafe-inline')
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = window.CEDI[el.dataset.act];
  if (typeof fn !== 'function') return;
  const args = [];
  for (let i = 1; el.dataset['a' + i] !== undefined; i++) {
    const v = el.dataset['a' + i];
    args.push(v === 'true' ? true : v === 'false' ? false : v);
  }
  fn(...args);
});

setInterval(() => {
  if (Session.currentUser?.role === 'apprentice' && !$id('view-apprentice').classList.contains('hidden')) updateLiveSLATimers();
}, 1000);
// La conexión con la nube arranca en js/three-loader.js cuando YA cargaron todos los módulos
// (si arrancara aquí, una sesión abierta podría entrar antes de que existan los últimos módulos).
