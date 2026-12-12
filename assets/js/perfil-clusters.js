/* mediaESS · perfil de los grupos de una clusterización por personas (modal «Ver perfil, gráficos y contrastes»).
 * Calcula, para cada variable externa (observable, no usada para formar los grupos), la distribución por grupo y el
 * contraste de diferencias entre grupos, y redacta el perfil de cada grupo. Las variables de agrupación solo se
 * describen: contrastarlas sería circular (los grupos se forman precisamente para que difieran en ellas).
 * Con diseño ESS: proporciones y medias ponderadas (anweight), F de Rao–Scott de segundo orden para categóricas
 * (svychisq(statistic = "F")) y F de Wald con gl de diseño para numéricas (regTermTest(svyglm(y ~ grupo), df = degf(des))).
 * Sin diseño: χ² de Pearson y ANOVA de Welch (oneway.test(var.equal = FALSE)). Holm sobre la familia planificada:
 * los contrastes no estimables cuentan en m (p.adjust(p, "holm", n = m)). Referencia: tests/perfil-clusters-reference.R. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./stats.js'), require('./disenio.js'));
  else root.PerfilClusters = factory(root.Stats, root.DesignTests);
})(typeof self !== 'undefined' ? self : this, function (S, DT) {
  'use strict';
  var CL = ['#C8102E', '#3F4A5A', '#D69E2E', '#1A1A1A', '#7A8B99', '#8B0B1F', '#2F6B4F', '#B8860B', '#5B7083', '#A05A2C'];
  var CAT = ['#3F4A5A', '#D69E2E', '#C8102E', '#1A1A1A', '#7A8B99', '#2F6B4F', '#B8860B', '#A05A2C', '#5B7083', '#8B0B1F'];
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  var valid = function (v) { return v !== null && v !== undefined && v !== ''; };
  function f(v, d) { return num(v) ? v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; }
  function fp(p) { return !num(p) ? '—' : p < 0.001 ? '< 0,001' : f(p, 3); }
  function pTxt(p) { return !num(p) ? 'p no estimable' : p < 0.001 ? 'p < 0,001' : 'p = ' + f(p, 3); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function magnitude(v, cuts) { if (!num(v)) return 'no estimable'; var a = Math.abs(v); return a < cuts[0] ? 'despreciable' : a < cuts[1] ? 'pequeña' : a < cuts[2] ? 'moderada' : 'grande'; }
  // Umbrales de Cohen para la V de Cramér, como en la consola: w = 0,1 / 0,3 / 0,5 dividido por √(mín(filas, columnas) − 1).
  function vCuts(nr, nc) { var k = Math.sqrt(Math.max(1, Math.min(nr, nc) - 1)); return [.1 / k, .3 / k, .5 / k]; }
  var ETA = [.01, .06, .14];

  /* ANOVA de Welch (1951) para k medias con varianzas distintas: oneway.test(y ~ g, var.equal = FALSE). */
  function welch(groups) {
    var st = groups.filter(function (g) { return g.length >= 2; }).map(function (g) {
      var n = g.length, m = g.reduce(function (a, b) { return a + b; }, 0) / n, v = g.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (n - 1);
      return { n: n, m: m, v: v };
    });
    var k = st.length;
    if (k < 2) return { error: 'Hacen falta al menos dos grupos con dos o más casos.' };
    if (st.some(function (g) { return !(g.v > 0); })) return { error: 'Algún grupo tiene varianza nula: el ANOVA de Welch no es estimable.' };
    var w = st.map(function (g) { return g.n / g.v; }), W = w.reduce(function (a, b) { return a + b; }, 0), mw = 0, A = 0, lam = 0, i;
    for (i = 0; i < k; i++) mw += w[i] * st[i].m / W;
    for (i = 0; i < k; i++) { A += w[i] * (st[i].m - mw) * (st[i].m - mw); lam += (1 - w[i] / W) * (1 - w[i] / W) / (st[i].n - 1); }
    A /= (k - 1);
    var F = A / (1 + 2 * (k - 2) * lam / (k * k - 1)), df1 = k - 1, df2 = (k * k - 1) / (3 * lam);
    return { F: F, df1: df1, df2: df2, p: S.pF(F, df1, df2) };
  }

  /* Regla fija, decidida antes de contrastar: las categorías con menos de 5 casos en algún grupo se agrupan en
   * «Otras categorías (agrupadas)» solo para el contraste (los gráficos muestran todas). Con una sola categoría escasa
   * se le une «Otra» si existe o, si no, la categoría menos frecuente. Devuelve null si no hace falta agrupar. */
  var MERGED = 'Otras categorías (agrupadas)';
  function mergePlan(g, order, v, levels) {
    var cnt = levels.map(function () { return order.map(function () { return 0; }); }), tot = levels.map(function () { return 0; });
    for (var i = 0; i < g.length; i++) { if (g[i] === null || !valid(v[i])) continue; var a = order.indexOf(g[i]), b = levels.indexOf(v[i]); if (a < 0 || b < 0) continue; cnt[b][a]++; tot[b]++; }
    var present = levels.filter(function (_, j) { return tot[j] > 0; }), rare = present.filter(function (l) { return Math.min.apply(null, cnt[levels.indexOf(l)]) < 5; });
    if (!rare.length) return null;
    if (rare.length === 1) {
      var rest = present.filter(function (l) { return rare.indexOf(l) < 0; }), add = rest.indexOf('Otra') >= 0 ? 'Otra' : rest.slice().sort(function (a, b) { return tot[levels.indexOf(a)] - tot[levels.indexOf(b)]; })[0];
      if (add) rare.push(add);
    }
    if (present.length - rare.length + 1 < 2) return null;
    return { levels: rare, label: MERGED };
  }
  function applyMerge(v, m) { return m ? v.map(function (x) { return valid(x) && m.levels.indexOf(x) >= 0 ? m.label : x; }) : v; }

  /* ctx: { g: etiqueta de grupo por fila (null = no agrupada o ruido), order: etiquetas en orden,
   *        design: {w,h,p,c} | null, ext: [{k, l, type:'cat'|'num', v, levels, chartOnly}] }
   * Devuelve distribuciones por grupo (ponderadas con diseño) y contrastes con Holm sobre la familia planificada. */
  function analyze(ctx) {
    var g = ctx.g, D = ctx.design, n = g.length, order = ctx.order, w = D ? D.w : null, i;
    var wt = function (i) { return w ? w[i] : 1; };
    var share = order.map(function (lab) { var a = 0, c = 0; for (var i = 0; i < n; i++) if (g[i] === lab) { a += wt(i); c++; } return { label: lab, n: c, sw: a }; });
    var swAll = share.reduce(function (a, s) { return a + s.sw; }, 0); share.forEach(function (s) { s.pct = swAll > 0 ? s.sw / swAll : NaN; });
    var out = { design: !!D, groups: share, vars: [] };
    ctx.ext.forEach(function (e) {
      var r = { k: e.k, l: e.l, type: e.type, chartOnly: !!e.chartOnly };
      Object.defineProperty(r, '_e', { value: e, enumerable: false });
      if (e.type === 'cat') {
        var lv = (e.levels || []).filter(function (l) { for (var i = 0; i < n; i++) if (g[i] !== null && e.v[i] === l) return true; return false; });
        var tab = order.map(function () { return lv.map(function () { return 0; }); }), cnt = order.map(function () { return lv.map(function () { return 0; }); });
        for (i = 0; i < n; i++) { if (g[i] === null || !valid(e.v[i])) continue; var a = order.indexOf(g[i]), b = lv.indexOf(e.v[i]); if (a < 0 || b < 0) continue; tab[a][b] += wt(i); cnt[a][b]++; }
        var tot = lv.map(function (_, j) { return tab.reduce(function (s, row) { return s + row[j]; }, 0); }), T = tot.reduce(function (s, x) { return s + x; }, 0);
        r.levels = lv;
        r.rows = order.map(function (lab, a) { var s = tab[a].reduce(function (x, y) { return x + y; }, 0); return { label: lab, n: cnt[a].reduce(function (x, y) { return x + y; }, 0), props: tab[a].map(function (x) { return s > 0 ? x / s : NaN; }) }; });
        r.total = { n: cnt.reduce(function (s, row) { return s + row.reduce(function (x, y) { return x + y; }, 0); }, 0), props: tot.map(function (x) { return T > 0 ? x / T : NaN; }) };
        if (!r.chartOnly) {
          try {
            if (lv.length < 2) throw new Error('La variable solo tiene una categoría con datos entre los agrupados.');
            var yv = applyMerge(e.v, e.merge);
            if (e.merge) r.merged = e.merge.levels.slice();
            if (D) {
              var c = DT.chi({ w: D.w, h: D.h, p: D.p, c: D.c, x: g, y: yv });
              r.test = { method: 'F de Rao–Scott (2.º orden, diseño)', stat: c.F, df1: c.df1, df2: c.df2, p: c.p, n: c.n, effect: 'V de Cramér ponderada', es: c.v };
            } else {
              var lvT = e.merge ? lv.filter(function (l) { return e.merge.levels.indexOf(l) < 0; }).concat([e.merge.label]) : lv, used = order.map(function () { return lvT.map(function () { return 0; }); });
              for (var i2 = 0; i2 < n; i2++) { if (g[i2] === null || !valid(yv[i2])) continue; var a2 = order.indexOf(g[i2]), b2 = lvT.indexOf(yv[i2]); if (a2 >= 0 && b2 >= 0) used[a2][b2]++; }
              used = used.filter(function (row) { return row.some(function (x) { return x > 0; }); });
              var ch = S.chisqTest(used, false);
              if (ch.low) r.test0 = ch.low + ' de ' + ch.cells + ' celdas con frecuencia esperada < 5';
              r.test = { method: 'χ² de Pearson (sin diseño)', stat: ch.stat, df1: ch.df, df2: null, p: ch.p, n: ch.N, effect: 'V de Cramér', es: ch.V };
            }
            r.test.mag = magnitude(r.test.es, vCuts(order.length, e.merge ? lv.length - e.merge.levels.length + 1 : lv.length));
          } catch (err) { r.test = { error: err.message, p: NaN }; }
        }
      } else {
        var rows = order.map(function (lab) { var s = 0, sw = 0, c = 0, ys = []; for (var i = 0; i < n; i++) if (g[i] === lab && num(e.v[i])) { s += wt(i) * e.v[i]; sw += wt(i); c++; ys.push(e.v[i]); } return { label: lab, n: c, m: sw > 0 ? s / sw : NaN, ys: ys }; });
        var all = [], sAll = 0, wAll = 0; for (i = 0; i < n; i++) if (g[i] !== null && num(e.v[i])) { sAll += wt(i) * e.v[i]; wAll += wt(i); all.push(e.v[i]); }
        r.total = { n: all.length, m: wAll > 0 ? sAll / wAll : NaN };
        r.unit = e.unit || '';
        if (D) {
          try {
            var d = DT.groups({ w: D.w, h: D.h, p: D.p, c: D.c, y: e.v, g: g });
            rows.forEach(function (q) { var x = d.rows.filter(function (z) { return z.label === q.label; })[0]; if (x) { q.m = x.m; q.lo = x.lo; q.hi = x.hi; } });
            if (!r.chartOnly) r.test = { method: 'F de Wald (gl de diseño)', stat: d.F, df1: d.q, df2: d.df, p: d.p, n: d.n, effect: 'η² ponderada', es: d.eta2 };
            // Pares de grupos: diferencia de medias ponderadas con EE de diseño, t con gl de diseño y Holm dentro de la variable (como el ANOVA, pestaña 05).
            r.pairs = d.pairs.map(function (q) { return { a: q.a, b: q.b, diff: q.m, p: q.p, pHolm: q.pHolm }; });
          } catch (err) { if (!r.chartOnly) r.test = { error: err.message, p: NaN }; }
        } else {
          rows.forEach(function (q) { if (q.n >= 2) { var v = q.ys.reduce(function (a, y) { return a + (y - q.m) * (y - q.m); }, 0) / (q.n - 1), h = S.qt(.975, q.n - 1) * Math.sqrt(v / q.n); q.lo = q.m - h; q.hi = q.m + h; } });
          if (!r.chartOnly) {
            var wl = welch(rows.map(function (q) { return q.ys; }));
            if (wl.error) r.test = { error: wl.error, p: NaN };
            else {
              // Pares: t de Welch (pairwise.t.test(pool.sd = FALSE)) con Holm dentro de la variable.
              var pr = [];
              for (var a1 = 0; a1 < rows.length; a1++) for (var b1 = a1 + 1; b1 < rows.length; b1++) {
                var A1 = rows[a1], B1 = rows[b1], vA = A1.n > 1 ? A1.ys.reduce(function (z, y) { return z + (y - A1.m) * (y - A1.m); }, 0) / (A1.n - 1) : NaN, vB = B1.n > 1 ? B1.ys.reduce(function (z, y) { return z + (y - B1.m) * (y - B1.m); }, 0) / (B1.n - 1) : NaN;
                var se2 = vA / A1.n + vB / B1.n, tt = (A1.m - B1.m) / Math.sqrt(se2), dfw = se2 * se2 / (Math.pow(vA / A1.n, 2) / (A1.n - 1) + Math.pow(vB / B1.n, 2) / (B1.n - 1));
                pr.push({ a: A1.label, b: B1.label, diff: A1.m - B1.m, p: se2 > 0 ? S.pT2(tt, dfw) : NaN });
              }
              S.holmAdjust(pr.map(function (q) { return q.p; })).forEach(function (x, i) { pr[i].pHolm = x; });
              r.pairs = pr;
              var gm = r.total.m, ssb = 0, sst = 0; rows.forEach(function (q) { ssb += q.n * (q.m - gm) * (q.m - gm); q.ys.forEach(function (y) { sst += (y - gm) * (y - gm); }); }); r.test = { method: 'ANOVA de Welch (sin diseño)', stat: wl.F, df1: wl.df1, df2: wl.df2, p: wl.p, n: all.length, effect: 'η²', es: sst > 0 ? ssb / sst : NaN }; }
          }
        }
        if (r.pairs) { r.pairsDone = true; r.pairsDesign = !!D; }
        rows.forEach(function (q) { delete q.ys; });
        r.rows = rows;
        if (r.test && !r.test.error) r.test.mag = magnitude(r.test.es, ETA);
      }
      out.vars.push(r);
    });
    var fam = out.vars.filter(function (r) { return !r.chartOnly; });
    out.m = fam.length;
    S.holmAdjust(fam.map(function (r) { return r.test && num(r.test.p) ? r.test.p : NaN; })).forEach(function (a, j) { fam[j].test.pHolm = a; fam[j].test.sig = num(a) && a < .05; });
    out.nSig = fam.filter(function (r) { return r.test.sig; }).length;
    return out;
  }

  /* Comparaciones por pares de grupos en una variable categórica: para cada par (a, b), contraste de homogeneidad de la
   * distribución de la variable en los dos grupos (tabla 2 × C). Con diseño, F de Rao–Scott de 2.º orden con los gl del diseño
   * (svychisq sobre el diseño completo con el resto de grupos como NA, es decir, dominio) y V de Cramér ponderada; sin diseño,
   * χ² de Pearson. Holm sobre los k(k − 1)/2 pares de la variable; un par no estimable cuenta en m. Se calcula bajo demanda
   * (cada par recorre el diseño completo). */
  function computePairs(ctx, res, idx) {
    var r = res.vars[idx]; if (!r || r.type !== 'cat' || r.chartOnly || !r.test || r.test.error || r.pairsDone) return r;
    var g = ctx.g, D = ctx.design, order = ctx.order, e = r._e, yv = applyMerge(e.v, e.merge), pr = [], n = g.length;
    for (var a = 0; a < order.length; a++) for (var b = a + 1; b < order.length; b++) {
      var q = { a: order[a], b: order[b], p: NaN, es: NaN };
      try {
        if (D) {
          var gp = g.map(function (x) { return x === order[a] || x === order[b] ? x : null; }), c = DT.chi({ w: D.w, h: D.h, p: D.p, c: D.c, x: gp, y: yv });
          q.p = c.p; q.es = c.v; q.stat = c.F; q.df1 = c.df1; q.df2 = c.df2;
        } else {
          var lv = r.levels.filter(function (l) { return !e.merge || e.merge.levels.indexOf(l) < 0; }).concat(e.merge ? [e.merge.label] : []), t2 = [[], []];
          lv.forEach(function () { t2[0].push(0); t2[1].push(0); });
          for (var i = 0; i < n; i++) { var gi = g[i] === order[a] ? 0 : g[i] === order[b] ? 1 : -1; if (gi < 0 || !valid(yv[i])) continue; var j = lv.indexOf(yv[i]); if (j >= 0) t2[gi][j]++; }
          var keep = lv.map(function (_, j) { return t2[0][j] + t2[1][j] > 0; }), tt = [t2[0].filter(function (_, j) { return keep[j]; }), t2[1].filter(function (_, j) { return keep[j]; })];
          if (tt[0].length < 2 || !tt[0].some(Boolean) || !tt[1].some(Boolean)) throw new Error('sin datos suficientes');
          var ch = S.chisqTest(tt, false); q.p = ch.p; q.es = ch.V; q.stat = ch.stat; q.df1 = ch.df;
        }
      } catch (err) { q.error = err.message; }
      // categoría con mayor diferencia de porcentaje entre los dos grupos (descriptiva)
      var ra = r.rows[a], rb = r.rows[b], best = -1, bd = 0;
      ra.props.forEach(function (p, j) { var d = Math.abs(p - rb.props[j]); if (num(d) && d > bd) { bd = d; best = j; } });
      if (best >= 0) q.top = { level: r.levels[best], pa: ra.props[best], pb: rb.props[best] };
      pr.push(q);
    }
    S.holmAdjust(pr.map(function (q) { return q.p; })).forEach(function (x, i) { pr[i].pHolm = x; });
    r.pairs = pr; r.pairsDone = true; r.pairsDesign = !!D; return r;
  }
  /* Las comparaciones por pares solo se interpretan si el contraste global de la variable difiere tras Holm (procedimiento
   * jerárquico: primero la familia de variables, luego los pares dentro de cada variable que lo supera). */
  function pairsAllowed(r, order) { return !r.chartOnly && r.test && !r.test.error && r.test.sig && order.length >= 3; }
  function ensurePairs(ctx, res) { res.vars.forEach(function (r, i) { if (pairsAllowed(r, ctx.order) && r.type === 'cat') computePairs(ctx, res, i); }); return res; }

  function pairOut(r) { return (r.pairs || []).map(function (q) { return { a: q.a, b: q.b, diff: num(q.diff) ? q.diff : undefined, effect: num(q.es) ? q.es : undefined, p: num(q.p) ? q.p : null, pHolm: num(q.pHolm) ? q.pHolm : null, error: q.error || undefined, topLevel: q.top ? q.top.level : undefined }; }); }
  /* Agregados para la ficha JSON: sin filas individuales. */
  function aggregates(res, circular) {
    return {
      design: res.design, holmFamily: res.m, significantAfterHolm: res.nSig,
      descriptiveOnly: circular.slice(), descriptiveOnlyReason: 'Variables usadas para formar los grupos: contrastarlas es circular.',
      groups: res.groups.map(function (g) { return { label: g.label, n: g.n, weightedShare: g.pct }; }),
      tests: res.vars.filter(function (r) { return !r.chartOnly; }).map(function (r) { var t = r.test; return { variable: r.k, label: r.l, method: t.error ? null : t.method, statistic: t.error ? null : t.stat, df1: t.error ? null : t.df1, df2: t.error ? null : t.df2, p: num(t.p) ? t.p : null, pHolm: num(t.pHolm) ? t.pHolm : null, effect: t.error ? null : t.effect, effectValue: t.error ? null : t.es, magnitude: t.error ? null : t.mag, mergedLevels: r.merged || null, n: t.error ? null : t.n, error: t.error || null }; }),
      distributions: res.vars.map(function (r) { return r.type === 'cat' ? { variable: r.k, levels: r.levels, groups: r.rows.map(function (q) { return { label: q.label, n: q.n, props: q.props }; }), total: r.total.props, pairs: pairOut(r) } : { variable: r.k, groups: r.rows.map(function (q) { return { label: q.label, n: q.n, mean: q.m, lo: num(q.lo) ? q.lo : null, hi: num(q.hi) ? q.hi : null }; }), total: r.total.m, pairs: pairOut(r) }; })
    };
  }

  // ------------------------------------------------------------------ redacción y gráficos
  function colorOf(label, order) { var i = order.indexOf(label); return CL[(i < 0 ? 0 : i) % CL.length]; }
  function sh(k, n) { k = String(k); return k.length > n ? k.slice(0, n - 1) + '…' : k; }
  function svgText(x, y, s, o) { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + ' font-size="' + (o.s || 11) + '" font-weight="' + (o.w || 600) + '" fill="' + (o.c || '#1A1A1A') + '"' + (o.op ? ' fill-opacity="' + o.op + '"' : '') + ' font-family="Inter, Arial, sans-serif">' + esc(s) + '</text>'; }

  /* Perfil de un grupo en las variables de agrupación: barras divergentes de la media tipificada (centroide en DE). */
  function chartZ(prof, gi, order) {
    var vars = prof.vars, z = prof.cenZ[gi], L = 150, R = 40, T = 8, rh = 20, Wd = 420, pw = Wd - L - R, H = T + rh * vars.length + 22, lim = 2, X = function (v) { return L + (Math.max(-lim, Math.min(lim, v)) + lim) / (2 * lim) * pw; }, s = '', col = colorOf(prof.groups[gi], order);
    [-2, -1, 0, 1, 2].forEach(function (v) { s += '<line x1="' + X(v).toFixed(1) + '" y1="' + T + '" x2="' + X(v).toFixed(1) + '" y2="' + (T + rh * vars.length) + '" stroke="#1a1a1a" stroke-opacity="' + (v === 0 ? .5 : .08) + '"/>' + svgText(X(v), H - 6, (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), { a: 'middle', s: 9, op: .55 }); });
    vars.forEach(function (k, j) {
      var y = T + rh * j, v = z[j], x0 = X(0), x1 = X(v);
      s += svgText(L - 6, y + 13, sh(prof.labs[k] || k, 26), { a: 'end', s: 10 });
      s += '<rect x="' + Math.min(x0, x1).toFixed(1) + '" y="' + (y + 4) + '" width="' + Math.max(1, Math.abs(x1 - x0)).toFixed(1) + '" height="' + (rh - 8) + '" fill="' + col + '" fill-opacity="' + (Math.abs(v) >= .5 ? .95 : .45) + '"/>';
      s += svgText(v >= 0 ? Math.max(x1, x0) + 4 : Math.min(x1, x0) - 4, y + 13, (v >= 0 ? '+' : '−') + f(Math.abs(v), 2), { a: v >= 0 ? 'start' : 'end', s: 9.5, w: 700 });
    });
    return '<svg viewBox="0 0 ' + Wd + ' ' + H + '" width="100%" role="img" aria-label="Perfil de ' + esc(prof.groups[gi]) + ' en las variables de agrupación">' + s + '</svg>';
  }

  /* Barras apiladas al 100 % (una por grupo y el total) para una variable categórica. */
  function chartStack(r, order) {
    var L = 96, R = 10, rowH = 26, lv = r.levels, Wd = 600, pw = Wd - L - R, lx = L, ly = 12, s = '';
    lv.forEach(function (l, j) { var t = sh(l, 22), wdt = 18 + t.length * 5.6; if (lx + wdt > Wd - R) { lx = L; ly += 15; } s += '<rect x="' + lx + '" y="' + (ly - 8) + '" width="9" height="9" fill="' + CAT[j % CAT.length] + '"/>' + svgText(lx + 13, ly, t, { s: 9.5, w: 700 }); lx += wdt + 6; });
    var T = ly + 10, rows = r.rows.concat([{ label: 'Total', props: r.total.props, n: r.total.n }]);
    rows.forEach(function (q, a) {
      var y = T + a * rowH + (a === rows.length - 1 ? 6 : 0), x = L;
      s += svgText(L - 6, y + 16, q.label, { a: 'end', s: 10.5, w: 800, c: q.label === 'Total' ? '#1A1A1A' : colorOf(q.label, order) });
      q.props.forEach(function (p, j) { if (!(p > 0)) return; var wd = p * pw; s += '<rect x="' + x.toFixed(1) + '" y="' + (y + 3) + '" width="' + wd.toFixed(1) + '" height="' + (rowH - 6) + '" fill="' + CAT[j % CAT.length] + '"/>'; if (wd >= 26) s += svgText(x + wd / 2, y + 16.5, f(p * 100, 0), { a: 'middle', s: 9.5, w: 800, c: (j % CAT.length === 1 || j % CAT.length === 4) ? '#1A1A1A' : '#fff' }); x += wd; });
    });
    var H = T + rows.length * rowH + 12;
    return '<svg viewBox="0 0 ' + Wd + ' ' + H + '" width="100%" role="img" aria-label="' + esc(r.l) + ' por grupo (porcentaje de cada fila)">' + s + '</svg>';
  }

  /* Medias por grupo con IC 95 % y la media del conjunto como referencia. */
  function chartMeans(r, order) {
    var L = 96, R = 20, rowH = 26, T = 8, Wd = 600, pw = Wd - L - R, vals = [], s = '';
    r.rows.forEach(function (q) { [q.m, q.lo, q.hi].forEach(function (v) { if (num(v)) vals.push(v); }); }); if (num(r.total.m)) vals.push(r.total.m);
    if (!vals.length) return '';
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * .15 || 1; lo -= pad; hi += pad;
    var X = function (v) { return L + (v - lo) / (hi - lo) * pw; }, H = T + r.rows.length * rowH + 26;
    s += '<line x1="' + X(r.total.m).toFixed(1) + '" y1="' + T + '" x2="' + X(r.total.m).toFixed(1) + '" y2="' + (T + r.rows.length * rowH) + '" stroke="#1a1a1a" stroke-dasharray="4 3" stroke-opacity=".6"/>' + svgText(X(r.total.m), H - 6, 'Total ' + f(r.total.m, 1), { a: 'middle', s: 9.5, w: 700, op: .75 });
    r.rows.forEach(function (q, a) {
      var y = T + a * rowH + rowH / 2, c = colorOf(q.label, order);
      s += svgText(L - 6, y + 4, q.label, { a: 'end', s: 10.5, w: 800, c: c });
      if (num(q.lo) && num(q.hi)) s += '<line x1="' + X(q.lo).toFixed(1) + '" y1="' + y + '" x2="' + X(q.hi).toFixed(1) + '" y2="' + y + '" stroke="' + c + '" stroke-width="2"/>';
      if (num(q.m)) s += '<circle cx="' + X(q.m).toFixed(1) + '" cy="' + y + '" r="5" fill="' + c + '"/>' + svgText(num(q.hi) ? X(q.hi) + 6 : X(q.m) + 8, y + 4, f(q.m, 1), { s: 9.5, w: 700 });
    });
    return '<svg viewBox="0 0 ' + Wd + ' ' + H + '" width="100%" role="img" aria-label="' + esc(r.l) + ': media por grupo con IC 95 %">' + s + '</svg>';
  }

  /* Matriz de comparaciones por pares (fila frente a columna, p de Holm), con el formato del modal del ANOVA.
   * Numéricas: Δ = media de la fila − media de la columna. Categóricas: V de Cramér del par (sin signo, la diferencia es de distribución). */
  function pairsHTML(r, order) {
    if (!r.pairs || !r.pairs.length) return '';
    var P = {}, k = order.length, isCat = r.type === 'cat', ms = {}; r.pairs.forEach(function (q) { P[q.a + '|' + q.b] = q; });
    if (!isCat) r.rows.forEach(function (q) { ms[q.label] = q; });
    var get = function (x, y) { var q = P[x + '|' + y]; if (q) return q; q = P[y + '|' + x]; return q ? { diff: -q.diff, es: q.es, p: q.p, pHolm: q.pHolm, error: q.error } : null; };
    var est = r.pairs.filter(function (q) { return num(q.pHolm); }).length, sig = r.pairs.filter(function (q) { return num(q.pHolm) && q.pHolm < .05; }), h = '<p class="pc-pairs-h"><b>Comparaciones por pares</b> · ' + sig.length + ' de ' + r.pairs.length + ' pares difieren tras Holm (m = ' + r.pairs.length + (est < r.pairs.length ? '; ' + (r.pairs.length - est) + ' no estimables' : '') + ')</p><div class="eb-scroll pc-pairs"><table><thead><tr><th></th>';
    for (var c = 0; c < k - 1; c++) h += '<th>' + esc(order[c]) + (isCat ? '' : '<small>x̄ = ' + f(ms[order[c]].m, 1) + '</small>') + '</th>';
    h += '</tr></thead><tbody>';
    for (var i = 1; i < k; i++) {
      h += '<tr><th>' + esc(order[i]) + (isCat ? '' : '<small>x̄ = ' + f(ms[order[i]].m, 1) + '</small>') + '</th>';
      for (c = 0; c < k - 1; c++) {
        if (c >= i) { h += '<td class="na"></td>'; continue; }
        var q = get(order[i], order[c]), pb = q ? q.pHolm : NaN, cls = !num(pb) ? 'na' : pb < .001 ? 's3' : pb < .01 ? 's2' : pb < .05 ? 's1' : 'ns';
        h += '<td class="' + cls + '"' + (q && q.error ? ' title="' + esc(q.error) + '"' : '') + '>' + (!q ? '—' : isCat ? (num(q.es) ? 'V = ' + f(q.es, 2) : '—') : (q.diff > 0 ? '+' : q.diff < 0 ? '−' : '') + f(Math.abs(q.diff), 1)) + '<small>' + (num(pb) ? 'p<sub>Holm</sub> ' + fp(pb) : 'no estimable') + '</small></td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    if (isCat && sig.length) h += '<ul class="pc-pairs-top">' + sig.map(function (q) { return '<li><b>' + esc(q.a) + ' frente a ' + esc(q.b) + '</b>' + (q.top ? ': mayor diferencia en «' + esc(q.top.level) + '» (' + f(q.top.pa * 100, 0) + ' % frente a ' + f(q.top.pb * 100, 0) + ' %)' : '') + '</li>'; }).join('') + '</ul>';
    return h + '<p class="eb-note">' + (isCat ? 'Cada celda contrasta si la distribución de la variable es la misma en los dos grupos (tabla 2 × C; ' + (r.pairsDesign ? 'F de Rao–Scott de 2.º orden con los gl del diseño, con el resto de grupos fuera del contraste' : 'χ² de Pearson') + '); V = V de Cramér del par, no una diferencia con signo.' : 'Δ = media de la fila − media de la columna; ' + (r.test && /Wald/.test(r.test.method || '') ? 't con el error típico de diseño y los gl de diseño' : 't de Welch') + '.') + ' Holm sobre los ' + r.pairs.length + ' pares de esta variable. Se interpretan porque el contraste global difiere tras Holm; los pares no estimables (celdas con menos de 5 casos u otro fallo) cuentan en m.</p>';
  }
  function pairsBlock(r, order, allowed) {
    if (r.chartOnly || order.length < 3) return '';
    if (!allowed) return '<p class="pc-pairs-na">Comparaciones por pares: no se interpretan porque el contraste global de esta variable no difiere tras Holm.</p>';
    if (r.pairsDone) return '<div id="pc-pairs-' + esc(r.k) + '">' + pairsHTML(r, order) + '</div>';
    return '<div id="pc-pairs-' + esc(r.k) + '"><button type="button" class="btn pc-pairs-btn" data-pc-pairs="' + esc(r.k) + '">Ver comparaciones por pares (' + (order.length * (order.length - 1) / 2) + ' pares, Holm)</button></div>';
  }

  function testLine(t, merged) {
    if (!t) return '';
    if (t.error) return '<span class="pc-t na">No estimable: ' + esc(t.error) + '</span>';
    var st = (/χ²/.test(t.method) ? 'χ²(' + f(t.df1, 0) + ')' : 'F(' + f(t.df1, Math.abs(t.df1 - Math.round(t.df1)) < 1e-9 ? 0 : 2) + '; ' + f(t.df2, Math.abs(t.df2 - Math.round(t.df2)) < 1e-9 ? 0 : 1) + ')') + ' = ' + f(t.stat, 2);
    var mg = merged && merged.length ? ' · contraste con «' + merged.map(esc).join('», «') + '» agrupadas (menos de 5 casos en algún grupo)' : '';
    return '<span class="pc-t ' + (t.sig ? 'sig' : 'ns') + '">' + (t.sig ? 'Difiere entre grupos' : 'Sin diferencias detectables') + '</span> <span class="pc-tx">' + esc(t.method) + ' · ' + st + ' · ' + pTxt(t.p) + ' · p de Holm ' + fp(t.pHolm) + ' · ' + esc(t.effect) + ' = ' + f(t.es, 3) + ' (' + t.mag + ')' + mg + '</span>';
  }

  /* Rasgos de un grupo en una variable externa: la categoría más sobrerrepresentada (pp sobre el total) o la media. */
  function trait(r, gi) {
    var q = r.rows[gi];
    if (r.type === 'cat') {
      var best = -1, d = -Infinity; q.props.forEach(function (p, j) { var x = p - r.total.props[j]; if (num(x) && x > d) { d = x; best = j; } });
      if (best < 0) return null;
      return { d: d, txt: '<b>' + esc(r.l) + ':</b> ' + esc(r.levels[best]) + ' ' + f(q.props[best] * 100, 0) + ' % (total ' + f(r.total.props[best] * 100, 0) + ' %, ' + (d >= 0 ? '+' : '−') + f(Math.abs(d * 100), 0) + ' pp)' };
    }
    var dm = q.m - r.total.m;
    return { d: Math.abs(dm), txt: '<b>' + esc(r.l) + ':</b> media ' + f(q.m, 1) + (r.unit ? ' ' + esc(r.unit) : '') + ' (total ' + f(r.total.m, 1) + ', ' + (dm >= 0 ? '+' : '−') + f(Math.abs(dm), 1) + ')' };
  }

  function strength(sil) { return sil > .70 ? 'fuerte' : sil > .50 ? 'razonable' : sil > .25 ? 'débil, posiblemente artificial' : 'sin estructura sustancial'; }

  /* Veredicto de utilidad: separación interna (silueta) y validez externa (diferencias en variables no usadas). */
  function usefulness(res, prof) {
    var fam = res.vars.filter(function (r) { return !r.chartOnly; }), sig = fam.filter(function (r) { return r.test.sig; }), na = fam.filter(function (r) { return r.test.error; });
    var rank = { despreciable: 0, 'pequeña': 1, moderada: 2, grande: 3 }, top = sig.slice().sort(function (a, b) { return (rank[b.test.mag] || 0) - (rank[a.test.mag] || 0) || b.test.es - a.test.es; })[0];
    var inner = (prof.sil > .25 ? 'Estructura de grupos ' + strength(prof.sil) : 'Sin estructura de grupos sustancial') + ' (silueta media ' + f(prof.sil, 2) + ')' + (prof.sil > .50 ? ': los grupos están bien separados en las variables de agrupación.' : ': hay mucho solapamiento entre grupos; trátelos como tipos orientativos, no como segmentos nítidos.');
    var ext;
    if (!sig.length) ext = 'Los grupos <b>no difieren</b> en ninguna de las ' + fam.length + ' variables externas tras el ajuste de Holm: como segmentos sociodemográficos aportan poco, aunque puedan ser útiles por sus actitudes.';
    else if (rank[top.test.mag] === 0) ext = 'Los grupos difieren en <b>' + sig.length + ' de ' + fam.length + '</b> variables externas tras Holm, pero todas las asociaciones son <b>despreciables</b>: con muestras grandes casi cualquier diferencia es significativa. La composición sociodemográfica de los grupos es muy parecida.';
    else ext = 'Los grupos difieren en <b>' + sig.length + ' de ' + fam.length + '</b> variables externas tras Holm. La asociación más intensa es con «' + esc(top.l) + '» (' + esc(top.test.effect) + ' = ' + f(top.test.es, 2) + ', ' + top.test.mag + ').';
    return { inner: inner, ext: ext + (na.length ? ' No estimables: ' + na.map(function (r) { return '«' + esc(r.l) + '»'; }).join(', ') + ' (cuentan en la familia de Holm).' : ''), sig: sig.length, m: fam.length };
  }

  /* HTML completo del modal. prof: {vars, labs, cenZ, groups (etiquetas), n (por grupo), sil, algo, sample, noise, method, k}. */
  function modalHTML(res, prof) {
    var order = prof.groups, U = usefulness(res, prof), h = '';
    h += '<p class="eb-sum">Panorámica de los <b>' + order.length + ' grupos</b> obtenidos con ' + esc(prof.algo) + ': quiénes son, en qué se distinguen y si la partición separa a personas que también difieren en rasgos que <b>no se usaron para formarla</b>. ' + (res.design ? 'Porcentajes, medias y contrastes con <b>ponderación y diseño muestral ESS</b> (anweight, estratos y conglomerados).' : 'Sin diseño muestral: porcentajes y medias de la muestra, sin ponderar.') + '</p>';
    h += '<nav class="pc-nav" aria-label="Secciones del perfil"><a href="#pc-util">Utilidad</a><a href="#pc-perfil">Perfil de cada grupo</a><a href="#pc-agr">Gráficos · variables de agrupación</a><a href="#pc-ext">Gráficos · variables externas</a><a href="#pc-con">Contrastes</a><a href="#pc-met">Método</a></nav>';
    // 1. utilidad
    h += '<h4 class="eb-h" id="pc-util">¿Son útiles estos grupos?</h4><div class="pc-use"><div><span>Separación interna</span><p>' + U.inner + '</p></div><div><span>Validez externa</span><p>' + U.ext + '</p></div></div>';
    h += '<p class="eb-note">Un grupo es útil si es <b>distinto</b> (silueta), <b>reconocible</b> (difiere en rasgos observables con los que puede localizarse) y <b>suficientemente grande</b>. La significación no basta: lea la magnitud (V de Cramér, η²).</p>';
    // 2. perfil en texto
    h += '<h4 class="eb-h" id="pc-perfil">Perfil de cada grupo</h4><div class="pc-cards">';
    order.forEach(function (lab, gi) {
      var z = prof.cenZ[gi].map(function (v, j) { return { v: v, k: prof.vars[j] }; }), up = z.filter(function (q) { return q.v >= .3; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3), dn = z.filter(function (q) { return q.v <= -.3; }).sort(function (a, b) { return a.v - b.v; }).slice(0, 3);
      var zl = function (q) { return '«' + esc(prof.labs[q.k] || q.k) + '» (' + (q.v >= 0 ? '+' : '−') + f(Math.abs(q.v), 1) + ' DE)'; };
      var share = res.groups[gi], traits = [], flat = [];
      res.vars.forEach(function (r) { if (r.chartOnly) return; if (r.test.sig) { var t = trait(r, gi); if (t && t.d >= (r.type === 'cat' ? .03 : 0)) traits.push(t); else flat.push(r.l); } });
      var ns = res.vars.filter(function (r) { return !r.chartOnly && !r.test.sig; }).map(function (r) { return r.l; });
      h += '<article class="pc-card" style="border-top-color:' + colorOf(lab, order) + '"><h5 style="color:' + colorOf(lab, order) + '">' + esc(lab) + '</h5><p class="pc-n">' + f(share.n, 0) + ' personas · ' + (res.design ? f(share.pct * 100, 0) + ' % de la población agrupada (ponderado)' : f(share.pct * 100, 0) + ' % de los agrupados') + '</p>';
      h += '<dl><dt>Lo que lo define <small>variables de agrupación · descriptivo</small></dt><dd>' + (up.length ? '<span class="pc-up">▲ Por encima de la media:</span> ' + up.map(zl).join(', ') + '.' : '') + (up.length && dn.length ? '<br>' : '') + (dn.length ? '<span class="pc-dn">▼ Por debajo:</span> ' + dn.map(zl).join(', ') + '.' : '') + (!up.length && !dn.length ? 'Cerca de la media en todas (|z| &lt; 0,3 DE).' : '') + '</dd>';
      h += '<dt>Quiénes son <small>variables externas · rasgo más sobrerrepresentado</small></dt><dd>' + (traits.length ? '<ul>' + traits.sort(function (a, b) { return b.d - a.d; }).map(function (t) { return '<li>' + t.txt + '</li>'; }).join('') + '</ul>' : 'Composición muy parecida al total en las variables que difieren entre grupos.') + (ns.length ? '<p class="pc-flat">Sin diferencias detectables entre grupos: ' + ns.map(esc).join(', ') + '.</p>' : '') + '</dd></dl></article>';
    });
    h += '</div><p class="eb-note">DE: desviaciones típicas respecto de la media de los agrupados (centroide tipificado, sin ponderar, como el algoritmo). pp: puntos porcentuales sobre el total. Solo se describen rasgos de variables que difieren tras Holm.</p>';
    // 3. gráficos variables de agrupación
    h += '<h4 class="eb-h" id="pc-agr">Perfil en las variables de agrupación</h4><p class="eb-note" style="margin-bottom:8px">Media tipificada de cada grupo (en DE). Barras intensas: |z| ≥ 0,5. <b>Sin contraste</b>: los grupos se formaron para diferir en estas variables, y un ANOVA sobre ellas saldría significativo por construcción.</p><div class="pc-grid">';
    order.forEach(function (lab, gi) { h += '<figure class="pc-fig"><figcaption style="color:' + colorOf(lab, order) + '">' + esc(lab) + ' · n = ' + f(prof.n[gi], 0) + '</figcaption>' + chartZ(prof, gi, order) + '</figure>'; });
    h += '</div>';
    // 4. gráficos variables externas
    h += '<h4 class="eb-h" id="pc-ext">Variables externas por grupo</h4><p class="eb-note" style="margin-bottom:8px">' + (res.design ? 'Porcentajes de cada fila y medias <b>ponderados</b>; IC 95 % de diseño.' : 'Porcentajes de cada fila y medias de la muestra; IC 95 % t.') + ' Bajo cada gráfico, el contraste de diferencias entre grupos.</p><div class="pc-grid2">';
    res.vars.forEach(function (r) {
      var t = r.chartOnly ? '<span class="pc-tx">Solo gráfico: la edad se contrasta como variable numérica.</span>' : testLine(r.test, r.merged);
      h += '<figure class="pc-fig"><figcaption>' + esc(r.l) + '</figcaption>' + (r.type === 'cat' ? chartStack(r, order) : chartMeans(r, order)) + '<p class="pc-test">' + t + '</p>' + pairsBlock(r, order, pairsAllowed(r, order)) + '</figure>';
    });
    h += '</div>';
    // 5. contrastes
    h += '<h4 class="eb-h" id="pc-con">Contrastes de diferencias entre grupos</h4><div class="pc-cons">';
    var stTxt = function (t) { return (/χ²/.test(t.method) ? 'χ²(' + f(t.df1, 0) + ')' : 'F(' + f(t.df1, Math.abs(t.df1 - Math.round(t.df1)) < 1e-9 ? 0 : 2) + '; ' + f(t.df2, Math.abs(t.df2 - Math.round(t.df2)) < 1e-9 ? 0 : 1) + ')') + ' = ' + f(t.stat, 2); };
    res.vars.filter(function (r) { return !r.chartOnly; }).forEach(function (r) {
      var t = r.test;
      h += '<div class="pc-con' + (t.error ? ' na' : t.sig ? ' sig' : '') + '"><div class="pc-con-h"><b>' + esc(r.l) + '</b><span class="pc-t ' + (t.error ? 'na' : t.sig ? 'sig' : 'ns') + '">' + (t.error ? 'No estimable' : t.sig ? 'Difiere' : 'Sin diferencias detectables') + '</span></div>';
      if (t.error) h += '<p>' + esc(t.error) + '</p></div>';
      else h += '<p class="pc-con-m">' + esc(t.method) + '</p><p class="pc-con-n"><span>' + stTxt(t) + '</span><span>p ' + fp(t.p).replace(/^(?!<)/, '= ') + '</span><span><b>p de Holm ' + fp(t.pHolm).replace(/^(?!<)/, '= ') + '</b></span></p><p class="pc-con-e">' + esc(t.effect) + ' = ' + f(t.es, 3) + ' · ' + t.mag + (r.merged ? '<br><small>Categorías agrupadas para el contraste: ' + r.merged.map(esc).join(', ') + '</small>' : '') + '</p></div>';
    });
    h += '</div><p class="pc-circ"><b>Variables de agrupación, solo descriptivas (contrastarlas sería circular):</b> ' + prof.vars.map(function (k) { return esc(prof.labs[k] || k); }).join(' · ') + '.</p>';
    h += '<p class="eb-note">Familia de Holm: <b>' + res.m + ' contrastes planificados</b> (las variables externas); los no estimables cuentan en m. ' + (res.design ? 'Categóricas: χ² de independencia grupo × variable con la corrección F de Rao–Scott de segundo orden; numéricas: F de Wald de svyglm(y ~ grupo) con los gl del diseño. V de Cramér y η² ponderadas, descriptivas.' : 'Categóricas: χ² de Pearson; numéricas: ANOVA de Welch (varianzas distintas).') + ' Umbrales de la V: Cohen dividido por √(mín(filas, columnas) − 1); de η²: 0,01 / 0,06 / 0,14.</p>';
    // 6. método
    h += '<h4 class="eb-h" id="pc-met">Qué se puede concluir y qué no</h4><dl class="eb-gloss">' +
      '<dt>Circularidad</dt><dd>' + esc(prof.method) + ' busca la partición que más separa a las personas en las variables de agrupación. Contrastar después esas mismas variables (ANOVA, t) daría p ≈ 0 siempre: es inferencia tras la selección, no evidencia. Por eso se describen y no se contrastan.</dd>' +
      '<dt>Variables externas</dt><dd>No intervinieron en la formación de los grupos, así que su contraste es legítimo. Aun así, trata la pertenencia a cada grupo como fija e ignora la incertidumbre de la agrupación: léalo como validación exploratoria, no como confirmación.</dd>' +
      '<dt>Significación y magnitud</dt><dd>Con miles de casos, diferencias mínimas son significativas. La utilidad práctica la indica la magnitud (V, η²) y la diferencia en puntos porcentuales.</dd>' +
      (res.design ? '<dt>Ponderación</dt><dd>La agrupación se hace sin ponderar (como el algoritmo); los perfiles externos y sus contrastes usan anweight, estratos y conglomerados. Los grupos son dominios del diseño completo.</dd>' : '') +
      (prof.sample ? '<dt>Submuestra</dt><dd>El algoritmo agrupó una submuestra aleatoria de ' + f(prof.sample, 0) + ' personas; los perfiles y contrastes se refieren solo a ellas.</dd>' : '') +
      (prof.noise ? '<dt>Ruido</dt><dd>' + f(prof.noise, 0) + ' casos que HDBSCAN no asignó a ningún grupo quedan fuera del perfil y de los contrastes.</dd>' : '') +
      (prof.imputed ? '<dt>Imputación</dt><dd>La imputación afecta solo a las variables de agrupación; las externas se usan con sus valores observados.</dd>' : '') +
      '</dl><div class="row" style="margin:10px 0 4px;gap:8px"><button type="button" class="btn red" id="pc-json">Descargar ficha JSON del perfil</button></div><p class="eb-note">La ficha JSON recoge solo agregados (distribuciones, contrastes, p de Holm y tamaños del efecto). El código R de la consola reproduce los contrastes (' + (res.design ? 'svychisq, regTermTest' : 'chisq.test, oneway.test') + ' y p.adjust(p, "holm", n = ' + res.m + ')). Esc o clic fuera para cerrar.</p>';
    return h;
  }

  /* Código R de los contrastes externos; se añade tras el código de la clusterización (que deja X y el vector de grupos). */
  function rCode(o) {
    var c = '\n\n# --- Perfil de los grupos con variables externas (no usadas para formarlos) ---\n# Las variables de agrupación no se contrastan: los grupos se forman para que difieran en ellas (circularidad).\n# La numeración de los grupos en R puede no coincidir con la de la consola (semillas distintas).\n';
    c += 'datos$grupo <- NA\ndatos[rownames(X), "grupo"] <- ' + o.clVec + (o.noise ? '\ndatos$grupo[datos$grupo == 0] <- NA   # ruido de HDBSCAN fuera' : '') + '\ndatos$grupo <- factor(datos$grupo)\n';
    var pairCat = function (e) {
      return '# Pares de grupos en ' + e.k + ' (interpretar solo si el contraste global difiere tras Holm): tabla 2 x C con el resto de grupos como NA (dominio)\n' +
        'ij <- combn(levels(datos$grupo), 2); pares <- data.frame(a = ij[1, ], b = ij[2, ], p = NA_real_, V = NA_real_)\n' +
        'for (i in seq_len(ncol(ij))) { d2 <- update(des, gp = factor(ifelse(grupo %in% ij[, i], as.character(grupo), NA)))\n' +
        '  f2 <- as.formula(paste0("~gp+", ' + JSON.stringify(rv(e)) + '))\n' +
        '  pares$p[i] <- tryCatch(svychisq(f2, d2, statistic = "F")$p.value, error = function(x) NA); pares$V[i] <- tryCatch(v_cramer(f2, d2), error = function(x) NA) }\n' +
        'pares$p_holm <- p.adjust(pares$p, "holm", n = nrow(pares)); print(pares)\n';
    };
    var pairCatN = function (e) {
      return '# Pares de grupos en ' + e.k + ' (interpretar solo si el contraste global difiere tras Holm)\n' +
        'ij <- combn(levels(datos$grupo), 2); pares <- data.frame(a = ij[1, ], b = ij[2, ], p = NA_real_)\n' +
        'for (i in seq_len(ncol(ij))) pares$p[i] <- tryCatch(chisq.test(table(droplevels(datos$grupo[datos$grupo %in% ij[, i]]), datos$' + rv(e) + '[datos$grupo %in% ij[, i]]), correct = FALSE)$p.value, error = function(x) NA)\n' +
        'pares$p_holm <- p.adjust(pares$p, "holm", n = nrow(pares)); print(pares)\n';
    };
    var ext = o.ext.filter(function (e) { return !e.chartOnly; }), m = ext.length, rv = function (e) { return e.merge ? e.r + '_c' : e.r; };
    ext.filter(function (e) { return e.merge; }).forEach(function (e) { c += rv(e) + ' <- datos$' + e.r + '; ' + rv(e) + '[' + rv(e) + ' %in% c(' + e.merge.levels.map(function (l) { return JSON.stringify(l); }).join(', ') + ')] <- ' + JSON.stringify(e.merge.label) + '\ndatos$' + rv(e) + ' <- ' + rv(e) + '   # categorías con menos de 5 casos en algún grupo, agrupadas solo para el contraste\n'; });
    if (o.design) {
      c += 'library(survey)\noptions(survey.lonely.psu = "fail")\ndes <- svydesign(ids = ~psu, strata = ~interaction(cntry, stratum, drop=TRUE), weights = ~anweight, nest = TRUE, data = datos)\n';
      c += 'v_cramer <- function(f, d = des) { pt <- prop.table(svytable(f, d)); e <- outer(rowSums(pt), colSums(pt)); sqrt(sum((pt - e)^2 / e) / (min(dim(pt)) - 1)) }   # V ponderada\n';
      c += 'eta2 <- function(y) { d <- na.omit(data.frame(y = datos[[y]], g = datos$grupo, w = datos$anweight)); m <- weighted.mean(d$y, d$w); mg <- tapply(d$w * d$y, d$g, sum) / tapply(d$w, d$g, sum); sum(tapply(d$w, d$g, sum) * (mg - m)^2) / sum(d$w * (d$y - m)^2) }   # η² ponderada\n';
      c += 'res <- data.frame(variable = character(), p = numeric(), efecto = numeric())\n';
      ext.forEach(function (e) {
        if (e.type === 'cat') c += 'sc <- svychisq(~grupo + ' + rv(e) + ', des, statistic = "F")   # F de Rao-Scott\nres[nrow(res) + 1, ] <- list(' + JSON.stringify(e.k) + ', sc$p.value, v_cramer(~grupo + ' + rv(e) + '))\n' + pairCat(e);
        else c += 'fit <- svyglm(' + e.r + ' ~ grupo, des)\nwt <- regTermTest(fit, ~grupo, df = degf(des))   # F de Wald con gl de diseño\nres[nrow(res) + 1, ] <- list(' + JSON.stringify(e.k) + ', wt$p, eta2(' + JSON.stringify(e.k) + '))\n' +
          '# Pares de grupos (como el ANOVA): diferencia de medias ponderadas, t con gl de diseño y Holm dentro de la variable\nby <- svyby(~' + e.r + ', ~grupo, des, svymean, na.rm = TRUE, covmat = TRUE)\nij <- combn(nrow(by), 2); L <- t(apply(ij, 2, function(x) { v <- numeric(nrow(by)); v[x[1]] <- 1; v[x[2]] <- -1; v }))\nct <- svycontrast(by, setNames(lapply(seq_len(nrow(L)), function(i) L[i, ]), paste(rownames(by)[ij[1, ]], "-", rownames(by)[ij[2, ]])))\npares <- data.frame(dif = coef(ct), p = 2 * pt(-abs(coef(ct) / SE(ct)), degf(des)))\npares$p_holm <- p.adjust(pares$p, "holm", n = nrow(pares)); print(pares)\n';
      });
      ext.filter(function (e) { return e.type === 'cat'; }).slice(0, 1).forEach(function (e) { c += 'prop.table(svytable(~grupo + ' + e.r + ', des), 1)   # porcentajes ponderados por grupo (ejemplo)\n'; });
    } else {
      c += 'res <- data.frame(variable = character(), p = numeric(), efecto = numeric())\n';
      ext.forEach(function (e) {
        if (e.type === 'cat') c += 'ct <- chisq.test(table(datos$grupo, datos$' + rv(e) + '), correct = FALSE)\nres[nrow(res) + 1, ] <- list(' + JSON.stringify(e.k) + ', ct$p.value, sqrt(ct$statistic / (sum(ct$observed) * (min(dim(ct$observed)) - 1))))\n' + pairCatN(e);
        else c += 'wt <- oneway.test(' + e.r + ' ~ grupo, data = datos, var.equal = FALSE)   # ANOVA de Welch\nres[nrow(res) + 1, ] <- list(' + JSON.stringify(e.k) + ', wt$p.value, summary(lm(' + e.r + ' ~ grupo, data = datos))$r.squared)\npairwise.t.test(datos$' + e.r + ', datos$grupo, pool.sd = FALSE, p.adjust.method = "holm")   # pares (t de Welch, Holm)\n';
      });
    }
    c += 'res$p_holm <- p.adjust(res$p, "holm", n = ' + m + ')   # familia planificada: ' + m + ' contrastes (los no estimables también cuentan)\nprint(res)';
    return c;
  }

  return { analyze: analyze, computePairs: computePairs, ensurePairs: ensurePairs, pairsAllowed: pairsAllowed, pairsHTML: pairsHTML, mergePlan: mergePlan, MERGED: MERGED, welch: welch, aggregates: aggregates, modalHTML: modalHTML, rCode: rCode, usefulness: usefulness, chartStack: chartStack, chartMeans: chartMeans, chartZ: chartZ, magnitude: magnitude, vCuts: vCuts };
});
