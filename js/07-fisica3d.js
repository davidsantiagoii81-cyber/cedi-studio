'use strict';
// =========================================================================
// FÍSICA 3D — colisiones, mezanine y escalera (funciona con cualquier rotación)
// Convención Three.js: grupo con rotation.y = θ  →  mundo = R(θ) · local
//   x' = x·cosθ + z·sinθ     z' = −x·sinθ + z·cosθ
// =========================================================================
const PHYS = { STEP_UP: 0.6, STAIR_W: 1.8, STEP_D: 0.45, STEP_H: 0.34, STEPS: 10, DECK_Y: 3.4, WALK_R: 0.42, FORK_R: 0.75 };

const physRad = o => ((Number(o.rot !== undefined ? o.rot : o.rotation) || 0) * Math.PI) / 180;
function worldToLocal(o, x, z) {
  const t = physRad(o), c = Math.cos(t), s = Math.sin(t), dx = x - o.x, dz = z - o.z;
  return { lx: dx * c - dz * s, lz: dx * s + dz * c };
}
function localToWorld(o, lx, lz) {
  const t = physRad(o), c = Math.cos(t), s = Math.sin(t);
  return { x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c };
}

function addBoxCollider(x, z, w, d, rot) { S3D.colliders.push({ x, z, w, d, rot: Number(rot) || 0 }); }
function addItemCollider(item) { addBoxCollider(item.x, item.z, item.w, item.d, item.rotation); }

// Zona de la escalera en coordenadas LOCALES del mezanine (escalera pegada al lado −x)
function stairZone(m) {
  const zFirst = m.d / 2 - 0.5;                       // centro del 1er peldaño (parte baja)
  const zLast = zFirst - (PHYS.STEPS - 1) * PHYS.STEP_D; // centro del último peldaño (arriba)
  return { x0: -m.w / 2 - PHYS.STAIR_W, x1: -m.w / 2, z0: zLast - PHYS.STEP_D / 2, z1: zFirst + PHYS.STEP_D / 2, zFirst };
}

// Columnas, barandas laterales y tope de la escalera (bloquean solo a nivel de suelo)
function addMezzanineColliders(item) {
  const m = { x: item.x, z: item.z, w: item.w, d: item.d, rot: item.rotation };
  const put = (lx, lz, w, d) => { const p = localToWorld(m, lx, lz); addBoxCollider(p.x, p.z, w, d, m.rot); };
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => put(sx * (m.w / 2 - 0.2), sz * (m.d / 2 - 0.2), 0.34, 0.34));
  const z = stairZone(m), zMid = (z.z0 + z.z1) / 2, zLen = z.z1 - z.z0;
  put(z.x0 - 0.05, zMid, 0.1, zLen);                   // baranda exterior
  put(z.x1 + 0.0, zMid, 0.1, zLen);                    // baranda interior (junto al mezanine)
  put((z.x0 + z.x1) / 2, z.z0 - 0.05, PHYS.STAIR_W, 0.1); // tope superior (evita entrar por debajo)
}

function circleHitsBox(c, x, z, r) {
  const { lx, lz } = worldToLocal(c, x, z);
  const cx = Math.max(-c.w / 2, Math.min(c.w / 2, lx)), cz = Math.max(-c.d / 2, Math.min(c.d / 2, lz));
  const dx = lx - cx, dz = lz - cz;
  return dx * dx + dz * dz < r * r;
}
function hitsAnyCollider(x, z, r) {
  for (const c of S3D.colliders) if (circleHitsBox(c, x, z, r)) return true;
  return false;
}

// Altura de la superficie que hay en (x, z) alcanzable desde la altura py: piso, peldaño o plataforma del mezanine
function supportHeight(x, z, py) {
  const reach = py + PHYS.STEP_UP;
  let h = 0;
  S3D.mezzanines.forEach(m => {
    const { lx, lz } = worldToLocal(m, x, z);
    if (Math.abs(lx) <= m.w / 2 && Math.abs(lz) <= m.d / 2 && PHYS.DECK_Y <= reach) h = Math.max(h, PHYS.DECK_Y);
    const sz = stairZone(m);
    if (lx >= sz.x0 && lx <= sz.x1 && lz >= sz.z0 && lz <= sz.z1) {
      const y = Math.max(0, Math.min(PHYS.DECK_Y, PHYS.STEP_H * ((sz.zFirst - lz) / PHYS.STEP_D + 1)));
      if (y <= reach) h = Math.max(h, y);
    }
  });
  return h;
}

