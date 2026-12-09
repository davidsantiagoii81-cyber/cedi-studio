// Regenera las librerías incluidas en vendor/ a partir de node_modules (npm install primero).
// Uso: npm run vendor     — luego prueba la app y las reglas antes de publicar.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';

const fbVersion = JSON.parse(readFileSync('node_modules/firebase/package.json', 'utf8')).version;
mkdirSync('vendor/three', { recursive: true });
mkdirSync('vendor/firebase', { recursive: true });

// Three.js: un solo archivo minificado con únicamente los complementos que usa la app
await build({ entryPoints: ['scripts/three-entrada.js'], bundle: true, format: 'esm', minify: true, legalComments: 'none', outfile: 'vendor/three/three.min.js' });
copyFileSync('node_modules/three/LICENSE', 'vendor/three/LICENSE');

// Firebase: los módulos ESM oficiales, apuntando a la copia local en lugar de gstatic
for (const m of ['app', 'auth', 'firestore', 'app-check']) {
  const src = readFileSync(`node_modules/firebase/firebase-${m}.js`, 'utf8')
    .replaceAll(`https://www.gstatic.com/firebasejs/${fbVersion}/firebase-app.js`, './firebase-app.js');
  if (src.includes('gstatic.com')) throw new Error(`firebase-${m}.js todavía apunta a gstatic`);
  writeFileSync(`vendor/firebase/firebase-${m}.js`, src);
}
console.log(`vendor/ actualizado: three ${JSON.parse(readFileSync('node_modules/three/package.json', 'utf8')).version}, firebase ${fbVersion}`);
