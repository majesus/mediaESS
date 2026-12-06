/* Márgenes predictivos (ML.margins): propiedades internas del motor sobre datos reales de ESS11 (España y Portugal).
 * La coincidencia numérica con R survey (svypredmeans y el R exportado) se comprueba en tests/r-crosscheck5.js.
 * Ejecutar con: node tests/margins.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert'), ML = require('../assets/js/ml.js');
const L = fs.readFileSync(path.join(__dirname, '..', 'data', 'ess11_europa.csv'), 'utf8').trim().split(/\r?\n/), H = L[0].split(',');
const all = L.slice(1).map(l => { const v = l.split(','); return Object.fromEntries(H.map((h, i) => [h, v[i]])); }).filter(r => r.cntry === 'ES' || r.cntry === 'PT');
const cc = all.filter(r => r.fuma && r.sexo && r.edad && r.estudios && r.ppltrst);
const enc = r => [1, r.sexo === 'Mujer' ? 1 : 0, (+r.edad - 50) / 18, r.estudios === 'Medios' ? 1 : 0, r.estudios === 'Superiores' ? 1 : 0];
const X = cc.map(enc), y = cc.map(r => r.fuma === 'Sí' ? 1 : 0), w = cc.map(r => +r.anweight), S = cc.map(r => r.stratum), P = cc.map(r => r.psu);
const D = { w, strata: S, psu: P, fullStrata: all.map(r => r.stratum), fullPsu: all.map(r => r.psu) };
let ok = 0; const near = (a, b, tol, msg) => { assert(Math.abs(a - b) <= tol * Math.max(1e-12, Math.abs(b)), msg + ': ' + a + ' vs ' + b); ok++; };
for (const family of ['binomial', 'gaussian']) {
  const yy = family === 'binomial' ? y : cc.map(r => +r.ppltrst), g = ML.glm(yy, X, Object.assign({ family }, D));
  assert(!g.error && g.converged, family + ': ajuste');
  // 1) la varianza de diseño de la influencia de β reproduce la matriz sándwich de glm
  const IF = X.map((x, i) => { const e = x.reduce((s, v, j) => s + v * g.coef[j].b, 0), mu = family === 'binomial' ? 1 / (1 + Math.exp(-e)) : e, r = w[i] * (yy[i] - mu); return g.Ainv.map(row => row.reduce((s, a, l) => s + a * x[l], 0) * r); });
  const VIF = ML.designCov(IF, S, P, D.fullStrata, D.fullPsu);
  g.V.forEach((row, a) => row.forEach((v, b) => near(VIF[a][b], v, 1e-9, family + ' V[' + a + '][' + b + ']')));
  // 2) vía rápida (spec) ≡ vía general (funciones de escenario); diag ≡ diagonal de la completa
  const lv = [[0, 0], [1, 0], [0, 1]], scen = lv.map(v => r => { const q = r.slice(); q[3] = v[0]; q[4] = v[1]; return q; }), spec = lv.map(v => ({ cols: [3, 4], vals: v }));
  const base = Object.assign({ family, beta: g.coef.map(c => c.b), Ainv: g.Ainv, V: g.V, X, y: yy }, D);
  const a = ML.margins(Object.assign({ scen }, base)), b = ML.margins(Object.assign({ spec }, base)), d = ML.margins(Object.assign({ spec, diag: true }, base));
  a.m.forEach((m, k) => { near(b.m[k], m, 1e-12, family + ' margen spec ' + k); near(d.m[k], m, 1e-12, family + ' margen diag ' + k); near(d.se[k], Math.sqrt(a.V[k][k]), 1e-10, family + ' EE diag ' + k);
    a.V[k].forEach((v, k2) => { near(b.V[k][k2], v, 1e-10, family + ' V spec'); near(b.Vfull[k][k2], a.Vfull[k][k2], 1e-10, family + ' Vfull spec'); near(a.V[k][k2], a.Vmod[k][k2] + a.Vcov[k][k2], 1e-12, family + ' V = Vmod + Vcov'); }); });
  // 3) márgenes = media ponderada de las predicciones; con familia gaussiana y sin interacción, la diferencia de márgenes es el coeficiente y su EE el del coeficiente
  if (family === 'gaussian') { const c = ML.marginContrast(a, [-1, 0, 1]); near(c.est, g.coef[4].b, 1e-10, 'lineal: Δ = β'); near(c.se, g.coef[4].se, 1e-8, 'lineal: EE(Δ) = EE(β)'); }
  // 4) un perfil que fija todas las covariables no tiene variabilidad de composición: V = Vmod
  const fixAll = [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }], f = ML.margins(Object.assign({ spec: fixAll }, base));
  near(f.Vcov[0][0] + 1, 1, 1e-14, family + ' perfil completo: Vcov = 0'); near(f.V[0][0], f.Vmod[0][0], 1e-12, family + ' perfil completo: V = Vmod');
  const pr = ML.predictRow(g.coef.map(c => c.b), g.V, [1, 1, 0, 0, 1]), lin = family === 'binomial' ? 1 / (1 + Math.exp(-pr.eta)) : pr.eta, me = family === 'binomial' ? lin * (1 - lin) : 1;
  near(f.m[0], lin, 1e-12, family + ' perfil completo: predicción condicional'); near(Math.sqrt(f.V[0][0]), me * pr.se, 1e-9, family + ' perfil completo: EE por el método delta');
}
console.log('OK · ' + ok + ' comprobaciones de los márgenes predictivos superadas');
