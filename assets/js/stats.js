/* mediaESS · motor estadístico (sin dependencias)
 * Reproduce, con los mismos convenios que R, las pruebas del capítulo 6 de Chapman y Feit (2019):
 * chisq.test(), binom.test(), t.test(), aov()/anova(), pairwise.t.test() y cor.test().
 * Funciona en el navegador (window.Stats) y en Node (module.exports) para las pruebas automáticas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Stats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- funciones especiales
  function lgamma(x) {
    var c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
    x -= 1; var a = c[0], t = x + 7.5;
    for (var i = 1; i < 9; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function betacf(a, b, x) {
    var TINY = 1e-300, qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < TINY) d = TINY; d = 1 / d; var h = d;
    for (var m = 1; m <= 1000; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d;
      var del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break;
    }
    return h;
  }
  /** Beta incompleta regularizada I_x(a, b) */
  function ibeta(x, a, b) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  /** Gamma incompleta regularizada superior Q(a, x) */
  function gammq(a, x) {
    if (x <= 0) return 1;
    var gln = lgamma(a);
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 0; n < 1000; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-16) break; }
      return 1 - sum * Math.exp(-x + a * Math.log(x) - gln);
    }
    var b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (var i = 1; i < 1000; i++) {
      var an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
      var dl = d * c; h *= dl; if (Math.abs(dl - 1) < 1e-16) break;
    }
    return Math.exp(-x + a * Math.log(x) - gln) * h;
  }

  // ---------------------------------------------------------------- distribuciones
  /** P(T <= t) con df grados de libertad */
  function ptLower(t, df) {
    var p = 0.5 * ibeta(df / (df + t * t), df / 2, 0.5);
    return t > 0 ? 1 - p : p;
  }
  /** p bilateral de la t */
  function pT2(t, df) { return ibeta(df / (df + t * t), df / 2, 0.5); }
  /** cuantil de la t (bisección) */
  function qt(p, df) {
    var lo = -1e3, hi = 1e3;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (ptLower(mid, df) < p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  /** P(F > f) */
  function pF(F, d1, d2) { return !(F > 0) ? 1 : ibeta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2); }
  /** P(X² > x) */
  function pChi(x, k) { return gammq(k / 2, x / 2); }
  /** cuantil de la beta (bisección), para el IC de Clopper-Pearson */
  function qbeta(p, a, b) {
    var lo = 0, hi = 1;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (ibeta(mid, a, b) < p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  function lchoose(n, k) { return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1); }
  function dbinom(k, n, p) {
    if (p === 0) return k === 0 ? 1 : 0; if (p === 1) return k === n ? 1 : 0;
    return Math.exp(lchoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  function pbinom(k, n, p) { var s = 0; for (var i = 0; i <= k; i++) s += dbinom(i, n, p); return Math.min(1, s); }

  // ---------------------------------------------------------------- utilidades
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(a) { return sum(a) / a.length; }
  function variance(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return s / (a.length - 1); }
  function quantile(sorted, q) { // tipo 7 de R
    var h = (sorted.length - 1) * q, lo = Math.floor(h), hi = Math.ceil(h);
    return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
  }
  function summary(a) {
    var s = a.slice().sort(function (x, y) { return x - y; });
    return { n: s.length, min: s[0], q1: quantile(s, .25), med: quantile(s, .5), mean: mean(s), q3: quantile(s, .75), max: s[s.length - 1], sd: Math.sqrt(variance(s)) };
  }
  function groupStats(gs) {
    return gs.map(function (a) {
      var n = a.length, m = n ? mean(a) : NaN, v = n > 1 ? variance(a) : NaN;
      return { n: n, m: m, v: v, sd: Math.sqrt(v), ss: v * (n - 1) };
    });
  }

  // ---------------------------------------------------------------- chi-cuadrado
  /** chisq.test(tabla, correct) · tabla[fila][col] */
  function chisqTest(tab, correct) {
    var R = tab.length, C = tab[0].length, rs = [], cs = [], N = 0, i, j;
    for (i = 0; i < R; i++) { rs[i] = sum(tab[i]); N += rs[i]; }
    for (j = 0; j < C; j++) { cs[j] = 0; for (i = 0; i < R; i++) cs[j] += tab[i][j]; }
    var E = [], yates = 0, x2 = 0, low = 0;
    for (i = 0; i < R; i++) { E[i] = []; for (j = 0; j < C; j++) E[i][j] = rs[i] * cs[j] / N; }
    var useYates = !!correct && R === 2 && C === 2;
    if (useYates) { yates = 0.5; for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) yates = Math.min(yates, Math.abs(tab[i][j] - E[i][j])); }
    var res = [], stdres = [];
    for (i = 0; i < R; i++) {
      res[i] = []; stdres[i] = [];
      for (j = 0; j < C; j++) {
        var e = E[i][j]; if (e < 5) low++;
        x2 += e > 0 ? Math.pow(Math.abs(tab[i][j] - e) - yates, 2) / e : 0;
        res[i][j] = e > 0 ? (tab[i][j] - e) / Math.sqrt(e) : 0;
        var v = e * (1 - rs[i] / N) * (1 - cs[j] / N);
        stdres[i][j] = v > 0 ? (tab[i][j] - e) / Math.sqrt(v) : 0;
      }
    }
    var df = (R - 1) * (C - 1);
    return { stat: x2, df: df, p: pChi(x2, df), E: E, res: res, stdres: stdres, rs: rs, cs: cs, N: N, low: low,
      cells: R * C, yates: useYates, V: Math.sqrt((useYates ? chisqTest(tab, false).stat : x2) / (N * Math.min(R - 1, C - 1))) };
  }
  /** chisq.test(table(x)) · bondad de ajuste; p = proporciones teóricas (por defecto, equiprobable) */
  function chisqGof(counts, p) {
    var k = counts.length, N = sum(counts);
    p = p || counts.map(function () { return 1 / k; });
    var ps = sum(p); p = p.map(function (x) { return x / ps; });
    var x2 = 0, E = [], low = 0;
    for (var i = 0; i < k; i++) { E[i] = N * p[i]; if (E[i] < 5) low++; x2 += Math.pow(counts[i] - E[i], 2) / E[i]; }
    return { stat: x2, df: k - 1, p: pChi(x2, k - 1), E: E, N: N, low: low, res: counts.map(function (o, i) { return (o - E[i]) / Math.sqrt(E[i]); }) };
  }

  // ---------------------------------------------------------------- binomial exacta
  /** binom.test(x, n, p, alternative, conf.level) con el mismo cálculo del p bilateral que R */
  function binomTest(x, n, p0, alt, conf) {
    alt = alt || 'two.sided'; conf = conf || 0.95;
    var pv;
    if (alt === 'less') pv = pbinom(x, n, p0);
    else if (alt === 'greater') pv = x === 0 ? 1 : 1 - pbinom(x - 1, n, p0);
    else {
      var relErr = 1 + 1e-7, d = dbinom(x, n, p0), m = n * p0, i, y = 0;
      if (x === m) pv = 1;
      else if (x < m) {
        for (i = Math.ceil(m); i <= n; i++) if (dbinom(i, n, p0) <= d * relErr) y++;
        pv = pbinom(x, n, p0) + (y > 0 ? 1 - pbinom(n - y, n, p0) : 0);
      } else {
        for (i = 0; i <= Math.floor(m); i++) if (dbinom(i, n, p0) <= d * relErr) y++;
        pv = (y > 0 ? pbinom(y - 1, n, p0) : 0) + (1 - pbinom(x - 1, n, p0));
      }
      pv = Math.min(1, pv);
    }
    var lo, hi, a = 1 - conf;
    if (alt === 'less') { lo = 0; hi = x === n ? 1 : qbeta(1 - a, x + 1, n - x); }
    else if (alt === 'greater') { lo = x === 0 ? 0 : qbeta(a, x, n - x + 1); hi = 1; }
    else { lo = x === 0 ? 0 : qbeta(a / 2, x, n - x + 1); hi = x === n ? 1 : qbeta(1 - a / 2, x + 1, n - x); }
    return { x: x, n: n, p0: p0, est: x / n, p: pv, ci: [lo, hi], alt: alt, conf: conf,
      h: 2 * Math.asin(Math.sqrt(x / n)) - 2 * Math.asin(Math.sqrt(p0)) };
  }

  // ---------------------------------------------------------------- t de Student
  /** t.test(y ~ g) con dos grupos: a = grupo 1 (primer nivel), b = grupo 2. Diferencia = media(a) − media(b), como R. */
  function tTest(a, b, varEqual, conf) {
    conf = conf || 0.95;
    var s = groupStats([a, b]), A = s[0], B = s[1], se, df;
    if (varEqual) {
      df = A.n + B.n - 2;
      var vp = ((A.n - 1) * A.v + (B.n - 1) * B.v) / df;
      se = Math.sqrt(vp * (1 / A.n + 1 / B.n));
    } else {
      var sa = A.v / A.n, sb = B.v / B.n; se = Math.sqrt(sa + sb);
      df = (sa + sb) * (sa + sb) / (sa * sa / (A.n - 1) + sb * sb / (B.n - 1));
    }
    var diff = A.m - B.m, t = diff / se, q = qt(1 - (1 - conf) / 2, df);
    var sp = Math.sqrt(((A.n - 1) * A.v + (B.n - 1) * B.v) / (A.n + B.n - 2));
    return { t: t, df: df, p: pT2(t, df), diff: diff, ci: [diff - q * se, diff + q * se], se: se, g: s, d: diff / sp, varEqual: !!varEqual };
  }

  // ---------------------------------------------------------------- modelo lineal (anova secuencial, tipo I)
  /**
   * Ajusta y ~ términos con Gram-Schmidt modificado (columna a columna, en el orden de la fórmula),
   * igual que la descomposición QR de R: cada término se evalúa después de los anteriores.
   * terms: [{name, cols: [[...], ...]}]  (las columnas ya excluyen el nivel de referencia)
   */
  function lmSequential(y, terms) {
    var n = y.length, Q = [], qy = [], rows = [];
    function addCol(v) {
      var w = v.slice(), norm0 = Math.sqrt(dot(w, w));
      if (norm0 === 0) return false;
      for (var pass = 0; pass < 2; pass++) for (var j = 0; j < Q.length; j++) { var c = dot(Q[j], w); for (var i = 0; i < n; i++) w[i] -= c * Q[j][i]; }
      var nr = Math.sqrt(dot(w, w)); if (nr < 1e-7 * norm0) return false;   // columna redundante (aliased)
      for (i = 0; i < n; i++) w[i] /= nr; Q.push(w); qy.push(dot(w, y)); return true;
    }
    function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    var ones = []; for (var i = 0; i < n; i++) ones.push(1);
    addCol(ones);
    var tss = dot(y, y) - qy[0] * qy[0];
    terms.forEach(function (t) {
      var df = 0, ss = 0;
      t.cols.forEach(function (c) { if (addCol(c)) { df++; ss += qy[qy.length - 1] * qy[qy.length - 1]; } });
      rows.push({ name: t.name, df: df, ss: ss, ms: df ? ss / df : NaN });
    });
    var rss = tss - rows.reduce(function (a, r) { return a + r.ss; }, 0), dfr = n - Q.length, mse = rss / dfr;
    rows.forEach(function (r) { r.F = r.df ? r.ms / mse : NaN; r.p = r.df ? pF(r.F, r.df, dfr) : NaN; r.eta2p = r.ss / (r.ss + rss); r.eta2 = r.ss / tss; });
    return { rows: rows, res: { df: dfr, ss: rss, ms: mse }, tss: tss, n: n, rank: Q.length, r2: 1 - rss / tss };
  }
  /** columnas ficticias (contrastes de tratamiento) de un factor ya codificado como índices 0..k−1 */
  function dummies(codes, k) {
    var cols = [];
    for (var j = 1; j < k; j++) cols.push(codes.map(function (c) { return c === j ? 1 : 0; }));
    return cols;
  }
  function interaction(colsA, colsB) {
    var out = [];
    colsA.forEach(function (a) { colsB.forEach(function (b) { out.push(a.map(function (v, i) { return v * b[i]; })); }); });
    return out;
  }
  /** comparación anidada anova(m1, m2) */
  function compareModels(m1, m2) {
    var df = m1.res.df - m2.res.df, ss = m1.res.ss - m2.res.ss, F = (ss / df) / m2.res.ms;
    return { df: df, ss: ss, F: F, p: pF(F, df, m2.res.df) };
  }
  /** ANOVA de un factor + pairwise.t.test(pool.sd = TRUE, p.adjust = "bonferroni") + IC de cada media con el MSE común */
  function anovaOneWay(groups, conf) {
    conf = conf || 0.95;
    var st = groupStats(groups), N = 0, T = 0;
    st.forEach(function (g) { N += g.n; T += g.m * g.n; });
    var gm = T / N, ssb = 0, ssw = 0;
    st.forEach(function (g) { ssb += g.n * (g.m - gm) * (g.m - gm); ssw += g.n > 1 ? g.ss : 0; });
    var k = st.length, d1 = k - 1, d2 = N - k, mse = ssw / d2, F = (ssb / d1) / mse, m = k * (k - 1) / 2, pairs = [];
    for (var i = 0; i < k; i++) for (var j = i + 1; j < k; j++) {
      var se = Math.sqrt(mse * (1 / st[i].n + 1 / st[j].n)), t = (st[j].m - st[i].m) / se, p = pT2(t, d2);
      pairs.push({ i: i, j: j, diff: st[j].m - st[i].m, t: t, p: p, pb: Math.min(1, p * m) });
    }
    var q = qt(1 - (1 - conf) / 2, d2);
    st.forEach(function (g) { var h = q * Math.sqrt(mse / g.n); g.ci = [g.m - h, g.m + h]; });
    return { F: F, d1: d1, d2: d2, p: pF(F, d1, d2), ssb: ssb, ssw: ssw, mse: mse, eta2: ssb / (ssb + ssw), pairs: pairs, m: m, gm: gm, st: st };
  }

  // ---------------------------------------------------------------- correlación
  /** cor.test(x, y) de Pearson con IC por la transformación z de Fisher */
  function corTest(xs, ys, conf) {
    conf = conf || 0.95;
    var n = xs.length, mx = mean(xs), my = mean(ys), sxy = 0, sxx = 0, syy = 0;
    for (var i = 0; i < n; i++) { var a = xs[i] - mx, b = ys[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    var r = sxy / Math.sqrt(sxx * syy), df = n - 2, t = r * Math.sqrt(df / (1 - r * r));
    var z = 0.5 * Math.log((1 + r) / (1 - r)), se = 1 / Math.sqrt(n - 3), zq = qnorm(1 - (1 - conf) / 2);
    return { r: r, n: n, t: t, df: df, p: pT2(t, df), ci: [Math.tanh(z - zq * se), Math.tanh(z + zq * se)], b: sxy / sxx, a: my - sxy / sxx * mx };
  }
  function qnorm(p) { // Acklam
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00],
      b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01],
      c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00],
      d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  /** magnitud verbal del efecto según umbrales convencionales de Cohen */
  function magnitude(v, cuts) { var a = Math.abs(v); return a < cuts[0] ? 'despreciable' : a < cuts[1] ? 'pequeño' : a < cuts[2] ? 'moderado' : 'grande'; }

  return {
    lgamma: lgamma, ibeta: ibeta, gammq: gammq, ptLower: ptLower, pT2: pT2, qt: qt, pF: pF, pChi: pChi, qbeta: qbeta, qnorm: qnorm,
    dbinom: dbinom, pbinom: pbinom, sum: sum, mean: mean, variance: variance, quantile: quantile, summary: summary, groupStats: groupStats,
    chisqTest: chisqTest, chisqGof: chisqGof, binomTest: binomTest, tTest: tTest, lmSequential: lmSequential, dummies: dummies,
    interaction: interaction, compareModels: compareModels, anovaOneWay: anovaOneWay, corTest: corTest, magnitude: magnitude
  };
});
