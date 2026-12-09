// Junta todos los módulos de la app (js/00-config.js … en el orden de js/three-loader.js) en un
// solo archivo dist/paquete/app.<huella>.js, minificado si esbuild está instalado. Así el navegador hace 1
// petición en lugar de 30+. Solo se usa en la carpeta de publicación (dist); en tu computador la
// app sigue cargando los archivos sueltos.
// Uso: node scripts/empaquetar.mjs [carpeta]   (por defecto: dist)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const destino = path.resolve(raiz, process.argv[2] || 'dist');
const loaderSrc = fs.readFileSync(path.join(raiz, 'js/three-loader.js'), 'utf8');
const lista = loaderSrc.match(/const APP_SCRIPTS = \[([\s\S]*?)\];/);
if (!lista) throw new Error('No se encontró APP_SCRIPTS en js/three-loader.js');
const modulos = [...lista[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

let codigo = modulos.map(n => `// ===== js/${n}.js =====\n` + fs.readFileSync(path.join(raiz, 'js', n + '.js'), 'utf8')).join('\n;\n');
const antes = Buffer.byteLength(codigo);
try {
  const { transform } = await import('esbuild');
  // Sin renombrar variables: los módulos comparten nombres globales y se consultan con typeof
  codigo = (await transform(codigo, { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false, target: 'es2020', legalComments: 'none' })).code;
} catch (e) {
  console.warn('esbuild no disponible: el paquete sale sin minificar (' + e.message + ')');
}
const huella = crypto.createHash('sha256').update(codigo).digest('hex').slice(0, 10);
// La huella va en el nombre del archivo: si el código cambia, cambia el nombre. Por eso _headers
// deja que el navegador lo guarde un año (/paquete/*) sin riesgo de usar una versión vieja.
const nombre = `paquete/app.${huella}.js`;
fs.mkdirSync(path.join(destino, 'paquete'), { recursive: true });
fs.writeFileSync(path.join(destino, nombre), codigo);
const loader = loaderSrc.replace('const PAQUETE = false;', 'const PAQUETE = true;').replace("await cargar('js/app.js')", `await cargar('${nombre}')`);
if (loader === loaderSrc) throw new Error('No se pudo activar el paquete en three-loader.js');
fs.writeFileSync(path.join(destino, 'js/three-loader.js'), loader);
// Los archivos sueltos ya no se necesitan en la publicación
for (const n of modulos) { const f = path.join(destino, 'js', n + '.js'); if (fs.existsSync(f)) fs.rmSync(f); }
console.log(`Paquete: ${modulos.length} módulos → ${nombre} (${Math.round(antes / 1024)} KB → ${Math.round(Buffer.byteLength(codigo) / 1024)} KB, v=${huella})`);

// App instalable: la versión del service worker cambia con cada publicación (código, estilos o
// página), así borra el caché viejo y nadie se queda con archivos de una versión anterior.
{
  const swRuta = path.join(destino, 'sw.js');
  if (fs.existsSync(swRuta)) {
    const h = crypto.createHash('sha256').update(huella);
    for (const f of ['index.html', 'css/tailwind.css', 'css/styles.css']) {
      const r = path.join(destino, f);
      if (fs.existsSync(r)) h.update(fs.readFileSync(r));
    }
    const version = h.digest('hex').slice(0, 10);
    const sw = fs.readFileSync(swRuta, 'utf8');
    const nuevo = sw.replace("const VERSION = 'dev';", `const VERSION = '${version}';`);
    if (nuevo === sw) throw new Error('No se pudo poner la versión en sw.js');
    fs.writeFileSync(swRuta, nuevo);
    console.log(`Service worker: versión ${version}`);
  }
}

// App Check activado (clave en js/00-config.js): reCAPTCHA v3 necesita cargar un script de Google.
// Solo entonces se abre la política de seguridad (CSP) a www.google.com y www.gstatic.com, en la
// copia publicada. Sin clave, la CSP queda cerrada: solo JavaScript de este mismo sitio.
const claveAppCheck = (fs.readFileSync(path.join(raiz, 'js/00-config.js'), 'utf8').match(/const APP_CHECK_CLAVE_SITIO = "([^"]*)"/) || [])[1];
if (claveAppCheck) {
  for (const f of ['index.html', '_headers']) {
    const ruta = path.join(destino, f);
    const antes = fs.readFileSync(ruta, 'utf8');
    const despues = antes
      .replace("script-src 'self';", "script-src 'self' https://www.google.com https://www.gstatic.com;")
      .replace('frame-src https://*.firebaseapp.com', 'frame-src https://*.firebaseapp.com https://www.google.com');
    if (despues === antes) throw new Error('No se pudo abrir la CSP para App Check en ' + f);
    fs.writeFileSync(ruta, despues);
  }
  console.log('App Check activo: CSP abierta a reCAPTCHA en index.html y _headers');
}

