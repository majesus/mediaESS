/* mediaESS · análisis propuestos: tarjetas de preguntas candentes contrastadas con datos (ESS11, ponderado con anweight) */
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
  var active = -1, cache = [], booted = false;
  function plain(h) { return String(h == null ? '' : h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function leadOf(c, r) { return c.gx ? sg(r.eu.m) : f(r.eu.m, Math.abs(r.eu.m) >= 100 ? 0 : 2); }
  function build() {
    var host = $('cases'), sel = $('asCase'), box = $('proposals'); if (!host) return;
    cache = CARDS.map(function (c) { return st.full && st.full.byK.anweight && st.full.byK.stratum ? compute(c) : null; });
    var ok = cache.some(Boolean); box.hidden = !ok; if (!ok) { active = -1; $('asCase').innerHTML = '<option>Análisis personalizado</option>'; $('caseWhy').textContent = ''; return; }
    host.innerHTML = CARDS.map(function (c, i) {
      var r = cache[i]; if (!r) return '';
      return '<button type="button" class="case" data-i="' + i + '"><span class="tag">' + esc(c.tag) + ' · ' + ('0' + (i + 1)).slice(-2) + '</span><span class="num">' + esc(leadOf(c, r)) + '</span><b>' + esc(c.claim) + '</b><span class="d">' + esc(c.q) + '</span></button>';
    }).join('');
    sel.innerHTML = '<option value="-1">Análisis personalizado</option>' + CARDS.map(function (c, i) { return cache[i] ? '<option value="' + i + '">' + esc(c.tag + ' · ' + c.claim) + '</option>' : ''; }).join('');
  }
  function load(i) {
    var c = CARDS[i]; if (!c || !cache[i]) return;
    if (c.open === 'clu') { st.mode = 'clu'; st.saved = {}; A.setDefaults(); }
    else { st.mode = 'cty'; st.saved = {}; st.sel = { y: c.y, lv: '', gx: c.gx || '', ga: c.ga || '', gb: c.gb || '', ref: st.ctys.length === 1 ? st.ctys[0] : 'ES' }; }
    active = i; A.renderAll();
  }
  function matches(c) {
    if (c.open === 'clu') return st.mode === 'clu';
    return st.mode === 'cty' && st.sel.y === c.y && (st.sel.gx || '') === (c.gx || '') && (st.sel.ga || '') === (c.ga || '');
  }
  function headline(o) {
    var h = $('headline'); if (!h) return;
    var c = active >= 0 ? CARDS[active] : null, r = c ? cache[active] : null, kick, big, small, body, fine, chips = [];
    if (c && r) {
      kick = 'Datos frente a bulos · ' + c.tag; big = leadOf(c, r); small = ''; body = c.claim + ' ' + c.txt(r); fine = c.q + '. Estimación europea ponderada con anweight; el detalle por país está en el gráfico.';
      chips = [r.K + ' países', 'n = ' + f(r.eu.n || o.n, 0) + ' personas', 'Ponderado · diseño muestral'];
    } else {
      var q = o.stats && o.stats[0]; kick = plain(o.test); big = q ? plain(q[1]) : ''; small = q ? plain(q[0]) : ''; body = plain(o.verdict); fine = plain(o.why);
      chips = ['n = ' + f(o.n, 0)].concat((o.stats || []).slice(1, 3).map(function (z) { return plain(z[0]) + ': ' + plain(z[1]); }));
      if (!o.noP && isFinite(o.p)) chips.push((o.pLabel || 'Valor p') + ' ' + A.fp(o.p));
    }
    h.className = 'headline' + (c ? '' : ' plain');
    h.innerHTML = '<div class="kick">' + esc(kick) + '</div><div class="big">' + esc(big) + (small ? '<small>' + esc(small) + '</small>' : '') + '</div><p>' + esc(body) + '</p>' + (fine ? '<p class="fine">' + esc(fine) + '</p>' : '') + '<div class="chips">' + chips.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
    h.hidden = false;
  }
  function sync(o) {
    if (active >= 0 && !matches(CARDS[active])) active = -1;
    document.querySelectorAll('#cases .case').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-i') === active); });
    var sel = $('asCase'); if (sel) sel.value = String(active);
    var w = $('caseWhy'); if (w) w.textContent = active >= 0 && cache[active] ? CARDS[active].q + '. ' + CARDS[active].txt(cache[active]) : 'Elija una pregunta propuesta o configure el análisis con los controles de abajo.';
    if (o) headline(o);
  }
  $('cases') && $('cases').addEventListener('click', function (e) { var b = e.target.closest('.case'); if (b) load(+b.getAttribute('data-i')); });
  $('asCase') && $('asCase').addEventListener('change', function () { var i = +this.value; if (i >= 0) load(i); });
  EXT.onData.push(function () {
    build();
    if (!booted && st.meta.ess && cache[0] && A.hasDesign()) { booted = true; load(0); }
  });
  EXT.after.push(sync);
  EXT.reset.push(function () { var h = $('headline'); if (h) h.hidden = true; });
  window.__essCards = { load: load, reset: function () { active = -1; } };
})();
