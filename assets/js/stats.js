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
    if (!(p > 0 && p < 1 && df > 0)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
    var hi = 1;
    while (ptLower(hi, df) < Math.max(p, 1-p) && hi < 1e15) hi *= 2;
    var lo = -hi;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (ptLower(mid, df) < p) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  /** P(F > f) */
  function pF(F, d1, d2) { if (!(d1 > 0) || !(d2 > 0) || !(F === F)) return NaN; /* dominio inválido: no estimable, nunca p = 1 */ if (F < -1e-12) return NaN; /* F negativa: estadístico inválido, no evidencia */ return F <= 0 ? 1 : ibeta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2); }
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
  /** P(X >= k) sumando directamente la cola superior: 1 − pbinom(k − 1) pierde toda la precisión relativa en colas extremas. */
  function pbinomUpper(k, n, p) { if (k <= 0) return 1; var s = 0; for (var i = n; i >= k; i--) s += dbinom(i, n, p); return Math.min(1, s); }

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
    return { stat: x2, df: k - 1, p: pChi(x2, k - 1), E: E, N: N, low: low, res: counts.map(function (o, i) { return (o - E[i]) / Math.sqrt(E[i]); }), stdres: counts.map(function (o, i) { return (o - E[i]) / Math.sqrt(E[i] * (1 - p[i])); }), probs: p };
  }

  // ---------------------------------------------------------------- binomial exacta
  /** binom.test(x, n, p, alternative, conf.level) con el mismo cálculo del p bilateral que R */
  function binomTest(x, n, p0, alt, conf) {
    alt = alt || 'two.sided'; conf = conf || 0.95;
    var pv;
    if (alt === 'less') pv = pbinom(x, n, p0);
    else if (alt === 'greater') pv = pbinomUpper(x, n, p0);
    else {
      var relErr = 1 + 1e-7, d = dbinom(x, n, p0), m = n * p0, i, y = 0;
      if (x === m) pv = 1;
      else if (x < m) {
        for (i = Math.ceil(m); i <= n; i++) if (dbinom(i, n, p0) <= d * relErr) y++;
        pv = pbinom(x, n, p0) + (y > 0 ? pbinomUpper(n - y + 1, n, p0) : 0);
      } else {
        for (i = 0; i <= Math.floor(m); i++) if (dbinom(i, n, p0) <= d * relErr) y++;
        pv = (y > 0 ? pbinom(y - 1, n, p0) : 0) + pbinomUpper(x, n, p0);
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
    var diff = A.m - B.m, sp = Math.sqrt(((A.n - 1) * A.v + (B.n - 1) * B.v) / (A.n + B.n - 2));
    // Datos esencialmente constantes (criterio de t.test de R: EE < 10·eps·max|media|): la diferencia se describe, pero t, p, IC y d
    // no son estimables. Un EE nulo no es evidencia de una diferencia «infinita».
    var scale = Math.max(Math.abs(A.m), Math.abs(B.m)), degenerate = !(se > 10 * 2.220446049250313e-16 * scale) || !isFinite(se) || !(df > 0);
    if (degenerate) return { t: NaN, df: varEqual ? df : NaN, p: NaN, diff: diff, ci: [NaN, NaN], se: NaN, g: s, d: NaN, varEqual: !!varEqual, noInference: true };
    var t = diff / se, q = qt(1 - (1 - conf) / 2, df);
    return { t: t, df: df, p: pT2(t, df), diff: diff, ci: [diff - q * se, diff + q * se], se: se, g: s, d: diff / sp, varEqual: !!varEqual, noInference: false };
  }

  // ---------------------------------------------------------------- modelo lineal (anova secuencial, tipo I)
  /**
   * Ajusta y ~ términos con Gram-Schmidt modificado (columna a columna, en el orden de la fórmula),
   * igual que la descomposición QR de R: cada término se evalúa después de los anteriores.
   * terms: [{name, cols: [[...], ...]}]  (las columnas ya excluyen el nivel de referencia)
   */
  function lmSequential(y, terms) {
    var n = y.length, Q = [], qy = [], rows = [];
    // E2 (auditoría post-PR 92): Y se centra antes de proyectar y la suma residual se acumula con los residuos explícitos;
    // tss = Σy² − n·ȳ² perdía toda la precisión al trasladar Y (Y + 10⁹ daba F y η² negativos).
    var ybar = 0, i; for (i = 0; i < n; i++) ybar += y[i]; ybar /= n;
    var yc = y.map(function (v) { return v - ybar; });
    function addCol(v) {
      var w = v.slice(), norm0 = Math.sqrt(dot(w, w));
      if (norm0 === 0) return false;
      for (var pass = 0; pass < 2; pass++) for (var j = 0; j < Q.length; j++) { var c = dot(Q[j], w); for (var i = 0; i < n; i++) w[i] -= c * Q[j][i]; }
      var nr = Math.sqrt(dot(w, w)); if (nr < 1e-7 * norm0) return false;   // columna redundante (aliased)
      for (i = 0; i < n; i++) w[i] /= nr; Q.push(w); qy.push(dot(w, yc)); return true;
    }
    function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
    var ones = []; for (i = 0; i < n; i++) ones.push(1);
    addCol(ones);
    var tss = dot(yc, yc);
    terms.forEach(function (t) {
      var df = 0, ss = 0;
      t.cols.forEach(function (c) { if (addCol(c)) { df++; ss += qy[qy.length - 1] * qy[qy.length - 1]; } });
      rows.push({ name: t.name, df: df, ss: ss, ms: df ? ss / df : NaN, aliased: t.cols.length > 0 && df === 0 });
    });
    // Residuos directos: e = yc − Σ (q_j·yc) q_j, con una segunda pasada de reortogonalización.
    var e = yc.slice();
    for (var pass = 0; pass < 2; pass++) for (var j = 0; j < Q.length; j++) { var c = dot(Q[j], e); for (i = 0; i < n; i++) e[i] -= c * Q[j][i]; }
    var rss = dot(e, e), dfr = n - Q.length;
    // E1: ajuste perfecto. Si la norma residual es del orden del error de redondeo de la escala centrada, no hay varianza residual
    // estimable (≠ residuo pequeño pero real); tampoco sin gl residuales ni con Y constante. Ninguna F, p ni η² parcial.
    var tol = Math.pow(64 * n * 2.220446049250313e-16, 2) * Math.max(tss, 1e-300);
    var perfect = !(tss > 0) || rss <= tol, noInf = perfect || !(dfr > 0);
    if (rss <= tol) rss = 0;
    var mse = noInf ? NaN : rss / dfr;
    rows.forEach(function (r) {
      r.F = r.df && !noInf ? r.ms / mse : NaN; r.p = r.df && !noInf ? pF(r.F, r.df, dfr) : NaN;
      r.eta2p = r.df && !noInf ? r.ss / (r.ss + rss) : NaN; r.eta2 = tss > 0 ? r.ss / tss : NaN;
    });
    return { rows: rows, res: { df: dfr, ss: rss, ms: mse }, tss: tss, n: n, rank: Q.length, r2: tss > 0 ? 1 - rss / tss : NaN, noInference: noInf,
      reason: !(tss > 0) ? 'la variable resultado es constante' : perfect ? 'dentro de cada combinación todos los valores coinciden (varianza residual nula)' : noInf ? 'no quedan grados de libertad residuales' : null };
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
    var df = m1.res.df - m2.res.df, ss = m1.res.ss - m2.res.ss, ok = df > 0 && !m2.noInference && m2.res.ms > 0, F = ok ? (ss / df) / m2.res.ms : NaN;
    return { df: df, ss: ss, F: F, p: ok ? pF(F, df, m2.res.df) : NaN, noInference: !ok };
  }
  /** ANOVA de un factor + pairwise.t.test(pool.sd = TRUE, p.adjust = "holm") + IC de cada media con el MSE común */
  /** Ajuste de Holm (control FWER, uniformemente menos conservador que Bonferroni). Los p no finitos se cuentan en la familia
   * planificada (m) pero su p ajustado es NaN: un contraste no estimable no es un contraste no significativo. */
  // Holm sobre la familia planificada: m cuenta también los contrastes no estimables (no se reduce retrospectivamente);
  // un p no finito o fuera de [0, 1] no es una entrada válida y su p ajustado queda NaN (no estimable).
  function holmAdjust(ps) {
    var m = ps.length, ix = ps.map(function (p, i) { return i; }).filter(function (i) { return typeof ps[i] === 'number' && isFinite(ps[i]) && ps[i] >= 0 && ps[i] <= 1; }).sort(function (a, b) { return ps[a] - ps[b]; }), out = ps.map(function () { return NaN; }), prev = 0;
    ix.forEach(function (i, r) { prev = Math.max(prev, Math.min(1, (m - r) * ps[i])); out[i] = prev; });
    return out;
  }
  function anovaOneWay(groups, conf) {
    conf = conf || 0.95;
    var st = groupStats(groups), N = 0, T = 0;
    st.forEach(function (g) { N += g.n; T += g.m * g.n; });
    var gm = T / N, ssb = 0, ssw = 0;
    st.forEach(function (g) { ssb += g.n * (g.m - gm) * (g.m - gm); ssw += g.n > 1 ? g.ss : 0; });
    var k = st.length, d1 = k - 1, d2 = N - k, mse = ssw / d2, F = (ssb / d1) / mse, m = k * (k - 1) / 2, pairs = [];
    var est = mse > 0 && d1 > 0 && d2 > 0; // varianza residual nula o sin gl: el contraste no es estimable (no es «no significativo»)
    if (!est) F = NaN;
    for (var i = 0; i < k; i++) for (var j = i + 1; j < k; j++) {
      var se = Math.sqrt(mse * (1 / st[i].n + 1 / st[j].n)), t = (st[j].m - st[i].m) / se, p = pT2(t, d2);
      pairs.push({ i: i, j: j, diff: st[j].m - st[i].m, t: t, p: est ? p : NaN, pb: NaN });
    }
    holmAdjust(pairs.map(function (q) { return q.p; })).forEach(function (a, i) { pairs[i].pb = a; });
    var q = qt(1 - (1 - conf) / 2, d2);
    // E02 (12-dic): sin varianza residual (o sin gl) no hay IC inferenciales; un intervalo [m, m] sería degenerado, no una certeza.
    st.forEach(function (g) { var h = q * Math.sqrt(mse / g.n); g.ci = est ? [g.m - h, g.m + h] : [NaN, NaN]; });
    return { F: F, d1: d1, d2: d2, p: est ? pF(F, d1, d2) : NaN, noInference: !est, reason: est ? null : (d2 > 0 && !(mse > 0) ? 'los valores son idénticos dentro de cada grupo (varianza residual nula)' : 'no quedan grados de libertad residuales'), ssb: ssb, ssw: ssw, mse: mse, eta2: ssb / (ssb + ssw), pairs: pairs, m: m, gm: gm, st: st };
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


  // ---------------------------------------------------------------- mínimos cuadrados y control por una tercera variable
  /** lm(y ~ cols): coeficientes con error estándar (la primera columna es la constante) */
  function olsFit(y, cols) {
    var n = y.length, k = cols.length + 1, X = [], i, j, l;
    for (i = 0; i < n; i++) { var r = [1]; for (j = 0; j < cols.length; j++) r.push(cols[j][i]); X.push(r); }
    var A = [], b = [];
    for (j = 0; j < k; j++) { A[j] = []; b[j] = 0; for (l = 0; l < k; l++) A[j][l] = 0; }
    for (i = 0; i < n; i++) for (j = 0; j < k; j++) { b[j] += X[i][j] * y[i]; for (l = 0; l < k; l++) A[j][l] += X[i][j] * X[i][l]; }
    var M = A.map(function (r, a) { var e = []; for (var c = 0; c < k; c++) e.push(a === c ? 1 : 0); return r.concat(e); });
    for (j = 0; j < k; j++) {
      var piv = j; for (i = j + 1; i < k; i++) if (Math.abs(M[i][j]) > Math.abs(M[piv][j])) piv = i;
      var tmp = M[j]; M[j] = M[piv]; M[piv] = tmp;
      var d = M[j][j]; for (l = 0; l < 2 * k; l++) M[j][l] /= d;
      for (i = 0; i < k; i++) if (i !== j) { var q = M[i][j]; if (q !== 0) for (l = 0; l < 2 * k; l++) M[i][l] -= q * M[j][l]; }
    }
    var inv = M.map(function (r) { return r.slice(k); }), beta = [];
    for (j = 0; j < k; j++) { beta[j] = 0; for (l = 0; l < k; l++) beta[j] += inv[j][l] * b[l]; }
    var rss = 0; for (i = 0; i < n; i++) { var f = 0; for (j = 0; j < k; j++) f += X[i][j] * beta[j]; rss += (y[i] - f) * (y[i] - f); }
    var df = n - k, mse = rss / df;
    return { beta: beta, se: inv.map(function (r, a) { return Math.sqrt(mse * r[a]); }), df: df, mse: mse, rss: rss, n: n };
  }
  /** correlación parcial de x e y controlando z (ppcor::pcor.test): t con n − 3 gl */
  function partialCor(x, y, z) {
    var n = x.length, rxy = corTest(x, y).r, rxz = corTest(x, z).r, ryz = corTest(y, z).r;
    var r = (rxy - rxz * ryz) / Math.sqrt((1 - rxz * rxz) * (1 - ryz * ryz)), df = n - 3, t = r * Math.sqrt(df / (1 - r * r));
    return { r: r, t: t, df: df, p: pT2(t, df), rxy: rxy, rxz: rxz, ryz: ryz, n: n };
  }
  /** IC de Wilson para una proporción */
  function wilson(k, n, conf) {
    var z = qnorm(1 - (1 - (conf || 0.95)) / 2), p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return [Math.max(0, c - h), Math.min(1, c + h)];
  }
  /** Cochran-Mantel-Haenszel para K tablas I × J (R: mantelhaen.test; con corrección de continuidad en 2 × 2) y,
   *  para 2 × 2 × K, razón de odds de Mantel-Haenszel con IC (Robins-Breslow-Greenland) y prueba de Breslow-Day. */
  function cmhTest(tabs, correct) {
    var I = tabs[0].length, J = tabs[0][0].length, d = (I - 1) * (J - 1), diff = [], cov = [], a, b, k, i, j, i2, j2;
    for (a = 0; a < d; a++) { diff[a] = 0; cov[a] = []; for (b = 0; b < d; b++) cov[a][b] = 0; }
    tabs.forEach(function (t) {
      var rs = t.map(sum), cs = [], N = sum(rs); for (j = 0; j < J; j++) { cs[j] = 0; for (i = 0; i < I; i++) cs[j] += t[i][j]; }
      if (N < 2) return;
      for (i = 0; i < I - 1; i++) for (j = 0; j < J - 1; j++) {
        diff[i * (J - 1) + j] += t[i][j] - rs[i] * cs[j] / N;
        for (i2 = 0; i2 < I - 1; i2++) for (j2 = 0; j2 < J - 1; j2++)
          cov[i * (J - 1) + j][i2 * (J - 1) + j2] += rs[i] * ((i === i2 ? N : 0) - rs[i2]) * cs[j] * ((j === j2 ? N : 0) - cs[j2]) / (N * N * (N - 1));
      }
    });
    var stat;
    if (d === 1) { var yt = correct && Math.abs(diff[0]) >= 0.5 ? 0.5 : 0; stat = Math.pow(Math.abs(diff[0]) - yt, 2) / cov[0][0]; }
    else {
      var M = cov.map(function (r, x) { return r.concat(diff[x]); });
      for (j = 0; j < d; j++) { var pv = j; for (i = j + 1; i < d; i++) if (Math.abs(M[i][j]) > Math.abs(M[pv][j])) pv = i; var tmp = M[j]; M[j] = M[pv]; M[pv] = tmp;
        for (i = 0; i < d; i++) if (i !== j) { var q = M[i][j] / M[j][j]; for (k = j; k <= d; k++) M[i][k] -= q * M[j][k]; } }
      stat = 0; for (j = 0; j < d; j++) stat += diff[j] * (M[j][d] / M[j][j]);
    }
    var out = { stat: stat, df: d, p: pChi(stat, d), K: tabs.length };
    if (I === 2 && J === 2) {
      var R = 0, Sx = 0, PR = 0, PS = 0, QR = 0, QS = 0, sel = [];
      tabs.forEach(function (t) {
        var A = t[0][0], B = t[0][1], C = t[1][0], D = t[1][1], N = A + B + C + D; if (N < 1) return;
        var P = (A + D) / N, Q = (B + C) / N, r1 = A * D / N, s1 = B * C / N;
        R += r1; Sx += s1; PR += P * r1; PS += P * s1; QR += Q * r1; QS += Q * s1; sel.push(t);
      });
      var orMH = R / Sx, se = Math.sqrt(PR / (2 * R * R) + (PS + QR) / (2 * R * Sx) + QS / (2 * Sx * Sx)), zq = qnorm(0.975);
      out.or = orMH; out.orCI = [Math.exp(Math.log(orMH) - zq * se), Math.exp(Math.log(orMH) + zq * se)];
      var bd = 0, kb = 0;
      sel.forEach(function (t) {
        var A = t[0][0], B = t[0][1], C = t[1][0], D = t[1][1], N = A + B + C + D, r1 = A + B, c1 = A + C;
        if (r1 === 0 || c1 === 0 || r1 === N || c1 === N) return;
        var lo = Math.max(0, r1 + c1 - N), hi = Math.min(r1, c1), qa = 1 - orMH, qb = N - r1 - c1 + orMH * (r1 + c1), qc = -orMH * r1 * c1, e1;
        if (Math.abs(qa) < 1e-12) e1 = -qc / qb;
        else { var disc = Math.sqrt(qb * qb - 4 * qa * qc), x1 = (-qb + disc) / (2 * qa), x2 = (-qb - disc) / (2 * qa); e1 = (x1 >= lo - 1e-9 && x1 <= hi + 1e-9) ? x1 : x2; }
        var v = 1 / (1 / e1 + 1 / (r1 - e1) + 1 / (c1 - e1) + 1 / (N - r1 - c1 + e1));
        bd += Math.pow(A - e1, 2) / v; kb++;
      });
      out.bd = { stat: bd, df: kb - 1, p: kb > 1 ? pChi(bd, kb - 1) : NaN };
    }
    return out;
  }

  /** magnitud verbal del efecto según umbrales convencionales de Cohen */
  function magnitude(v, cuts) { if (!Number.isFinite(v)) return "no estimable"; var a = Math.abs(v); return a < cuts[0] ? 'despreciable' : a < cuts[1] ? 'pequeño' : a < cuts[2] ? 'moderado' : 'grande'; }

  // ---------------------------------------------------------------- diseño muestral complejo (ESS)
  /* Estimador de Taylor de último conglomerado «with replacement», el de
   * survey::svydesign(ids = ~psu, strata = ~stratum, weights = ~anweight, nest = TRUE) con
   * options(survey.lonely.psu = "fail"). Todas las filas del diseño (también las que no pertenecen al
   * dominio o tienen Y perdida) definen estratos y conglomerados, como hace survey al restringir a un
   * dominio o con na.rm = TRUE; solo aportan cero al total linealizado. */
  function svyVar(z, h, c) {
    var strata = {}, i, k;
    for (i = 0; i < z.length; i++) { var sh = strata[h[i]] || (strata[h[i]] = {}); sh[c[i]] = (sh[c[i]] || 0) + z[i]; }
    var v = 0, nPsu = 0, nStr = 0, lonely = 0, nPsuAll = 0, nStrAll = 0;
    for (k in strata) {
      var tot = strata[k], zs = Object.keys(tot).map(function (q) { return tot[q]; }), m = zs.length;
      nStrAll++; nPsuAll += m;
      if (m < 2) { lonely++; continue; }
      var zb = sum(zs) / m, ss = 0; for (i = 0; i < m; i++) ss += (zs[i] - zb) * (zs[i] - zb);
      v += m / (m - 1) * ss; nPsu += m; nStr++;
    }
    if(lonely)throw Error('Diseño no estimable: '+lonely+' estratos con una sola PSU (política fail).');
    return { v: v, df: nPsu - nStr, nPsu: nPsuAll, nStrata: nStrAll, lonely: lonely };
  }
  // Conglomerados con al menos una observación válida en el dominio (≠ conglomerados del diseño, que definen los gl).
  function psuValid(idx, h, c) { var s = {}; idx.forEach(function (i) { s[h[i] + '\u0001' + c[i]] = 1; }); return Object.keys(s).length; }
  function supportDf(idx,h,c){return psuValid(idx,h,c)-new Set(idx.map(function(i){return h[i];})).size;}
  function conservative(m,se,df,conf){var ok=Number.isFinite(se)&&se>0&&df>0,q=ok?qt(1-(1-conf)/2,df):NaN;return {m:m,se:se,df:df,lo:m-q*se,hi:m+q*se,p:ok?pT2(m/se,df):NaN,noInference:!ok};}
  function wvar(y, w, idx, m) { // varianza ponderada de svyvar(): Σw(y−m)²/Σw · n/(n−1)
    var sw = 0, s = 0; idx.forEach(function (i) { sw += w[i]; s += w[i] * (y[i] - m) * (y[i] - m); });
    return idx.length > 1 ? s / sw * idx.length / (idx.length - 1) : NaN;
  }
  /** Media (o proporción si y es 0/1) ponderada en un dominio, con error típico de diseño.
   * y: número o null; w, h, c: peso, estrato y conglomerado de cada fila del diseño; dom: pertenencia al dominio (opcional). */
  function svyMean(y, w, h, c, dom, conf) {
    conf = conf || 0.95;
    var idx = [], sw = 0, swy = 0, i;
    for (i = 0; i < y.length; i++) if ((!dom || dom[i]) && y[i] !== null && isFinite(y[i]) && w[i] > 0) { idx.push(i); sw += w[i]; swy += w[i] * y[i]; }
    if (idx.length < 2) return null;
    var m = swy / sw, z = new Array(y.length).fill(0);
    idx.forEach(function (j) { z[j] = w[j] * (y[j] - m) / sw; });
    var d = svyVar(z, h, c), se = d.df >= 1 && d.v > 0 ? Math.sqrt(d.v) : NaN, q = d.df >= 1 ? qt(1 - (1 - conf) / 2, d.df) : NaN;
    var vsrs = wvar(y, w, idx, m) / idx.length, deff = vsrs > 0 ? d.v / vsrs : NaN;
    return { n: idx.length, m: m, se: se, df: d.df, ci: [m - q * se, m + q * se], sensitivity:conservative(m,se,Math.min(d.df,supportDf(idx,h,c)),conf),deff: deff, neff: deff > 0 ? idx.length / deff : NaN, sumW: sw, nPsu: d.nPsu, nPsuValid: psuValid(idx, h, c), nStrata: d.nStrata, lonely: d.lonely };
  }
  // IC de Wald en escala logit (método delta) para proporciones interiores.
  // En los extremos la varianza linealizada no identifica incertidumbre.
  function svyProp(y, w, h, c, dom, conf) {
    var e = svyMean(y, w, h, c, dom, conf);
    if (!e || !(e.m > 0 && e.m < 1) || !(e.se > 0)) return e;
    var q = qt(1 - (1 - (conf || .95)) / 2, e.df);
    var l = Math.log(e.m / (1 - e.m)), d = q * e.se / (e.m * (1 - e.m));
    e.ci = [1 / (1 + Math.exp(-(l - d))), 1 / (1 + Math.exp(-(l + d)))];
    if(!e.sensitivity.noInference){var ds=qt(1-(1-(conf||.95))/2,e.sensitivity.df)*e.se/(e.m*(1-e.m));e.sensitivity.lo=1/(1+Math.exp(-(l-ds)));e.sensitivity.hi=1/(1+Math.exp(-(l+ds)));}
    return e;
  }
  // Descripción de respuestas válidas, sin confundir no respuesta con cero.
  function weightedDistribution(y, w) {
    var counts = new Map(), n = 0, sw = 0, sw2 = 0;
    for (var i = 0; i < y.length; i++) {
      if (y[i] == null || !(w[i] > 0) || !isFinite(w[i])) continue;
      var r = counts.get(y[i]) || { value:y[i], n:0, weight:0 };
      r.n++; r.weight += w[i]; counts.set(y[i],r); n++; sw += w[i]; sw2 += w[i]*w[i];
    }
    return { n:n, missing:y.length-n, kish:sw2 ? sw*sw/sw2 : NaN, levels:Array.from(counts.values()).map(function (r) { return {value:r.value,n:r.n,prop:r.weight/sw}; }) };
  }
  // El formato numérico no acredita nivel de medida. Los códigos sin metadatos
  // se excluyen de análisis métricos hasta que el usuario declare su significado.
  function measurementType(name, d, numeric, declared) {
    d=d||{};var k=String(name).replace(/([a-z])([A-Z])/g,'$1_$2').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
    var id=d.type==='id'||/(^|_)(id|idno|identificador|identifier|uuid|guid|dni|nif|nie|matricula|passport|serial)(_|$)/.test(k)||/^(respondentid|userid|personid|customerid|participantid|caseid|recordid|interviewid|numero_de_registro|numero_registro)$/.test(k);
    var role=d.role||(/^(anweight|dweight|pspwght|pweight|psu|stratum|strata|survey_weight|peso_muestral|essround|edition|fieldwork|mode)$/.test(k)?k:null);
    if(id||declared==='id')return {measure:'id',type:'cat',hidden:true,role:role,locked:id};
    if(role)return {measure:'design',type:d.type==='cat'||!numeric&&d.type!=='num'?'cat':'num',hidden:true,role:role,locked:true};
    if(d.type==='num')return {measure:d.measure&&/^(quantitative|scale|ordinal)$/.test(d.measure)?d.measure:(d.unit?'quantitative':/^v_/.test(k)?'scale':'ordinal'),type:'num',hidden:false,locked:true};
    if(d.type==='cat')return {measure:/^(edad_t|estudios|ingresos)$/.test(k)?'ordinal':'nominal',type:'cat',hidden:false,locked:true};
    if(/^(cntry|country|pais)$/.test(k))return {measure:'nominal',type:'cat',hidden:false,locked:true};
    if(declared==='quantitative'&&numeric)return {measure:'quantitative',type:'num',hidden:false,locked:false};
    if(declared==='ordinal'&&numeric)return {measure:'ordinal',type:'cat',hidden:false,locked:false};
    if(declared==='nominal')return {measure:'nominal',type:'cat',hidden:false,locked:false};
    if(declared==='unknown'&&numeric)return {measure:'unknown',type:'cat',hidden:true,locked:false};
    if(!numeric||/(^|_)(sexo|gender|sex|categoria|category|tipo|type|grupo|group|codigo|code|postal|zip|region|provincia|estado|status|gndr)(_|$)/.test(k))return {measure:'nominal',type:'cat',hidden:false,locked:false};
    return {measure:'unknown',type:'cat',hidden:true,locked:false};
  }
  // Cuantiles de la distribución empírica ponderada (inversa de la CDF).
  // DE descriptiva de la distribución, no error típico ni estimador insesgado.
  // Cuantil ponderado: inversa de la función de distribución empírica ponderada, Q(p) = mín{x : F_w(x) ≥ p}. Coincide con
  // survey::svyquantile(qrule = "math") salvo si p < F_w(x₍₁₎): survey 4.2.1 (qs() con last() = 1) devuelve entonces x₍₂₎;
  // aquí, x₍₁₎. La referencia R de tests/cuantiles-reference.R implementa esta misma convención y documenta la diferencia.
  // La comparación acumulada admite una tolerancia de 1e-12 para que un error de redondeo en la suma de pesos no desplace
  // el cuantil al valor siguiente.
  // Es la única implementación de la consola: la usan los terciles ponderados, los resúmenes descriptivos y los
  // percentiles del predictor focal de los márgenes predictivos. rows: [{value, prop}] ordenadas por value.
  function invCdf(rows, p) { var c = 0; for (var i = 0; i < rows.length; i++) { c += rows[i].prop; if (c + 1e-12 >= p) return rows[i].value; } return rows[rows.length - 1].value; }
  /** Cuantiles ponderados de x (pesos w; sin w, todos iguales) en las probabilidades probs. Se excluyen valores no finitos y pesos no positivos. */
  function wquantile(x, w, probs) {
    var pr = [], tw = 0, i; for (i = 0; i < x.length; i++) { var wi = w ? w[i] : 1; if (typeof x[i] === 'number' && isFinite(x[i]) && wi > 0 && isFinite(wi)) { pr.push({ value: x[i], prop: wi }); tw += wi; } }
    if (!pr.length) return probs.map(function () { return NaN; });
    pr.sort(function (a, b) { return a.value - b.value; }); pr.forEach(function (r) { r.prop /= tw; });
    return probs.map(function (p) { return invCdf(pr, p); });
  }
  function weightedSummary(y, w) {
    var d = weightedDistribution(y.map(function(v){return typeof v === 'number' && isFinite(v) ? v : null;}), w);
    var a = d.levels.sort(function(x,z){return x.value-z.value;});
    if (!a.length) return null;
    function q(p, rows){return invCdf(rows||a,p);}
    var m=a.reduce(function(s,r){return s+r.value*r.prop;},0), q1=q(.25), q3=q(.75), iqr=q3-q1, med=q(.5), dev=a.map(function(r){return {value:Math.abs(r.value-med),prop:r.prop};}).sort(function(x,z){return x.value-z.value;});
    var inside=a.filter(function(r){return r.value>=q1-1.5*iqr && r.value<=q3+1.5*iqr;});
    return {n:d.n,missing:d.missing,mean:m,sd:Math.sqrt(a.reduce(function(s,r){return s+r.prop*Math.pow(r.value-m,2);},0)),min:a[0].value,max:a[a.length-1].value,q1:q1,med:med,q3:q3,iqr:iqr,mad:q(.5,dev),low:inside[0].value,high:inside[inside.length-1].value,extremes:a.filter(function(r){return r.value<inside[0].value||r.value>inside[inside.length-1].value;}).map(function(r){return r.value;})};
  }
  function ordinalSummary(levels, order){
    var pos=new Map((order||[]).map(function(v,i){return [String(v),i];})), a=levels.slice();
    if(pos.size&&a.every(r=>pos.has(String(r.value))))a.sort((x,y)=>pos.get(String(x.value))-pos.get(String(y.value)));
    else if(a.every(r=>String(r.value).trim()!==''&&Number.isFinite(Number(r.value)))&&new Set(a.map(r=>Number(r.value))).size===a.length)a.sort((x,y)=>Number(x.value)-Number(y.value));
    else return null;
    if(!a.length)return null;
    function q(p){var total=0;for(var r of a){total+=r.prop;if(total+1e-12>=p)return r.value;}return a[a.length-1].value;}
    return {q1:q(.25),med:q(.5),q3:q(.75),levels:a};
  }
  /** Diferencia de medias ponderadas entre dos dominios del mismo diseño (A − B), con su error típico de diseño. */
  function svyGap(y, w, h, c, g, conf) {
    conf = conf || 0.95;
    var A = [], B = [], sA = 0, sB = 0, yA = 0, yB = 0, i;
    for (i = 0; i < y.length; i++) if (y[i] !== null && isFinite(y[i]) && w[i] > 0) {
      if (g[i] === 0) { A.push(i); sA += w[i]; yA += w[i] * y[i]; } else if (g[i] === 1) { B.push(i); sB += w[i]; yB += w[i] * y[i]; }
    }
    if (A.length < 2 || B.length < 2) return null;
    var mA = yA / sA, mB = yB / sB, z = new Array(y.length).fill(0);
    A.forEach(function (j) { z[j] = w[j] * (y[j] - mA) / sA; });
    B.forEach(function (j) { z[j] = -w[j] * (y[j] - mB) / sB; });
    var d = svyVar(z, h, c), se = d.df >= 1 && d.v > 0 ? Math.sqrt(d.v) : NaN, diff = mA - mB, q = d.df >= 1 ? qt(1 - (1 - conf) / 2, d.df) : NaN;
    var t = se > 0 ? diff / se : NaN, vsrs = wvar(y, w, A, mA) / A.length + wvar(y, w, B, mB) / B.length;
    return { nA: A.length, nB: B.length, mA: mA, mB: mB, m: diff, se: se, df: d.df, t: t, p: d.df >= 1 ? pT2(t, d.df) : 2 * (1 - pnormLower(Math.abs(t))), ci: [diff - q * se, diff + q * se], sensitivity:conservative(diff,se,Math.min(d.df,supportDf(A,h,c),supportDf(B,h,c)),conf),deff: vsrs > 0 ? d.v / vsrs : NaN, n: A.length + B.length, nPsuA: psuValid(A, h, c), nPsuB: psuValid(B, h, c), nPsuValid: psuValid(A.concat(B), h, c) };
  }
  function pnormLower(x) { var q = 0.5 * gammq(0.5, x * x / 2); return x >= 0 ? 1 - q : q; }
  /** Contraste de Wald de igualdad entre estimaciones independientes (países: estratos disjuntos, covarianza nula). */
  function waldEqual(ms, ses, dfs) {
    var wts = ses.map(function (s) { return 1 / (s * s); }), sw = sum(wts), mbar = 0, i, x2 = 0;
    for (i = 0; i < ms.length; i++) mbar += wts[i] * ms[i] / sw;
    for (i = 0; i < ms.length; i++) x2 += wts[i] * (ms[i] - mbar) * (ms[i] - mbar);
    var df = ms.length - 1, out = { stat: x2, df: df, p: df > 0 ? pChi(x2, df) : NaN, mbar: mbar };
    // Con gl de diseño por estimación (dfs) el contraste es un F de Welch (1951) para K medias independientes con varianzas estimadas:
    // F = [X²/(K−1)] / [1 + 2(K−2)/(K²−1)·Λ], gl del denominador (K²−1)/(3Λ), Λ = Σ (1 − wᵢ/W)²/glᵢ. La simulación (tests/sim_gl.js) mostró que
    // F(K−1, Σ glᵢ) era liberal (error tipo I 7–12 % con gl pequeños) y que esta corrección lo deja en 4,6–5,7 %. Sin dfs, χ² asintótico.
    if (dfs && dfs.length === ms.length && dfs.every(function (d) { return d >= 1 && isFinite(d); }) && df > 0) {
      var W = sw, lam = 0, K = ms.length; for (i = 0; i < K; i++) lam += (1 - wts[i] / W) * (1 - wts[i] / W) / dfs[i];
      out.ddf = (K * K - 1) / (3 * lam); out.F = (x2 / df) / (1 + 2 * (K - 2) / (K * K - 1) * lam); out.p = pF(out.F, df, out.ddf); out.kind = 'F'; out.method = 'Welch';
    }
    return out;
  }
  /** Diferencia entre dos estimaciones independientes, contraste t bilateral con el menor gl de diseño (z solo si no hay gl). */
  function diffIndep(a, b) {
    var d = a.m - b.m, se = Math.sqrt(a.se * a.se + b.se * b.se), z = d / se, df = Math.min(a.df, b.df);
    // H06: t con el menor gl de diseño de los dos países (conservador); z solo si no hay gl
    return { d: d, se: se, z: z, df: df, p: df >= 1 && isFinite(df) ? pT2(z, df) : 2 * (1 - pnormLower(Math.abs(z))) };
  }

  function countryStrata(h,c) { return h.map(function(v,i){return JSON.stringify([c[i],v]);}); }
  return {
    countryStrata: countryStrata,
    svyVar: svyVar, svyMean: svyMean, svyProp: svyProp, svyGap: svyGap, weightedDistribution: weightedDistribution, weightedSummary: weightedSummary, measurementType:measurementType, ordinalSummary:ordinalSummary, waldEqual: waldEqual, diffIndep: diffIndep, pnorm: pnormLower,
    lgamma: lgamma, ibeta: ibeta, gammq: gammq, ptLower: ptLower, pT2: pT2, qt: qt, pF: pF, pChi: pChi, qbeta: qbeta, qnorm: qnorm,
    dbinom: dbinom, pbinom: pbinom, sum: sum, mean: mean, variance: variance, quantile: quantile, wquantile: wquantile, summary: summary, groupStats: groupStats,
    chisqTest: chisqTest, chisqGof: chisqGof, binomTest: binomTest, tTest: tTest, lmSequential: lmSequential, dummies: dummies,
    interaction: interaction, compareModels: compareModels, anovaOneWay: anovaOneWay, holmAdjust: holmAdjust, corTest: corTest, magnitude: magnitude, olsFit: olsFit, partialCor: partialCor, wilson: wilson, cmhTest: cmhTest
  };
});
