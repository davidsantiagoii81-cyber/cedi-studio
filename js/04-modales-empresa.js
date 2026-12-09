'use strict';
// =========================================================================
function closeModals() {
  ['modal-school', 'modal-ficha', 'modal-invite', 'modal-student-pass', 'modal-master-inst', 'modal-company', 'modal-order', 'modal-zones', 'modal-audit', 'modal-guias-ficha', 'modal-guia'].forEach(id => $id(id).classList.add('hidden'));
}

$on('btn-open-new-school', 'click', () => {
  if (isSuperAdmin()) {
    $id('inp-school-inst-wrap').classList.remove('hidden');
    $id('inp-school-inst').innerHTML = DB.users.filter(u => u.role === 'instructor').map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  } else $id('inp-school-inst-wrap').classList.add('hidden');
  $id('modal-school').classList.remove('hidden');
});
$on('form-new-school', 'submit', async e => {
  e.preventDefault();
  const instId = isSuperAdmin() ? $id('inp-school-inst').value : Session.currentUser.id;
  const sc = { id: uid('sch'), instructorId: instId, name: $id('inp-school-name').value.trim().toUpperCase(), city: $id('inp-school-city').value.trim() };
  DB.schools.push(sc);
  await saveDocCloud('lms_schools', sc.id, sc);
  closeModals(); e.target.reset(); renderGroups(); showToast('Colegio creado.', 'success');
});

$on('btn-open-new-ficha', 'click', () => {
  const schools = getVisibleSchools();
  if (!schools.length) return showToast('Crea primero un colegio.', 'warn');
  $id('inp-ficha-school').innerHTML = schools.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $id('modal-ficha').classList.remove('hidden');
});
$on('form-new-ficha', 'submit', async e => {
  e.preventDefault();
  const sc = DB.schools.find(s => s.id === $id('inp-ficha-school').value);
  const fc = { id: uid('fic'), instructorId: sc.instructorId, schoolId: sc.id, code: $id('inp-ficha-code').value.trim(), shift: $id('inp-ficha-shift').value, inviteCode: newInviteCode(), inviteExpiresAt: Date.now() + INVITE_TTL_MS, attendance: {} };
  if (!(await saveDocCloud('lms_fichas', fc.id, fc))) return;
  await saveDocCloud('lms_invites', fc.inviteCode, inviteFor(fc));
  DB.fichas.push(fc);
  closeModals(); e.target.reset(); renderGroups(); showToast(`Ficha ${fc.code} creada (${fc.inviteCode}).`, 'success');
});

// Código de invitación aleatorio (8 caracteres, generador criptográfico)
function newInviteCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8));
  return 'CEDI-' + Array.from(r, x => abc[x % abc.length]).join('');
}
// El código para unirse a la ficha dura 2 años (lo que dura la formación). El número de la ficha nunca vence.
// Si el código se filtra, el instructor lo renueva con un clic y el anterior deja de servir.
const INVITE_TTL_MS = 730 * 864e5;
const inviteFor = f => Object.assign({ fichaId: f.id, schoolId: f.schoolId, instructorId: f.instructorId }, f.inviteExpiresAt ? { expiresAt: f.inviteExpiresAt } : {});
const inviteExpired = f => !!(f && f.inviteExpiresAt && Date.now() > f.inviteExpiresAt);
async function renewInviteCode(fichaId) {
  const f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
  const old = f.inviteCode;
  f.inviteCode = newInviteCode(); f.inviteExpiresAt = Date.now() + INVITE_TTL_MS;
  const ok = await saveDocCloud('lms_invites', f.inviteCode, inviteFor(f));
  if (!ok) return;
  await saveDocCloud('lms_fichas', f.id, f);
  if (old) { try { await FB.deleteDoc(docRef('lms_invites', old)); } catch (e) {} }
  if (typeof renderGroups === 'function') renderGroups();
  showToast(`Nuevo código de la ficha ${f.code}: ${f.inviteCode} (válido por 2 años). El anterior ya no sirve.`, 'success');
}

// Inscribe un aprendiz desde el panel del instructor: crea su cuenta en Firebase Authentication
// (en una app secundaria, sin cerrar tu sesión) con la clave inicial = número de documento.
async function enrollApprentice(fc, name, docNum, email) {
  const d = normDoc(docNum);
  const malo = validarDocumento(docNum) || validarNombre(name) || validarCorreo(email, true);
  if (malo) throw { code: 'dato-invalido', message: `${nombreLimpio(name) || docNum || 'Aprendiz'}: ${malo}` };
  name = nombreLimpio(name);
  if (inviteExpired(fc)) throw { code: 'codigo-vencido', message: `El código de la ficha ${fc.code} venció: pulsa 🔄 Renovar en Mis Grupos.` };
  if (d.length < 6) throw { code: 'weak-password', message: `Documento ${docNum}: mínimo 6 caracteres (es la clave inicial).` };
  return withProvisioningApp(async (auth2, db2) => {
    const em = apprenticeEmail(d);
    const cred = await FB.createUserWithEmailAndPassword(auth2, em, d);
    const res = await createApprenticeProfile(db2, cred.user.uid, em, { name, doc: d, email, mustChangePass: true }, inviteFor(fc), fc.inviteCode, DB.warehouses.length);
    DB.users.push(res.st); DB.warehouses.push(res.wh);
    return res;
  });
}

