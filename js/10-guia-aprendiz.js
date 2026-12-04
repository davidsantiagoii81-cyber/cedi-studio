'use strict';
// =========================================================================
// MÓDULO 10: GUÍA INTERACTIVA Y ASISTENTE PEDAGÓGICO 3D PARA EL APRENDIZ
// =========================================================================
const GuideState = { archCollapsed: false, savedOnce: false };

function open3DGuideModal(defaultTab) {
  const modal = $id('modal-3d-guide');
  if (!modal) return;
  modal.classList.remove('hidden');
  switchGuideTab(defaultTab || (Session.studioMode === 'architect' ? 'arch' : 'sim'));
}

function switchGuideTab(tab) {
  ['arch', 'sim', 'ctrl'].forEach(t => {
    const el = $id(`guide-tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== tab);
  });
  document.querySelectorAll('.guide-tab-btn').forEach(btn => {
    const active = btn.dataset.guideTab === tab;
    btn.className = active
      ? 'guide-tab-btn py-2 rounded-lg bg-[#39a900] text-white'
      : 'guide-tab-btn py-2 rounded-lg text-slate-600 hover:bg-slate-200';
  });
}

$on('btn-open-3d-guide', 'click', () => open3DGuideModal(Session.studioMode === 'architect' ? 'arch' : 'sim'));
document.querySelectorAll('.guide-tab-btn').forEach(b => b.addEventListener('click', () => switchGuideTab(b.dataset.guideTab)));

$on('btn-toggle-arch-guide', 'click', () => {
  GuideState.archCollapsed = !GuideState.archCollapsed;
  const body = $id('guide-arch-body');
  if (body) body.classList.toggle('hidden', GuideState.archCollapsed);
  $id('btn-toggle-arch-guide').textContent = GuideState.archCollapsed ? 'Mostrar' : 'Ocultar';
});

window.updateArchitectGuide = function () {
  if (Session.studioMode !== 'architect' || !Session.activeWarehouseOwnerId) return;
  const wh = ensureWarehouse(Session.activeWarehouseOwnerId);
  const zones = S3D.items.filter(i => i.category === 'zone');
  const assets = S3D.items.filter(i => i.category === 'asset');

  const hasCompany = !!(wh.company && wh.company.name && wh.catalog && wh.catalog.length > 0);
  const hasCoreZones = ['recepcion', 'packing', 'despacho'].every(r => zones.some(z => z.role === r));
  const hasInfra = assets.some(a => a.role === 'rack') && assets.some(a => a.role === 'pallet' || a.role === 'mezzanine');
  const hasLoadedCargo = assets.some(a => typeof cargoTotal === 'function' ? cargoTotal(a) > 0 : false);

  const steps = [
    { done: hasCompany, label: '1. Configura tu Empresa y Catálogo', action: 'Abrir', fn: () => openCompanyModal(Session.activeWarehouseOwnerId, false) },
    { done: hasCoreZones, label: '2. Ubica Zonas (Recep, Packing, Desp)', action: 'Zonas', fn: () => $id('studio-tab-zones').click() },
    { done: hasInfra, label: '3. Instala Racks, Estibas y Mezanine', action: 'Activos', fn: () => $id('studio-tab-assets').click() },
    { done: hasLoadedCargo, label: '4. Carga SKUs en una Estiba o Rack', action: 'Cómo', fn: () => showToast('Haz clic sobre cualquier Estiba o Rack en el 3D para cargar productos en el panel derecho.', 'info') },
    { done: GuideState.savedOnce, label: '5. Guarda tu diseño en la nube', action: 'Guardar', fn: () => $id('btn-3d-save-cloud').click() }
  ];

  const pct = Math.round((steps.filter(s => s.done).length / steps.length) * 100);
  if ($id('guide-arch-progress-fill')) $id('guide-arch-progress-fill').style.width = `${pct}%`;

  const container = $id('guide-arch-steps');
  if (!container) return;
  container.innerHTML = '';
  steps.forEach(st => {
    const row = document.createElement('div');
    row.className = `flex items-center justify-between gap-2 p-1.5 rounded-lg border ${st.done ? 'bg-emerald-950/50 border-emerald-500/30 text-emerald-200' : 'bg-slate-900/80 border-slate-700 text-slate-200'}`;
    row.innerHTML = `<span class="truncate">${st.done ? '✅' : '○'} ${esc(st.label)}</span>`;
    if (!st.done) {
      const btn = document.createElement('button');
      btn.className = 'px-2 py-0.5 rounded bg-[#39a900] hover:bg-[#44c700] text-white text-[10px] font-bold shrink-0';
      btn.textContent = st.action;
      btn.addEventListener('click', st.fn);
      row.appendChild(btn);
    }
    container.appendChild(row);
  });

  window.updateArchitectActionBar();
};

window.markArchitectSaved = function () {
  GuideState.savedOnce = true;
  window.updateArchitectGuide();
};

window.updateArchitectActionBar = function () {
  if (Session.studioMode !== 'architect') return;
  const iconEl = $id('guide-arch-action-icon'), textEl = $id('guide-arch-action-text');
  if (!iconEl || !textEl) return;

  if (S3D.activeTool) {
    iconEl.textContent = S3D.activeTool.icon || '📐';
    textEl.innerHTML = `<strong>Colocando ${esc(S3D.activeTool.name)}:</strong> ${esc(S3D.activeTool.hint || 'Clic en el piso.')} · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">R</kbd> Girar · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">Shift+clic</kbd> Varios · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">Esc</kbd> Soltar`;
    return;
  }

  const sel = S3D.items.find(x => x.id === S3D.selectedId);
  if (sel) {
    const cat = ASSETS_3D.find(a => a.id === sel.typeId);
    iconEl.textContent = cat?.storage ? '📦' : '✏️';
    textEl.innerHTML = cat?.storage
      ? `<strong>${esc(sel.label)}:</strong> Arrastra para mover · Usa el panel derecho <em>Mercancía</em> para agregar SKUs · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">R</kbd> Girar · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">Ctrl+Z</kbd> Deshacer`
      : `<strong>${esc(sel.label)}:</strong> Arrastra para mover · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">R</kbd> Girar · <kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">Ctrl+D</kbd> Duplicar · <kbd class="px-1 bg-slate-800 rounded font-mono text-red-300">Supr</kbd> Borrar`;
    return;
  }

  iconEl.textContent = '👆';
  textEl.innerHTML = 'Elige una <strong>Zona</strong> o <strong>Activo 3D</strong> a la izquierda para construir, o haz clic en una <strong>Estiba/Rack</strong> para cargarle tus SKUs (<kbd class="px-1 bg-slate-800 rounded font-mono text-amber-300">Ctrl+Z</kbd> deshace).';
};

window.updateSimGuideBanner = function (dist, nearClosedDoor) {
  if (Session.studioMode !== 'simulation') return;
  const step = S3D.wmsSteps[S3D.wmsStepIdx];
  const ord = DB.orders.find(o => o.id === Session.activeOrderId);
  if (!step || !ord) return;

  const dy = Math.abs(S3D.playerPos.y - step.target.y);
  const inRange = dist <= 4.6 && dy <= 1.6;

  if ($id('guide-mission-step-pill')) $id('guide-mission-step-pill').textContent = `PASO ${S3D.wmsStepIdx + 1}/${S3D.wmsSteps.length}`;
  if ($id('guide-mission-title')) $id('guide-mission-title').textContent = step.title;
  if ($id('guide-mission-dist')) $id('guide-mission-dist').textContent = inRange ? '¡LISTO!' : `${dist.toFixed(1)} m`;

  const instrEl = $id('guide-mission-instruction'), tipEl = $id('guide-mission-smart-tip'), execBtn = $id('btn-wms-execute');
  if (inRange) {
    instrEl.textContent = (step.isQC && ord.hasDamage && !S3D.wmsDamageReported)
      ? '⚠️ ¡Detecta la avería! Pulsa primero "Reportar Avería QC" y luego escanea con E.'
      : '✅ ¡Estás en la estación! Pulsa la tecla E o haz clic en "Escanear / Ejecutar Paso".';
    if (execBtn) execBtn.classList.add('ready-scan-pulse');
  } else {
    instrEl.textContent = `Sigue la ruta verde luminosa en el piso hasta [${step.target.label}] con WASD o clic en el piso.`;
    if (execBtn) execBtn.classList.remove('ready-scan-pulse');
  }

  let smartMsg = '';
  if (nearClosedDoor && !S3D.eppEquipped && S3D.doors.some(d => d.type === 'cold_door' && !d.isOpen && Math.hypot(S3D.playerPos.x - d.pos.x, S3D.playerPos.z - d.pos.z) < 5.0)) {
    smartMsg = '❄️ Cuarto Frío: si quitaste tu EPP, pulsa "EPP: Puesto / Ponerse EPP" arriba y luego E para abrir.';
  } else if (nearClosedDoor) {
    smartMsg = '🚪 Puerta o portón cerrado cerca: pulsa E (o el botón amarillo) para abrirlo antes de cruzar.';
  }
  else if (step.isMezzanine && S3D.playerPos.y < 2.2) smartMsg = '🪜 Objetivo en 2do Nivel (3.4 m): acércate a la escalera lateral izquierda del Mezanine y sube caminando.';
  else if (step.isExterior && S3D.playerPos.z < S3D.d / 2) smartMsg = '🚧 Debes salir al patio exterior: abre el Portón Vehicular o Puerta Peatonal (tecla E) y ve a la caseta.';
  else if (S3D.carryingCargo) smartMsg = '📦 Estás transportando mercancía: rodea las estanterías hasta llegar al objetivo iluminado.';

  if (tipEl) { tipEl.textContent = smartMsg; tipEl.classList.toggle('hidden', !smartMsg); }
};
