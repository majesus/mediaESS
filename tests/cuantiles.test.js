/* P1-1 · Cuantiles ponderados (S.wquantile): convención única Q(p) = mín{x : F_w(x) ≥ p} usada por los terciles ponderados,
 * los resúmenes descriptivos y los percentiles P10/P50/P90 del focal de los márgenes predictivos.
 * Ejecutar con: node tests/cuantiles.test.js  ·  con --dump <archivo.json> exporta los casos para tests/cuantiles-reference.R */
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict'), S = require('../assets/js/stats.js');
let ok = 0; const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); ok++; };
// referencia directa e independiente en JS: recorrido de la CDF ponderada valor a valor (sin la tolerancia de 1e-12)
const naive = (x, w, p) => { const v = [...new Set(x)].sort((a, b) => a - b), W = w.reduce((s, z) => s + z, 0); return p.map(pp => v.find(u => x.reduce((s, xi, i) => s + (xi <= u ? w[i] : 0), 0) / W >= pp - 1e-15) ?? v.at(-1)); };
const P = [.1, .25, 1 / 3, .5, 2 / 3, .9];
const cases = [];
// 1) pesos muy desiguales: el cuantil ponderado difiere del simple
{ const x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], w = [50, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  eq(S.wquantile(x, w, [.1, .5, .9]), [1, 1, 5], 'pesos desiguales'); assert.notEqual(S.quantile(x.slice().sort((a, b) => a - b), .5), 1); ok++; cases.push({ nombre: 'pesos muy desiguales', x, w, p: P }); }
// 2) empates: P10 = P50 = 3
{ const x = [3, 3, 3, 3, 7, 9], w = [1, 1, 1, 1, 1, 1]; eq(S.wquantile(x, w, [.1, .5, .9]), [3, 3, 9], 'empates'); cases.push({ nombre: 'empates', x, w, p: P }); }
// 3) variable constante: P10 = P90 (no existe el contraste extremo)
{ const x = [5, 5, 5, 5], w = [2, 1, 3, 1]; eq(S.wquantile(x, w, [.1, .9]), [5, 5], 'constante'); cases.push({ nombre: 'constante', x, w, p: P }); }
// 4) bordes: p exactamente en un salto de la CDF y valor mínimo con más peso que p (aquí survey 4.2.1 devuelve el segundo valor)
{ const x = [1, 2, 3, 4], w = [1, 1, 1, 1]; eq(S.wquantile(x, w, [.25, .5, .75, 1]), [1, 2, 3, 4], 'salto exacto'); cases.push({ nombre: 'saltos exactos', x, w, p: [.25, .5, .75, 1] });
  const y = [1, 2, 2, 3, 4, 5], v = [10, 1, 1, 1, 1, 30]; eq(S.wquantile(y, v, [.1]), [1], 'p < F(x(1))'); cases.push({ nombre: 'p menor que F del mínimo', x: y, w: v, p: [.1, .5, .9] }); }
// 5) valores perdidos y pesos no positivos se excluyen; sin w, todos los pesos iguales
{ eq(S.wquantile([1, NaN, 3, null, 5], [1, 1, 1, 1, 0], [.5]), [1], 'excluye perdidos y peso 0'); eq(S.wquantile([4, 1, 3, 2], null, [.5]), [2], 'sin pesos'); }
// 6) datos reales: edad con anweight en España (base de los márgenes) y casos pseudoaleatorios con pesos desiguales
{ const L = fs.readFileSync(path.join(__dirname, '..', 'data', 'ess11_europa.csv'), 'utf8').trim().split(/\r?\n/), H = L[0].split(','), ix = k => H.indexOf(k);
  const rows = L.slice(1).map(l => l.split(',')).filter(v => v[ix('cntry')] === 'ES' && v[ix('edad')] !== '' && +v[ix('anweight')] > 0);
  const x = rows.map(v => +v[ix('edad')]), w = rows.map(v => +v[ix('anweight')]);
  eq(S.wquantile(x, w, P), naive(x, w, P), 'edad ponderada (ES) frente al recorrido directo'); cases.push({ nombre: 'edad ESS11 España con anweight', x, w, p: P });
  let sd = 7; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let r = 0; r < 20; r++) { const n = 5 + Math.floor(rnd() * 60), xx = Array.from({ length: n }, () => Math.floor(rnd() * 11)), ww = Array.from({ length: n }, () => Math.exp(3 * rnd())); eq(S.wquantile(xx, ww, P), naive(xx, ww, P), 'aleatorio ' + r); cases.push({ nombre: 'aleatorio ' + r, x: xx, w: ww, p: P }); } }
// 7) los terciles de la consola y los resúmenes descriptivos comparten la convención
{ const x = [1, 2, 2, 3, 9, 9, 9], w = [5, 1, 1, 1, 1, 1, 1], ws = S.weightedSummary(x, w); eq([ws.q1, ws.med, ws.q3], S.wquantile(x, w, [.25, .5, .75]), 'weightedSummary usa la misma función'); }
cases.forEach(c => { c.js = S.wquantile(c.x, c.w, c.p); });
const di = process.argv.indexOf('--dump'); if (di > 0) fs.writeFileSync(process.argv[di + 1], JSON.stringify(cases));
console.log('OK · ' + ok + ' comprobaciones de cuantiles ponderados superadas');
