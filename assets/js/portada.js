/* mediaESS · portada: tarjetas de preguntas candentes contrastadas con datos (ESS11, ponderado con anweight) */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, S = A.S, f = A.f, esc = A.esc, EXT = A.EXT, $ = function (id) { return document.getElementById(id); };
  // y: variable; gx/ga/gb: brecha entre dos grupos (A − B); mid: punto medio de la escala; open: configuración con la que se abre la consola
  var CARDS = [
    { tag: 'Inmigración', claim: '«La inmigración empeora el país»', q: 'Media (0 = peor lugar, 10 = mejor lugar para vivir)', y: 'imwbcnt', mid: 5, txt: function (r) { return 'Media europea ' + f(r.eu.m, 2) + '. En ' + r.above + ' de ' + r.K + ' países la media supera el punto medio (5) y en ' + (r.K - r.above) + ' queda por debajo.'; } },
    { tag: 'Inmigración', claim: '«Es cosa de universitarios»', q: 'Brecha en la opinión: estudios superiores − básicos', y: 'imwbcnt', gx: 'estudios', ga: 'Superiores', gb: 'Básicos', txt: function (r) { return 'Brecha europea de ' + sg(r.eu.m) + ' puntos; es significativa (Bonferroni) en ' + r.sigB + ' de ' + r.K + ' países. Vea si la educación o el país pesan más.'; } },
    { tag: 'Dinero', claim: '«Los jóvenes solo piensan en el dinero»', q: 'Importancia de ser rico (1–6): 15-29 − 60-74 años', y: 'i_ric', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Brecha europea de ' + sg(r.eu.m) + ' puntos (' + (r.eu.m > 0 ? 'más' : 'menos') + ' importancia entre los jóvenes); distinta de cero en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Dinero', claim: '«El dinero no da la felicidad»', q: 'Satisfacción con la vida (0–10): ingresos altos − bajos', y: 'stflife', gx: 'ingresos', ga: 'Altos', gb: 'Bajos', txt: function (r) { return 'Quien está en el tramo alto de ingresos puntúa ' + sg(r.eu.m) + ' puntos respecto del bajo; significativa en ' + r.sigB + ' de ' + r.K + ' países. Es una asociación, no una causa.'; } },
    { tag: 'Religiosidad', claim: '«Europa sigue siendo religiosa»', q: 'Religiosidad (0–10): 15-29 − 60-74 años', y: 'rlgdgr', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Los jóvenes se declaran ' + (r.eu.m < 0 ? 'menos' : 'más') + ' religiosos que los mayores en ' + f(Math.abs(r.eu.m), 2) + ' puntos (Europa); la brecha es significativa en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Clima', claim: '«El clima solo le importa a los jóvenes»', q: 'Preocupación por el cambio climático (1–5): 15-29 − 60-74', y: 'wrclmch', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Brecha europea de ' + sg(r.eu.m) + ' puntos; significativa en ' + r.sigB + ' de ' + r.K + ' países. La media europea de preocupación es ' + f(r.eu0, 2) + '.'; } },
    { tag: 'Confianza', claim: '«No te puedes fiar de nadie»', q: 'Confianza en los demás (0–10), media por país', y: 'ppltrst', mid: 5, open: 'clu', txt: function (r) { return 'Media europea ' + f(r.eu.m, 2) + '; de ' + f(r.lo.m, 2) + ' (' + A.CNAME(r.lo.c) + ') a ' + f(r.hi.m, 2) + ' (' + A.CNAME(r.hi.c) + '). Abra la clusterización para ver qué países se parecen.'; } },
    { tag: 'Género', claim: '«Hombres y mujeres votan igual»', q: 'Ideología (0 izquierda – 10 derecha): mujeres − hombres', y: 'lrscale', gx: 'sexo', ga: 'Mujer', gb: 'Hombre', txt: function (r) { return 'Brecha europea de ' + sg(r.eu.m) + ' puntos (negativa = mujeres más a la izquierda); distinta de cero en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Medios', claim: '«Los jóvenes no se informan»', q: 'Minutos diarios de noticias: 15-29 − 60-74 años', y: 'nwspol', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Los jóvenes dedican ' + f(Math.abs(r.eu.m), 0) + ' minutos ' + (r.eu.m < 0 ? 'menos' : 'más') + ' al día a las noticias que los mayores (Europa); significativa en ' + r.sigB + ' de ' + r.K + ' países.'; } }
  ];
  function sg(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v), 2); }
  function compute(c) {
    var F = st.full, y = F.byK[c.y], w = F.byK.anweight.v, h = F.byK.stratum.v, ps = F.byK.psu.v, IX = A.ctyIndex(), list = [], g = null;
    if (!y) return null;
    if (c.gx) { var gc = F.byK[c.gx]; if (!gc) return null; g = gc.v.map(function (x) { return x === c.ga ? 0 : x === c.gb ? 1 : null; }); }
    function est(ix) { var pk = function (a) { return ix ? ix.map(function (i) { return a[i]; }) : a; }; return g ? S.svyGap(pk(y.v), pk(w), pk(h), pk(ps), pk(g)) : S.svyMean(pk(y.v), pk(w), pk(h), pk(ps)); }
    Object.keys(IX).forEach(function (k) { var e = est(IX[k]); if (e && e.se > 0) list.push({ c: k, m: e.m, p: e.p, e: e }); });
    var eu = est(null); if (!eu || list.length < 2) return null;
    var K = list.length, sorted = list.slice().sort(function (a, b) { return a.m - b.m; });
    var r = { eu: eu, K: K, list: list, lo: sorted[0], hi: sorted[K - 1], above: list.filter(function (q) { return q.m > (c.mid || 0); }).length, sigB: list.filter(function (q) { return g && Math.min(1, q.e.p * K) < .05; }).length };
    if (g) { r.eu0 = S.svyMean(y.v, w, h, ps).m; }
    return r;
  }
  function spark(r, c) { // tira de puntos: un punto por país, España en rojo, Europa en dorado
    var Wd = 260, Hd = 46, vals = r.list.map(function (q) { return q.m; }), lo = Math.min.apply(null, vals.concat(c.gx ? [0] : [])), hi = Math.max.apply(null, vals.concat(c.gx ? [0] : [])), pad = (hi - lo) * .06 || 1; lo -= pad; hi += pad;
    var X = function (v) { return 6 + (v - lo) / (hi - lo) * (Wd - 12); }, s = '<line x1="6" y1="30" x2="' + (Wd - 6) + '" y2="30" stroke="#1a1a1a" stroke-opacity=".25"/>';
    if (c.gx) s += '<line x1="' + X(0).toFixed(1) + '" y1="12" x2="' + X(0).toFixed(1) + '" y2="38" stroke="#1a1a1a" stroke-width="1.4"/>';
    r.list.slice().sort(function (a, b) { return a.m - b.m; }).forEach(function (q, i) { var es = q.c === 'ES'; s += '<circle cx="' + X(q.m).toFixed(1) + '" cy="' + (30 + (i % 3 - 1) * 5.5).toFixed(1) + '" r="' + (es ? 4.6 : 3.1) + '" fill="' + (es ? A.RED : '#5B7083') + '" fill-opacity="' + (es ? 1 : .55) + '"/>'; });
    s += '<line x1="' + X(r.eu.m).toFixed(1) + '" y1="8" x2="' + X(r.eu.m).toFixed(1) + '" y2="42" stroke="' + A.GOLD + '" stroke-width="2" stroke-dasharray="3 2"/>';
    return '<svg viewBox="0 0 ' + Wd + ' ' + Hd + '" role="img" aria-label="Estimación por país: ' + esc(c.q) + '">' + s + '</svg>';
  }
  function build() {
    var host = $('cards'); if (!host || !st.full || !st.full.byK.anweight) return;
    var h = '';
    CARDS.forEach(function (c, i) {
      var r = compute(c); if (!r) return;
      var big = f(r.eu.m, Math.abs(r.eu.m) >= 100 ? 0 : 2), lead = c.gx ? sg(r.eu.m) : big;
      h += '<article class="card"><div class="cd-top"><span class="cd-tag">' + esc(c.tag) + '</span><span class="cd-n">' + ('0' + (i + 1)).slice(-2) + '</span></div><h3 class="cd-q">' + esc(c.claim) + '</h3><div class="cd-big">' + lead + '<small>' + esc(c.q) + '</small></div><div class="cd-spark">' + spark(r, c) + '<span class="cd-leg"><i style="background:' + A.RED + '"></i>España <i style="background:' + A.GOLD + '"></i>Europa</span></div><p class="cd-txt">' + esc(c.txt(r)) + '</p><button type="button" class="cd-go" data-i="' + i + '">Abrir el análisis completo ▸</button></article>';
    });
    host.innerHTML = h;
  }
  $('cards') && $('cards').addEventListener('click', function (e) {
    var b = e.target.closest('.cd-go'); if (!b) return; var c = CARDS[+b.getAttribute('data-i')];
    if (c.open === 'clu') { st.mode = 'clu'; st.saved = {}; A.setDefaults(); }
    else { st.mode = 'cty'; st.saved = {}; st.sel = { y: c.y, lv: '', gx: c.gx || '', ga: c.ga || '', gb: c.gb || '', ref: st.ctys.length === 1 ? st.ctys[0] : 'ES' }; }
    A.renderAll(); var lab = $('lab'); if (lab) lab.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  EXT.onData.push(build);
})();
