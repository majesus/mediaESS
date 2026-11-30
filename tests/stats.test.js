/* Comprobación del motor estadístico frente a valores de referencia de SciPy/statsmodels
 * calculados sobre data/ess11_es.csv. Ejecutar con: node tests/stats.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const S = require('../assets/js/stats.js');
const root = path.join(__dirname, '..');
const rows = fs.readFileSync(path.join(root, 'data/ess11_es.csv'), 'utf8').trim().split(/\r?\n/).map(l => l.split(','));
const H = rows.shift(), col = k => rows.map(r => r[H.indexOf(k)]);
const num = k => col(k).map(x => x === 'NA' || x === '' ? NaN : Number(x));
let ok = 0; const near = (a, b, tol, msg) => { assert(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`); ok++; };
const sexo = col('sexo'), fuma = col('fuma'), edt = col('edad_t');
const lv = v => [...new Set(v.filter(x => x !== 'NA' && x !== ''))].sort();
const cross = (r, c) => { const rl = lv(r), cl = lv(c); return rl.map(a => cl.map(b => r.reduce((n, _, i) => n + (r[i] === a && c[i] === b), 0))); };

// chi-cuadrado edad_t × fuma (sin corrección): X2 = 46,4769; gl = 4; p = 1,9597e-09
let c = S.chisqTest(cross(fuma, edt), false);
near(c.stat, 46.476860037199444, 1e-9, 'chi2'); near(c.p, 1.9596682706322705e-09, 1e-6, 'chi2 p'); assert.strictEqual(c.df, 4);
// 2×2 sexo × fuma: sin corrección X2 = 23,6612 (p = 1,1487e-06); con Yates X2 = 23,1179 (p = 1,5237e-06)
const t22 = cross(sexo, fuma);
c = S.chisqTest(t22, false); near(c.stat, 23.661249591719375, 1e-9, 'chi2 2x2'); near(c.p, 1.1487242755031179e-06, 1e-6, 'chi2 2x2 p');
c = S.chisqTest(t22, true); near(c.stat, 23.117881641168363, 1e-9, 'yates'); near(c.p, 1.5236710517816859e-06, 1e-6, 'yates p');
// binomial 408/1843 (un NA excluido) frente a 0,25: p = 0,0043445; IC exacto [0,202608; 0,241040]
const b = S.binomTest(408, 1843, 0.25);
near(b.p, 0.004344518664650361, 1e-8, 'binom p'); near(b.ci[0], 0.20260754490983918, 1e-7, 'binom lo'); near(b.ci[1], 0.2410397356465278, 1e-7, 'binom hi');
// t de Welch likrisk ~ sexo (Mujer − Hombre): t = −5,84952; gl = 1800,94; p = 5,8423e-09
const lr = num('likrisk'), g = v => lr.filter((x, i) => sexo[i] === v && !isNaN(x));
const t = S.tTest(g('Mujer'), g('Hombre'), false);
near(t.t, -5.84951828618624, 1e-9, 't'); near(t.df, 1800.9423842500235, 1e-8, 't df'); near(t.p, 5.842332121529971e-09, 1e-6, 't p');
// ANOVA i_fun ~ edad_t: F = 48,3931; p = 1,00857e-38
const fun = num('i_fun'), el = lv(edt);
const a = S.anovaOneWay(el.map(s => fun.filter((x, i) => edt[i] === s && !isNaN(x))));
near(a.F, 48.39311963179177, 1e-9, 'anova F'); near(a.p, 1.0085714367705325e-38, 1e-6, 'anova p');
// dos factores secuencial i_fun ~ edad_t + sexo + interacción (n = 1823): F(edad_t) = 48,3596; F(sexo) = 0,028475; p inter. = 0,44642
const keep = fun.map((x, i) => !isNaN(x) && edt[i] !== 'NA'), f = (v) => v.filter((_, i) => keep[i]), y = f(fun), sx = f(sexo), ed = f(edt);
const idx = (v, L) => v.map(x => L.indexOf(x));
const cA = S.dummies(idx(ed, el), el.length), cB = S.dummies(idx(sx, lv(sx)), 2);
let m = S.lmSequential(y, [{ name: 'edad_t', cols: cA }, { name: 'sexo', cols: cB }, { name: 'int', cols: S.interaction(cA, cB) }]);
near(m.rows[0].F, 48.359633, 1e-6, 'F edad_t'); near(m.rows[1].F, 0.028475, 1e-4, 'F sexo'); near(m.rows[1].p, 0.8660157, 1e-6, 'p sexo'); near(m.rows[2].p, 0.4464158, 1e-6, 'p inter');
m = S.lmSequential(y, [{ name: 'sexo', cols: cB }]);
near(m.rows[0].F, 0.0018423725, 1e-6, 'F sexo sola'); near(m.rows[0].p, 0.9657677, 1e-6, 'p sexo sola');
// correlación edad–netustm (n = 1480): r = −0,386119; p = 8,1952e-54
const ea = num('edad'), nt = num('netustm'), pr = ea.map((x, i) => [x, nt[i]]).filter(p => !isNaN(p[0]) && !isNaN(p[1]));
const r = S.corTest(pr.map(p => p[0]), pr.map(p => p[1])); near(r.r, -0.3861186125258878, 1e-9, 'r'); near(r.p, 8.195247826069887e-54, 1e-5, 'r p');
console.log(`OK · ${ok} comprobaciones superadas`);
