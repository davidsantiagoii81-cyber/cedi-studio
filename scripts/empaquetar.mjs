// Junta todos los módulos de la app (js/00-config.js … en el orden de js/three-loader.js) en un
// solo archivo dist/js/app.js, minificado si esbuild está instalado. Así el navegador hace 1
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
fs.mkdirSync(path.join(destino, 'js'), { recursive: true });
fs.writeFileSync(path.join(destino, 'js/app.js'), codigo);
const huella = crypto.createHash('sha256').update(codigo).digest('hex').slice(0, 10);
const loader = loaderSrc.replace('const PAQUETE = false;', 'const PAQUETE = true;').replace("await cargar('js/app.js')", `await cargar('js/app.js?v=${huella}')`);
if (loader === loaderSrc) throw new Error('No se pudo activar el paquete en three-loader.js');
fs.writeFileSync(path.join(destino, 'js/three-loader.js'), loader);
// Los archivos sueltos ya no se necesitan en la publicación
for (const n of modulos) { const f = path.join(destino, 'js', n + '.js'); if (fs.existsSync(f)) fs.rmSync(f); }
console.log(`Paquete: ${modulos.length} módulos → js/app.js (${Math.round(antes / 1024)} KB → ${Math.round(Buffer.byteLength(codigo) / 1024)} KB, v=${huella})`);
