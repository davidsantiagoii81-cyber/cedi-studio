/* CEDI Studio · service worker (app instalable).
 * Solo guarda los ARCHIVOS de la aplicación (código, estilos, modelos, íconos) para que abra rápido.
 * NUNCA guarda datos de aprendices: las peticiones a Firebase/Google (otro origen) ni se tocan,
 * y solo se guardan respuestas GET del mismo sitio. */
const VERSION = 'dev';
const CACHE = 'cedi-app-' + VERSION;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(nombres.filter((n) => n.startsWith('cedi-app-') && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const esPaquete = (p) => p.includes('/paquete/');
const esEstatico = (p) => /\/(vendor|assets|css)\//.test(p) || p.endsWith('.webmanifest');

async function guardar(req, res) {
  if (res && res.ok && res.type === 'basic') {
    const c = await caches.open(CACHE);
    await c.put(req, res.clone());
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // Firebase, fuentes, etc.: sin tocar
  if (url.search && !esPaquete(url.pathname)) {
    // index.html?pruebas=1 y similares: solo red, para no mezclar ambientes
    if (req.mode !== 'navigate') return;
  }
  const p = url.pathname;

  if (esPaquete(p)) {
    // Archivo con huella en el nombre: nunca cambia
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => guardar(req, res))));
    return;
  }
  if (esEstatico(p)) {
    // Rápido desde el caché y se actualiza por detrás
    e.respondWith(caches.match(req).then((r) => {
      const red = fetch(req).then((res) => guardar(req, res)).catch(() => r);
      return r || red;
    }));
    return;
  }
  if (req.mode === 'navigate' || p.endsWith('.html') || p.endsWith('/') || p.includes('/js/')) {
    // Primero la red (siempre la versión nueva); sin conexión, la última guardada
    const clave = req.mode === 'navigate' ? new Request(url.origin + p) : req;
    e.respondWith(fetch(req).then((res) => guardar(clave, res)).catch(() =>
      caches.match(clave).then((r) => r || new Response('Sin conexión. CEDI Studio necesita internet para guardar tu trabajo.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }))));
  }
});
