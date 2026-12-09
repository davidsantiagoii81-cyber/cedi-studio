'use strict';
// =========================================================================
// SEGUIMIENTO DEL INSTRUCTOR
//  · Último ingreso de cada persona (se registra una vez cada 12 h, con la hora del servidor)
//  · «Necesitan atención»: aprendices sin entrar, atrasados en guías, con hallazgos abiertos
//    u órdenes vencidas, en el inicio del panel del instructor
//  · Exportar el seguimiento de una ficha a Excel (.xlsx), sin librerías externas
// =========================================================================

// ---------------------------------------------------------------- último ingreso
async function registrarIngreso(u) {
  try {
    if (!u || !cloudReady || !fbUser || !db) return;
    const t = u.ultimoIngreso && u.ultimoIngreso.toMillis ? u.ultimoIngreso.toMillis() : 0;
    if (Date.now() - t < 12 * 3600e3) return; // como mucho una escritura cada 12 horas
    await FB.updateDoc(docRef('lms_users', u.id), { ultimoIngreso: FB.serverTimestamp() });
  } catch (e) { /* no es crítico: nunca bloquea el ingreso */ }
}
const msDe = t => !t ? 0 : t.toMillis ? t.toMillis() : (typeof t === 'number' ? t : 0);
const diasDesde = t => Math.floor((Date.now() - t) / 864e5);

// ---------------------------------------------------------------- necesitan atención
const DIAS_SIN_ENTRAR = 7;
function motivosAtencion(st) {
  const m = [];
  const ultimo = msDe(st.ultimoIngreso);
  if (!ultimo) m.push({ icon: '🚪', txt: 'Aún no registra ingresos', peso: 2 });
  else if (diasDesde(ultimo) >= DIAS_SIN_ENTRAR) m.push({ icon: '🚪', txt: `${diasDesde(ultimo)} días sin entrar`, peso: 3 });
  const fc = DB.fichas.find(f => f.id === st.fichaId);
  const r = typeof resumenGuias === 'function' ? resumenGuias(st.id, fc) : { hechas: 0, habilitadas: 0 };
  const faltan = r.habilitadas - r.hechas;
  if (r.habilitadas && faltan >= 2) m.push({ icon: '📚', txt: `${faltan} de ${r.habilitadas} guías sin terminar`, peso: 2 });
  const whId = bodegaIdDe(st);
  const abiertos = (DB.hallazgos || []).filter(h => h.whId === whId && h.estado === 'abierto').length;
  if (abiertos) m.push({ icon: '🔎', txt: `${abiertos} hallazgo${abiertos > 1 ? 's' : ''} sin corregir`, peso: 2 });
  const vencidas = DB.orders.filter(o => o.studentId === st.id && o.status === 'pendiente' && o.deadlineAt && o.deadlineAt < Date.now()).length;
  if (vencidas) m.push({ icon: '⏰', txt: `${vencidas} orden${vencidas > 1 ? 'es' : ''} con el plazo vencido`, peso: 3 });
  return m;
}

function renderAtencion() {
  const box = $id('dash-atencion'); if (!box) return;
  const students = getVisibleStudents();
  if (!students.length) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const lista = students.map(st => ({ st, m: motivosAtencion(st) })).filter(x => x.m.length)
    .sort((a, b) => b.m.reduce((s, x) => s + x.peso, 0) - a.m.reduce((s, x) => s + x.peso, 0) || String(a.st.name).localeCompare(String(b.st.name)));
  const MAX = 8;
  const fichaDe = st => { const f = DB.fichas.find(x => x.id === st.fichaId); return f ? f.code : ''; };
  $id('dash-atencion-cuenta').textContent = lista.length ? `${lista.length} de ${students.length}` : '';
  $id('dash-atencion-lista').innerHTML = !lista.length
    ? '<div class="p-5 text-center text-xs text-emerald-700 font-bold">✅ Todos tus aprendices están al día.</div>'
    : lista.slice(0, MAX).map(({ st, m }) => `
      <div class="px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2" data-atencion="${esc(st.id)}">
        <div class="min-w-0">
          <div class="font-bold text-sm text-slate-900 truncate">${esc(st.name)} <span class="text-[10px] font-mono text-slate-400">Ficha ${esc(fichaDe(st))}${grupoDe(st) ? ' · G' + st.grupo : ''}</span></div>
          <div class="flex flex-wrap gap-1 mt-1">${m.map(x => `<span class="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">${x.icon} ${esc(x.txt)}</span>`).join('')}</div>
        </div>
        <button data-act="abrirReporteAprendiz" data-a1="${esc(st.id)}" class="shrink-0 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold">📄 Ver reporte</button>
      </div>`).join('') + (lista.length > MAX ? `<div class="px-5 py-2 text-[11px] text-slate-500">Y ${lista.length - MAX} más. Exporta la ficha a Excel para verlos todos.</div>` : '');
}

// ---------------------------------------------------------------- Excel (.xlsx)
// Un .xlsx es un ZIP con archivos XML. Se arma sin comprimir (método «store»), que Excel,
// LibreOffice y Google Sheets abren sin problema.
const CRC_TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_TABLA[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipSinComprimir(archivos) {
  const enc = new TextEncoder(), partes = [], central = [];
  let offset = 0;
  for (const [nombre, texto] of archivos) {
    const n = enc.encode(nombre), d = enc.encode(texto), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    partes.push(new Uint8Array(h.buffer), n, d);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), n);
    offset += 30 + n.length + d.length;
  }
  const tam = central.reduce((s, x) => s + x.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tam, true); fin.setUint32(16, offset, true);
  return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xmlEsc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colLetra = i => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
