// Bodega de ejemplo para las pruebas de punta a punta. En la app, la bodega de cada aprendiz nace en blanco
// (él decide tamaño, color y lugar de todo); las pruebas parten de un CEDI ya diseñado, como lo dejaría un aprendiz.
const bodegaEjemplo = (id, extra = {}) => Object.assign({
  id, ownerId: id, w: 44, d: 32, pallets: 61, teacherObs: '',
  unlockedZones: { cold_room: false, handling_room: false, senalizacion: false },
  company: { name: 'TecnoLogix Andina S.A.S.', sector: 'Electrónica', logoDataUrl: '', mission: 'Distribuir tecnología con trazabilidad digital.', vision: 'Liderar la logística tecnológica en Colombia.' },
  catalog: [{ sku: 'TEC-101', name: 'Portátiles Empresariales', category: 'Tech', color: '#2563eb' }, { sku: 'TEC-204', name: 'Servidores Rack 2U', category: 'Tech', color: '#334155' }],
  items: [
      { id: 'z1', category: 'zone', typeId: 'zone_recepcion', role: 'recepcion', label: 'Recepción IN', color: '#eab308', x: -14, z: -10, w: 9, d: 7, rotation: 0 },
      { id: 'z2', category: 'zone', typeId: 'zone_qc', role: 'qc', label: 'Control Calidad', color: '#f97316', x: -14, z: -2, w: 7, d: 5, rotation: 0 },
      { id: 'z3', category: 'zone', typeId: 'zone_almacen', role: 'almacen', label: 'Almacenamiento', color: '#3b82f6', x: 5, z: -8, w: 16, d: 11, rotation: 0 },
      { id: 'z4', category: 'zone', typeId: 'zone_picking', role: 'picking', label: 'Picking ABC', color: '#06b6d4', x: 5, z: 4, w: 14, d: 7, rotation: 0 },
      { id: 'z5', category: 'zone', typeId: 'zone_packing', role: 'packing', label: 'Packing y Guías', color: '#10b981', x: -6, z: 10, w: 8, d: 6, rotation: 0 },
      { id: 'z6', category: 'zone', typeId: 'zone_despacho', role: 'despacho', label: 'Despacho OUT', color: '#22c55e', x: -15, z: 10, w: 8, d: 6, rotation: 0 },
      { id: 'a7', category: 'asset', typeId: 'asset_dock_in', role: 'dock_in', label: 'Muelle Entrada #1', x: -15, z: -16, w: 4, d: 4, pallets: 0, rotation: 0 },
      { id: 'a8', category: 'asset', typeId: 'asset_dock_out', role: 'dock_out', label: 'Muelle Salida #2', x: -15, z: 16, w: 4, d: 4, pallets: 0, rotation: 180 },
      { id: 'a9', category: 'asset', typeId: 'asset_gate_motor', role: 'gate', label: 'Portón Vehicular', x: 0, z: 16, w: 5, d: 1, pallets: 0, rotation: 0 },
      { id: 'a10', category: 'asset', typeId: 'asset_door_ped', role: 'door', label: 'Puerta Peatonal', x: 11, z: 16, w: 2, d: 1, pallets: 0, rotation: 0 },
      { id: 'a11', category: 'asset', typeId: 'asset_rack_heavy', role: 'rack', label: 'Rack A1', x: 1, z: -11, w: 7, d: 2, pallets: 24, rotation: 0, cargo: { sku: 'TEC-101', qty: 8 } },
      { id: 'a12', category: 'asset', typeId: 'asset_rack_heavy', role: 'rack', label: 'Rack A2', x: 11, z: -11, w: 7, d: 2, pallets: 24, rotation: 0, cargo: { sku: '', qty: 0 } },
      { id: 'a13', category: 'asset', typeId: 'asset_rack_picking', role: 'picking_rack', label: 'Flow Rack P1', x: 4, z: 4, w: 6, d: 2, pallets: 12, rotation: 0, cargo: { sku: 'TEC-204', qty: 6 } },
      { id: 'a14', category: 'asset', typeId: 'asset_pallet', role: 'pallet', label: 'Estiba Vacía #1', x: -13, z: -10, w: 1.4, d: 1.2, pallets: 1, rotation: 0, cargo: { sku: '', qty: 0 } },
      { id: 'a15', category: 'asset', typeId: 'asset_qc_table', role: 'qc_table', label: 'Mesa QC-01', x: -14, z: -2, w: 3, d: 2, pallets: 0, rotation: 0 },
      { id: 'a16', category: 'asset', typeId: 'asset_packing_station', role: 'packing_table', label: 'Mesa Packing #1', x: -6, z: 10, w: 3, d: 2, pallets: 0, rotation: 0 },
      { id: 'a17', category: 'asset', typeId: 'asset_mezzanine', role: 'mezzanine', label: 'Mezanine 2do Nivel', x: -5, z: 2, w: 6, d: 5, pallets: 0, rotation: 0 }

  ]
}, extra);
module.exports = { bodegaEjemplo };
