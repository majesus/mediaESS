/* mediaESS · análisis multivariante: clusterización (k-means, Ward, HDBSCAN), PCA y regresiones (MCO, logística, Poisson, ordinal).
 * Sin dependencias salvo window.Stats / require('./stats.js'). Funciona en el navegador (window.ML) y en Node (module.exports).
 * Validado frente a scikit-learn, SciPy y statsmodels en tests/ml.test.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./stats.js'), require('./resultado.js'));
  else root.ML = factory(root.Stats, root.Resultado);
})(typeof self !== 'undefined' ? self : this, function (S, RS) {
  'use strict';

  // ------------------------------------------------------------ utilidades
  function rng(seed) { // mulberry32
    var a = (seed >>> 0) || 1;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function sampleIdx(n, m, seed) { // m índices distintos de 0..n-1, orden creciente (determinista)
    if (m >= n) { var all = []; for (var i = 0; i < n; i++) all.push(i); return all; }
    var r = rng(seed), a = [], j; for (j = 0; j < n; j++) a.push(j);
    for (j = 0; j < m; j++) { var q = j + Math.floor(r() * (n - j)), t = a[j]; a[j] = a[q]; a[q] = t; }
    return a.slice(0, m).sort(function (u, v) { return u - v; });
  }
  function inv(A) { // Gauss-Jordan con pivote parcial; devuelve null si es singular
    var k = A.length, M = A.map(function (r, a) { var e = []; for (var c = 0; c < k; c++) e.push(a === c ? 1 : 0); return r.concat(e); }), i, j, l;
    for (j = 0; j < k; j++) {
      var piv = j; for (i = j + 1; i < k; i++) if (Math.abs(M[i][j]) > Math.abs(M[piv][j])) piv = i;
      if (Math.abs(M[piv][j]) < 1e-12) return null;
      var t = M[j]; M[j] = M[piv]; M[piv] = t;
      var d = M[j][j]; for (l = 0; l < 2 * k; l++) M[j][l] /= d;
      for (i = 0; i < k; i++) if (i !== j) { var q = M[i][j]; if (q !== 0) for (l = 0; l < 2 * k; l++) M[i][l] -= q * M[j][l]; }
    }
    return M.map(function (r) { return r.slice(k); });
  }
  function matvec(A, v) { return A.map(function (r) { var s = 0; for (var j = 0; j < r.length; j++) s += r[j] * v[j]; return s; }); }

  // ------------------------------------------------------------ limpieza de valores perdidos y tipificación
  /** cols: [{k, v:[número|null]}]. opts: {na: 'listwise'|'mean'|'median', maxNA: fracción máxima de NA por variable (0–1), rows: filas candidatas}
   * Devuelve la matriz limpia y un informe de lo que se hizo para que el analista lo pueda auditar. */
  function prepare(cols, opts) {
    opts = opts || {};
    var na = opts.na || 'listwise', maxNA = opts.maxNA === undefined ? 1 : opts.maxNA;
    var n0 = cols.length ? cols[0].v.length : 0, rows = opts.rows || (function () { var a = []; for (var i = 0; i < n0; i++) a.push(i); return a; })(), N = rows.length;
    var per = cols.map(function (c) { var m = 0; rows.forEach(function (i) { var x = c.v[i]; if (x === null || x === undefined || !isFinite(x)) m++; }); return { k: c.k, na: m, pct: N ? m / N : 0 }; });
    var keep = [], dropped = [];
    cols.forEach(function (c, j) {
      if (per[j].pct > maxNA) { dropped.push({ k: c.k, pct: per[j].pct, why: 'más de ' + Math.round(maxNA * 100) + ' % de valores perdidos' }); return; }
      keep.push(j);
    });
    var fill = {};
    if (na !== 'listwise') keep.forEach(function (j) {
      var a = []; rows.forEach(function (i) { var x = cols[j].v[i]; if (x !== null && x !== undefined && isFinite(x)) a.push(x); });
      if (!a.length) { fill[j] = NaN; return; }
      if (na === 'mean') fill[j] = S.mean(a); else { a.sort(function (u, v) { return u - v; }); fill[j] = S.quantile(a, .5); }
    });
    var idx = [], X = [], imputed = 0;
    rows.forEach(function (i) {
      var r = [], ok = true;
      for (var q = 0; q < keep.length; q++) {
        var j = keep[q], x = cols[j].v[i];
        if (x === null || x === undefined || !isFinite(x)) { if (na === 'listwise') { ok = false; break; } x = fill[j]; imputed++; if (!isFinite(x)) { ok = false; break; } }
        r.push(x);
      }
      if (ok) { idx.push(i); X.push(r); }
    });
    // constantes: no aportan información y anulan la tipificación
    var constant = [], useCols = [];
    keep.forEach(function (j, q) { var lo = Infinity, hi = -Infinity; X.forEach(function (r) { if (r[q] < lo) lo = r[q]; if (r[q] > hi) hi = r[q]; }); if (X.length && hi - lo > 0) useCols.push(q); else constant.push(cols[j].k); });
    if (constant.length) { constant.forEach(function (k) { dropped.push({ k: k, pct: 0, why: 'constante tras la limpieza' }); }); X = X.map(function (r) { return useCols.map(function (q) { return r[q]; }); }); }
    var vars = (constant.length ? useCols : keep.map(function (_, q) { return q; })).map(function (q) { return cols[keep[q]].k; });
    return { X: X, idx: idx, vars: vars, dropped: dropped, per: per, report: { n0: N, n: idx.length, lost: N - idx.length, method: na, imputed: imputed, maxNA: maxNA, p0: cols.length, p: vars.length } };
  }
  function zscore(X) {
    var n = X.length, p = n ? X[0].length : 0, mu = [], sd = [], j, i;
    for (j = 0; j < p; j++) { var s = 0; for (i = 0; i < n; i++) s += X[i][j]; mu[j] = s / n; var q = 0; for (i = 0; i < n; i++) q += (X[i][j] - mu[j]) * (X[i][j] - mu[j]); sd[j] = Math.sqrt(q / (n - 1)) || 1; }
    return { Z: X.map(function (r) { return r.map(function (x, j) { return (x - mu[j]) / sd[j]; }); }), mu: mu, sd: sd };
  }
  function d2(a, b) { var s = 0; for (var j = 0; j < a.length; j++) { var t = a[j] - b[j]; s += t * t; } return s; }

  // ------------------------------------------------------------ k-means (k-means++ con reinicios, algoritmo de Lloyd)
  function kmeansOnce(Z, k, r, maxIter) {
    var n = Z.length, p = Z[0].length, i, j, c;
    var cen = [Z[Math.floor(r() * n)].slice()], dm = new Array(n).fill(Infinity);
    while (cen.length < k) { // k-means++
      var last = cen[cen.length - 1], tot = 0; for (i = 0; i < n; i++) { var dd = d2(Z[i], last); if (dd < dm[i]) dm[i] = dd; tot += dm[i]; }
      var u = r() * tot, acc = 0, pick = n - 1; for (i = 0; i < n; i++) { acc += dm[i]; if (acc >= u) { pick = i; break; } }
      cen.push(Z[pick].slice());
    }
    var lab = new Array(n).fill(-1), it = 0, changed = true;
    while (changed && it < maxIter) {
      changed = false; it++;
      for (i = 0; i < n; i++) { var best = 0, bd = Infinity; for (c = 0; c < k; c++) { var dc = d2(Z[i], cen[c]); if (dc < bd) { bd = dc; best = c; } } if (lab[i] !== best) { lab[i] = best; changed = true; } }
      var sums = [], cnt = new Array(k).fill(0); for (c = 0; c < k; c++) sums.push(new Array(p).fill(0));
      for (i = 0; i < n; i++) { cnt[lab[i]]++; for (j = 0; j < p; j++) sums[lab[i]][j] += Z[i][j]; }
      for (c = 0; c < k; c++) { if (cnt[c]) for (j = 0; j < p; j++) cen[c][j] = sums[c][j] / cnt[c]; else cen[c] = Z[Math.floor(r() * n)].slice(); }
    }
    var wss = 0; for (i = 0; i < n; i++) wss += d2(Z[i], cen[lab[i]]);
    return { labels: lab, centers: cen, wss: wss, iter: it };
  }
  function kmeans(Z, k, o) {
    o = o || {}; var r = rng(o.seed || 1), best = null, ns = o.nstart || 10;
    for (var s = 0; s < ns; s++) { var q = kmeansOnce(Z, k, r, o.maxIter || 100); if (!best || q.wss < best.wss) best = q; }
    var sizes = new Array(k).fill(0); best.labels.forEach(function (l) { sizes[l]++; }); best.sizes = sizes;
    var mu = new Array(Z[0].length).fill(0); Z.forEach(function (z) { z.forEach(function (x, j) { mu[j] += x / Z.length; }); });
    var tss = 0; Z.forEach(function (z) { tss += d2(z, mu); }); best.tss = tss; best.bss = tss - best.wss;
    return best;
  }

  // ------------------------------------------------------------ índices de validez interna
  function silhouette(Z, lab, o) {
    o = o || {}; var n = Z.length, idx = sampleIdx(n, o.max || 1500, o.seed || 7), m = idx.length, ks = {}, i, j;
    idx.forEach(function (q) { if (lab[q] >= 0) ks[lab[q]] = 1; }); var K = Object.keys(ks).map(Number);
    if (K.length < 2) return { mean: NaN, byCluster: {}, n: m };
    var sum = 0, cnt = 0, byC = {}, byN = {};
    for (i = 0; i < m; i++) {
      var li = lab[idx[i]]; if (li < 0) continue;
      var dsum = {}, dn = {}; K.forEach(function (c) { dsum[c] = 0; dn[c] = 0; });
      for (j = 0; j < m; j++) { if (i === j || lab[idx[j]] < 0) continue; dsum[lab[idx[j]]] += Math.sqrt(d2(Z[idx[i]], Z[idx[j]])); dn[lab[idx[j]]]++; }
      if (!dn[li]) continue;
      var a = dsum[li] / dn[li], b = Infinity; K.forEach(function (c) { if (c !== li && dn[c]) b = Math.min(b, dsum[c] / dn[c]); });
      var sv = isFinite(b) ? (b - a) / Math.max(a, b) : 0; sum += sv; cnt++; byC[li] = (byC[li] || 0) + sv; byN[li] = (byN[li] || 0) + 1;
    }
    Object.keys(byC).forEach(function (c) { byC[c] /= byN[c]; });
    return { mean: cnt ? sum / cnt : NaN, byCluster: byC, n: m };
  }
  function calinskiHarabasz(Z, lab, k) {
    var n = Z.length, p = Z[0].length, mu = new Array(p).fill(0), c, j, i; Z.forEach(function (z) { for (j = 0; j < p; j++) mu[j] += z[j] / n; });
    var cen = [], cnt = new Array(k).fill(0); for (c = 0; c < k; c++) cen.push(new Array(p).fill(0));
    for (i = 0; i < n; i++) { cnt[lab[i]]++; for (j = 0; j < p; j++) cen[lab[i]][j] += Z[i][j]; }
    for (c = 0; c < k; c++) for (j = 0; j < p; j++) cen[c][j] /= (cnt[c] || 1);
    var b = 0, w = 0; for (c = 0; c < k; c++) b += cnt[c] * d2(cen[c], mu); for (i = 0; i < n; i++) w += d2(Z[i], cen[lab[i]]);
    return (b / (k - 1)) / (w / (n - k));
  }
  function daviesBouldin(Z, lab, k) {
    var p = Z[0].length, cen = [], cnt = new Array(k).fill(0), c, j, i, sc = new Array(k).fill(0);
    for (c = 0; c < k; c++) cen.push(new Array(p).fill(0));
    for (i = 0; i < Z.length; i++) { cnt[lab[i]]++; for (j = 0; j < p; j++) cen[lab[i]][j] += Z[i][j]; }
    for (c = 0; c < k; c++) for (j = 0; j < p; j++) cen[c][j] /= (cnt[c] || 1);
    for (i = 0; i < Z.length; i++) sc[lab[i]] += Math.sqrt(d2(Z[i], cen[lab[i]]));
    for (c = 0; c < k; c++) sc[c] /= (cnt[c] || 1);
    var tot = 0; for (c = 0; c < k; c++) { var mx = 0; for (j = 0; j < k; j++) if (j !== c) { var dd = Math.sqrt(d2(cen[c], cen[j])); if (dd > 0) mx = Math.max(mx, (sc[c] + sc[j]) / dd); } tot += mx; }
    return tot / k;
  }
  /** Barrido de k: inercia, silueta, Calinski-Harabasz y Davies-Bouldin (sobre una submuestra si n > o.sample) */
  function sweepK(Z, kmax, o) {
    o = o || {}; var idx = sampleIdx(Z.length, o.sample || 8000, o.seed || 3), Zs = idx.map(function (i) { return Z[i]; }), out = [];
    for (var k = 2; k <= Math.min(kmax, Zs.length - 1); k++) {
      var km = kmeans(Zs, k, { nstart: o.nstart || 5, seed: (o.seed || 3) + k, maxIter: 60 }), sil = silhouette(Zs, km.labels, { max: 1200 });
      out.push({ k: k, wss: km.wss, sil: sil.mean, ch: calinskiHarabasz(Zs, km.labels, k), db: daviesBouldin(Zs, km.labels, k) });
    }
    return { rows: out, n: Zs.length };
  }

  // ------------------------------------------------------------ PCA (autovalores de la matriz de correlación por Jacobi)
  function jacobiEigen(A) {
    var n = A.length, V = [], i, j, k; A = A.map(function (r) { return r.slice(); });
    for (i = 0; i < n; i++) { V.push(new Array(n).fill(0)); V[i][i] = 1; }
    for (var sweep = 0; sweep < 80; sweep++) {
      var off = 0; for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
      if (off < 1e-22) break;
      for (var p = 0; p < n - 1; p++) for (var q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-18) continue;
        var th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (k = 0; k < n; k++) { var akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
        for (k = 0; k < n; k++) { var apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
        for (k = 0; k < n; k++) { var vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
      }
    }
    var ev = []; for (i = 0; i < n; i++) ev.push({ val: A[i][i], vec: V.map(function (r) { return r[i]; }) });
    ev.sort(function (a, b) { return b.val - a.val; });
    ev.forEach(function (e) { var mi = 0; e.vec.forEach(function (x, q) { if (Math.abs(x) > Math.abs(e.vec[mi])) mi = q; }); if (e.vec[mi] < 0) e.vec = e.vec.map(function (x) { return -x; }); }); // signo estable
    return ev;
  }
  function pca(Z, nc) {
    var n = Z.length, p = Z[0].length, C = [], i, j, k; nc = Math.min(nc || 2, p);
    for (i = 0; i < p; i++) { C.push(new Array(p).fill(0)); }
    for (k = 0; k < n; k++) for (i = 0; i < p; i++) for (j = i; j < p; j++) C[i][j] += Z[k][i] * Z[k][j];
    for (i = 0; i < p; i++) for (j = i; j < p; j++) { C[i][j] /= (n - 1); C[j][i] = C[i][j]; }
    var ev = jacobiEigen(C), tot = 0; ev.forEach(function (e) { tot += e.val; });
    var comps = ev.slice(0, nc);
    return { explained: ev.map(function (e) { return e.val / tot; }), loadings: comps.map(function (e) { return e.vec; }), scores: Z.map(function (z) { return comps.map(function (e) { var s = 0; for (var q = 0; q < p; q++) s += z[q] * e.vec[q]; return s; }); }), eigen: ev.map(function (e) { return e.val; }) };
  }

  // ------------------------------------------------------------ Ward (Lance-Williams sobre distancias euclídeas al cuadrado)
  function ward(Z) {
    var n = Z.length, D = [], size = [], active = [], i, j, merges = [], id = [];
    for (i = 0; i < n; i++) { D.push(new Array(n).fill(0)); size.push(1); active.push(true); id.push(i); }
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { D[i][j] = D[j][i] = d2(Z[i], Z[j]); }
    for (var step = 0; step < n - 1; step++) {
      var bi = -1, bj = -1, bd = Infinity;
      for (i = 0; i < n; i++) if (active[i]) for (j = i + 1; j < n; j++) if (active[j] && D[i][j] < bd) { bd = D[i][j]; bi = i; bj = j; }
      merges.push({ a: id[bi], b: id[bj], h: Math.sqrt(2 * bd), size: size[bi] + size[bj] });
      for (var k = 0; k < n; k++) if (active[k] && k !== bi && k !== bj) {
        var v = ((size[bi] + size[k]) * D[bi][k] + (size[bj] + size[k]) * D[bj][k] - size[k] * D[bi][bj]) / (size[bi] + size[bj] + size[k]);
        D[bi][k] = D[k][bi] = v;
      }
      size[bi] += size[bj]; active[bj] = false; id[bi] = n + step;
    }
    return { merges: merges, n: n };
  }
  function cutree(tree, k) {
    var n = tree.n, parent = []; for (var i = 0; i < 2 * n - 1; i++) parent.push(i);
    function find(x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }
    for (var s = 0; s < n - k; s++) { var m = tree.merges[s]; parent[find(m.a)] = n + s; parent[find(m.b)] = n + s; }
    var map = {}, lab = [], nc = 0; for (i = 0; i < n; i++) { var r = find(i); if (map[r] === undefined) map[r] = nc++; lab.push(map[r]); }
    return lab;
  }

  /** k-ésimo menor valor (0-based) de a, que se reordena en el sitio. Equivale a ordenar y tomar a[k]. */
  function quickselect(a, k) {
    var lo = 0, hi = a.length - 1;
    while (lo < hi) {
      var pv = a[(lo + hi) >> 1], i = lo, j = hi;
      while (i <= j) { while (a[i] < pv) i++; while (a[j] > pv) j--; if (i <= j) { var t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } }
      if (k <= j) hi = j; else if (k >= i) lo = i; else return a[k];
    }
    return a[k];
  }
  // ------------------------------------------------------------ HDBSCAN (Campello, Moulavi y Sander; selección «excess of mass»)
  function hdbscan(Z, o) {
    o = o || {}; var n = Z.length, mcs = o.minClusterSize || 5, ms = o.minSamples || mcs, i, j;
    if (n < Math.max(mcs, 3)) return { labels: new Array(n).fill(-1), k: 0, noise: n };
    // Sin matriz n×n: las distancias se recalculan al vuelo (memoria O(n), no O(n²)), de modo que el tamaño solo lo limita el tiempo.
    function dist2(a, b) { return Math.sqrt(d2(Z[a], Z[b])); }
    var core = new Float64Array(n), row = new Float64Array(n); // distancia al ms-ésimo vecino contando el propio punto
    var kth = Math.min(ms - 1, n - 1);
    for (i = 0; i < n; i++) { for (j = 0; j < n; j++) row[j] = j === i ? 0 : dist2(i, j); core[i] = quickselect(row, kth); }
    function mr(a, b) { return Math.max(core[a], core[b], dist2(a, b)); }
    // árbol generador mínimo (Prim) sobre la distancia de alcanzabilidad mutua
    var inT = new Uint8Array(n), best = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), edges = [];
    best[0] = 0; for (var it = 0; it < n; it++) {
      var u = -1, bu = Infinity; for (i = 0; i < n; i++) if (!inT[i] && best[i] < bu) { bu = best[i]; u = i; }
      inT[u] = 1; if (from[u] >= 0) edges.push([from[u], u, bu]);
      for (i = 0; i < n; i++) if (!inT[i]) { var w = mr(u, i); if (w < best[i]) { best[i] = w; from[i] = u; } }
    }
    edges.sort(function (a, b) { return a[2] - b[2]; });
    // dendrograma de enlace simple
    var par = new Int32Array(2 * n), sz = new Int32Array(2 * n).fill(1), left = new Int32Array(2 * n).fill(-1), right = new Int32Array(2 * n).fill(-1), dist = new Float64Array(2 * n);
    for (i = 0; i < 2 * n; i++) par[i] = i;
    function find(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
    var nid = n; edges.forEach(function (e) { var a = find(e[0]), b = find(e[1]); left[nid] = a; right[nid] = b; dist[nid] = e[2]; sz[nid] = sz[a] + sz[b]; par[a] = nid; par[b] = nid; nid++; });
    var root = nid - 1;
    function leavesOf(node) { var out = [], st = [node]; while (st.length) { var x = st.pop(); if (x < n) out.push(x); else { st.push(left[x]); st.push(right[x]); } } return out; }
    // árbol condensado
    var rows = [], relabel = {}, next = n + 1, ignore = {}; relabel[root] = n;
    var queue = [root];
    while (queue.length) {
      var node = queue.shift(); if (node < n || ignore[node]) continue;
      var L = left[node], R = right[node], lam = dist[node] > 0 ? 1 / dist[node] : Infinity, lc = sz[L], rc = sz[R];
      if (lc >= mcs && rc >= mcs) { relabel[L] = next++; rows.push([relabel[node], relabel[L], lam, lc]); relabel[R] = next++; rows.push([relabel[node], relabel[R], lam, rc]); queue.push(L, R); }
      else if (lc < mcs && rc < mcs) { leavesOf(L).concat(leavesOf(R)).forEach(function (p) { rows.push([relabel[node], p, lam, 1]); }); ignore[L] = ignore[R] = true; }
      else if (lc < mcs) { relabel[R] = relabel[node]; leavesOf(L).forEach(function (p) { rows.push([relabel[node], p, lam, 1]); }); ignore[L] = true; queue.push(R); }
      else { relabel[L] = relabel[node]; leavesOf(R).forEach(function (p) { rows.push([relabel[node], p, lam, 1]); }); ignore[R] = true; queue.push(L); }
    }
    // estabilidad
    var birth = {}; birth[n] = 0; rows.forEach(function (r) { if (r[1] >= n) birth[r[1]] = r[2]; });
    var stab = {}; rows.forEach(function (r) { var lam = isFinite(r[2]) ? r[2] : 1e12; stab[r[0]] = (stab[r[0]] || 0) + (lam - (birth[r[0]] || 0)) * r[3]; });
    Object.keys(birth).forEach(function (c) { if (stab[c] === undefined) stab[c] = 0; });
    // selección EOM (sin permitir un único cluster: la raíz queda excluida)
    var kids = {}, parentOf = {}; rows.forEach(function (r) { if (r[1] >= n) { (kids[r[0]] = kids[r[0]] || []).push(r[1]); parentOf[r[1]] = r[0]; } });
    var nodes = Object.keys(stab).map(Number).sort(function (a, b) { return b - a; }).filter(function (c) { return c !== n; }), isCl = {}; nodes.forEach(function (c) { isCl[c] = true; });
    nodes.forEach(function (c) {
      var ch = kids[c] || [], sub = 0; ch.forEach(function (q) { sub += stab[q]; });
      if (ch.length && sub > stab[c]) { isCl[c] = false; stab[c] = sub; }
      else { var st = ch.slice(); while (st.length) { var q = st.pop(); if (isCl[q]) isCl[q] = false; (kids[q] || []).forEach(function (z) { st.push(z); }); } }
    });
    // las raíces de la selección: un nodo «cluster» por encima de sí mismo no puede serlo a la vez
    var chosen = nodes.filter(function (c) { return isCl[c]; }).sort(function (a, b) { return a - b; }), labOf = {}; chosen.forEach(function (c, q) { labOf[c] = q; });
    var labels = new Array(n).fill(-1);
    rows.forEach(function (r) { if (r[1] < n) { var c = r[0]; while (c !== undefined && c !== n && labOf[c] === undefined) c = parentOf[c]; if (c !== undefined && labOf[c] !== undefined) labels[r[1]] = labOf[c]; } });
    var noise = labels.filter(function (l) { return l < 0; }).length;
    return { labels: labels, k: chosen.length, noise: noise, minClusterSize: mcs, minSamples: ms };
  }

  // ------------------------------------------------------------ modelos lineales generalizados (MCO, logística, Poisson)
  function xtwx(X, wt) { var p = X[0].length, A = [], i, j, l; for (j = 0; j < p; j++) A.push(new Array(p).fill(0)); for (i = 0; i < X.length; i++) for (j = 0; j < p; j++) { var v = wt[i] * X[i][j]; if (v !== 0) for (l = j; l < p; l++) A[j][l] += v * X[i][l]; } for (j = 0; j < p; j++) for (l = 0; l < j; l++) A[j][l] = A[l][j]; return A; }
  var FAM = {
    gaussian: { link: function (m) { return m; }, linkinv: function (e) { return e; }, mu_eta: function () { return 1; }, vr: function () { return 1; }, dev: function (y, m, w) { return w * (y - m) * (y - m); } },
    binomial: { link: function (m) { return Math.log(m / (1 - m)); }, linkinv: function (e) { return e > 35 ? 1 - 1e-15 : e < -35 ? 1e-15 : 1 / (1 + Math.exp(-e)); }, mu_eta: function (e) { var m = 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, e)))); return Math.max(m * (1 - m), 1e-15); }, vr: function (m) { return m * (1 - m); }, dev: function (y, m, w) { var a = y > 0 ? y * Math.log(y / m) : 0, b = y < 1 ? (1 - y) * Math.log((1 - y) / (1 - m)) : 0; return 2 * w * (a + b); } },
    poisson: { link: function (m) { return Math.log(m); }, linkinv: function (e) { return Math.max(Math.exp(Math.min(e, 700)), 1e-15); }, mu_eta: function (e) { return Math.max(Math.exp(Math.min(e, 700)), 1e-15); }, vr: function (m) { return m; }, dev: function (y, m, w) { return 2 * w * ((y > 0 ? y * Math.log(y / m) : 0) - (y - m)); } }
  };
  /** y: [n]; X: [n][p] con la constante en la columna 0; o: {family, w (pesos de muestreo), strata, psu (diseño), quasi}
   * Sin diseño: errores típicos del modelo (σ² estimada en gaussiana y cuasi-Poisson; φ = 1 en binomial y Poisson).
   * Con diseño: sándwich de linealización de último conglomerado (survey::svyglm con survey.lonely.psu = "fail"). */
  function glm(y, X, o) {
    o = o || {}; var fam = FAM[o.family || 'gaussian'], n = y.length, p = X[0].length, w = o.w || new Array(n).fill(1), i, j, it;
    var mu = [], eta = [];
    for (i = 0; i < n; i++) { var m0 = o.family === 'binomial' ? (y[i] + .5) / 2 : o.family === 'poisson' ? y[i] + .1 : y[i]; mu.push(m0); eta.push(fam.link(m0)); }
    var beta = new Array(p).fill(0), dev = Infinity, conv = false, A, Ainv;
    for (it = 0; it < 60; it++) {
      var wt = [], zv = [];
      for (i = 0; i < n; i++) { var me = fam.mu_eta(eta[i]); wt.push(w[i] * me * me / fam.vr(mu[i])); zv.push(eta[i] + (y[i] - mu[i]) / me); }
      A = xtwx(X, wt); Ainv = inv(A); if (!Ainv) return { error: 'La matriz de diseño es singular: hay predictores redundantes (colinealidad perfecta).' };
      var b = new Array(p).fill(0); for (i = 0; i < n; i++) { var q = wt[i] * zv[i]; for (j = 0; j < p; j++) b[j] += q * X[i][j]; }
      var bprev = beta; beta = matvec(Ainv, b); var dbm = 0; for (j = 0; j < p; j++) dbm = Math.max(dbm, Math.abs(beta[j] - bprev[j]) / (1 + Math.abs(beta[j])));
      var nd = 0; for (i = 0; i < n; i++) { var e = 0; for (j = 0; j < p; j++) e += X[i][j] * beta[j]; eta[i] = e; mu[i] = fam.linkinv(e); nd += fam.dev(y[i], mu[i], w[i]); }
      if (Math.abs(nd - dev) / (Math.abs(nd) + .1) < 1e-10 && dbm < 1e-9) { dev = nd; conv = true; break; } dev = nd;
    }
    // elementos finales
    var wt2 = []; for (i = 0; i < n; i++) { var me2 = fam.mu_eta(eta[i]); wt2.push(w[i] * me2 * me2 / fam.vr(mu[i])); }
    A = xtwx(X, wt2); Ainv = inv(A); if (!Ainv) return { error: 'La matriz de diseño es singular.' };
    var sw = 0, swy = 0; for (i = 0; i < n; i++) { sw += w[i]; swy += w[i] * y[i]; } var ybar = swy / sw;
    var nullDev = 0; for (i = 0; i < n; i++) nullDev += fam.dev(y[i], o.family === 'gaussian' ? ybar : ybar, w[i]);
    var pearson = 0; for (i = 0; i < n; i++) pearson += w[i] * (y[i] - mu[i]) * (y[i] - mu[i]) / fam.vr(mu[i]);
    var dfRes = n - p, phi = (o.family === 'gaussian' || (o.family === 'poisson' && o.quasi)) ? pearson / dfRes : 1;
    var V, df, design = !!(o.strata && o.psu), dinfo = null;
    if (design) {
      var U = {}; // puntuaciones por conglomerado dentro de estrato
      var strata = {};
      if (o.fullStrata && o.fullPsu) for (i = 0; i < o.fullStrata.length; i++) {
        var ss = strata[o.fullStrata[i]] || (strata[o.fullStrata[i]] = {});
        ss[o.fullPsu[i]] = new Array(p).fill(0);
      }
      for (i = 0; i < n; i++) { var hs = o.strata[i], cs = o.psu[i], st = strata[hs] || (strata[hs] = {}), u = st[cs] || (st[cs] = new Array(p).fill(0)), r = w[i] * (y[i] - mu[i]); for (j = 0; j < p; j++) u[j] += r * X[i][j]; }
      var Bm = []; for (j = 0; j < p; j++) Bm.push(new Array(p).fill(0));
      var nPsu = 0, nStr = 0, nStrAll = 0, lonely = 0;
      Object.keys(strata).forEach(function (h) {
        var us = Object.keys(strata[h]).map(function (c) { return strata[h][c]; }), m = us.length; nStrAll++;
        if (m < 2) { lonely++; return; } nPsu += m; nStr++;
        var ub = new Array(p).fill(0); us.forEach(function (u) { for (var a = 0; a < p; a++) ub[a] += u[a] / m; });
        us.forEach(function (u) { for (var a = 0; a < p; a++) for (var c = 0; c < p; c++) Bm[a][c] += m / (m - 1) * (u[a] - ub[a]) * (u[c] - ub[c]); });
      });
      if(lonely)return {error:'Diseño no estimable: '+lonely+' estratos con una sola PSU (política fail).',dinfo:{lonely:lonely}};
      // La varianza conserva PSU vacías del diseño original; los gl cuentan
      // únicamente las PSU/estratos con casos completos y peso positivo.
      var observed=new Map();for(i=0;i<n;i++){if(!(w[i]>0))continue;var hkey=o.strata[i];if(!observed.has(hkey))observed.set(hkey,new Set());observed.get(hkey).add(o.psu[i]);}nStr=observed.size;nPsu=0;observed.forEach(v=>{nPsu+=v.size;});
      var T = []; for (j = 0; j < p; j++) { T.push(new Array(p).fill(0)); for (var a = 0; a < p; a++) { var s = 0; for (var c = 0; c < p; c++) s += Ainv[j][c] * Bm[c][a]; T[j][a] = s; } }
      V = []; for (j = 0; j < p; j++) { V.push(new Array(p).fill(0)); for (var a2 = 0; a2 < p; a2++) { var s2 = 0; for (var c2 = 0; c2 < p; c2++) s2 += T[j][c2] * Ainv[c2][a2]; V[j][a2] = s2; } }
      df = nPsu - nStr - p + 1; dinfo = { nPsu: nPsu, nStrata: nStr, lonely: lonely, df: df }; if (df < 1) return { error: 'Grados de libertad de diseño insuficientes para la inferencia.', dinfo: dinfo };
    } else { V = Ainv.map(function (r) { return r.map(function (x) { return x * phi; }); }); df = (o.family === 'gaussian' || (o.family === 'poisson' && o.quasi)) ? dfRes : Infinity; }
    var useT = isFinite(df), tq = useT ? S.qt(.975, df) : 1.959963984540054;
    var coef = beta.map(function (b0, j2) {
      var se = Math.sqrt(V[j2][j2]), t = b0 / se, pv = useT ? S.pT2(t, df) : 2 * (1 - S.pnorm(Math.abs(t)));
      return { b: b0, se: se, t: t, p: pv, lo: b0 - tq * se, hi: b0 + tq * se };
    });
    var res = { Ainv: Ainv, coef: coef, n: n, p: p, df: df, dfRes: dfRes, deviance: dev, nullDeviance: nullDev, phi: phi, converged: conv, iter: it + 1, family: o.family || 'gaussian', design: design, dinfo: dinfo, fitted: mu, quasi: !!o.quasi, pearsonDisp: pearson / dfRes, V: V };
    var weighted = !!o.w;
    if (res.family === 'gaussian') { var tss = 0; for (i = 0; i < n; i++) tss += w[i] * (y[i] - ybar) * (y[i] - ybar); res.r2 = 1 - dev / tss; res.r2adj = 1 - (1 - res.r2) * (n - 1) / dfRes; res.sigma = Math.sqrt(dev / dfRes); }
    else res.mcfadden = 1 - dev / nullDev;
    if (!weighted && !design) {
      var ll = 0; for (i = 0; i < n; i++) { if (res.family === 'gaussian') ll += 0; else if (res.family === 'binomial') ll += y[i] * Math.log(mu[i]) + (1 - y[i]) * Math.log(1 - mu[i]); else ll += y[i] * Math.log(mu[i]) - mu[i] - S.lgamma(y[i] + 1); }
      if (res.family === 'gaussian') ll = -n / 2 * (Math.log(2 * Math.PI * dev / n) + 1);
      if (!o.quasi) { res.loglik = ll; res.aic = -2 * ll + 2 * (p + (res.family === 'gaussian' ? 1 : 0)); }
    }
    if (res.family === 'binomial') { res.auc = auc(y, mu, w); var ok = 0; for (i = 0; i < n; i++) if ((mu[i] >= .5 ? 1 : 0) === y[i]) ok += w[i]; res.accuracy = ok / sw; res.prevalence = ybar; }
    // factores de inflación de la varianza (sobre las columnas sin constante)
    if (p > 2) { var R = corMat(X.map(function (r) { return r.slice(1); })), Ri = R ? inv(R) : null; if (Ri) res.vif = Ri.map(function (r, a3) { return r[a3]; }); }
    return res;
  }
  /** Varianza de diseño de los totales de las columnas de Z (n × q): linealización de último conglomerado con
   * survey.lonely.psu = "fail", la misma fórmula que usa glm() (y survey::svyrecvar). Z ya incorpora los pesos.
   * fullStrata/fullPsu: las PSU del diseño sin casos válidos cuentan con total cero, como en el subconjunto de R.
   * Devuelve null si algún estrato tiene una sola PSU. */
  function designCov(Z, strata, psu, fullStrata, fullPsu, diagOnly) {
    var n = Z.length, q = n ? Z[0].length : 0, st = {}, i, a, c;
    if (fullStrata && fullPsu) for (i = 0; i < fullStrata.length; i++) { var s0 = st[fullStrata[i]] || (st[fullStrata[i]] = {}); if (!s0[fullPsu[i]]) s0[fullPsu[i]] = new Array(q).fill(0); }
    for (i = 0; i < n; i++) { var s1 = st[strata[i]] || (st[strata[i]] = {}), u = s1[psu[i]] || (s1[psu[i]] = new Array(q).fill(0)), z = Z[i]; for (a = 0; a < q; a++) u[a] += z[a]; }
    var B = []; for (a = 0; a < q; a++) B.push(new Array(q).fill(0));
    var lonely = 0;
    Object.keys(st).forEach(function (h) {
      var us = Object.keys(st[h]).map(function (k) { return st[h][k]; }), m = us.length; if (m < 2) { lonely++; return; }
      var ub = new Array(q).fill(0); us.forEach(function (u) { for (var a1 = 0; a1 < q; a1++) ub[a1] += u[a1] / m; });
      us.forEach(function (u) { for (var a1 = 0; a1 < q; a1++) { var d = u[a1] - ub[a1]; if (d === 0) continue; if (diagOnly) B[a1][a1] += m / (m - 1) * d * d; else for (var c1 = 0; c1 < q; c1++) B[a1][c1] += m / (m - 1) * d * (u[c1] - ub[c1]); } });
    });
    return lonely ? null : B;
  }
  /** Márgenes predictivos con diseño muestral (Graubard y Korn, 1999; survey::svypredmeans).
   * Para cada escenario k, scen[k](fila, i) devuelve la fila del modelo (con la constante) con los valores fijados
   * (predictor focal, perfil); el resto de covariables conserva su valor observado. El margen es la media ponderada
   * de las predicciones en la escala de la respuesta: m_k = Σ w_i g(x_ik'β) / Σ w_i.
   * Varianza «svypredmeans»: D V D' (incertidumbre de β, método delta) + varianza de diseño de la media de las
   * predicciones (incertidumbre de la distribución de covariables), sin término cruzado.
   * Varianza «completa»: linealización conjunta z_ik = w_i (g_ik − m_k)/W + D_k' A⁻¹ u_i, que incluye la covarianza
   * entre ambas fuentes (robusta a una especificación incorrecta del modelo); se calcula como contraste.
   * o: {family, beta, Ainv, V, X, y, w, strata, psu, fullStrata, fullPsu, scen (funciones) o spec ([{cols, vals}] con las mismas
   * columnas fijadas en valores constantes: vía rápida), diag (solo varianzas, sin la completa: curvas)}. Familias canónicas: u_i = w_i (y_i − μ_i) x_i. */
  function margins(o) {
    var fam = FAM[o.family || 'gaussian'], X = o.X, n = X.length, p = o.beta.length, K = (o.spec || o.scen).length, w = o.w, i, j, k;
    var W = 0; for (i = 0; i < n; i++) W += w[i];
    var G = [], m = new Array(K).fill(0), D = [], buf = new Array(p); for (k = 0; k < K; k++) D.push(new Array(p).fill(0));
    if (o.spec) { // vía rápida: cada escenario fija las mismas columnas (spec[k].cols) en valores constantes (spec[k].vals)
      var ch = o.spec[0].cols, isCh = new Array(p).fill(false); ch.forEach(function (j0) { isCh[j0] = true; });
      for (i = 0; i < n; i++) {
        var xi = X[i], base = 0, nz = []; for (j = 0; j < p; j++) if (!isCh[j] && xi[j] !== 0) { base += xi[j] * o.beta[j]; nz.push(j); }
        var gf = new Array(K);
        for (k = 0; k < K; k++) {
          var sv = o.spec[k].vals, et = base, q; for (q = 0; q < ch.length; q++) et += sv[q] * o.beta[ch[q]];
          var gg = fam.linkinv(et), cc = w[i] * fam.mu_eta(et) / W; gf[k] = gg; m[k] += w[i] * gg / W;
          var Dk = D[k]; for (q = 0; q < nz.length; q++) Dk[nz[q]] += cc * xi[nz[q]]; for (q = 0; q < ch.length; q++) Dk[ch[q]] += cc * sv[q];
        }
        G.push(gf);
      }
    } else for (i = 0; i < n; i++) {
      var gi = new Array(K);
      for (k = 0; k < K; k++) {
        var r = o.scen[k](X[i], i, buf), eta = 0; for (j = 0; j < p; j++) eta += r[j] * o.beta[j];
        var g = fam.linkinv(eta), me = fam.mu_eta(eta); gi[k] = g; m[k] += w[i] * g / W;
        var c = w[i] * me / W; for (j = 0; j < p; j++) if (r[j] !== 0) D[k][j] += c * r[j];
      }
      G.push(gi);
    }
    // Si todas las predicciones son idénticas, la media es exactamente ese valor:
    // evita una varianza de composición artificial por redondeo de la suma ponderada.
    for (k = 0; k < K; k++) if (G.every(function (r) { return r[k] === G[0][k]; })) m[k] = G[0][k];
    // influencia de β (sándwich de glm): IFβ_i = A⁻¹ u_i; su varianza de diseño es V
    var Zb = [], Zf = [], zsqF = new Array(K).fill(0);
    if (o.diag) {
      // zsq: escala del error de cancelación de la varianza de composición (Σ (w g / W)², con holgura 2 por el factor n_h/(n_h − 1))
      var zsq = new Array(K).fill(0); for (i = 0; i < n; i++) { var zd = new Array(K); for (k = 0; k < K; k++) { zd[k] = w[i] * (G[i][k] - m[k]) / W; zsq[k] += 2 * Math.pow(w[i] * G[i][k] / W, 2); } Zb.push(zd); }
      var Vd = designCov(Zb, o.strata, o.psu, o.fullStrata, o.fullPsu, true); if (!Vd) return { error: 'Diseño no estimable: hay estratos con una sola PSU (política fail).' };
      // EE de cada punto: una varianza materialmente negativa o no finita da EE = NaN (no estimable), nunca 0 por truncamiento ciego
      var seSt = m.map(function (_, k3) { var t3 = 0, s3 = Math.abs(Vd[k3][k3]) + zsq[k3]; for (var a3 = 0; a3 < p; a3++) { if (D[k3][a3] === 0) continue; for (var b3 = 0; b3 < p; b3++) { var u3 = D[k3][a3] * o.V[a3][b3] * D[k3][b3]; t3 += u3; s3 += Math.abs(u3); } } return RS.seDesdeVarianza(t3 + Vd[k3][k3], s3); });
      return { m: m, se: seSt.map(function (q) { return q.se; }), seEstado: seSt.map(function (q) { return q.estado; }), W: W, n: n };
    }
    for (i = 0; i < n; i++) {
      var e0 = 0; for (j = 0; j < p; j++) e0 += X[i][j] * o.beta[j];
      var res = w[i] * (o.y[i] - fam.linkinv(e0)), ifb = new Array(p).fill(0);
      for (j = 0; j < p; j++) { var s = 0; for (var l = 0; l < p; l++) s += o.Ainv[j][l] * X[i][l]; ifb[j] = s * res; }
      var zb = new Array(K), zf = new Array(K);
      for (k = 0; k < K; k++) { var a = 0; for (j = 0; j < p; j++) a += D[k][j] * ifb[j]; zb[k] = w[i] * (G[i][k] - m[k]) / W; zf[k] = zb[k] + a; zsqF[k] += 2 * Math.pow(w[i] * G[i][k] / W, 2); }
      Zb.push(zb); Zf.push(zf);
    }
    var Vcov = designCov(Zb, o.strata, o.psu, o.fullStrata, o.fullPsu), Vfull = designCov(Zf, o.strata, o.psu, o.fullStrata, o.fullPsu);
    if (!Vcov || !Vfull) return { error: 'Diseño no estimable: hay estratos con una sola PSU (política fail).' };
    var Vmod = [], Vsvy = [], Vabs = [];   // Vabs: suma de valores absolutos de los términos de V (escala para la tolerancia de redondeo)
    for (k = 0; k < K; k++) { Vmod.push(new Array(K).fill(0)); Vsvy.push(new Array(K).fill(0)); Vabs.push(new Array(K).fill(0)); }
    for (k = 0; k < K; k++) for (var k2 = 0; k2 < K; k2++) { var t = 0, ta = 0; for (j = 0; j < p; j++) { if (D[k][j] === 0) continue; for (var l2 = 0; l2 < p; l2++) { var u = D[k][j] * o.V[j][l2] * D[k2][l2]; t += u; ta += Math.abs(u); } } Vmod[k][k2] = t; Vsvy[k][k2] = t + Vcov[k][k2]; Vabs[k][k2] = ta + Math.abs(Vcov[k][k2]) + Math.sqrt(zsqF[k] * zsqF[k2]); }
    return { m: m, V: Vsvy, Vfull: Vfull, Vmod: Vmod, Vcov: Vcov, Vabs: Vabs, D: D, W: W, n: n };
  }
  /** Contraste lineal L·m de los márgenes con su EE (V de margins). Una varianza ligeramente negativa por redondeo (relativa a la
   * escala Σ|L_k|·Vabs_kk'·|L_k'|) se trunca a 0; una materialmente negativa o no finita da se = NaN y seEstado 'negativa'/'noEst'.
   * Un contraste de escenarios idénticos tiene varianza 0 (seEstado 'nula'): no admite t ni IC. */
  function marginContrast(mg, L, V) {
    V = V || mg.V; var A = mg.Vabs, est = 0, v = 0, sc = 0; L.forEach(function (a, k) { est += a * mg.m[k]; L.forEach(function (b, k2) { v += a * V[k][k2] * b; sc += Math.abs(a * b) * (A && V === mg.V ? A[k][k2] : Math.abs(V[k][k2])); }); });
    var r = RS.seDesdeVarianza(v, sc); return { est: est, se: r.se, seEstado: r.estado };
  }
  function corMat(Xs) {
    var n = Xs.length, p = Xs[0].length, mu = new Array(p).fill(0), i, j, l; Xs.forEach(function (r) { for (j = 0; j < p; j++) mu[j] += r[j] / n; });
    var C = []; for (j = 0; j < p; j++) C.push(new Array(p).fill(0));
    for (i = 0; i < n; i++) for (j = 0; j < p; j++) for (l = j; l < p; l++) C[j][l] += (Xs[i][j] - mu[j]) * (Xs[i][l] - mu[l]);
    var R = []; for (j = 0; j < p; j++) { R.push(new Array(p).fill(0)); for (l = 0; l < p; l++) { var a = j <= l ? C[j][l] : C[l][j]; R[j][l] = a / Math.sqrt((j <= l ? C[j][j] : C[j][j]) * C[l][l]); } }
    return R.every(function (r) { return r.every(isFinite); }) ? R : null;
  }
  function auc(y, s, w) { // concordancia ponderada; los empates aportan 0,5
    w = w || new Array(y.length).fill(1);
    var idx = y.map(function (_, i) { return i; }).sort(function (a, b) { return s[a] - s[b]; }), i = 0, neg = 0, pos = 0, concord = 0;
    while (i < idx.length) {
      var j = i, a = 0, b = 0;
      while (j < idx.length && s[idx[j]] === s[idx[i]]) { if (y[idx[j]] === 1) a += w[idx[j]]; else b += w[idx[j]]; j++; }
      concord += a * (neg + b / 2); pos += a; neg += b; i = j;
    }
    return pos && neg ? concord / (pos * neg) : NaN;
  }

  // ------------------------------------------------------------ regresión ordinal (odds proporcionales, enlace logit)
  /** y: enteros 0..K−1; X: [n][p] SIN constante. Newton con gradiente y hessiano analíticos. */
  function polr(y, X, K, o) {
    var n = y.length, p = X[0] ? X[0].length : 0, d = K - 1 + p, i, j, a, b, weights = o && o.w ? o.w : new Array(n).fill(1), total = S.sum(weights);
    var F = function (x) { return 1 / (1 + Math.exp(-x)); };
    // valores iniciales: logit de las proporciones acumuladas
    var cnt = new Array(K).fill(0); y.forEach(function (v,i) { cnt[v]+=weights[i]; }); var cum = 0, par = new Array(d).fill(0);
    for (j = 0; j < K - 1; j++) { cum += cnt[j] / total; par[j] = Math.log(cum / (1 - cum)); }
    function evalAt(par2, wantH) {
      var ll = 0, g = new Array(d).fill(0), H = null; if (wantH) { H = []; for (a = 0; a < d; a++) H.push(new Array(d).fill(0)); }
      for (i = 0; i < n; i++) {
        var eta = 0; for (j = 0; j < p; j++) eta += X[i][j] * par2[K - 1 + j];
        var k = y[i], up = k < K - 1, lo = k > 0, A1 = up ? par2[k] - eta : Infinity, B1 = lo ? par2[k - 1] - eta : -Infinity;
        var Fa = up ? F(A1) : 1, Fb = lo ? F(B1) : 0, fa = up ? Fa * (1 - Fa) : 0, fb = lo ? Fb * (1 - Fb) : 0, pr = Fa - Fb; if (pr < 1e-300) return null;
        ll += weights[i] * Math.log(pr);
        // gradiente de a y b respecto de los parámetros
        var ga = new Array(d).fill(0), gb = new Array(d).fill(0); if (up) ga[k] = 1; if (lo) gb[k - 1] = 1; for (j = 0; j < p; j++) { ga[K - 1 + j] = -X[i][j]; gb[K - 1 + j] = -X[i][j]; }
        for (a = 0; a < d; a++) g[a] += weights[i] * (fa * ga[a] - fb * gb[a]) / pr;
        if (wantH) {
          var fpa = up ? fa * (1 - 2 * Fa) : 0, fpb = lo ? fb * (1 - 2 * Fb) : 0;
          for (a = 0; a < d; a++) { var ta = fa * ga[a] - fb * gb[a]; if (ta === 0 && ga[a] === 0 && gb[a] === 0) continue; for (b = a; b < d; b++) { var tb = fa * ga[b] - fb * gb[b], h2 = (fpa * ga[a] * ga[b] - fpb * gb[a] * gb[b]) / pr - ta * tb / (pr * pr); H[a][b] += weights[i] * h2; } }
        }
      }
      if (H) for (a = 0; a < d; a++) for (b = 0; b < a; b++) H[a][b] = H[b][a];
      return { ll: ll, g: g, H: H };
    }
    var cur = evalAt(par, true), conv = false, iter;
    for (iter = 0; iter < 60 && cur; iter++) {
      var negH = cur.H.map(function (r) { return r.map(function (x) { return -x; }); }), Hi = inv(negH); if (!Hi) return { error: 'No se pudo invertir el hessiano (¿predictores redundantes?).' };
      var step = matvec(Hi, cur.g), t = 1, nxt = null, np;
      for (var ls = 0; ls < 30; ls++) { np = par.map(function (v, q) { return v + t * step[q]; }); var ord = true; for (j = 1; j < K - 1; j++) if (!(np[j] > np[j - 1])) ord = false; if (ord) { nxt = evalAt(np, false); if (nxt && nxt.ll >= cur.ll - 1e-12) break; } nxt = null; t /= 2; }
      if (!nxt) break;
      var gain = nxt.ll - cur.ll; par = np; cur = evalAt(par, true);
      if (Math.abs(gain) < 1e-10) { conv = true; break; }
    }
    if (!cur) return { error: 'La verosimilitud no pudo evaluarse.' };
    var Hi2 = inv(cur.H.map(function (r) { return r.map(function (x) { return -x; }); })); if (!Hi2) return { error: 'Hessiano singular.' };
    var coef = par.map(function (b0, q) { var se = Math.sqrt(Hi2[q][q]), z = b0 / se; return { b: b0, se: se, t: z, p: 2 * (1 - S.pnorm(Math.abs(z))), lo: b0 - 1.959963984540054 * se, hi: b0 + 1.959963984540054 * se }; });
    var ll0 = 0, cc = 0; for (j = 0; j < K; j++) if (cnt[j]) ll0 += cnt[j] * Math.log(cnt[j] / total);
    return { thresholds: coef.slice(0, K - 1), coef: coef.slice(K - 1), V: Hi2.slice(K - 1).map(function (r) { return r.slice(K - 1); }), Vfull: Hi2, n: n, K: K, loglik: cur.ll, null_loglik: ll0, mcfadden: 1 - cur.ll / ll0, aic: -2 * cur.ll + 2 * d, converged: conv, iter: iter };
  }

  // Contraste conjunto de Wald de un bloque de coeficientes (p. ej. las k−1 indicadoras de un factor): W = b' V⁻¹ b.
  // df finito (MCO, cuasi-Poisson, diseño muestral): F = W / q con (q, df) gl, como car::Anova (tipo II) y survey::regTermTest; df infinito: χ²(q).
  function wald(b, V, idx, df) {
    var q = idx.length, Vg = idx.map(function (i) { return idx.map(function (j) { return V[i][j]; }); }), Vi = inv(Vg);
    if (!Vi) return { error: 'Matriz de covarianzas singular en el bloque.', q: q };
    var W = 0, a, c; for (a = 0; a < q; a++) for (c = 0; c < q; c++) W += b[idx[a]] * Vi[a][c] * b[idx[c]];
    var useF = isFinite(df);
    return { q: q, W: W, kind: useF ? 'F' : 'chi2', stat: useF ? W / q : W, df: useF ? df : Infinity, p: useF ? S.pF(W / q, q, df) : S.pChi(W, q) };
  }

  // ------------------------------------------------------------ bases de forma funcional
  function quantile7(sorted, pr) { var h = (sorted.length - 1) * pr, lo = Math.floor(h), hi = Math.ceil(h); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); }
  // nudos de un spline cúbico restringido en los percentiles de Harrell (como rms::rcs): k = 3, 4 o 5
  function rcsKnots(values, k) {
    var P = { 3: [.1, .5, .9], 4: [.05, .35, .65, .95], 5: [.05, .275, .5, .725, .95] }[k]; if (!P) return null;
    var v = values.filter(function (x) { return x !== null && isFinite(x); }).sort(function (a, b) { return a - b; });
    return v.length ? P.map(function (q) { return quantile7(v, q); }) : null;
  }
  // base del spline cúbico restringido (lineal fuera de los nudos extremos): [x, t_1, …, t_{k−2}], idéntica a rms::rcs
  function rcsBasis(x, kn) {
    var k = kn.length, out = [x], tk = kn[k - 1], tk1 = kn[k - 2], den = Math.pow(tk - kn[0], 2), pos = function (u) { return u > 0 ? u * u * u : 0; };
    for (var j = 0; j < k - 2; j++) out.push((pos(x - kn[j]) - pos(x - tk1) * (tk - kn[j]) / (tk - tk1) + pos(x - tk) * (tk1 - kn[j]) / (tk - tk1)) / den);
    return out;
  }
  // predicción lineal η = r·b con su error típico √(r' V r) (método delta); r y V incluyen el término independiente si el modelo lo tiene
  function predictRow(b, V, r) {
    var eta = 0, v = 0, i, j; for (i = 0; i < r.length; i++) { eta += r[i] * b[i]; for (j = 0; j < r.length; j++) v += r[i] * V[i][j] * r[j]; }
    return { eta: eta, se: Math.sqrt(Math.max(0, v)) };
  }

  return { wald: wald, rcsKnots: rcsKnots, rcsBasis: rcsBasis, predictRow: predictRow, quantile7: quantile7, rng: rng, sampleIdx: sampleIdx, inv: inv, prepare: prepare, zscore: zscore, kmeans: kmeans, silhouette: silhouette, calinskiHarabasz: calinskiHarabasz, daviesBouldin: daviesBouldin, sweepK: sweepK, pca: pca, ward: ward, cutree: cutree, hdbscan: hdbscan, glm: glm, polr: polr, auc: auc, designCov: designCov, margins: margins, marginContrast: marginContrast };
});