function collidesWithObstacles(nx, nz, py) {
  const r = S3D.inForklift ? PHYS.FORK_R : PHYS.WALK_R;
  // En altura (escalera o mezanine) no se puede caminar al vacío: arriba de la escalera hay que girar hacia la
  // plataforma. Antes, seguir derecho hacía caer al operario sobre las barandas del piso y quedaba trabado.
  if (py > PHYS.STEP_UP && py - supportHeight(nx, nz, py) > PHYS.STEP_UP) return true;
  if (py <= 1.8 && hitsAnyCollider(nx, nz, r)) return true; // estanterías, estibas, mesas, columnas
  if (typeof coldRoomBlocks === 'function' && coldRoomBlocks(nx, nz)) return true; // traje de cuarto frío obligatorio
  // Muros perimetrales: solo se cruza por un vano cuya puerta/portón esté abierto
  const hw = S3D.w / 2, hd = S3D.d / 2;
  const cross = (oldC, newC, wallC, side, along) => {
    if ((oldC < wallC - 0.3 && newC >= wallC - 0.3) || (oldC > wallC + 0.3 && newC <= wallC + 0.3)) {
      const op = S3D.wallOpenings.find(o => o.side === side && along >= o.min && along <= o.max);
      if (!op) return true;
      const dCtrl = S3D.doors.find(d => d.itemId === op.itemId);
      return !(dCtrl && dCtrl.isOpen);
    }
    return false;
  };
  if (cross(S3D.playerPos.z, nz, -hd, 'N', nx)) return true;
  if (cross(S3D.playerPos.z, nz, hd, 'S', nx)) return true;
  if (cross(S3D.playerPos.x, nx, -hw, 'W', nz)) return true;
  if (cross(S3D.playerPos.x, nx, hw, 'E', nz)) return true;
  return false;
}

// Mueve en micro-pasos (sin "túnel") y desliza por ejes contra los obstáculos
function movePlayer(dx, dz) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)), sx = dx / n, sz = dz / n, P = S3D.playerPos;
  const r = S3D.inForklift ? PHYS.FORK_R : PHYS.WALK_R;
  // Si el operario ya quedó metido dentro de un obstáculo (p. ej. después de una caída), puede salir caminando
  const atrapado = (x, z) => P.y <= 1.8 && hitsAnyCollider(x, z, r);
  const libre = (x, z) => !collidesWithObstacles(x, z, P.y) || (atrapado(P.x, P.z) && !collidesWithObstaclesSinPiezas(x, z, P.y));
  for (let i = 0; i < n; i++) {
    if (sx && libre(P.x + sx, P.z)) P.x += sx;
    if (sz && libre(P.x, P.z + sz)) P.z += sz;
  }
}
// Igual que collidesWithObstacles pero sin estanterías/columnas (muros, puertas y cuarto frío siguen bloqueando)
function collidesWithObstaclesSinPiezas(nx, nz, py) {
  const cs = S3D.colliders; S3D.colliders = [];
  try { return collidesWithObstacles(nx, nz, py); } finally { S3D.colliders = cs; }
}

// Altura: solo se sube a una superficie si está a ≤ STEP_UP sobre los pies (escalera → mezanine)
function updatePlayerHeight(dt) {
  const P = S3D.playerPos, target = supportHeight(P.x, P.z, P.y);
  P.y += (target - P.y) * (1 - Math.exp(-(dt || 0.016) * 15));
  if (Math.abs(target - P.y) < 0.01) P.y = target;
}

// Punto de aparición libre (si el layout dejó un objeto encima del spawn)
function findFreeSpawn(x, z) {
  const hw = S3D.w / 2 - 1, hd = S3D.d / 2 - 1;
  for (let rad = 0; rad <= 30; rad += 0.5) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
      if (Math.abs(px) < hw && Math.abs(pz) < hd && !hitsAnyCollider(px, pz, PHYS.FORK_R + 0.2)) return { x: px, z: pz };
    }
  }
  return { x, z };
}