// Invitar aprendices
$on('btn-open-invite-modal', () => {
  const fichas = getVisibleFichas();
  if (!fichas.length) return showToast('Crea una ficha primero.', 'warn');
  $id('inv-ficha-select').innerHTML = fichas.map(f => `<option value="${esc(f.id)}">Ficha ${esc(f.code)} (${esc(f.shift)})</option>`).join('');
  $id('inv-code-display').value = fichas[0].inviteCode;
  $id('modal-invite').classList.remove('hidden');
});
$on('inv-ficha-select', 'change', () => {
  const f = DB.fichas.find(x => x.id === $id('inv-ficha-select').value);
  if (f) $id('inv-code-display').value = f.inviteCode;
});
$on('btn-copy-inv-code', 'click', () => copyTextFallback($id('inv-code-display').value));
document.querySelectorAll('.inv-tab-btn').forEach(b => b.addEventListener('click', () => {
  const t = b.dataset.invTab;
  ['code', 'single', 'bulk'].forEach(k => $id(`inv-panel-${k}`).classList.toggle('hidden', k !== t));
  document.querySelectorAll('.inv-tab-btn').forEach(x => x.className = x.dataset.invTab === t ? 'inv-tab-btn py-1.5 rounded-lg bg-[#39a900] text-white' : 'inv-tab-btn py-1.5 rounded-lg text-slate-600');
}));

$on('inv-panel-single', 'submit', async e => {
  e.preventDefault();
  const fc = DB.fichas.find(f => f.id === $id('inv-ficha-select').value);
  try {
    await enrollApprentice(fc, $id('inv-s-name').value.trim(), $id('inv-s-doc').value, $id('inv-s-email').value.trim());
    closeModals(); e.target.reset(); renderApprentices(); showToast('Aprendiz inscrito (clave inicial = documento).', 'success');
  } catch (err) { showToast(err.message && !err.code?.startsWith('auth/') ? err.message : authErrorEs(err), 'error'); }
});

$on('inv-panel-bulk', 'submit', async e => {
  e.preventDefault();
  const fc = DB.fichas.find(f => f.id === $id('inv-ficha-select').value);
  const lines = $id('inv-bulk-text').value.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length > 200) return showToast('Máximo 200 aprendices por carga. Divide la lista.', 'warn');
  if (lines.some(l => l.length > 300)) return showToast('Hay líneas demasiado largas. Usa el formato: Nombre, Documento, Correo.', 'warn');
  let ok = 0; const fails = [];
  showToast(`Inscribiendo ${lines.length} aprendices...`, 'info');
  for (const ln of lines) {
    const [name, docNum, email] = ln.split(',').map(p => (p || '').trim());
    if (!name || !docNum) { fails.push(ln); continue; }
    try { await enrollApprentice(fc, name, docNum, email || ''); ok++; }
    catch (err) { fails.push(`${docNum}: ${err.code === 'auth/email-already-in-use' ? 'ya registrado' : (err.message || err.code)}`); }
  }
  closeModals(); e.target.reset(); renderApprentices();
  showToast(`${ok} aprendices importados.${fails.length ? ` No se inscribieron ${fails.length}: ${fails.slice(0, 3).join(' · ')}${fails.length > 3 ? ' …' : ''}` : ''}`, fails.length ? 'warn' : 'success');
  if (fails.length) console.warn('Importación - no inscritos:', fails);
});

// Restablecer acceso de un aprendiz (olvidó su clave). Sin servidor propio no se puede cambiar
// la clave de otra cuenta, así que se crea una cuenta nueva con clave = documento y se vincula
// al mismo perfil; la cuenta anterior queda sin acceso (las reglas exigen el vínculo en lms_accounts).
$on('form-edit-student', 'submit', async e => {
  e.preventDefault();
  const st = DB.users.find(u => u.id === $id('edit-st-id').value);
  if (!st) return;
  const d = normDoc(st.doc);
  if (d.length < 6) return showToast('El documento debe tener al menos 6 caracteres para usarse como clave.', 'warn');
  try {
    const em = apprenticeEmail(d, Date.now().toString(36));
    const newUid = await withProvisioningApp(async auth2 => (await FB.createUserWithEmailAndPassword(auth2, em, d)).user.uid);
    const b = FB.writeBatch(db);
    b.set(docRef('lms_accounts', newUid), { userId: st.id, role: 'apprentice' });
    if (st.authUid) b.delete(docRef('lms_accounts', st.authUid));
    b.update(docRef('lms_users', st.id), { authUid: newUid, needsReset: FB.deleteField(), mustChangePass: true });
    b.set(docRef('lms_logins', d), { email: em, userId: st.id });
    await b.commit();
    st.authUid = newUid; st.mustChangePass = true;
    logSecurityEvent('restablecer_acceso', `Acceso restablecido a ${st.name} (doc ${d})`, st.id);
    closeModals();
    showToast(`Acceso restablecido: ${st.name} entra con su documento como clave.`, 'success');
  } catch (err) { showToast(authErrorEs(err), 'error'); }
});

