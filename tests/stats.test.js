/* Comprobación del motor estadístico frente a valores de referencia de R/SciPy/statsmodels.
 * Ejecutar con: node tests/stats.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const S = require('../assets/js/stats.js');
const root = path.join(__dirname, '..');
const rows = fs.readFileSync(path.join(root, 'data/seg_df.csv'), 'utf8').trim().split(/\r?\n/).map(l => l.split(',').map(x => x.replace(/^"|"$/g, '')));
const H = rows.shift(), col = k => rows.map(r => r[H.indexOf(k)]);
const num = k => col(k).map(Number), seg = col('Segment'), own = col('ownHome'), sub = col('subscribe');
let ok = 0; const near = (a, b, tol, msg) => { assert(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`); ok++; };
const lv = (v) => [...new Set(v)].sort();

// chi-cuadrado subscribe × Segment (sin corrección): X2 = 9,3173; gl = 3; p = 0,025356
const sl = lv(seg), tl = lv(sub);
let tab = tl.map(t => sl.map(g => rows.filter((_, i) => sub[i] === t && seg[i] === g).length));
let c = S.chisqTest(tab, false);
near(c.stat, 9.31730769, 1e-6, 'chi2'); near(c.p, 0.02535646769, 1e-8, 'chi2 p'); assert.strictEqual(c.df, 3);
// Segment × ownHome (ejercicio 1): X2 = 45,5; p < 0,001
tab = lv(own).map(t => sl.map(g => rows.filter((_, i) => own[i] === t && seg[i] === g).length));
near(S.chisqTest(tab, false).stat, 45.5, 0.1, 'chi2 ej1');
// binomial 40/300 frente a 0,10: p = 0,066483; IC exacto 9,70 %–17,71 %
const b = S.binomTest(40, 300, 0.10);
near(b.p, 0.06648294437631129, 1e-9, 'binom p'); near(b.ci[0], 0.09699221494432113, 1e-6, 'binom lo'); near(b.ci[1], 0.1771087625678681, 1e-6, 'binom hi');
// t de Welch income ~ ownHome: t = −3,2731; gl = 285,25; p = 0,0011947
const inc = num('income'), g = v => inc.filter((_, i) => own[i] === v);
const t = S.tTest(g('ownNo'), g('ownYes'), false);
near(t.t, -3.2730937289781212, 1e-8, 't'); near(t.df, 285.2521478876698, 1e-6, 't df'); near(t.p, 0.001194711753078004, 1e-9, 't p');
// ANOVA income ~ Segment: F = 81,828; p = 1,409e-38
const a = S.anovaOneWay(sl.map(s => inc.filter((_, i) => seg[i] === s)));
near(a.F, 81.828408, 1e-5, 'anova F'); assert(a.p < 1e-37 && a.p > 1e-39); ok++;
// dos factores secuencial: Segment + ownHome → F(ownHome) = 0,3096; p = 0,57836; interacción p = 0,76131
const idx = (v, L) => v.map(x => L.indexOf(x));
const cA = S.dummies(idx(seg, sl), 4), cB = S.dummies(idx(own, lv(own)), 2);
let m = S.lmSequential(inc, [{ name: 'Segment', cols: cA }, { name: 'ownHome', cols: cB }, { name: 'int', cols: S.interaction(cA, cB) }]);
near(m.rows[1].F, 0.309579, 1e-5, 'F ownHome'); near(m.rows[1].p, 0.5783649, 1e-6, 'p ownHome'); near(m.rows[2].p, 0.761308, 1e-5, 'p inter');
m = S.lmSequential(inc, [{ name: 'ownHome', cols: cB }]);
near(m.rows[0].F, 10.831742, 1e-5, 'F ownHome sola'); near(m.rows[0].p, 0.001118, 1e-5, 'p ownHome sola');
// correlación age–income: r = 0,51261; p = 1,6734e-21
const r = S.corTest(num('age'), inc); near(r.r, 0.5126103983507799, 1e-9, 'r'); assert(r.p < 2e-21 && r.p > 1.5e-21); ok++;
// 2×2 con corrección de Yates (subscribe × ownHome): X2 = 0,0104221; p = 0,91869
tab = tl.map(s2 => lv(own).map(o2 => rows.filter((_, i) => sub[i] === s2 && own[i] === o2).length));
c = S.chisqTest(tab, true); near(c.stat, 0.010422135, 1e-8, 'yates'); near(c.p, 0.9186861442778533, 1e-8, 'yates p');
console.log(`OK · ${ok} comprobaciones superadas`);
