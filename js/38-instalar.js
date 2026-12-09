// ============================================================
// 38 · Instalar como app (PWA)
// El service worker solo guarda archivos de la aplicación, nunca datos de aprendices.
// Se registra en el sitio publicado (https). En local solo con ?sw=1 (para las pruebas).
// ============================================================
(function () {
  const params = new URLSearchParams(location.search);
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const permitido = 'serviceWorker' in navigator && ((location.protocol === 'https:' && !local) || params.get('sw') === '1');
  if (params.get('sw') === '0' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    return;
  }
  if (!permitido) return;

  navigator.serviceWorker.register('sw.js', { scope: './' }).then((reg) => {
    window.__cediSW = reg;
  }).catch((e) => console.warn('No se pudo activar la app instalable:', e && e.message));

  const CLAVE_OCULTO = 'cedi_instalar_oculto';
  let aviso = null;

  function quitarChip() { const c = document.getElementById('chip-instalar'); if (c) c.remove(); }

  function mostrarChip() {
    if (document.getElementById('chip-instalar')) return;
    try { if (localStorage.getItem(CLAVE_OCULTO) === '1') return; } catch (_) {}
    const chip = document.createElement('div');
    chip.id = 'chip-instalar';
    chip.setAttribute('role', 'region');
    chip.setAttribute('aria-label', 'Instalar CEDI Studio');
    chip.className = 'fixed bottom-4 left-4 z-[60] flex items-center gap-2 bg-white border border-sky-200 shadow-lg rounded-full pl-3 pr-1 py-1 text-sm';
    chip.innerHTML = '<button type="button" id="btn-instalar-app" class="font-semibold text-sky-900 hover:underline">📲 Instalar app</button>' +
      '<button type="button" id="btn-instalar-cerrar" aria-label="No mostrar más" class="w-7 h-7 rounded-full text-gray-500 hover:bg-gray-100">✕</button>';
    document.body.appendChild(chip);
    document.getElementById('btn-instalar-app').addEventListener('click', async () => {
      if (!aviso) return;
      aviso.prompt();
      try { await aviso.userChoice; } catch (_) {}
      aviso = null;
      quitarChip();
    });
    document.getElementById('btn-instalar-cerrar').addEventListener('click', () => {
      try { localStorage.setItem(CLAVE_OCULTO, '1'); } catch (_) {}
      quitarChip();
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    aviso = e;
    mostrarChip();
  });
  window.addEventListener('appinstalled', () => {
    quitarChip();
    if (typeof showToast === 'function') showToast('CEDI Studio quedó instalada en este equipo.', 'success');
  });
})();