// Control Global Super Admin
$on('btn-master-new-inst', () => window.CEDI.openMasterInstModal(null));
$on('form-master-inst', 'submit', async e => {
  e.preventDefault();
  const id = $id('m-inst-id').value;
  const name = $id('m-inst-name').value.trim().toUpperCase(), spec = $id('m-inst-spec').value.trim().toUpperCase();
  const approved = $id('m-inst-approved').checked;
  const malo = validarNombre(name) || (!id ? validarCorreo($id('m-inst-email').value) : '');
  if (malo) return showToast(malo, 'warn');
  if (id) {
    const inst = DB.users.find(u => u.id === id);
    if (inst) { Object.assign(inst, { name, spec, approved }); await saveDocCloud('lms_users', inst.id, inst); }
  } else {
    // Instructor nuevo: se crea su cuenta y se le envía un correo para que defina su propia contraseña
    const email = $id('m-inst-email').value.trim().toLowerCase();
    try {
      const tmp = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
      const newUid = await withProvisioningApp(async (auth2, db2) => {
        const cred = await FB.createUserWithEmailAndPassword(auth2, email, tmp);
        const b = FB.writeBatch(db2);
        b.set(docRef('lms_users', cred.user.uid, db2), { id: cred.user.uid, authUid: cred.user.uid, role: 'instructor', approved: false, isSuperAdmin: false, name, spec, email });
        b.set(docRef('lms_accounts', cred.user.uid, db2), { userId: cred.user.uid, role: 'instructor' });
        await b.commit();
        try { await FB.sendEmailVerification(cred.user); } catch (x) {}
        return cred.user.uid;
      });
      if (approved) await FB.updateDoc(docRef('lms_users', newUid), { approved: true });
      await FB.sendPasswordResetEmail(auth, email);
      showToast('Instructor creado. Le llegarán correos para verificar su cuenta y crear su contraseña.', 'success');
    } catch (err) { return showToast(authErrorEs(err), 'error'); }
  }
  closeModals(); renderMaster(); showToast('Instructor actualizado.', 'success');
});
$on('btn-m-inst-reset', 'click', async () => {
  const email = $id('m-inst-email').value.trim().toLowerCase();
  if (!email) return;
  try { await FB.sendPasswordResetEmail(auth, email); showToast(`Correo de restablecimiento enviado a ${email}.`, 'success'); }
  catch (err) { showToast(authErrorEs(err), 'error'); }
});

$on('btn-master-reassign-school', async () => {
  const sc = DB.schools.find(s => s.id === $id('master-reassign-school').value);
  const newInstId = $id('master-reassign-school-inst').value;
  if (!sc || !newInstId) return;
  sc.instructorId = newInstId;
  await saveDocCloud('lms_schools', sc.id, sc);
  DB.fichas.filter(f => f.schoolId === sc.id).forEach(f => { f.instructorId = newInstId; saveDocCloud('lms_fichas', f.id, f); });
  DB.fichas.filter(f => f.schoolId === sc.id && f.inviteCode).forEach(f => saveDocCloud('lms_invites', f.inviteCode, inviteFor(f)));
  DB.users.filter(u => u.role === 'apprentice' && u.schoolId === sc.id).forEach(u => transferApprentice(u, newInstId));
  renderMaster(); showToast('Colegio, fichas y aprendices transferidos.', 'success');
});

$on('btn-master-reassign-ficha', async () => {
  const fc = DB.fichas.find(f => f.id === $id('master-reassign-ficha').value);
  const newInstId = $id('master-reassign-ficha-inst').value;
  if (!fc || !newInstId) return;
  fc.instructorId = newInstId;
  await saveDocCloud('lms_fichas', fc.id, fc);
  if (fc.inviteCode) saveDocCloud('lms_invites', fc.inviteCode, inviteFor(fc));
  DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fc.id).forEach(u => transferApprentice(u, newInstId));
  renderMaster(); showToast('Ficha y aprendices transferidos.', 'success');
});
// Mueve al aprendiz y sus datos (bodega y órdenes) al nuevo instructor: las reglas usan instructorId
function transferApprentice(u, newInstId) {
  u.instructorId = newInstId; saveDocCloud('lms_users', u.id, u);
  DB.warehouses.filter(w => w.ownerId === u.id).forEach(w => { w.instructorId = newInstId; saveDocCloud('lms_warehouses', w.id, w); });
  // Solo las pendientes están en memoria: se piden todas las del aprendiz para moverlas
  FB.getDocs(FB.query(colRef('lms_orders'), FB.where('studentId', '==', u.id), FB.limit(1000)))
    .then(snap => snap.forEach(d => { const o = { ...d.data(), id: d.data().id || d.id }; o.instructorId = newInstId; saveDocCloud('lms_orders', o.id, o); }))
    .catch(e => { console.warn('transferir órdenes', e.code || e); showToast('No se pudieron mover las órdenes del aprendiz.', 'error'); });
}

