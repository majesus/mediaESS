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

// ---- Auditoría del PR 52: Poisson, perfiles extremos y contrastes múltiples ----
const ST = require('../assets/js/stats.js');
const ccP = all.filter(r => r.dosprt !== '' && r.dosprt !== undefined && r.sexo && r.edad && r.estudios);
const XP = ccP.map(enc), yP = ccP.map(r => +r.dosprt), DP = { w: ccP.map(r => +r.anweight), strata: ccP.map(r => r.stratum), psu: ccP.map(r => r.psu), fullStrata: D.fullStrata, fullPsu: D.fullPsu };
{ // Poisson (cuasi-Poisson con diseño): sándwich, margen = media ponderada de exp(xβ), perfil completo por el método delta, contrastes en la escala del recuento
  const g = ML.glm(yP, XP, Object.assign({ family: 'poisson', quasi: true }, DP)); assert(!g.error && g.converged, 'Poisson: ajuste');
  const b = g.coef.map(c => c.b), IF = XP.map((x, i) => { const mu = Math.exp(x.reduce((s, v, j) => s + v * b[j], 0)), r = DP.w[i] * (yP[i] - mu); return g.Ainv.map(row => row.reduce((s, a, l) => s + a * x[l], 0) * r); });
  const VIF = ML.designCov(IF, DP.strata, DP.psu, DP.fullStrata, DP.fullPsu); g.V.forEach((row, a) => row.forEach((v, c) => near(VIF[a][c], v, 1e-9, 'Poisson V[' + a + '][' + c + ']')));
  const base = Object.assign({ family: 'poisson', beta: b, Ainv: g.Ainv, V: g.V, X: XP, y: yP }, DP), lv = [[0, 0], [1, 0], [0, 1]], spec = lv.map(v => ({ cols: [3, 4], vals: v }));
  const scen = lv.map(v => r => { const q = r.slice(); q[3] = v[0]; q[4] = v[1]; return q; }), a = ML.margins(Object.assign({ scen }, base)), m = ML.margins(Object.assign({ spec }, base));
  const W = DP.w.reduce((s, v) => s + v, 0);
  lv.forEach((v, k) => { const man = XP.reduce((s, x, i) => { const q = x.slice(); q[3] = v[0]; q[4] = v[1]; return s + DP.w[i] * Math.exp(q.reduce((t, z, j) => t + z * b[j], 0)); }, 0) / W;
    near(m.m[k], man, 1e-12, 'Poisson: margen = media ponderada de exp(xβ) ' + k); near(a.m[k], m.m[k], 1e-12, 'Poisson: spec ≡ escenarios ' + k); m.V[k].forEach((x, k2) => near(x, a.V[k][k2], 1e-10, 'Poisson: V spec')); assert(m.m[k] > 0); });
  const c = ML.marginContrast(m, [-1, 0, 1]); near(c.est, m.m[2] - m.m[0], 1e-12, 'Poisson: Δ en recuentos, sin exp()'); assert(Math.abs(c.est - Math.exp(b[4])) > 0.05, 'Poisson: Δ no es la razón de tasas');
  const f = ML.margins(Object.assign({ spec: [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }] }, base)), pr = ML.predictRow(b, g.V, [1, 1, 0, 0, 1]);
  near(f.m[0], Math.exp(pr.eta), 1e-12, 'Poisson: perfil completo = exp(η)'); near(Math.sqrt(f.V[0][0]), Math.exp(pr.eta) * pr.se, 1e-9, 'Poisson: EE del perfil = μ·EE(η)'); near(f.Vcov[0][0] + 1, 1, 1e-14, 'Poisson: perfil completo sin variabilidad de composición');
}
{ // perfiles extremos (logística): edad tipificada a ±6 DE y a ±40 DE (extrapolación), con el resto fijado y con la composición observada
  const g = ML.glm(y, X, Object.assign({ family: 'binomial' }, D)), b = g.coef.map(c => c.b), base = Object.assign({ family: 'binomial', beta: b, Ainv: g.Ainv, V: g.V, X, y }, D);
  for (const z of [-40, -6, 6, 40]) {
    const all1 = ML.margins(Object.assign({ spec: [{ cols: [1, 2, 3, 4], vals: [1, z, 0, 1] }] }, base)), pr = ML.predictRow(b, g.V, [1, 1, z, 0, 1]), pz = 1 / (1 + Math.exp(-pr.eta));
    assert(all1.m[0] > 0 && all1.m[0] < 1 && Number.isFinite(all1.V[0][0]) && all1.V[0][0] >= 0, 'perfil extremo z = ' + z + ': margen en (0, 1) y varianza finita');
    near(all1.m[0], pz, 1e-12, 'perfil extremo z = ' + z + ': predicción condicional'); near(Math.sqrt(all1.V[0][0]) + 1, pz * (1 - pz) * pr.se + 1, 1e-12, 'perfil extremo z = ' + z + ': EE delta p(1−p)·EE(η)');
    const obs = ML.margins(Object.assign({ spec: [{ cols: [2], vals: [z] }] }, base)), dg = ML.margins(Object.assign({ spec: [{ cols: [2], vals: [z] }], diag: true }, base));
    assert(obs.m[0] > 0 && obs.m[0] < 1 && Number.isFinite(obs.V[0][0]) && obs.V[0][0] >= 0, 'perfil extremo z = ' + z + ' (composición observada)');
    near(dg.se[0] + 1, Math.sqrt(obs.V[0][0]) + 1, 1e-10, 'perfil extremo z = ' + z + ': vía diag ≡ completa'); ok++;
  }
}
{ // contrastes múltiples: coherencia lineal de estimaciones y covarianzas entre contrastes, y Holm como p.adjust(method = "holm")
  const g = ML.glm(y, X, Object.assign({ family: 'binomial' }, D)), b = g.coef.map(c => c.b), base = Object.assign({ family: 'binomial', beta: b, Ainv: g.Ainv, V: g.V, X, y }, D);
  const m = ML.margins(Object.assign({ spec: [[0, 0], [1, 0], [0, 1]].map(v => ({ cols: [3, 4], vals: v })) }, base));
  const L1 = [-1, 1, 0], L2 = [-1, 0, 1], L3 = [0, -1, 1], c1 = ML.marginContrast(m, L1), c2 = ML.marginContrast(m, L2), c3 = ML.marginContrast(m, L3);
  const cov12 = L1.reduce((s, a, k) => s + L2.reduce((t, bb, k2) => t + a * m.V[k][k2] * bb, 0), 0);
  near(c3.est, c2.est - c1.est, 1e-12, 'contrastes: Δ3 = Δ2 − Δ1'); near(c3.se * c3.se, c1.se * c1.se + c2.se * c2.se - 2 * cov12, 1e-10, 'contrastes: Var(Δ2 − Δ1) con la covarianza entre contrastes');
  // Holm frente a p.adjust(c(0.01, 0.04, 0.03, 0.005), "holm") = 0.03, 0.06, 0.06, 0.02 (R 4.x)
  const h = ST.holmAdjust([0.01, 0.04, 0.03, 0.005]); [0.03, 0.06, 0.06, 0.02].forEach((v, i) => near(h[i], v, 1e-12, 'Holm ' + i));
  // el caso de la auditoría: p = 0,030 con dos comparaciones → Holm 0,060 (no concluyente)
  near(ST.holmAdjust([0.03, 0.2])[0], 0.06, 1e-12, 'Holm: 0,030 con 2 comparaciones');
  const h1 = ST.holmAdjust([0.5, 0.9, 0.8]); h1.forEach(v => assert(v <= 1, 'Holm acotado en 1'));
}
// ---- P0-3: estados honestos de la varianza (sin falsa precisión ni t = est / 0) ----
{ const g = ML.glm(y, X, Object.assign({ family: 'binomial' }, D)), b = g.coef.map(c => c.b), base = Object.assign({ family: 'binomial', beta: b, Ainv: g.Ainv, V: g.V, X, y }, D);
  // escenarios idénticos: la diferencia es 0 con varianza 0 → EE nulo declarado, sin t ni IC
  const m = ML.margins(Object.assign({ spec: [{ cols: [3, 4], vals: [1, 0] }, { cols: [3, 4], vals: [1, 0] }] }, base)), c = ML.marginContrast(m, [-1, 1]);
  assert.equal(c.est, 0); assert.equal(c.se, 0); assert.equal(c.seEstado, 'nula'); ok += 3;
  // covarianza de β singular (todo ceros) y perfil completo: varianza 0 exacta, estado 'nula', no un EE positivo inventado
  const Z = g.V.map(r => r.map(() => 0)), s0 = ML.margins(Object.assign({}, base, { V: Z, spec: [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }] }));
  assert.equal(ML.marginContrast(s0, [1]).seEstado, 'nula'); const d0 = ML.margins(Object.assign({}, base, { V: Z, diag: true, spec: [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }] })); assert.equal(d0.se[0], 0); assert.equal(d0.seEstado[0], 'nula'); ok += 3;
  // varianza materialmente negativa (matriz no semidefinida): EE no estimable (NaN), nunca truncado a 0
  const Vneg = g.V.map((r, i) => r.map((v, j) => i === j ? -Math.abs(v) * 50 : 0)), n0 = ML.margins(Object.assign({}, base, { V: Vneg, spec: [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }] }));
  const cn = ML.marginContrast(n0, [1]); assert(Number.isNaN(cn.se) && cn.seEstado === 'negativa', 'varianza negativa → no estimable'); ok++;
  const dn = ML.margins(Object.assign({}, base, { V: Vneg, diag: true, spec: [{ cols: [1, 2, 3, 4], vals: [1, 0, 0, 1] }] })); assert(Number.isNaN(dn.se[0]) && dn.seEstado[0] === 'negativa'); ok++;
  // redondeo: una varianza de −2e−15 con escala 4e−4 se trunca a 0 (tolerancia documentada en Resultado.TOL_VAR)
  const fake = { m: [0.5, 0.5], V: [[1e-4, 1e-4 + 1e-15], [1e-4 + 1e-15, 1e-4]], Vabs: [[1e-4, 1e-4], [1e-4, 1e-4]] }, cr = ML.marginContrast(fake, [-1, 1]);
  assert.equal(cr.seEstado, 'nula'); assert.equal(cr.se, 0); ok += 2;
  // separación logística: coeficiente enorme → márgenes en [0, 1] y EE finito no negativo o no estimable, nunca negativo
  const bs = b.slice(); bs[1] = 40; const sp = ML.margins(Object.assign({}, base, { beta: bs, spec: [{ cols: [1], vals: [0] }, { cols: [1], vals: [1] }] }));
  sp.m.forEach(v => assert(v >= 0 && v <= 1)); const cs = ML.marginContrast(sp, [-1, 1]); assert(Number.isNaN(cs.se) || cs.se >= 0); assert(['ok', 'nula', 'negativa', 'noEst'].includes(cs.seEstado)); ok += 3;
}
console.log('OK · ' + ok + ' comprobaciones de los márgenes predictivos superadas');
