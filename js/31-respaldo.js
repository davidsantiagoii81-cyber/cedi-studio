'use strict';
// =========================================================================
// COPIA DE SEGURIDAD DEL INSTRUCTOR
// Descarga un archivo .json con TODO lo de sus fichas: colegios, fichas, aprendices, bodegas
// (también las de grupo), avance en guías, órdenes (pendientes e historial) e interventoría.
// Se lee directo del servidor (no de la memoria) para que salga completo.
// Las contraseñas no existen en la base de datos, así que no viajan en el respaldo.
// La copia AUTOMÁTICA diaria se configura en Firebase (ver README → «Copias de seguridad»).
// =========================================================================
const RESPALDO_COLS = ['lms_schools', 'lms_fichas', 'lms_users', 'lms_warehouses', 'lms_progress', 'lms_orders', 'lms_hallazgos'];
const RESPALDO_AVISO_DIAS = 30;
const respaldoKey = () => 'cedi_respaldo_' + (Session.currentUser ? Session.currentUser.id : '');

async function leerColeccionCompleta(col, filtros) {
  const out = []; let ultimo = null;
  for (let pag = 0; pag < 50; pag++) { // hasta 25.000 documentos por colección
    const q = FB.query(colRef(col), ...filtros, FB.limit(500), ...(ultimo ? [FB.startAfter(ultimo)] : []));
    const snap = await FB.getDocs(q);
    snap.forEach(d => out.push({ ...d.data(), id: d.data().id || d.id }));
    if (snap.size < 500) break;
    ultimo = snap.docs[snap.docs.length - 1];
  }
  return out;
}
// Fechas del servidor (Timestamp) → texto ISO legible
const aJSON = v => JSON.parse(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && typeof x.toMillis === 'function') ? new Date(x.toMillis()).toISOString() : x));

async function descargarRespaldo() {
  const me = Session.currentUser;
  if (!me || me.role !== 'instructor') return;
  const btn = $id('btn-respaldo'); if (btn) { btn.disabled = true; btn.textContent = '⏳ Preparando respaldo…'; }
  try {
    const todo = isSuperAdmin();
    const datos = {};
    for (const col of RESPALDO_COLS) {
      const filtros = todo ? [] : [FB.where('instructorId', '==', me.id)];
      datos[col] = await leerColeccionCompleta(col, filtros);
    }
    if (!todo) datos.lms_users = datos.lms_users.filter(u => u.role === 'apprentice').concat([me]);
    const total = Object.values(datos).reduce((a, l) => a + l.length, 0);
    const archivo = {
      app: 'CEDI Studio', formato: 1, generado: new Date().toISOString(),
      ambiente: typeof AMBIENTE !== 'undefined' ? AMBIENTE.id : 'real',
      instructor: { id: me.id, nombre: me.name, alcance: todo ? 'todas las cuentas (creador)' : 'sus fichas' },
      conteo: Object.fromEntries(Object.entries(datos).map(([k, l]) => [k, l.length])),
      datos: aJSON(datos)
    };
    const blob = new Blob([JSON.stringify(archivo, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `respaldo-cedi-${String(me.name || 'instructor').replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30)}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    try { localStorage.setItem(respaldoKey(), String(Date.now())); } catch (e) {}
    pintarEstadoRespaldo();
    showToast(`Respaldo descargado: ${total} registros. Guárdalo en un lugar seguro (contiene datos personales).`, 'success');
    return archivo;
  } catch (e) {
    console.warn('respaldo', e);
    showToast(e.code === 'deadline-exceeded' ? 'La conexión está lenta: no se completó el respaldo. Inténtalo de nuevo.' : 'No se pudo generar el respaldo (' + (e.code || 'error') + ').', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Descargar respaldo'; }
  }
}

// Recordatorio suave en el panel si hace más de 30 días que no descarga uno
function pintarEstadoRespaldo() {
  const el = $id('respaldo-estado'); if (!el) return;
  let t = 0; try { t = +localStorage.getItem(respaldoKey()) || 0; } catch (e) {}
  const dias = t ? Math.floor((Date.now() - t) / 864e5) : null;
  el.textContent = t ? `Último respaldo desde este equipo: hace ${dias === 0 ? 'menos de un día' : dias + ' día(s)'}` : 'Aún no has descargado un respaldo desde este equipo.';
  el.className = 'text-[10px] ' + (!t || dias > RESPALDO_AVISO_DIAS ? 'text-amber-700 font-bold' : 'text-slate-500');
}
window.CEDI.descargarRespaldo = descargarRespaldo;
