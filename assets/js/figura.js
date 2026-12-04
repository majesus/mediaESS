/* mediaESS · ficha técnica, principales resultados y descarga (SVG/PNG 1600 × 900) bajo cada gráfico */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, f = A.f, esc = A.esc, EXT = A.EXT, $ = function (id) { return document.getElementById(id); };
  var RED = A.RED, DARK = A.DARK, CREAM = '#F5F0E8', cur = null;

  function plain(h) { return String(h).replace(/<\/?(?:strong|b|i|em|br|sub|sup|code|span|a|small|p|div|button|table|thead|tbody|tr|td|th|ol|ul|li)(?:\s[^>]*)?\/?>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function trunc(t, n) { t = plain(t); if (t.length <= n) return t; var c = t.slice(0, n - 1), i = c.lastIndexOf(' '); return (i > n * .6 ? c.slice(0, i) : c) + '…'; }
  function lab(k) { var c = st.ds && st.ds.byK[k]; return c ? c.l : k; }
  function varsText() {
    var s = st.sel, m = st.mode, k = m === 'manual' ? st.tab : m, p = [];
    if (m === 'cty') { var cy = st.full.byK[s.y]; if (!cy) return ''; p.push(cy.l + (cy.type === 'cat' && s.lv ? ' = «' + s.lv + '»' : '')); if (s.gx && st.full.byK[s.gx]) p.push('brecha ' + st.full.byK[s.gx].l + ' (' + s.ga + ' − ' + s.gb + ')'); return p.join(' · '); }
    if (m === 'clu' || m === 'reg') return '';
    if (k === 'bin') return lab(s.v) + ' = «' + s.lv + '» frente a p₀ = ' + f(s.p0 * 100, 1) + ' %';
    if (k === 'two') return 'Y ' + lab(s.y) + ' · factores ' + lab(s.a) + ' × ' + lab(s.b);
    if (k === 't') return 'Y ' + lab(s.y) + ' · grupos ' + lab(s.x) + ' («' + s.l1 + '» y «' + s.l2 + '»)';
    if (k === 'chi' && s.gof) return lab(s.x) + ' (bondad de ajuste)';
    p.push('X ' + lab(s.x)); p.push('Y ' + lab(s.y)); if (s.z) p.push('control ' + lab(s.z) + (s.zi ? ' con interacción' : ''));
    return p.join(' · ');
  }
  function dataText() {
    var m = st.meta; if (m.ess) return 'European Social Survey, ronda 11 (ed. 4.2, 2026) · doi:10.21338/ess11e04_2 · ' + (st.full && st.full.byK.cntry ? '30 países, ' : '') + f(st.full ? st.full.n : 0, 0) + ' personas';
    return 'Archivo propio: ' + m.name + ' (' + f(st.full ? st.full.n : 0, 0) + ' filas)';
  }
  function scopeText() {
    if (!st.full || !st.full.byK.cntry) return '';
    if (st.mode === 'cty') return A.ctyLabel();
    if (st.mode === 'clu' && st.sel.unit === 'cty') return A.ctyLabel();
    return A.ctyLabel();
  }
  function codesNow() {
    var all = A.ctyAll();
    if (st.mode === 'cty') return st.ctys;
    if (st.mode === 'clu' && st.sel.unit === 'cty') return st.ctys;
    return st.ctys.length ? st.ctys : all;
  }
  function countryNames() {
    if (!st.full || !st.full.byK.cntry) return '';
    var cs = codesNow(), all = A.ctyAll();
    if (!cs || cs.length === all.length) return 'los ' + all.length + ' países participantes';
    return cs.length <= 8 ? cs.map(function (c) { return A.CNAME(c); }).join(', ') : cs.length + ' países (' + cs.map(function (c) { return c; }).join(', ') + ')';
  }
  function popText() {
    if (!st.meta.ess) return 'No definida en el archivo cargado: las cifras describen únicamente las filas del CSV, sin inferencia a una población.';
    var n = countryNames();
    return 'Personas de 15 o más años residentes en hogares privados' + (n ? ' de ' + n : '') + ', cualquiera que sea su nacionalidad, ciudadanía o lengua (población objetivo de la ESS, 2023-24). Las cifras se refieren solo a ' + (n ? 'esa población' : 'ella') + ', no a otros grupos ni años.';
  }
  function unitText() {
    if (st.mode === 'clu' && st.sel.unit === 'cty') return 'País (cada país se resume con la media ponderada de sus entrevistados)';
    return st.meta.ess ? 'Persona entrevistada' : 'Fila del archivo';
  }
  function chipsFor(o) {
    var ess = st.meta.ess, n = '';
    if (ess && st.full && st.full.byK.cntry) { var cs = codesNow(), all = A.ctyAll(); n = cs.length === all.length ? all.length + ' países' : cs.length <= 3 ? cs.map(function (c) { return A.CNAME(c); }).join(', ') : cs.length + ' países'; }
    var dis = ess ? (st.mode === 'cty' ? 'Ponderado (anweight) · diseño muestral' : 'Sin ponderar') : 'Sin ponderar';
    return [['Población', ess ? 'Residentes 15+ · ' + (n || 'ESS11') : 'Filas del archivo'], ['Muestra', 'n = ' + f(o.n, 0) + (st.mode === 'clu' && st.sel.unit === 'cty' ? ' países' : ess ? ' personas' : ' filas')], ['Estimación', dis]];
  }
  function fichaFor(o) {
    var rows = [], extra = o.ficha || [], map = {};
    var base = [['Población', popText()], ['Análisis', plain(o.test) + (o.why ? ' · ' + plain(o.why) : '')]];
    var v = varsText(); if (v) base.push(['Variables', v]);
    base.push(['Muestra', (st.mode === 'clu' && st.sel.unit === 'cty' ? 'n = ' + f(o.n, 0) + ' países' : 'n = ' + f(o.n, 0) + (st.meta.ess ? ' personas entrevistadas' : ' filas')) + (scopeText() ? ' · ' + scopeText() : '')]);
    base.push(['Ponderación y diseño', st.mode === 'cty' ? 'Ponderado con anweight · errores típicos de linealización de Taylor (psu, stratum)' : 'Sin ponderar (muestreo aleatorio simple); describe la muestra']);
    if (st.mode !== 'clu' && st.mode !== 'reg') base.push(['Valores perdidos', st.mode === 'cty' ? 'Se excluyen las filas con Y perdida; siguen definiendo estratos y conglomerados' : 'Casos completos en las variables del análisis (n = ' + f(o.n, 0) + ' de ' + f(st.ds ? st.ds.n : o.n, 0) + ')']);
    base.push(['Datos', dataText()]);
    base.forEach(function (r) { map[r[0]] = rows.length; rows.push(r); });
    extra.forEach(function (r) { if (map[r[0]] !== undefined) rows[map[r[0]]] = r; else { map[r[0]] = rows.length; rows.push(r); } });
    rows.push(['Elaboración', 'mediaESS · majesus.github.io/mediaESS · ' + new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })]);
    return rows.map(function (r) { return [r[0], plain(r[1])]; });
  }
  function resultsFor(o) {
    var k = o.key && o.key.length ? o.key : [o.verdict].concat((o.three || []).map(function (q) { return q[0] + ': ' + q[1]; }));
    return k.map(function (t) { return trunc(t, 240); }).filter(Boolean).slice(0, 4);
  }
  function tweetFor(o, fig) {
    var head = fig.results[0] || plain(o.verdict), body = fig.results[1] || '';
    var sc = st.meta.ess ? countryNames() : '', tail = ' Datos: ESS11, residentes 15+' + (sc && sc.length <= 40 ? ' (' + sc + ')' : '') + ', n = ' + f(o.n, 0) + '. majesus.github.io/mediaESS';
    var t = trunc(head, 120) + ' ' + trunc(body, 280 - tail.length - 124 > 40 ? 280 - tail.length - 124 : 40) + tail;
    return t.length > 280 ? trunc(t.slice(0, 250), 250) + tail.slice(0, 30) : t;
  }
  var searches = new Map();
  function render(o) {
    var recipe = { dataset: st.meta.id, source: dataText(), countries: codesNow().slice(), mode: st.mode, tab: st.tab, settings: JSON.parse(JSON.stringify(st.sel)) };
    var signature = JSON.stringify(recipe);
    if (!searches.has(signature)) searches.set(signature, {recipe:recipe, time:new Date().toISOString()});
    o.recipe = recipe;
    if (o.exploratory) { cur = null; $('figx').style.display = 'none'; document.querySelector('.fx-act').style.display = 'none'; return; }
    var fig = { title: plain(o.cap || o.test), kicker: plain(o.test), results: resultsFor(o), ficha: fichaFor(o), chips: chipsFor(o) };
    fig.tweet = tweetFor(o, fig); fig.o = o; cur = fig;
    $('fxres').innerHTML = fig.results.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    $('fxfic').innerHTML = fig.ficha.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('');
    $('figx').style.display = ''; document.querySelector('.fx-act').style.display = '';
  }
  EXT.after.push(render);
  EXT.reset.push(function () { cur = null; $('figx').style.display = 'none'; document.querySelector('.fx-act').style.display = 'none'; });

  // ---------------------------------------------------------------- composición de la imagen
  function wrap(text, px, size, bold) {
    var cpl = Math.max(8, Math.floor(px / (size * (bold ? .58 : .535)))), words = String(text).split(' '), lines = [], line = '';
    words.forEach(function (w) { while (w.length > cpl) { if (line) { lines.push(line); line = ''; } lines.push(w.slice(0, cpl - 1) + '-'); w = w.slice(cpl - 1); } if ((line + ' ' + w).trim().length > cpl) { lines.push(line); line = w; } else line = (line + ' ' + w).trim(); });
    if (line) lines.push(line); return lines;
  }
  var FONT = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif", FONTD = "'Bebas Neue', Impact, 'Arial Narrow', sans-serif";
  function T(x, y, s, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-family="' + (o.d ? FONTD : FONT) + '" font-size="' + (o.s || 16) + '" font-weight="' + (o.w || 500) + '" fill="' + (o.c || DARK) + '"' + (o.ls ? ' letter-spacing="' + o.ls + '"' : '') + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.op ? ' fill-opacity="' + o.op + '"' : '') + '>' + esc(s) + '</text>'; }
  function figureSVG(fig) {
    var Wd = 1600, Hd = 900, cx = 48, cy = 150, cw = 1010, ch = 676, rx = 1092, rw = 460, o = fig.o, curH = parseFloat($('svg').getAttribute('viewBox').split(' ')[3]) || 340;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Wd + '" height="' + Hd + '" viewBox="0 0 ' + Wd + ' ' + Hd + '"><rect width="' + Wd + '" height="' + Hd + '" fill="' + CREAM + '"/><rect width="' + Wd + '" height="10" fill="' + RED + '"/>';
    s += T(48, 52, 'MEDIAESS · ' + fig.kicker.toUpperCase().slice(0, 96), { s: 17, w: 800, c: RED, ls: 2 });
    var tl = wrap(fig.title, 1500, 36, true).slice(0, 2); tl.forEach(function (l, i) { s += T(48, 96 + i * 42, l, { s: 36, w: 800 }); });
    var ybase = tl.length > 1 ? 152 : 110, chips = fig.chips || [], cwid = (1504 - 16 * (chips.length - 1)) / Math.max(1, chips.length);
    chips.forEach(function (c, i) {
      var x0 = 48 + i * (cwid + 16), ln = wrap(c[1], cwid - 24, 15, true).slice(0, 1);
      s += '<rect x="' + x0.toFixed(1) + '" y="' + ybase + '" width="' + cwid.toFixed(1) + '" height="40" fill="#fff" stroke="' + DARK + '" stroke-opacity=".18"/><rect x="' + x0.toFixed(1) + '" y="' + ybase + '" width="5" height="40" fill="' + RED + '"/>';
      s += T(x0 + 16, ybase + 15, c[0].toUpperCase(), { s: 10, w: 800, c: RED, ls: 1.6 }) + T(x0 + 16, ybase + 32, ln[0] || '', { s: 15, w: 700 });
    });
    var ytop = ybase + (chips.length ? 56 : 20), hh = Hd - 78 - ytop; cy = ytop;
    s += '<rect x="' + cx + '" y="' + cy + '" width="' + cw + '" height="' + hh + '" fill="#fff" stroke="#1a1a1a" stroke-opacity=".14"/>';
    var sc = Math.min((cw - 24) / 600, (hh - 24) / curH), gw = 600 * sc, gh = curH * sc;
    s += '<svg x="' + (cx + (cw - gw) / 2).toFixed(1) + '" y="' + (cy + (hh - gh) / 2).toFixed(1) + '" width="' + gw.toFixed(1) + '" height="' + gh.toFixed(1) + '" viewBox="0 0 600 ' + curH + '">' + o.svg + '</svg>';
    // columna derecha: se reduce el cuerpo de letra hasta que todo cabe
    var avail = hh, best = null, size;
    for (size = 19; size >= 12; size -= 1) {
      var rl = fig.results.map(function (t) { return wrap(t, rw - 34, size); }), fl = fig.ficha.map(function (r) { return wrap(r[1], rw, size - 3); });
      var hres = 30 + rl.reduce(function (a, l) { return a + l.length * size * 1.32 + 9; }, 0), hf = 30 + fl.reduce(function (a, l) { return a + 19 + l.length * (size - 3) * 1.3 + 7; }, 0);
      if (hres + hf + 14 <= avail || size === 12) { best = { size: size, rl: rl, fl: fl, hres: hres }; break; }
    }
    var y = cy + 16; s += T(rx, y + 6, 'PRINCIPALES RESULTADOS', { s: 14, w: 800, c: RED, ls: 2 }); y += 30;
    best.rl.forEach(function (lines, i) {
      s += T(rx, y + best.size, String(i + 1), { s: best.size + 8, w: 400, c: RED, d: true });
      lines.forEach(function (l, j) { s += T(rx + 30, y + best.size + j * best.size * 1.32, l, { s: best.size, w: i === 0 ? 700 : 500 }); }); y += lines.length * best.size * 1.32 + 9;
    });
    y += 8; s += '<line x1="' + rx + '" y1="' + y + '" x2="' + (rx + rw) + '" y2="' + y + '" stroke="' + DARK + '" stroke-width="2"/>'; y += 24;
    s += T(rx, y, 'FICHA TÉCNICA', { s: 14, w: 800, c: RED, ls: 2 }); y += 20;
    var fs = best.size - 3;
    fig.ficha.forEach(function (r, i) {
      y += 5; s += T(rx, y + 2, r[0].toUpperCase(), { s: Math.max(9, fs - 3), w: 800, op: .55, ls: 1 }); y += 14;
      best.fl[i].forEach(function (l, j) { s += T(rx, y + fs + j * fs * 1.3, l, { s: fs, w: 500 }); }); y += best.fl[i].length * fs * 1.3 + 7;
    });
    s += '<line x1="48" y1="' + (Hd - 56) + '" x2="' + (Wd - 48) + '" y2="' + (Hd - 56) + '" stroke="' + DARK + '" stroke-width="2"/>';
    s += T(48, Hd - 28, 'Fuente: ' + (st.meta.ess ? 'European Social Survey, ronda 11 (ed. 4.2), doi:10.21338/ess11e04_2. Datos CC BY-NC-SA 4.0.' : fig.ficha[fig.ficha.length - 2][1]) + ' Asociación no implica causalidad.', { s: 14, op: .7 });
    s += T(Wd - 48, Hd - 28, 'majesus.github.io/mediaESS', { s: 18, w: 800, c: RED, a: 'end' });
    return s + '</svg>';
  }
  function slug() { var t = (cur ? cur.kicker : 'analisis').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40); return 'mediaESS_' + t + '_' + new Date().toISOString().slice(0, 10); }
  function download(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  $('dlrecipe').addEventListener('click', function () {
    if (!cur) return;
    var payload = { analysis: cur.o.recipe, results: cur.results, methodology: cur.ficha, codeR: cur.o.code, exploration: { uniqueConfigurations: searches.size, history: Array.from(searches.values()), note:'Análisis exploratorio interactivo; la búsqueda múltiple no queda corregida automáticamente.' } };
    download(new Blob([JSON.stringify(payload,null,2)], {type:'application/json'}), slug() + '-ficha.json');
  });
  function say(t) { var h = $('fxhint'); h.textContent = t; setTimeout(function () { h.textContent = 'Imagen 1600 × 900 px (16:9) con el gráfico, los resultados y la ficha técnica, lista para publicar.'; }, 3500); }
  $('dlsvg').addEventListener('click', function () { if (!cur) return; download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + figureSVG(cur)], { type: 'image/svg+xml' }), slug() + '.svg'); say('SVG descargado.'); });
  $('dlpng').addEventListener('click', function () {
    if (!cur) return; var svg = figureSVG(cur), img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = function () { var c = document.createElement('canvas'); c.width = 3200; c.height = 1800; var g = c.getContext('2d'); g.fillStyle = CREAM; g.fillRect(0, 0, 3200, 1800); g.drawImage(img, 0, 0, 3200, 1800); URL.revokeObjectURL(u); c.toBlob(function (b) { if (b) { download(b, slug() + '.png'); say('PNG descargado (3200 × 1800 px).'); } else say('No se pudo generar el PNG; use la descarga SVG.'); }, 'image/png'); };
    img.onerror = function () { URL.revokeObjectURL(u); say('No se pudo generar el PNG; use la descarga SVG.'); };
    img.src = u;
  });
  $('cptw').addEventListener('click', function () {
    if (!cur) return; var t = cur.tweet, b = $('cptw');
    function ok() { b.textContent = 'Copiado (' + t.length + ' caracteres)'; setTimeout(function () { b.textContent = 'Copiar texto para X'; }, 2200); }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () {}); else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (x) {} document.body.removeChild(ta); }
  });
  window.__essFigura = { svg: function () { return cur ? figureSVG(cur) : ''; }, current: function () { return cur; } };
})();
