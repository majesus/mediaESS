/* Motor multivariante (assets/js/ml.js) frente a scikit-learn, SciPy y statsmodels.
 * Las referencias están en tests/ml_fixture.json (se regeneran con python3 tests/ml_crosscheck.py).
 * Ejecutar con: node tests/ml.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert'), ML = require('../assets/js/ml.js');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'ml_fixture.json'), 'utf8'));
let ok = 0;
const near = (a, b, tol, msg) => { assert(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`); ok++; };
function ari(a, b) { // índice de Rand ajustado
  const n = a.length, tab = {}, ra = {}, rb = {};
  a.forEach((x, i) => { const k = x + '|' + b[i]; tab[k] = (tab[k] || 0) + 1; ra[x] = (ra[x] || 0) + 1; rb[b[i]] = (rb[b[i]] || 0) + 1; });
  const c2 = x => x * (x - 1) / 2, sc = Object.values(tab).reduce((s, v) => s + c2(v), 0), sa = Object.values(ra).reduce((s, v) => s + c2(v), 0), sb = Object.values(rb).reduce((s, v) => s + c2(v), 0), e = sa * sb / c2(n);
  return (sc - e) / ((sa + sb) / 2 - e);
}
// ---- k-means e índices internos
const { Z } = ML.zscore(F.items), km = F.kmeans, mine = ML.kmeans(Z, km.k, { nstart: 30, seed: 5 });
assert(mine.wss <= km.inertia * 1.0005, `inercia ${mine.wss} > ${km.inertia}`); ok++;
near(ML.silhouette(Z, km.labels, { max: 10000 }).mean, km.sil, 1e-9, 'silueta');
near(ML.calinskiHarabasz(Z, km.labels, km.k), km.ch, 1e-9, 'Calinski-Harabasz');
near(ML.daviesBouldin(Z, km.labels, km.k), km.db, 1e-9, 'Davies-Bouldin');
// ---- PCA
const pc = ML.pca(Z, 3); pc.explained.slice(0, 3).forEach((v, i) => near(v, F.pca.explained[i], 1e-8, 'PCA varianza ' + i));
pc.loadings.forEach((v, i) => v.forEach((x, j) => near(Math.abs(x), F.pca.loadings_abs[i][j], 1e-6, 'PCA carga')));
// ---- Ward
[3, 4].forEach(k => { const lab = ML.cutree(ML.ward(F.ward.X), k); assert(Math.abs(ari(lab, F.ward['cut' + k]) - 1) < 1e-12, 'Ward k=' + k); ok++; });
// ---- HDBSCAN (los empates en el árbol generador mínimo pueden reasignar algún punto fronterizo: ARI > 0,98 y ruido idéntico)
['hdb_a', 'hdb_b', 'hdb_ess'].forEach(nm => { const d = F[nm], h = ML.hdbscan(d.X, { minClusterSize: d.mcs }), allNoise = d.labels.every(l => l < 0), a = allNoise ? (h.labels.every(l => l < 0) ? 1 : 0) : ari(h.labels, d.labels); assert(a > 0.98, `${nm}: ARI ${a}`); ok++; assert.deepStrictEqual(h.labels.map(l => l < 0), d.labels.map(l => l < 0), nm + ' ruido'); ok++; });
// ---- regresiones
const R = F.reg;
function cmp(res, ref, nm, tol) { res.coef.forEach((c, j) => { near(c.b, ref.b[j], tol, nm + ' b' + j); near(c.se, ref.se[j], tol, nm + ' se' + j); near(c.p, ref.p[j], Math.max(tol, 1e-6), nm + ' p' + j); }); }
const ols = ML.glm(R.y, R.X, { family: 'gaussian' }); cmp(ols, R.ols, 'MCO', 1e-8); near(ols.r2, R.ols.r2, 1e-9, 'R2'); near(ols.r2adj, R.ols.r2adj, 1e-9, 'R2 aj'); near(ols.aic, R.ols.aic + 2, 1e-8, 'AIC MCO (convención de R: cuenta σ²)');
const lg = ML.glm(R.yf, R.X, { family: 'binomial' }); cmp(lg, R.logit, 'logit', 1e-6); near(lg.deviance, R.logit.dev, 1e-8, 'dev logit'); near(lg.nullDeviance, R.logit.null, 1e-8, 'null logit'); near(lg.aic, R.logit.aic, 1e-8, 'AIC logit');
const po = ML.glm(R.yd, R.X, { family: 'poisson' }); cmp(po, R.pois, 'Poisson', 1e-6); near(po.deviance, R.pois.dev, 1e-8, 'dev Poisson'); near(po.aic, R.pois.aic, 1e-6, 'AIC Poisson');
const wd = R.wls_design, dg = ML.glm(R.y, R.X, { family: 'gaussian', w: wd.w, strata: wd.strata, psu: wd.psu });
dg.coef.forEach((c, j) => { near(c.b, wd.b[j], 1e-8, 'WLS b' + j); near(c.se, wd.se[j], 1e-8, 'sándwich se' + j); }); assert.strictEqual(dg.df, wd.df); ok++;
const od = ML.polr(R.yo, R.X.map(r => r.slice(1)), 4);
od.coef.forEach((c, j) => { near(c.b, R.ord.b[j], 2e-3, 'ordinal b' + j); near(c.se, R.ord.se[j], 2e-2, 'ordinal se' + j); });
od.thresholds.forEach((c, j) => near(c.b, R.ord.th[j], 2e-3, 'umbral ' + j)); near(od.loglik, R.ord.ll, 1e-6, 'logver ordinal');
// ---- contrastes conjuntos de Wald por variable (F parcial / tipo II en MCO; χ² en logística y ordinal; F con los gl del diseño en el sándwich)
const WG = R.wald, bOf = r => r.coef.map(c => c.b);
Object.entries(WG.groups).forEach(([g, idx]) => {
  const wo = ML.wald(bOf(ols), ols.V, idx, ols.df); assert.strictEqual(wo.kind, 'F'); near(wo.stat, WG.ols[g].F, 1e-8, 'F parcial MCO ' + g); near(wo.p, WG.ols[g].p, 1e-8, 'p F parcial MCO ' + g); near(wo.stat, WG.ols[g].F_sm, 1e-8, 'F Wald statsmodels ' + g); ok++;
  const wl = ML.wald(bOf(lg), lg.V, idx, lg.df); assert.strictEqual(wl.kind, 'chi2'); near(wl.stat, WG.logit[g].chi2, 1e-5, 'χ² Wald logit ' + g); near(wl.p, WG.logit[g].p, 1e-5, 'p Wald logit ' + g); ok++;
  const wdg = ML.wald(bOf(dg), dg.V, idx, dg.df); near(wdg.stat, WG.design[g].F, 1e-8, 'F Wald diseño ' + g); near(wdg.p, WG.design[g].p, 1e-8, 'p Wald diseño ' + g); near(wdg.df, WG.design[g].df, 0, 'gl diseño ' + g); ok++;
  const wor = ML.wald(od.coef.map(c => c.b), od.V, idx.map(i => i - 1), Infinity); near(wor.stat, WG.ord[g].chi2, 3e-2, 'χ² Wald ordinal ' + g); near(wor.p, WG.ord[g].p, 3e-2, 'p Wald ordinal ' + g); ok++;
});
// el contraste conjunto no depende de la categoría de referencia: recodificar estudios con otra referencia da el mismo F
{ const X2 = R.X.map(r => { const med = r[3], sup = r[4], bas = 1 - med - sup; return [r[0], r[1], r[2], bas, sup]; }), o2 = ML.glm(R.y, X2, { family: 'gaussian' }); near(ML.wald(bOf(o2), o2.V, [3, 4], o2.df).stat, WG.ols.estudios.F, 1e-8, 'F de estudios invariante a la referencia'); }
// ---- limpieza de NA
const pr = ML.prepare([{ k: 'a', v: [1, 2, null, 4] }, { k: 'b', v: [1, null, null, 3] }, { k: 'c', v: [5, 5, 5, 5] }], { na: 'listwise', maxNA: 0.6 });
assert.deepStrictEqual(pr.idx, [0, 3]); assert.deepStrictEqual(pr.vars, ['a', 'b']); assert(pr.dropped.some(d => d.k === 'c')); ok += 3;
const pm = ML.prepare([{ k: 'a', v: [1, 2, null, 4] }], { na: 'mean' }); near(pm.X[2][0], 7 / 3, 1e-12, 'imputación media'); assert.strictEqual(pm.report.imputed, 1); ok++;
// ---- spline cúbico restringido, nudos de Harrell y predicción lineal (valores de numpy.quantile y de la fórmula de Harrell)
{
  const xs = [2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
  [[3, [3, 21, 144]], [4, [2.5, 10.5, 44.5, 188.5]], [5, [2.5, 7.25, 21, 63.5, 188.5]]].forEach(([k, ref]) => { const kn = ML.rcsKnots(xs.slice().reverse(), k); kn.forEach((v, i) => near(v, ref[i], 1e-12, 'nudo RCS k=' + k)); ok += kn.length; });
  assert.strictEqual(ML.rcsKnots(xs, 6), null); ok++;
  near(ML.quantile7(xs, .1), 3, 1e-12, 'cuantil 0,10'); near(ML.quantile7(xs, .77), 78.8, 1e-9, 'cuantil 0,77'); ok += 2;
  const kn4 = [2.5, 10.5, 44.5, 188.5], REF = { 1: [1, 0, 0], 10: [10, 0.01219432882414152, 0], 40: [40, 1.52429110301769, 0.7420619435772922], 100: [100, 20.408253934703435, 14.614388675713956], 300: [300, 150.0483870967742, 114.84385478089955] };
  Object.keys(REF).forEach(x => { const b = ML.rcsBasis(+x, kn4); REF[x].forEach((v, i) => near(b[i], v, 1e-10, 'base RCS x=' + x)); ok += 3; });
  const pr2 = ML.predictRow([1, 2], [[4, 1], [1, 9]], [1, 3]); near(pr2.eta, 7, 1e-12, 'η'); near(pr2.se, Math.sqrt(4 + 2 * 3 * 1 + 9 * 9), 1e-12, 'EE de la predicción'); ok += 2;
}
console.log('OK · ' + ok + ' comprobaciones del motor multivariante superadas');
