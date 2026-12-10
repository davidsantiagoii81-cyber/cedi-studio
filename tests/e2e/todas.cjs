// Corre todas las suites de punta a punta, una tras otra, y resume. Sale con código 1 si alguna falla.
// Uso: npm run test:e2e   ·   SUITES=senal,frio npm run test:e2e
const { spawnSync } = require('child_process');
const path = require('path');
const TODAS = ['bodega3d', 'guias', 'intv', 'grupos', 'pc', 'sec', 'senal', 'frio', 'eq', 'escalera', 'robustez', 'ruta', 'profesional'];
const suites = process.env.SUITES ? process.env.SUITES.split(',') : TODAS;
const resumen = [];
for (const s of suites) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, 'e2e.cjs'), s], { encoding: 'utf8', timeout: 15 * 60e3 });
  const out = (r.stdout || '') + (r.stderr || '');
  const ok = (out.match(/✔/g) || []).length, mal = (out.match(/✘/g) || []).length;
  const bien = r.status === 0 && mal === 0;
  resumen.push({ s, bien, ok, mal, seg: Math.round((Date.now() - t0) / 1000) });
  console.log(`${bien ? '✅' : '❌'} ${s.padEnd(12)} ${ok} bien · ${mal} mal · ${Math.round((Date.now() - t0) / 1000)} s`);
  if (!bien) console.log(out.split('\n').filter(l => /✘|FALLO|Error/.test(l)).slice(0, 15).join('\n'));
}
const fallas = resumen.filter(r => !r.bien).length;
console.log(fallas ? `\n${fallas} suite(s) con fallas` : `\nTodas las suites pasaron (${resumen.reduce((a, r) => a + r.ok, 0)} verificaciones)`);
process.exit(fallas ? 1 : 0);