// Migración masiva (Instructor Creador): crea en Firebase Authentication las cuentas que aún
// tienen la contraseña guardada en Firestore, con esa misma contraseña, y luego la borra.
$on('btn-master-migrate', async () => {
  if (!isSuperAdmin()) return;
  if (!confirm('¿Migrar todas las cuentas antiguas a Firebase Authentication? Cada usuario conservará su contraseña actual.')) return;
  const report = { ok: 0, skip: [] };
  for (const u of DB.users.filter(x => x.pass && !x.authUid)) {
    try {
      if (String(u.pass).length < 6) throw { code: 'clave-corta' };
      const email = u.role === 'instructor' ? String(u.email || '').toLowerCase() : apprenticeEmail(u.doc);
      if (u.role === 'apprentice' && normDoc(u.doc).length === 0) throw { code: 'sin-documento' };
      const newUid = await withProvisioningApp(async auth2 => {
        const cred = await FB.createUserWithEmailAndPassword(auth2, email, u.pass);
        if (u.role === 'instructor') { try { await FB.sendEmailVerification(cred.user); } catch (x) {} }
        return cred.user.uid;
      });
      const b = FB.writeBatch(db);
      b.set(docRef('lms_accounts', newUid), { userId: u.id, role: u.role });
      b.update(docRef('lms_users', u.id), { authUid: newUid, pass: FB.deleteField(), mustChangePass: true, ...(u.role === 'instructor' ? { approved: true } : {}) });
      if (u.role === 'apprentice') b.set(docRef('lms_logins', normDoc(u.doc)), { email, userId: u.id });
      await b.commit();
      report.ok++;
    } catch (err) {
      report.skip.push(`${u.name} (${u.role}): ${err.code || err.message}`);
      // Aunque no se pueda migrar, la contraseña en texto plano se elimina; se recupera con "Restablecer acceso"
      try { await FB.updateDoc(docRef('lms_users', u.id), { pass: FB.deleteField(), needsReset: true }); } catch (x) {}
    }
  }
  // Invitaciones y bodegas: datos que ahora exigen las reglas
  for (const f of DB.fichas) if (f.inviteCode) await saveDocCloud('lms_invites', f.inviteCode, inviteFor(f));
  for (const w of DB.warehouses) {
    const owner = DB.users.find(x => x.id === w.ownerId);
    if (owner && owner.instructorId && w.instructorId !== owner.instructorId) { w.instructorId = owner.instructorId; await saveDocCloud('lms_warehouses', w.id, w); }
  }
  console.warn('Migración - cuentas no migradas:', report.skip);
  alert(`Migración terminada.\n✔ Cuentas migradas: ${report.ok}\n✖ No migradas: ${report.skip.length}${report.skip.length ? '\n\n' + report.skip.slice(0, 15).join('\n') + '\n\nLos aprendices no migrados se recuperan con "🔑 Restablecer acceso".' : ''}`);
  renderMaster();
});