// hojas: [{ nombre, filas: [[celda…]…], anchos: [n…] }]. La fila 1 es el encabezado (negrita, fondo verde).
function crearXlsx(hojas) {
  const hojaXml = h => {
    const filas = h.filas.map((f, r) => `<row r="${r + 1}">${f.map((v, c) => {
      const ref = colLetra(c) + (r + 1), st = r === 0 ? ' s="1"' : '';
      if (v === null || v === undefined || v === '') return `<c r="${ref}"${st}/>`;
      // Texto que empieza con = + - @ se guarda como texto: nunca se interpreta como fórmula
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
    }).join('')}</row>`).join('');
    const cols = (h.anchos || []).length ? `<cols>${h.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${filas}</sheetData></worksheet>`;
  };
  const nombreHoja = (n, i) => xmlEsc(String(n || 'Hoja ' + (i + 1)).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const archivos = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${nombreHoja(h.nombre, i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B3C6E"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h)])
  ];
  return zipSinComprimir(archivos);
}

async function ordenesDeFicha(fc) {
  const me = Session.currentUser;
  const filtros = [FB.where('fichaId', '==', fc.id)];
  if (!isSuperAdmin()) filtros.unshift(FB.where('instructorId', '==', me.id));
  const snap = await FB.getDocs(FB.query(colRef('lms_orders'), ...filtros, FB.limit(3000)));
  const out = []; snap.forEach(d => out.push({ ...d.data(), id: d.data().id || d.id }));
  return out;
}

async function exportarFichaExcel(fichaId) {
  const fc = DB.fichas.find(f => f.id === fichaId);
  if (!fc) return showToast('No se encontró la ficha.', 'error');
  const sts = getVisibleStudents().filter(s => s.fichaId === fc.id).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  if (!sts.length) return showToast('La ficha no tiene aprendices todavía.', 'warn');
  showToast('Preparando el archivo de Excel…', 'info');
  let ordenes = [];
  try { ordenes = await ordenesDeFicha(fc); }
  catch (e) { console.warn('ordenes ficha', e.code || e); return showToast('No se pudieron leer las órdenes de la ficha. Revisa tu conexión.', 'error'); }
  const sc = DB.schools.find(s => s.id === fc.schoolId);
  const pct = (a, b) => b ? Math.round(a / b * 100) : '';
  const fecha = t => t ? new Date(t).toLocaleDateString('es-CO') : '';
  const resumen = [['Documento', 'Aprendiz', 'Grupo', 'Último ingreso', 'Días sin entrar', 'Sesiones', 'Presente', 'Tarde', 'Excusa', 'Ausente', '% Asistencia',
    'Guías habilitadas', 'Guías completas', '% Guías', 'Órdenes', 'A tiempo', 'Vencidas', 'Pendientes', 'Errores en la terminal', 'Hallazgos abiertos', 'Hallazgos corregidos o cerrados', 'Necesita atención']];
  const nombresGuias = fichaGuias(fc).map(id => GUIAS.find(g => g.id === id)).filter(Boolean);
  const guias = [['Documento', 'Aprendiz', ...nombresGuias.map(g => `${g.num} ${g.titulo}`)]];
  for (const st of sts) {
    const R = datosReporte(st, ordenes.filter(o => o.studentId === st.id));
    const ult = msDe(st.ultimoIngreso);
    const completas = R.guias.filter(g => g.practica && g.repaso).length;
    const abiertos = R.hall.filter(h => h.estado === 'abierto').length;
    resumen.push([st.doc || '', st.name || '', st.grupo || '', fecha(ult), ult ? diasDesde(ult) : '',
      R.asis.dias, R.asis.presente || 0, R.asis.tarde || 0, R.asis.excusa || 0, R.asis.ausente || 0, pct((R.asis.presente || 0) + (R.asis.tarde || 0), R.asis.dias),
      R.guias.length, completas, pct(completas, R.guias.length), R.ord.total, R.ord.aTiempo, R.ord.vencidas, R.ord.pendientes, R.ord.errores,
      abiertos, R.hall.length - abiertos, motivosAtencion(st).map(m => m.txt).join(' · ')]);
    guias.push([st.doc || '', st.name || '', ...R.guias.map(g => g.practica && g.repaso ? 'Completa' : g.practica ? 'Solo práctica' : g.repaso ? 'Solo repaso' : 'Sin iniciar')]);
  }
  const hojas = [
    { nombre: 'Seguimiento', filas: resumen, anchos: [14, 30, 7, 13, 9, 9, 9, 7, 8, 8, 11, 10, 10, 9, 9, 9, 9, 10, 11, 10, 13, 45] },
    { nombre: 'Guías', filas: guias, anchos: [14, 30, ...nombresGuias.map(() => 18)] },
    { nombre: 'Datos de la ficha', filas: [['Campo', 'Valor'], ['Ficha', fc.code || ''], ['Jornada', fc.shift || ''], ['Institución', sc ? sc.name : ''], ['Ciudad', sc ? sc.city || '' : ''],
      ['Instructor', Session.currentUser.name || ''], ['Aprendices', sts.length], ['Generado', new Date().toLocaleString('es-CO')],
      ['Nota', 'Contiene datos personales (Ley 1581 de 2012): guárdalo en un lugar privado y no lo compartas fuera de la institución.']], anchos: [16, 90] }
  ];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(crearXlsx(hojas));
  a.download = `seguimiento-ficha-${String(fc.code || fc.id).replace(/[^a-zA-Z0-9-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  showToast(`Excel de la ficha ${fc.code} descargado (${sts.length} aprendices). Contiene datos personales: guárdalo en un lugar privado.`, 'success');
}

window.CEDI = window.CEDI || {};
Object.assign(window.CEDI, { exportarFichaExcel });
