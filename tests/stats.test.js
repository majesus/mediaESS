/* Comprobación del motor estadístico frente a valores de referencia de SciPy/statsmodels
 * calculados sobre las filas de España de data/ess11_europa.csv (idénticas a data/ess11_es.csv). Ejecutar con: node tests/stats.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const S = require('../assets/js/stats.js');
const root = path.join(__dirname, '..');
let rows = fs.readFileSync(path.join(root, 'data/ess11_europa.csv'), 'utf8').trim().split(/\r?\n/).map(l => l.split(','));
const H = rows.shift(); rows = rows.filter(r => r[H.indexOf('cntry')] === 'ES'); assert.strictEqual(rows.length, 1844);   // España: 1.844 filas
const col = k => rows.map(r => r[H.indexOf(k)] === '' ? 'NA' : r[H.indexOf(k)]);   // vacío = perdido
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
// colas extremas (A04): referencia R 4.6 binom.test; error relativo, no absoluto
const rel = (a, b, msg) => { assert(Math.abs(a / b - 1) < 1e-8, `${msg}: ${a} vs ${b}`); ok++; };
rel(S.binomTest(7500, 10000, .7, 'greater').p, 6.975367943577816e-29, 'binom cola 1');
rel(S.binomTest(7500, 10000, .7).p, 1.2870386612214575e-28, 'binom bilateral extremo');
rel(S.binomTest(190, 200, .5, 'greater').p, 1.4738538021486248e-44, 'binom cola 3');
rel(S.binomTest(10, 200, .5, 'less').p, S.binomTest(190, 200, .5, 'greater').p, 'binom simetria');
// t de Welch likrisk ~ sexo (Mujer − Hombre): t = −5,84952; gl = 1800,94; p = 5,8423e-09
const lr = num('likrisk'), g = v => lr.filter((x, i) => sexo[i] === v && !isNaN(x));
const t = S.tTest(g('Mujer'), g('Hombre'), false);
near(t.t, -5.84951828618624, 1e-9, 't'); near(t.df, 1800.9423842500235, 1e-8, 't df'); near(t.p, 5.842332121529971e-09, 1e-6, 't p');
// A06: datos constantes dentro de los grupos: la diferencia se describe, pero t, EE, IC, d y p no son estimables (t.test de R los rechaza)
const k30 = n => Array(n).fill(1), k30b = n => Array(n).fill(2);
for (const eqv of [true, false]) { const z = S.tTest(k30(30), k30b(30), eqv); assert.strictEqual(z.noInference, true); assert(Number.isNaN(z.p) && Number.isNaN(z.t) && Number.isNaN(z.d) && Number.isNaN(z.ci[0]) && Number.isNaN(z.se)); near(z.diff, -1, 1e-12, 'diff degenerada'); }
{ const z = S.tTest([1, 1, 1, 1], [1, 2, 3, 4], true); assert.strictEqual(z.noInference, false); assert(z.p > 0 && z.p < 1); }   // una sola varianza nula: el EE agrupado sí existe
{ const z = S.tTest([1e9, 1e9, 1e9], [1e9 + 1, 1e9 + 1, 1e9 + 1], true); assert.strictEqual(z.noInference, true); }   // casi constante a escala numérica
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

// ---- control por una tercera variable (statsmodels / SciPy) ----
const edC = col('edad_t'), est = col('estudios');
// CMH 2×2×K sexo × fuma | edad_t: X2 = 25,6712 (corrección de continuidad); OR_MH = 0,55388, IC [0,44125; 0,69526]; Breslow-Day = 4,4683 (gl 4; p = 0,34633)
const ok3 = (i) => sexo[i] !== 'NA' && fuma[i] !== 'NA' && edC[i] !== 'NA';
const strata = lv(edC).map(e => { const ix = rows.map((_, i) => i).filter(i => ok3(i) && edC[i] === e); const T = [[0, 0], [0, 0]]; const sl = lv(sexo), fl = lv(fuma); ix.forEach(i => T[sl.indexOf(sexo[i])][fl.indexOf(fuma[i])]++); return T; });
let h = S.cmhTest(strata, true);
near(h.stat, 25.671222596509878, 1e-9, 'CMH'); near(h.p, 4.0481890850596614e-07, 1e-6, 'CMH p'); near(h.or, 0.5538804287067909, 1e-9, 'OR MH');
near(h.orCI[0], 0.4412476174674704, 1e-6, 'OR lo'); near(h.orCI[1], 0.695263877151779, 1e-6, 'OR hi'); near(h.bd.stat, 4.468268743514433, 1e-9, 'Breslow-Day'); near(h.bd.p, 0.3463265850227455, 1e-7, 'BD p');
// CMH generalizado estudios × edad_t | sexo: X2 = 142,2537; gl = 8
const strata2 = lv(sexo).map(sx => { const el = lv(est), dl = lv(edC), T = el.map(() => dl.map(() => 0)); rows.forEach((_, i) => { if (sexo[i] === sx && est[i] !== 'NA' && edC[i] !== 'NA') T[el.indexOf(est[i])][dl.indexOf(edC[i])]++; }); return T; });
h = S.cmhTest(strata2, true); near(h.stat, 142.25366917412592, 1e-9, 'CMH general'); assert.strictEqual(h.df, 8);
// correlación parcial edad–netustm | polintr (n = 1479): r = −0,395042; t = −16,5208; p = 2,1757e-56
const pol = num('polintr'), tri = ea.map((x, i) => [x, nt[i], pol[i]]).filter(q => q.every(v => !isNaN(v)));
const pc = S.partialCor(tri.map(q => q[0]), tri.map(q => q[1]), tri.map(q => q[2]));
near(pc.r, -0.3950424531859914, 1e-9, 'r parcial'); near(pc.t, -16.5207890873103, 1e-8, 't parcial'); near(pc.p, 2.1757003987042275e-56, 1e-5, 'p parcial');
// mínimos cuadrados i_fun ~ edad * polintr (n = 1822)
const tr2 = ea.map((x, i) => [fun[i], x, pol[i]]).filter(q => q.every(v => !isNaN(v)));
const fit = S.olsFit(tr2.map(q => q[0]), [tr2.map(q => q[1]), tr2.map(q => q[2]), tr2.map(q => q[1] * q[2])]);
[5.403540018606429, -0.029049127115462158, -0.09539969243078457, 0.003094463795553804].forEach((b, i) => near(fit.beta[i], b, 1e-8, 'beta' + i));
[0.2153911562608941, 0.003920756707629178, 0.0886352711945674, 0.0016302877319008917].forEach((b, i) => near(fit.se[i], b, 1e-8, 'se' + i));
// IC de Wilson 171/968: [0,153920; 0,201942]
const w = S.wilson(171, 968); near(w[0], 0.15391955796323087, 1e-9, 'wilson lo'); near(w[1], 0.20194245603271893, 1e-9, 'wilson hi');
console.log(`OK · ${ok} comprobaciones superadas`);
