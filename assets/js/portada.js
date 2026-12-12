/* mediaESS · análisis propuestos: tarjetas de preguntas candentes contrastadas con datos (ESS11, ponderado con anweight) */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, S = A.S, f = A.f, esc = A.esc, EXT = A.EXT, $ = function (id) { return document.getElementById(id); };
  // y: variable; gx/ga/gb: brecha entre dos grupos (A − B); mid: punto medio de la escala; open: configuración con la que se abre la consola
  var CARDS = [
    { tag: 'Inmigración', claim: '¿Mejora o empeora la inmigración el país?', q: 'Media (0 = peor lugar, 10 = mejor lugar para vivir)', y: 'imwbcnt', mid: 5, txt: function (r) { return 'Media del conjunto ESS11 ' + f(r.eu.m, 2) + '. En ' + r.above + ' de ' + r.K + ' países la media supera el punto medio (5) y en ' + (r.K - r.above) + ' no la supera.'; } },
    { tag: 'Inmigración', claim: '¿Valoran distinto la inmigración según los estudios?', q: 'Brecha en la opinión: estudios superiores − básicos', y: 'imwbcnt', gx: 'estudios', ga: 'Superiores', gb: 'Básicos', txt: function (r) { return 'Brecha del conjunto ESS11 de ' + sg(r.eu.m) + ' puntos; es significativa (Holm) en ' + r.sigB + ' de ' + r.K + ' países. Vea si la educación o el país pesan más.'; } },
    { tag: 'Dinero', claim: '¿Dan los jóvenes más importancia al dinero que los mayores?', q: 'Importancia de ser rico (1–6): 15-29 − 60-74 años', y: 'i_ric', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Brecha del conjunto ESS11 de ' + sg(r.eu.m) + ' puntos (' + (r.eu.m > 0 ? 'más' : 'menos') + ' importancia entre los jóvenes); distinta de cero en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Dinero', claim: '¿Están más satisfechos con su vida quienes más ingresan?', q: 'Satisfacción con la vida (0–10): ingresos altos − bajos', y: 'stflife', gx: 'ingresos', ga: 'Altos', gb: 'Bajos', txt: function (r) { return 'Quien está en el tramo alto de ingresos puntúa ' + sg(r.eu.m) + ' puntos respecto del bajo; significativa en ' + r.sigB + ' de ' + r.K + ' países. Es una asociación, no una causa.'; } },
    { tag: 'Religiosidad', claim: '¿Son los jóvenes menos religiosos que los mayores?', q: 'Religiosidad (0–10): 15-29 − 60-74 años', y: 'rlgdgr', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Los jóvenes se declaran ' + (r.eu.m < 0 ? 'menos' : 'más') + ' religiosos que los mayores en ' + f(Math.abs(r.eu.m), 2) + ' puntos (conjunto ESS11); la brecha es significativa en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Clima', claim: '¿Se preocupan por el clima solo los jóvenes?', q: 'Preocupación por el cambio climático (1–5): 15-29 − 60-74', y: 'wrclmch', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Brecha del conjunto ESS11 de ' + sg(r.eu.m) + ' puntos; significativa en ' + r.sigB + ' de ' + r.K + ' países. La media del conjunto ESS11 de preocupación es ' + f(r.eu0, 2) + '.'; } },
    { tag: 'Confianza', claim: '¿Cuánto confían los residentes de los países ESS en los demás?', q: 'Confianza en los demás (0–10), media por país', y: 'ppltrst', mid: 5, txt: function (r) { return 'Media del conjunto ESS11 ' + f(r.eu.m, 2) + '; de ' + f(r.lo.m, 2) + ' (' + A.CNAME(r.lo.c) + ') a ' + f(r.hi.m, 2) + ' (' + A.CNAME(r.hi.c) + '). Abra la clusterización para ver qué países se parecen.'; } },
    { tag: 'Género', claim: '¿Se sitúan igual en ideología hombres y mujeres?', q: 'Ideología (0 izquierda – 10 derecha): mujeres − hombres', y: 'lrscale', gx: 'sexo', ga: 'Mujer', gb: 'Hombre', txt: function (r) { return 'Brecha del conjunto ESS11 de ' + sg(r.eu.m) + ' puntos (negativa = mujeres más a la izquierda); distinta de cero en ' + r.sigB + ' de ' + r.K + ' países.'; } },
    { tag: 'Medios', claim: '¿Se informan menos los jóvenes que los mayores?', q: 'Minutos diarios de noticias: 15-29 − 60-74 años', y: 'nwspol', gx: 'edad_t', ga: '15-29', gb: '60-74', txt: function (r) { return 'Los jóvenes dedican ' + f(Math.abs(r.eu.m), 0) + ' minutos ' + (r.eu.m < 0 ? 'menos' : 'más') + ' al día a las noticias que los mayores (conjunto ESS11); significativa en ' + r.sigB + ' de ' + r.K + ' países.'; } }
  ];
  function sg(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v), 2); }
  function compute(c) {
    var F = st.full, y = F.byK[c.y], w = F.byK.anweight.v, h = F.byK.stratum.v, ps = F.byK.psu.v, IX = A.ctyIndex(), list = [], g = null;
    if (!y) return null;
    if (c.gx) { var gc = F.byK[c.gx]; if (!gc) return null; g = gc.v.map(function (x) { return x === c.ga ? 0 : x === c.gb ? 1 : null; }); }
    function est(ix) { var pk = function (a) { return ix ? ix.map(function (i) { return a[i]; }) : a; }; return g ? S.svyGap(pk(y.v), pk(w), pk(h), pk(ps), pk(g)) : S.svyMean(pk(y.v), pk(w), pk(h), pk(ps)); }
    Object.keys(IX).forEach(function (k) { var e = est(IX[k]); if (e && e.se > 0) list.push({ c: k, m: e.m, p: e.p, e: e }); });
    var eu = est(null); if (!eu || !(eu.se > 0) || list.length !== Object.keys(IX).length || list.length < 2) return null;
    var K = list.length, sorted = list.slice().sort(function (a, b) { return a.m - b.m; });
    var r = { eu: eu, K: K, list: list, lo: sorted[0], hi: sorted[K - 1], above: list.filter(function (q) { return q.m > (c.mid || 0); }).length, sigB: g ? window.Resultado.familia(S.holmAdjust(list.map(function (q) { return q.e.p; }))).significativos : 0 };
    if (g) { r.eu0 = S.svyMean(y.v, w, h, ps).m; }
    return r;
  }
  var cache = [], booted = false, lastKey = null, list = [], active = -1, PROPS = {};
  function plain(h) { return String(h == null ? '' : h).replace(/<\/?(?:strong|b|i|em|br|sub|sup|code|span|a|small|p|div|button|table|thead|tbody|tr|td|th|ol|ul|li)(?:\s[^>]*)?\/?>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function leadOf(c, r) { return c.gx ? sg(r.eu.m) : f(r.eu.m, Math.abs(r.eu.m) >= 100 ? 0 : 2); }
  var MAN = ['chi', 'bin', 't', 'anova', 'cor'];
  function curKey() { return st.mode === 'manual' ? st.tab : st.mode; }
  // Propuestas por tipo de análisis: cada pestaña ofrece las suyas; «sel» es la configuración parcial que se superpone a los valores por defecto.
  function P(key, tag, title, desc, sel) { return { key: key, tag: tag, title: title, desc: desc, sel: sel }; }
  function defs() {
    var D = {
      auto: [
        P('auto', 'Perfil · edad', '¿Cambian los valores con la edad?', 'Buscar diversión y placer (ítem ordinal 1–6), en categorías con nombre, según el tramo de edad.', { x: 'edad_t', y: 'i_fun' }),
        P('auto', 'Perfil · estudios', '¿Se opina distinto según los estudios?', 'Valoración de la inmigración (0–10) según el nivel de estudios.', { x: 'estudios', y: 'imwbcnt', mode: 'num' }),
        P('auto', 'Perfil · sexo', '¿Difiere el gusto por el riesgo entre sexos?', 'Gusto por el riesgo (ítem ordinal 0–6), en categorías con nombre, según el sexo.', { x: 'sexo', y: 'likrisk' }),
        P('auto', 'Perfil · edad', '¿Qué porcentaje valora la tradición?', 'Seguir la tradición, en categorías y porcentajes, según el tramo de edad.', { x: 'edad_t', y: 'i_tra', mode: 'cat' }),
        P('auto', 'Perfil · estudios', '¿Se informan igual según los estudios?', 'Minutos diarios dedicados a noticias según el nivel de estudios.', { x: 'estudios', y: 'nwspol', mode: 'num' }),
        P('auto', 'Perfil · ingresos', '¿Se vive mejor con más ingresos?', 'Satisfacción con la vida (0–10) según el nivel de ingresos.', { x: 'ingresos', y: 'stflife', mode: 'num' })],
      chi: [
        P('chi', 'Asociación entre categorías', 'Sexo y consumo de tabaco', 'Tabla de contingencia sexo × fumar actualmente; residuos tipificados por celda.', { x: 'sexo', y: 'fuma' }),
        P('chi', 'Asociación entre categorías', 'Estudios y uso diario de Internet', 'Nivel de estudios × usa Internet a diario.', { x: 'estudios', y: 'netdia' }),
        P('chi', 'Asociación entre categorías', 'Edad y consumo de tabaco', 'Tramos de edad × fumar actualmente.', { x: 'edad_t', y: 'fuma' })],
      bin: [
        P('bin', 'Proporción frente a la mitad', '¿Usa Internet a diario la mayoría?', 'Proporción ponderada que usa Internet a diario frente a p₀ = 50 %, con el diseño muestral del ESS.', { v: 'netdia', lv: 'Sí', p0: .5 }),
        P('bin', 'Proporción frente a la mitad', '¿Tiene estudios superiores la mitad?', 'Proporción ponderada con estudios superiores frente a p₀ = 50 %.', { v: 'estudios', lv: 'Superiores', p0: .5 }),
        P('bin', 'Proporción frente a la mitad', '¿Fuma la mitad?', 'Proporción ponderada de fumadores actuales frente a p₀ = 50 %.', { v: 'fuma', lv: 'Sí', p0: .5 })],
      t: [
        P('t', 'Dos grupos', 'Gusto por el riesgo: hombres y mujeres', 'Diferencia de medias ponderadas entre sexos, con el diseño muestral del ESS.', { y: 'likrisk', x: 'sexo', l1: 'Hombre', l2: 'Mujer' }),
        P('t', 'Dos grupos', 'Ideología: hombres y mujeres', 'Posición izquierda–derecha (0–10) según el sexo.', { y: 'lrscale', x: 'sexo', l1: 'Hombre', l2: 'Mujer' }),
        P('t', 'Dos grupos', 'Salud percibida: fumadores y no fumadores', 'Salud percibida (1–5) según fume o no actualmente.', { y: 'health', x: 'fuma', l1: 'No', l2: 'Sí' })],
      anova: [
        P('anova', 'Un factor', 'Religiosidad según la edad', 'ANOVA de religiosidad (0–10) por tramo de edad, con comparaciones por pares de Holm.', { y: 'rlgdgr', x: 'edad_t', z: '' }),
        P('anova', 'Un factor', 'Inmigración según los estudios', 'La inmigración mejora el país (0–10) por nivel de estudios.', { y: 'imwbcnt', x: 'estudios', z: '' }),
        P('anova', 'Un factor', 'Satisfacción con la vida según los ingresos', 'Satisfacción con la vida (0–10) por decil agrupado de ingresos.', { y: 'stflife', x: 'ingresos', z: '' }),
        P('anova', 'Dos factores', 'Religiosidad: edad × sexo', '¿Cambian las diferencias de religiosidad por edad según el sexo?', { y: 'rlgdgr', x: 'edad_t', z: 'sexo', zi: true }),
        P('anova', 'Dos factores', 'Inmigración: estudios × edad', 'La valoración de la inmigración según estudios y tramo de edad, con interacción.', { y: 'imwbcnt', x: 'estudios', z: 'edad_t', zi: true }),
        P('anova', 'Dos factores', 'Satisfacción con la vida: ingresos × sexo', 'Satisfacción con la vida según ingresos y sexo, con interacción.', { y: 'stflife', x: 'ingresos', z: 'sexo', zi: true })],
      cor: [
        P('cor', 'Correlación', 'Edad y religiosidad', 'r de Pearson entre la edad en años y la religiosidad (0–10).', { x: 'edad', y: 'rlgdgr' }),
        P('cor', 'Correlación', 'Edad y noticias diarias', 'r de Pearson entre la edad y los minutos diarios dedicados a noticias.', { x: 'edad', y: 'nwspol' }),
        P('cor', 'Correlación', 'Confianza social y satisfacción con la vida', 'Confianza en los demás (0–10) y satisfacción con la vida (0–10).', { x: 'ppltrst', y: 'stflife' })],
      clu: [
        P('clu', 'Personas · k-means', 'Perfiles de valores personales', 'Agrupa personas por los cuatro índices de Schwartz; k por la silueta.', { unit: 'pers', algo: 'kmeans', auto: true, vars: ['v_ape', 'v_pro', 'v_con', 'v_tra'] }),
        P('clu', 'Países · k-means', '¿Qué países se parecen en valores?', 'Agrupa los países por los cuatro índices de Schwartz; k elegido por la silueta.', { unit: 'cty', algo: 'kmeans', auto: true, vars: ['v_ape', 'v_pro', 'v_con', 'v_tra'] }),
        P('clu', 'Personas · k-means', 'Perfiles de bienestar y estilo de vida', 'Agrupa personas por satisfacción, felicidad, salud, vida social y deporte; k por la silueta.', { unit: 'pers', algo: 'kmeans', auto: true, vars: ['stflife', 'happy', 'health', 'sclmeet', 'dosprt'] }),
        P('clu', 'Países · k-means', '¿Qué países se parecen en bienestar?', 'Agrupa los países por satisfacción con la vida, felicidad, salud y vida social; k por la silueta.', { unit: 'cty', algo: 'kmeans', auto: true, vars: ['stflife', 'happy', 'health', 'sclmeet'] }),
        P('clu', 'Países · Ward', 'Actitudes sociales y políticas', 'Agrupamiento jerárquico de países por confianza, interés político, ideología, religiosidad e inmigración.', { unit: 'cty', algo: 'ward', auto: true, vars: ['ppltrst', 'polintr', 'lrscale', 'rlgdgr', 'imwbcnt'] }),
        P('clu', 'Países · HDBSCAN', '¿Hay países atípicos?', 'HDBSCAN deja como ruido los países que no pertenecen a ningún grupo denso.', { unit: 'cty', algo: 'hdbscan', mcs: 3, vars: ['ppltrst', 'polintr', 'lrscale', 'rlgdgr', 'imwbcnt'] })],
      reg: [
        P('reg', 'Regresión lineal', '¿Qué se asocia con valorar la inmigración?', 'MCO con sexo, edad, estudios e ingresos como predictores; coeficientes con IC 95 %.', { y: 'imwbcnt', model: 'lm', xs: ['sexo', 'edad', 'estudios', 'ingresos'] }),
        P('reg', 'Regresión lineal', 'Satisfacción con la vida', 'MCO con ingresos, estudios, edad, sexo y salud percibida.', { y: 'stflife', model: 'lm', xs: ['ingresos', 'estudios', 'edad', 'sexo', 'health'] }),
        P('reg', 'Regresión logística', '¿Quién fuma?', 'Odds ratio de fumar actualmente según sexo, edad, estudios e ingresos.', { y: 'fuma', model: 'logit', lv: 'Sí', xs: ['sexo', 'edad', 'estudios', 'ingresos'] }),
        P('reg', 'Curva flexible', '¿Es lineal la relación entre la edad y valorar la inmigración?', 'Spline cúbico restringido de la edad con el resto de predictores en su media; contraste de no linealidad.', { y: 'imwbcnt', model: 'lm', xs: ['sexo', 'edad', 'estudios', 'ingresos'], focal: 'edad', form: 'rcs', knots: '4' }),
        P('reg', 'Interacción', '¿Cambia la satisfacción con la vida con la edad de forma distinta según el sexo?', 'Una curva por sexo (polinomio de grado 2) y contraste de la interacción.', { y: 'stflife', model: 'lm', xs: ['sexo', 'edad', 'estudios', 'ingresos'], focal: 'edad', form: 'poly2', mod: 'sexo' }),
        P('reg', 'Logística con curva', '¿Cómo varía fumar con la edad en hombres y mujeres?', 'Probabilidad prevista de fumar según la edad (spline) para cada sexo, con banda de confianza.', { y: 'fuma', model: 'logit', lv: 'Sí', xs: ['sexo', 'edad', 'estudios', 'ingresos'], focal: 'edad', form: 'rcs', knots: '4', mod: 'sexo' }),
        P('reg', 'Odds proporcionales', 'Religiosidad (0–10)', 'Modelo ordinal de religiosidad según edad, sexo y estudios.', { y: 'rlgdgr', model: 'ord', xs: ['edad', 'sexo', 'estudios'] }),
        P('reg', 'Regresión lineal', 'Felicidad', 'MCO con ingresos, estudios, edad, sexo y salud percibida.', { y: 'happy', model: 'lm', xs: ['ingresos', 'estudios', 'edad', 'sexo', 'health'] }),
        P('reg', 'Regresión logística', '¿Quién usa Internet a diario?', 'Odds ratio de usar Internet a diario según sexo, edad, estudios e ingresos.', { y: 'netdia', model: 'logit', lv: 'Sí', xs: ['sexo', 'edad', 'estudios', 'ingresos'] })]
    };
    D.cty = CARDS.map(function (c, i) {
      if (c.open === 'clu') return null;
      return { key: 'cty', tag: c.tag, title: c.claim, desc: c.q, ci: i, sel: { y: c.y, lv: '', gx: c.gx || '', ga: c.ga || '', gb: c.gb || '' } };
    }).filter(Boolean);
    return D;
  }
  function okP(p) {
    var F = st.full; if (!F||!st.meta.ess) return false;
    var s = p.sel, B = F.byK, good = true;
    ['x', 'y', 'z', 'v', 'gx'].forEach(function (k) { if (s[k] && !B[s[k]]) good = false; });
    (s.xs || []).concat(s.vars || []).forEach(function (k) { if (!B[k]) good = false; });
    if (!good) return false;
    function has(col, lv) { return !lv || B[col].v.indexOf(lv) >= 0; } // sin factorOf: su caché pertenece a la vista por países
    if (p.key === 'bin' && !has(s.v, s.lv)) return false;
    if (p.key === 't' && !(has(s.x, s.l1) && has(s.x, s.l2))) return false;
    if (p.key === 'reg' && s.model === 'logit' && !has(s.y, s.lv)) return false;
    if (p.key === 'cty') { if (!F.byK.anweight || !F.byK.stratum) return false; if (s.gx && !(has(s.gx, s.ga) && has(s.gx, s.gb))) return false; }
    return true;
  }
  function build() {
    cache = CARDS.map(function (c) { return st.meta.ess && st.full && st.full.byK.anweight && st.full.byK.stratum ? compute(c) : null; });
    var D = defs(); PROPS = {};
    Object.keys(D).forEach(function (k) { PROPS[k] = D[k].filter(function (p) { return okP(p) && (p.ci === undefined || cache[p.ci]); }); });
    lastKey = null; render();
  }
  function render() {
    var host = $('cases'), sel = $('asCase'), box = $('proposals'); if (!host) return;
    var k = curKey(); list = PROPS[k] || []; lastKey = k;
    box.hidden = !list.length;
    if (!list.length) { $('asCase').innerHTML = '<option value="-1">Análisis personalizado</option>'; return; }
    host.innerHTML = list.map(function (p, i) {
      var r = p.ci !== undefined && A.ctyIsAll() ? cache[p.ci] : null, c = p.ci !== undefined ? CARDS[p.ci] : null;
      return '<button type="button" class="case" data-i="' + i + '"><span class="tag">' + esc(p.tag) + ' · ' + ('0' + (i + 1)).slice(-2) + '</span>' + (r ? '<span class="num">' + esc(leadOf(c, r)) + '<small>ESS11 · 30 países</small></span>' : '') + '<b>' + esc(p.title) + '</b><span class="d">' + esc(p.desc) + '</span></button>';
    }).join('');
    sel.innerHTML = '<option value="-1">Análisis personalizado</option>' + list.map(function (p, i) { return '<option value="' + i + '">' + esc(p.tag + ' · ' + p.title) + '</option>'; }).join('');
  }
  var loaded = null, snap = null, lastO = null;
  // La tarjeta solo está activa mientras toda la configuración (modo, pestaña, variables, país de referencia, países elegidos) coincide con la que cargó.
  function state() { return JSON.stringify([st.mode, st.tab, st.sel, st.ctys, st.meta && st.meta.id]); }
  function load(i) {
    var p = list[i]; if (!p) return;
    st.saved = {};
    if (MAN.indexOf(p.key) >= 0) { st.mode = 'manual'; st.tab = p.key; } else st.mode = p.key;
    // agrupar países exige varios países: la propuesta usa los 30 en lugar de la selección actual
    if (p.key === 'clu' && p.sel.unit === 'cty' && !A.ctyIsAll()) A.setCountries(A.ctyAll());
    A.setDefaults();
    if (p.key === 'cty') st.sel = Object.assign({}, st.sel, p.sel, { ref: st.ctys.length === 1 ? st.ctys[0] : 'ES' });
    else st.sel = Object.assign({}, st.sel, p.sel);
    A.renderAll(); loaded = p; snap = state(); refresh();
  }
  function trunc(t, n) { t = plain(t); if (t.length <= n) return t; var c = t.slice(0, n - 1), i = c.lastIndexOf(' '); return (i > n * .6 ? c.slice(0, i) : c) + '…'; }
  // Contexto editorial común a la tarjeta, al modal «Cómo contarlo» y al pie de la imagen descargable.
  // Variables con universo propio más estrecho que el general (p. ej. minutos de Internet: solo personas usuarias).
  function varUniverseNotes() {
    var s = st.sel || {}, ks = [s.y, s.x, s.v, s.z, s.a].concat(s.xs || []).concat(s.ys || []), seen = {}, out = [];
    ks.forEach(function (k) { var c = k && st.ds && st.ds.byK[k]; if (c && c.universe && !seen[k]) { seen[k] = 1; out.push('«' + c.l + '»: ' + c.universe + '.'); } });
    return out.length ? ' ' + out.join(' ') : '';
  }
  function universeFor(o) {
    var names = st.full && st.full.byK.cntry ? st.ctys.map(A.CNAME).join(', ') : '';
    return st.meta.ess ? 'Personas de 15 o más años residentes en hogares privados ' + (names ? 'de ' + names : 'de los países de la ESS') + ' · ESS11 (2023–24).' + (o.exploratory ? ' Población objetivo; el análisis solo describe la muestra.' : (o.dsg ? ' Inferencia para esa población con la ponderación y el diseño muestral del ESS, sobre respuestas válidas.' : ' Estimación sobre respuestas válidas; no es un recuento poblacional.')) + varUniverseNotes() : 'Archivo importado: universo no documentado; no extrapolar las cifras.';
  }
  function ctxFor(o) {
    var s = st.sel, label = function (k) { return st.ds.byK[k] ? st.ds.byK[k].l : ''; }, names = st.full && st.full.byK.cntry ? st.ctys.map(A.CNAME).join(', ') : '';
    return { mode: st.mode, ess: !!st.meta.ess, design: st.mode === 'reg' && s.design && s.model !== 'ord' && A.hasDesign(), y: label(s.y || s.v), x: label(s.x || s.a), countries: names, count: st.ctys.length, gap: !!s.gx, cat: !!(st.ds.byK[s.y] && st.ds.byK[s.y].type === 'cat'), a: s.ga, b: s.gb, level: s.lv, scope: universeFor(o), source: st.meta.ess ? 'Fuente: European Social Survey ERIC (2026), ESS11 integrated file, edición 4.2 (trabajo de campo 2023–24), Sikt. DOI: 10.21338/ess11e04_2. Elaboración: mediaESS.' : 'Fuente: archivo importado ' + st.meta.name + '; procedencia y universo por verificar.' };
  }
  function editorialRows(o) {
    if (!o || !window.MediaESSContarlo) return null;
    if (o.editorialRows === undefined) { try { var ctx=ctxFor(o);ctx.sensitivity=o.sensitivity;o.editorialRows = window.MediaESSContarlo.main(o, ctx); } catch (e) { o.editorialRows = null; } }
    if (o.editorialRows && o.reliab && o.reliab.why.length && !o.editorialRows._rel) {
      o.editorialRows._rel = true;
      o.editorialRows.forEach(function (r) { if (/Qué no debe concluirse/i.test(r.label)) r.text += ' Fiabilidad: ' + o.reliab.label.toLowerCase() + ' (' + o.reliab.why.join('; ') + ').'; });
    }
    return o.editorialRows;
  }
  A.editorialTitle = function (o) { var r = editorialRows(o); return r && r[0] ? r[0].text : ''; };
  // Tarjeta negra: nivel superior de la jerarquía. Pregunta, cifra principal, titular redactado y frase de
  // magnitud; solo n, p e IC como chips. El estadístico del contraste, los gl, la decisión formal y los
  // demás valores se muestran una sola vez en la barra lateral («Cifras complementarias»).
  function headline(o) {
    var h = $('headline'); if (!h || !o) return;
    var hd = o.head, ST = o.stats || [], bi = o.bigIdx !== undefined ? o.bigIdx : 0, q = bi >= 0 ? ST[bi] : null;
    var kick = trunc(o.cap || o.test, 120),
      big = hd ? hd.big : q ? plain(q[1]) : '', small = hd ? hd.small : q ? plain(q[0]) : '', chips = hd ? hd.chips.filter(function (t) { return /^IC 95/i.test(plain(t)); }) : [];
    var sizeRow = o.leadKey ? (o.three || []).filter(function (z) { return z[0] === o.leadKey; })[0] : null;
    var body = sizeRow ? plain(sizeRow[1]) : hd && hd.body ? hd.body : '', fine = hd && hd.fine ? hd.fine : '';
    if (sizeRow && hd && hd.fine) fine = hd.fine;
    var tested = !o.noP && Number.isFinite(o.p), ns = tested && o.p >= .05;
    if (ns) { chips.unshift(small + ': ' + big + ' (estimación puntual)'); big = 'No concluyente'; small = 'Evidencia insuficiente en el contraste seleccionado'; fine = (fine ? fine + ' ' : '') + 'No se demuestra ausencia de diferencia ni equivalencia.'; }
    var factorial=o.editorialClassic;
    if(factorial?.kind==='two'){
      // U1 (post-PR 92): la cifra principal es el η² parcial del segundo factor; si no es estimable, R² conserva su rótulo de
      // modelo completo y no se presenta como efecto del segundo factor.
      if(!q||!/R²/.test(q[0]))small='Segundo factor tras el primero · η² parcial';
      if(Number.isFinite(factorial.interactionP)){
        chips.push('Interacción · p '+A.fp(factorial.interactionP));
        if(factorial.interactionP<.05){
          big='La asociación varía entre grupos';
          small='Interacción · p '+A.fp(factorial.interactionP);
          body='La asociación de '+factorial.b+' con la respuesta varía según '+factorial.a+'. Examine los efectos simples antes de identificar los grupos que difieren. '+body;
        }
      }
    }
    if (o.exploratory) { chips.unshift(small + ': ' + big); big = 'Exploratorio'; small = 'Describe la muestra; no permite inferencia poblacional'; fine = 'No publicar como evidencia sobre la población.'; }
    chips.unshift('n = ' + f(o.n, 0));
    if (o.reliab) { chips.push('Fiabilidad: ' + o.reliab.label.toLowerCase()); if (o.reliab.why.length) fine = (fine ? fine + ' ' : '') + 'Cautela: ' + o.reliab.why.join('; ') + '.'; }
    if (tested) chips.push((o.pLabel || 'Valor p') + ' ' + A.fp(o.p));
    if(o.sensitivity&&(o.sensitivity.blocked||o.sensitivity.partial)){
      chips=chips.map(function(t){return /^(IC 95|Valor p|p\b)/i.test(t)?t+' (referencia)':t;});
      if(o.sensitivity.blocked){if(big&&big!=='No concluyente')chips.unshift(small+': '+big+' (referencia)');big='No concluyente';small='Decisión de publicación';body=o.sensitivity.notice;}
      else {body=o.sensitivity.notice;fine='Consulte la tabla de sensibilidad para identificar los resultados respaldados por ambas especificaciones. '+fine;}
    }
    var title = A.editorialTitle(o);
    h.className = 'headline';
    h.innerHTML = '<div class="kick">' + esc(kick) + '</div><div class="big' + (ns || o.exploratory ? ' caution' : '') + '">' + esc(big) + (small ? '<small>' + esc(small) + '</small>' : '') + '</div>' + (title ? '<p class="lead">' + esc(title) + '</p>' : '') + (body ? '<p>' + esc(body) + '</p>' : '') + (hd && hd.items && hd.items.length ? '<ul class="hl-items">' + hd.items.map(function (it) { return '<li class="' + (it.sig ? 'sig' : 'ns') + '"><b>' + esc(it.name) + '</b><span class="v">' + esc(it.est) + '</span><small>IC 95 % ' + esc(it.ci) + ' · ' + esc(it.p) + ' · ' + (it.sig ? (it.multi ? 'asociación clara' : it.dir > 0 ? 'asociación positiva' : 'asociación negativa') : 'sin asociación clara') + '</small></li>'; }).join('') + (hd.more ? '<li class="more">+ ' + hd.more + ' predictores más en la tabla de coeficientes</li>' : '') + '</ul>' : '') + (o.ctl ? '<p class="ctl-line"><b>Tercera variable · ' + esc(o.ctl.z) + '</b> ' + esc(o.ctl.plain) + '</p>' : '') + (fine ? '<p class="fine">' + esc(fine) + '</p>' : '') + '<div class="chips">' + chips.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div><p class="universe"><strong>Universo:</strong> ' + esc(universeFor(o)) + '</p>';
    h.insertAdjacentHTML('beforeend', '<div class="editorial-action"><span class="hint-dark">Texto divulgativo, redacción académica y límites de interpretación</span><button type="button" class="contarlo-btn" aria-haspopup="dialog">Cómo contarlo ↗</button></div>');
    h.querySelector('.contarlo-btn').addEventListener('click', function () {
      var rows = editorialRows(o) || window.MediaESSContarlo.main(o, ctxFor(o));
      window.MediaESSContarlo.open(A, rows);
    });
    h.hidden = false;
  }
  function refresh() {
    active = loaded && snap === state() ? list.indexOf(loaded) : -1;
    $('proposals').hidden = active < 0 || !list.length;
    document.querySelectorAll('#cases .case').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-i') === active); });
    var sel = $('asCase'); if (sel) sel.value = String(active);
    var p = active >= 0 ? list[active] : null, w = $('caseWhy');
    if (w) w.textContent = p ? p.desc + ' · El resultado central corresponde exclusivamente a los países seleccionados.' : list.length ? 'Configuración personalizada: ya no coincide con ninguna propuesta. Elija una pregunta propuesta para volver a una configuración de referencia.' : 'Configure el análisis con los controles de abajo.';
  }
  function sync(o) { if (curKey() !== lastKey) render(); lastO = o; refresh(); headline(o); }
  $('cases') && $('cases').addEventListener('click', function (e) { var b = e.target.closest('.case'); if (b) load(+b.getAttribute('data-i')); });
  $('asCase') && $('asCase').addEventListener('change', function () { var i = +this.value; if (i >= 0) load(i); });
  EXT.onData.push(function () {
    build();
    if (!booted) {
      booted = true;
      if (st.mode === 'auto' && list.length) { load(0); }
      else refresh();
    } else refresh();
  });
  EXT.after.push(sync);
  EXT.reset.push(function () { var h = $('headline'); if (h) h.hidden = true; refresh(); });
  window.__essCards = { load: load, enter: function () { render(); if (list.length && !(list[0].key==='clu' && list[0].sel.unit==='cty')) load(0); else refresh(); }, reset: function () {}, list: function () { return list; } };
})();