// Despachar órdenes (adaptadas al catálogo propio de cada bodega)
function populateOrderTargets() {
  const scope = $id('ord-scope').value;
  const wrap = $id('ord-target-wrapper'), sel = $id('ord-target-id');
  wrap.classList.toggle('hidden', scope === 'all');
  if (scope === 'ficha') sel.innerHTML = getVisibleFichas().map(f => `<option value="${esc(f.id)}">Ficha ${esc(f.code)}</option>`).join('');
  else if (scope === 'school') sel.innerHTML = getVisibleSchools().map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  else if (scope === 'student') sel.innerHTML = getVisibleStudents().map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.doc)})</option>`).join('');
}
$on('ord-scope', 'change', populateOrderTargets);

const newOrderLine = n => ({ skuCode: `SKU-0${n}`, skuName: '', qty: 10 });
let orderDraftLines = [newOrderLine(1)];

function renderOrderLinesBuilder() {
  const box = $id('ord-lines-list');
  if (!box) return;
  if (!orderDraftLines.length) {
    orderDraftLines = [newOrderLine(1)];
  }
  box.innerHTML = orderDraftLines.map((ln, idx) => `
    <div class="grid grid-cols-[105px_1fr_76px_32px] gap-1.5 items-center bg-white border border-slate-200 rounded-lg p-1.5">
      <input type="text" data-ord-line-idx="${idx}" data-ord-field="skuCode" value="${esc(ln.skuCode)}" placeholder="Código SKU" class="bg-slate-50 border rounded px-2 py-1 font-mono text-xs" />
      <input type="text" data-ord-line-idx="${idx}" data-ord-field="skuName" value="${esc(ln.skuName)}" placeholder="Nombre del producto (ej. Zapatos, Suelas)" class="bg-slate-50 border rounded px-2 py-1 text-xs" />
      <input type="number" min="1" data-ord-line-idx="${idx}" data-ord-field="qty" value="${Number(ln.qty) || 1}" class="bg-slate-50 border rounded px-2 py-1 font-mono text-xs text-center" />
      <button type="button" data-ord-remove-idx="${idx}" class="h-7 rounded bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs" title="Quitar producto">✕</button>
    </div>`).join('');
  updateOrderLinesTotal();
}
function updateOrderLinesTotal() {
  const t = $id('ord-lines-total'); if (!t) return;
  const units = orderDraftLines.reduce((a, l) => a + (Number(l.qty) || 0), 0);
  t.textContent = `${orderDraftLines.length} producto(s) · ${units} unidades`;
}
function updatePartnerLabel() {
  const lb = $id('ord-partner-label'); if (!lb) return;
  lb.textContent = $id('ord-type').value === 'outbound' ? 'Cliente que recibe el pedido' : 'Proveedor que envía la mercancía';
}
$on('ord-type', 'change', updatePartnerLabel);

window.resetOrderModalDraft = function () {
  orderDraftLines = [newOrderLine(1)];
  renderOrderLinesBuilder();
};

$on('ord-lines-list', 'input', e => {
  const el = e.target.closest('[data-ord-line-idx]');
  if (!el) return;
  const idx = Number(el.dataset.ordLineIdx);
  const fld = el.dataset.ordField;
  if (!orderDraftLines[idx] || !fld) return;
  if (fld === 'qty') orderDraftLines[idx].qty = Math.max(1, Number(el.value) || 1);
  else orderDraftLines[idx][fld] = el.value;
  updateOrderLinesTotal();
});

$on('ord-lines-list', 'click', e => {
  const btn = e.target.closest('[data-ord-remove-idx]');
  if (!btn) return;
  if (orderDraftLines.length <= 1) return showToast('La orden debe incluir al menos un producto.', 'warn');
  orderDraftLines.splice(Number(btn.dataset.ordRemoveIdx), 1);
  renderOrderLinesBuilder();
});

$on('btn-ord-add-line', 'click', () => {
  const nextNum = orderDraftLines.length + 1;
  orderDraftLines.push(newOrderLine(nextNum));
  renderOrderLinesBuilder();
  const inputs = document.querySelectorAll('#ord-lines-list [data-ord-field="skuName"]');
  if (inputs.length) inputs[inputs.length - 1].focus();
});

renderOrderLinesBuilder();

$on('form-new-order', 'submit', async e => {
  e.preventDefault();
  const scope = $id('ord-scope').value, tid = $id('ord-target-id').value;
  let targets = getVisibleStudents();
  if (scope === 'student') targets = targets.filter(s => s.id === tid);
  else if (scope === 'ficha') targets = targets.filter(s => s.fichaId === tid);
  else if (scope === 'school') targets = targets.filter(s => s.schoolId === tid);
  if (!targets.length) return showToast('No hay aprendices en el destino.', 'warn');

  const adaptOn = $id('ord-adapt-catalog').checked;
  if (!adaptOn && orderDraftLines.some(l => !(l.skuName || '').trim())) return showToast('Escribe el nombre de cada producto (por ejemplo: Zapatos, Suelas) o quita la línea vacía.', 'warn');
  const cleanLines = orderDraftLines
    .map((l, i) => ({
      skuCode: (l.skuCode || '').trim().toUpperCase().slice(0, 30) || `SKU-0${i + 1}`,
      skuName: (l.skuName || '').trim().slice(0, 80) || 'Producto ' + (i + 1),
      qty: Math.max(1, Math.min(100000, Number(l.qty) || 1))
    }));
  if (!cleanLines.length) return showToast('Agrega al menos un producto con cantidad válida.', 'warn');

  const slaMin = Number($id('ord-sla').value), now = Date.now(), adapt = $id('ord-adapt-catalog').checked;
  const base = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
  const totalQty = cleanLines.reduce((acc, x) => acc + x.qty, 0);

  targets.forEach((st, idx) => {
    const wh = ensureWarehouse(st.id);
    // Con "usar catálogo": cada línea se reemplaza por un producto distinto del catálogo del aprendiz
    const cat = (adapt && Array.isArray(wh.catalog)) ? wh.catalog.filter(c => c && c.sku) : [];
    const itemsForStudent = cat.length
      ? cleanLines.map((x, i) => { const c = cat[(idx + i) % cat.length]; return { skuCode: c.sku, skuName: c.name, qty: x.qty }; })
      : cleanLines.map(x => ({ ...x }));
    const firstItem = itemsForStudent[0];
    const ord = {
      id: uid('ord'), code: targets.length > 1 ? `${base}-${idx + 1}` : base,
      instructorId: st.instructorId, studentId: st.id, fichaId: st.fichaId, schoolId: st.schoolId,
      type: $id('ord-type').value, partner: $id('ord-partner').value.trim(),
      items: itemsForStudent,
      skuCode: itemsForStudent.length > 1 ? `${itemsForStudent.length} SKUs` : firstItem.skuCode,
      skuName: itemsForStudent.map(i => `${i.skuName} (${i.qty})`).join(', '),
      skuQty: totalQty,
      hasDamage: $id('ord-has-damage').checked, createdAt: now, deadlineAt: now + slaMin * 60000,
      status: 'pendiente', feedback: ''
    };
    DB.orders.push(ord);
    saveDocCloud('lms_orders', ord.id, ord);
  });
  closeModals();
  showToast(`Orden con ${cleanLines.length} producto(s) despachada a ${targets.length} aprendiz(es).`, 'success');
  if (Session.instNav === 'orders') renderOrders();
});

// =========================================================================
// IDENTIDAD CORPORATIVA (LOGO COMPRIMIDO, MISIÓN, VISIÓN Y CATÁLOGO)
// =========================================================================
function openCompanyModal(ownerId, openCatalogTab = false) {
  const wh = ensureWarehouse(ownerId);
  $id('comp-owner-id').value = ownerId;
  Session.tempLogoDataUrl = wh.company.logoDataUrl || '';
  $id('comp-logo-preview').innerHTML = Session.tempLogoDataUrl ? `<img src="${esc(Session.tempLogoDataUrl)}" class="w-full h-full object-contain"/>` : '🏢';
  $id('comp-name').value = wh.company.name || '';
  $id('comp-sector').value = wh.company.sector || '';
  $id('comp-mission').value = wh.company.mission || '';
  $id('comp-vision').value = wh.company.vision || '';
  renderCatalogModalTable(wh);
  switchCompanyModalTab(openCatalogTab ? 'catalog' : 'identity');
  $id('modal-company').classList.remove('hidden');
}

function switchCompanyModalTab(tab) {
  const isId = tab === 'identity';
  $id('form-company').classList.toggle('hidden', !isId);
  $id('panel-company-catalog').classList.toggle('hidden', isId);
  $id('comp-tab-identity').className = isId ? 'py-2 rounded-lg bg-[#39a900] text-white' : 'py-2 rounded-lg text-slate-600';
  $id('comp-tab-catalog').className = !isId ? 'py-2 rounded-lg bg-[#39a900] text-white' : 'py-2 rounded-lg text-slate-600';
}
$on('comp-tab-identity', 'click', () => switchCompanyModalTab('identity'));
$on('comp-tab-catalog', 'click', () => switchCompanyModalTab('catalog'));

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'], LOGO_MAX_BYTES = 5 * 1024 * 1024;
$on('comp-logo-file', 'change', e => {
  const file = e.target.files[0];
  if (!file) return;
  // Límite de archivos: solo imágenes PNG/JPG/WEBP de hasta 5 MB (se reducen a 256×256 px)
  if (!LOGO_TYPES.includes(file.type)) { e.target.value = ''; return showToast('Solo se permiten imágenes PNG, JPG o WEBP.', 'warn'); }
  if (file.size > LOGO_MAX_BYTES) { e.target.value = ''; return showToast('La imagen supera 5 MB. Usa una más liviana.', 'warn'); }
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onerror = () => showToast('El archivo no es una imagen válida.', 'error');
    img.onload = () => {
      if (img.width > 8000 || img.height > 8000) return showToast('La imagen es demasiado grande (máx. 8000 px).', 'warn');
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
      const scale = Math.min(236 / img.width, 236 / img.height);
      const nw = img.width * scale, nh = img.height * scale;
      ctx.drawImage(img, (256 - nw) / 2, (256 - nh) / 2, nw, nh);
      Session.tempLogoDataUrl = c.toDataURL('image/jpeg', 0.82);
      $id('comp-logo-preview').innerHTML = `<img src="${Session.tempLogoDataUrl}" class="w-full h-full object-contain"/>`;
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  reader.onerror = () => showToast('No se pudo leer la imagen.', 'error');
});

$on('form-company', 'submit', async e => {
  e.preventDefault();
  const ownerId = $id('comp-owner-id').value;
  const wh = ensureWarehouse(ownerId);
  wh.company = { name: $id('comp-name').value.trim(), sector: $id('comp-sector').value.trim(), logoDataUrl: Session.tempLogoDataUrl, mission: $id('comp-mission').value.trim(), vision: $id('comp-vision').value.trim() };
  await saveDocCloud('lms_warehouses', wh.id, wh);
  showToast('Identidad corporativa guardada.', 'success');
  if (Session.currentUser?.role === 'apprentice') renderApprenticePortal();
  if (!$id('view-3d').classList.contains('hidden')) { buildCompanyFacadeSign(wh); updateInspectionCompanyBox(wh); if (typeof window.updateArchitectGuide === 'function') window.updateArchitectGuide(); }
});

function renderCatalogModalTable(wh) {
  $id('catalog-table-body').innerHTML = wh.catalog.map((it, idx) => `
    <tr>
      <td class="p-2 font-mono font-bold">${esc(it.sku)}</td>
      <td class="p-2">${esc(it.name)}</td>
      <td class="p-2"><span class="inline-block w-4 h-4 rounded border" style="background:${esc(it.color)}"></span></td>
      <td class="p-2 text-right"><button data-act="removeCatalogItem" data-a1="${esc(wh.ownerId)}" data-a2="${esc(idx)}" class="text-red-600 font-bold">✕</button></td>
    </tr>`).join('') || '<tr><td colspan="4" class="p-3 text-center text-slate-400">Sin productos.</td></tr>';
}

$on('form-catalog-item', 'submit', async e => {
  e.preventDefault();
  const ownerId = $id('comp-owner-id').value;
  const wh = ensureWarehouse(ownerId);
  const newSku = $id('cat-sku').value.trim().toUpperCase();
  if (wh.catalog.some(p => p.sku === newSku)) return showToast(`El SKU ${newSku} ya existe en tu catálogo.`, 'warn');
  wh.catalog.push({ sku: $id('cat-sku').value.trim().toUpperCase(), name: $id('cat-name').value.trim(), category: 'Propio', color: $id('cat-color').value });
  await saveDocCloud('lms_warehouses', wh.id, wh);
  e.target.reset(); $id('cat-color').value = '#c28546';
  renderCatalogModalTable(wh);
  if (Session.currentUser?.role === 'apprentice') renderApprenticePortal();
  if (!$id('view-3d').classList.contains('hidden')) { updateCargoPanel(); if (typeof window.updateArchitectGuide === 'function') window.updateArchitectGuide(); }
  showToast('Producto agregado al catálogo.', 'success');
});

// =========================================================================
// PORTAL DEL APRENDIZ (SIN PARPADEO EN SLAs)


// =========================================================================
// EXPORTAR INVENTARIO CONSOLIDADO DE UNA BODEGA A CSV
// =========================================================================
function exportWarehouseInventoryCSV(ownerId) {
  if (!ownerId) return;
  const wh = ensureWarehouse(ownerId);
  const owner = DB.users.find(u => u.id === ownerId);
  const summary = {};
  const items = (Session.activeWarehouseOwnerId === ownerId && !$id('view-3d').classList.contains('hidden'))
    ? S3D.items
    : (wh.items || []);

  let totalCapacityBoxes = 0;
  let totalStoredBoxes = 0;

  items.forEach(it => {
    const isStorage = it.role === 'pallet' || it.role === 'rack' || it.role === 'picking_rack';
    if (!isStorage) return;
    const cap = it.role === 'pallet' ? 12 : Math.max(1, it.pallets || 12) * 12;
    totalCapacityBoxes += cap;
    const lines = typeof getCargoLines === 'function'
      ? getCargoLines(it)
      : (it.cargo && Array.isArray(it.cargo.lines) ? it.cargo.lines : (it.cargo && it.cargo.sku && it.cargo.qty > 0 ? [{ sku: it.cargo.sku, qty: Number(it.cargo.qty) }] : []));
    lines.forEach(l => {
      const q = Number(l.qty) || 0;
      if (!l.sku || q <= 0) return;
      totalStoredBoxes += q;
      if (!summary[l.sku]) {
        const p = (wh.catalog || []).find(x => x.sku === l.sku);
        summary[l.sku] = { sku: l.sku, name: p ? p.name : 'Producto sin catálogo', qty: 0, locs: [] };
      }
      summary[l.sku].qty += q;
      summary[l.sku].locs.push(`${it.label} (${q})`);
    });
  });

  // Incluir también productos del catálogo en 0 existencias para control de stock
  (wh.catalog || []).forEach(p => {
    if (!summary[p.sku]) summary[p.sku] = { sku: p.sku, name: p.name, qty: 0, locs: ['Sin stock en piso/rack'] };
  });

  let csv = 'Empresa,Aprendiz,SKU,Producto,Cajas_Almacenadas,Ubicaciones,Capacidad_Total_Cajas\n';
  const emp = csvCell(wh.company?.name || 'Bodega CEDI');
  const apr = csvCell(owner?.name || 'Aprendiz');
  Object.values(summary).forEach(r => {
    csv += `${emp},${apr},${csvCell(r.sku)},${csvCell(r.name)},${r.qty},${csvCell(r.locs.join(' | '))},${totalCapacityBoxes}\n`;
  });
  csv += `${emp},${apr},"TOTAL","Inventario Consolidado",${totalStoredBoxes},"Ocupación: ${totalCapacityBoxes ? Math.round((totalStoredBoxes / totalCapacityBoxes) * 100) : 0}%",${totalCapacityBoxes}\n`;

  const slug = (wh.company?.name || 'Bodega').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24);
  downloadCSV(csv, `Inventario_${slug}_${todayISO()}.csv`);
  showToast(`Inventario CSV exportado (${totalStoredBoxes} cajas registradas).`, 'success');
}


// ===================== ZONAS ESPECIALES POR FICHA =====================
function openZonesModal(fichaId) {
  const f = DB.fichas.find(x => x.id === fichaId); if (!f) return;
  const studs = DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fichaId);
  const whs = studs.map(st => ensureWarehouse(st.id));
  const nCold = whs.filter(w => zoneUnlocked(w, 'cold_room')).length, nHand = whs.filter(w => zoneUnlocked(w, 'handling_room')).length, nSen = whs.filter(w => zoneUnlocked(w, 'senalizacion')).length;
  $id('zones-ficha-code').textContent = f.code;
  // Si solo algunos aprendices la tienen, la casilla queda "indeterminada" y no se cambia salvo que la toques
  [['zones-cold', nCold], ['zones-handling', nHand], ['zones-senal', nSen]].forEach(([id, n]) => {
    const el = $id(id);
    el.checked = studs.length > 0 && n === studs.length;
    el.indeterminate = n > 0 && n < studs.length;
    el.dataset.mixed = el.indeterminate ? '1' : '';
    el.dataset.touched = '';
    el.onchange = () => { el.dataset.touched = '1'; };
  });
  $id('zones-summary').textContent = `${studs.length} aprendices · Cuarto Frío activo en ${nCold} · Manutención activa en ${nHand} · Señalización en ${nSen}.` +
    ([nCold, nHand, nSen].some(n => n > 0 && n < studs.length) ? ' Las casillas con guion (–) están activas solo para algunos: si no las tocas, no cambian.' : '');
  $id('form-zones').dataset.ficha = fichaId;
  $id('modal-zones').classList.remove('hidden');
}
$on('form-zones', 'submit', async e => {
  e.preventDefault();
  const fichaId = e.target.dataset.ficha;
  const apply = id => { const el = $id(id); return el.dataset.mixed && !el.dataset.touched ? null : el.checked; };
  const cold = apply('zones-cold'), hand = apply('zones-handling'), sen = apply('zones-senal');
  const studs = DB.users.filter(u => u.role === 'apprentice' && u.fichaId === fichaId);
  let n = 0;
  for (const st of studs) {
    const wh = ensureWarehouse(st.id);
    const changeCold = cold !== null && zoneUnlocked(wh, 'cold_room') !== cold;
    const changeHand = hand !== null && zoneUnlocked(wh, 'handling_room') !== hand;
    const changeSen = sen !== null && zoneUnlocked(wh, 'senalizacion') !== sen;
    if (!changeCold && !changeHand && !changeSen) continue;
    if (changeSen) setSpecialZone(wh, 'senalizacion', sen);
    if (changeCold) setSpecialZone(wh, 'cold_room', cold);
    if (changeHand) setSpecialZone(wh, 'handling_room', hand);
    if (!wh.instructorId) wh.instructorId = st.instructorId;
    if (await saveDocCloud('lms_warehouses', wh.id, wh)) n++;
  }
  closeModals();
  showToast(n ? `Zonas especiales actualizadas en ${n} bodega(s).` : 'No había cambios que aplicar.', n ? 'success' : 'info');
});

// ===================== PANEL DE ACTIVIDAD DE SEGURIDAD =====================
async function openAuditModal() {
  $id('modal-audit').classList.remove('hidden');
  $id('audit-body').innerHTML = '<tr><td colspan="4" class="p-4 text-center text-slate-400">Cargando…</td></tr>';
  $id('audit-summary').innerHTML = '';
  try {
    const me = Session.currentUser;
    // Solo los últimos 30 días y como máximo 300 eventos: la consulta no crece con el historial
    // (índice instructorId + at en firestore.indexes.json)
    const since = Date.now() - 30 * 864e5;
    const reciente = [FB.where('at', '>=', new Date(since)), FB.orderBy('at', 'desc'), FB.limit(300)];
    const q = isSuperAdmin() ? FB.query(colRef('lms_audit'), ...reciente) : FB.query(colRef('lms_audit'), FB.where('instructorId', '==', me.id), ...reciente);
    const snap = await FB.getDocs(q);
    const evs = [];
    snap.forEach(d => { const v = d.data(); const t = v.at && v.at.toMillis ? v.at.toMillis() : 0; if (t >= since) evs.push({ ...v, t }); });
    evs.sort((a, b) => b.t - a.t);
    const count = k => evs.filter(e => e.type === k).length;
    $id('audit-summary').innerHTML = Object.entries(AUDIT_TYPES).map(([k, v]) =>
      `<div class="rounded-xl border p-2 ${v.alert && count(k) ? 'bg-red-50 border-red-200 text-red-800' : 'bg-slate-50'}"><div class="text-lg font-extrabold">${count(k)}</div><div>${v.icon} ${esc(v.label)}</div></div>`).join('');
    const nameOf = id => { const u = DB.users.find(x => x.id === id); return u ? u.name : id; };
    $id('audit-body').innerHTML = evs.slice(0, 200).map(e => {
      const t = AUDIT_TYPES[e.type] || { label: e.type, icon: '•' };
      return `<tr class="${t.alert ? 'bg-red-50/60' : ''}">
        <td class="p-2.5 font-mono text-[10px] whitespace-nowrap">${esc(new Date(e.t).toLocaleString('es-CO'))}</td>
        <td class="p-2.5 font-bold ${t.alert ? 'text-red-700' : 'text-slate-700'}">${t.icon} ${esc(t.label)}</td>
        <td class="p-2.5">${esc(nameOf(e.userId))}<div class="text-[10px] text-slate-400">${e.role === 'instructor' ? 'Instructor' : 'Aprendiz'}</div></td>
        <td class="p-2.5 text-slate-600">${esc(e.detail || '')}${e.targetId ? `<div class="text-[10px] text-slate-400">Afectado: ${esc(nameOf(e.targetId))}</div>` : ''}</td></tr>`;
    }).join('') || '<tr><td colspan="4" class="p-4 text-center text-slate-400">Sin eventos en los últimos 30 días. ✅</td></tr>';
  } catch (e) {
    $id('audit-body').innerHTML = `<tr><td colspan="4" class="p-4 text-center text-red-600">No se pudo cargar el registro (${esc(e.code || 'error')}).</td></tr>`;
  }
}
