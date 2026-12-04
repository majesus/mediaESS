/* Vuelca estimaciones de diseño calculadas por assets/js/stats.js para tests/svy_crosscheck.py. */
const fs = require('fs'), path = require('path'), S = require('../assets/js/stats.js');
const L = fs.readFileSync(path.join(__dirname, '../data/ess11_europa.csv'), 'utf8').trim().split(/\r?\n/), H = L.shift().split(',');
const R = L.map(l => l.split(',')), col = k => R.map(r => r[H.indexOf(k)]), num = k => col(k).map(x => x === '' ? null : +x);
const w = num('anweight'), h = col('stratum'), c = col('psu'), cn = col('cntry'), cs = [...new Set(cn)].sort();
const sub = (a, p) => p === 'ALL' ? a : a.filter((_, i) => cn[i] === p);
const y01 = (k, lv) => col(k).map(x => x === '' ? null : x === lv ? 1 : 0);
const out = { means: {}, gaps: {} };
for (const [k, y] of [['likrisk', num('likrisk')], ['netustm', num('netustm')], ['lrscale', num('lrscale')], ['fuma01', y01('fuma', 'Sí')]])
  for (const p of ['ALL', 'ES', 'DE', 'GB', 'IS', 'UA', 'CY']) { const e = S.svyMean(sub(y, p), sub(w, p), sub(h, p), sub(c, p)); out.means[k + '|' + p] = [e.m, e.se, e.deff]; }
for (const [k, g, a, b] of [['likrisk', 'sexo', 'Mujer', 'Hombre'], ['i_fun', 'edad_t', '15-29', '60-74']]) {
  const y = num(k), gg = col(g).map(x => x === a ? 0 : x === b ? 1 : null);
  for (const p of ['ALL', 'ES', 'FR', 'UA']) { const e = S.svyGap(sub(y, p), sub(w, p), sub(h, p), sub(c, p), sub(gg, p)); out.gaps[[k, g, a, b, p].join('|')] = [e.m, e.se]; }
}
const lk = num('likrisk'), es = cs.map(p => S.svyMean(sub(lk, p), sub(w, p), sub(h, p), sub(c, p)));
out.wald = S.waldEqual(es.map(e => e.m), es.map(e => e.se)).stat;
process.stdout.write(JSON.stringify(out, null, 1));
