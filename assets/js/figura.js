/* mediaESS · ficha técnica, principales resultados y descarga (SVG/PNG 1600 × 900) bajo cada gráfico */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, f = A.f, esc = A.esc, EXT = A.EXT, $ = function (id) { return document.getElementById(id); };
  var RED = A.RED, DARK = A.DARK, CREAM = '#F5F0E8', cur = null;

  function plain(h) { return String(h).replace(/<\/?(?:strong|b|i|em|br|sub|sup|code|span|a|small|p|div|button|table|thead|tbody|tr|td|th|ol|ul|li)(?:\s[^>]*)?\/?>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function trunc(t, n) { t = plain(t); if (t.length <= n) return t; var c = t.slice(0, n - 1), i = c.lastIndexOf(' '); return (i > n * .6 ? c.slice(0, i) : c) + '…'; }
  function lab(k) { var c = st.ds && st.ds.byK[k]; return c ? c.l : k; }
  function varsText(o) {
    var s = st.sel, m = st.mode, k = m === 'manual' ? st.tab : m, p = [];
    if (m === 'manual' && o.manual?.tab === 'two') { k = 'two'; s = o.manual.sel; }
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
    return (cs || all).map(function (c) { return A.CNAME(c); }).join(', ');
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
  // D5: universo propio de las variables del análisis (p. ej. minutos de Internet: solo quien lo usa a diario o casi).
  function universeNotes() {
    var ks = A.analysisKeys ? A.analysisKeys() : [];
    return ks.map(function (k) { return st.ds.byK[k]; }).filter(function (c) { return c && c.universe; }).map(function (c) { return '«' + c.l + '»: ' + c.universe + '.'; });
  }
  function chipsFor(o) {
    var ess = st.meta.ess, n = '';
    if (ess && st.full && st.full.byK.cntry) { var cs = codesNow(), all = A.ctyAll(); n = cs.length === all.length ? all.length + ' países' : cs.length <= 3 ? cs.map(function (c) { return A.CNAME(c); }).join(', ') : cs.length + ' países'; }
    var dis = o.dsg || st.mode === 'cty' || (st.mode === 'reg' && st.sel.design&&st.sel.model!=='ord'&&A.hasDesign()) ? 'Ponderado (anweight) · diseño muestral' : 'Sin ponderar';
    return [['Población', ess ? 'Residentes 15+ · ' + (n || 'ESS11') : 'Filas del archivo'], ['Muestra', 'n = ' + f(o.n, 0) + (st.mode === 'clu' && st.sel.unit === 'cty' ? ' países' : ess ? ' personas' : ' filas')], ['Estimación', dis]];
  }
  function fichaFor(o) {
    var rows = [], extra = o.ficha || [], map = {};
    var base = [['Población', popText()], ['Análisis', plain(o.test) + (o.why ? ' · ' + plain(o.why) : '')]];
    var v = varsText(o); if (v) base.push(['Variables', v]);
    base.push(['Muestra', (st.mode === 'clu' && st.sel.unit === 'cty' ? 'n = ' + f(o.n, 0) + ' países' : 'n = ' + f(o.n, 0) + (st.meta.ess ? ' personas entrevistadas' : ' filas')) + (scopeText() ? ' · ' + scopeText() : '')]);
    base.push(['Ponderación y diseño', o.dsg || st.mode === 'cty' || (st.mode==='reg'&&st.sel.design&&st.sel.model!=='ord'&&A.hasDesign()) ? 'Ponderado con anweight · errores típicos de linealización de Taylor (psu, stratum)' : 'Sin ponderar (muestreo aleatorio simple); describe la muestra']);
    if (st.mode !== 'clu' && st.mode !== 'reg') base.push(['Valores perdidos', st.mode === 'cty' ? 'Se excluyen las filas con Y perdida; siguen definiendo estratos y conglomerados' : o.dsg ? 'Respuestas válidas en las variables del análisis (n = ' + f(o.n, 0) + ' de ' + f(st.ds ? st.ds.n : o.n, 0) + '); las demás filas siguen definiendo estratos y conglomerados (estimación por dominio)' : 'Casos completos en las variables del análisis (n = ' + f(o.n, 0) + ' de ' + f(st.ds ? st.ds.n : o.n, 0) + ')']);
    var mi = o.missing || (A.missingInfo ? A.missingInfo() : null);
    if (mi && mi.notes.length) { var vp = base.filter(function (r) { return r[0] === 'Valores perdidos'; })[0], tx = 'Motivos (' + mi.scope + '): ' + mi.notes.join(' · ') + '.';
      if (vp) vp[1] += '. ' + tx; else base.push(['Valores perdidos', tx]); }
    var un = universeNotes(); if (un.length) base.push(['Universo de las variables', un.join(' ')]);
    if (o.reliab) base.push(['Fiabilidad', o.reliab.label + (o.reliab.why.length ? ': ' + o.reliab.why.join('; ') : '')]);
    base.push(['Datos', dataText()]);
    base.forEach(function (r) { map[r[0]] = rows.length; rows.push(r); });
    extra.forEach(function (r) { if (map[r[0]] !== undefined) rows[map[r[0]]] = r; else { map[r[0]] = rows.length; rows.push(r); } });
    rows.push(['Elaboración', 'mediaESS · majesus.github.io/mediaESS · ' + new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })]);
    return rows.map(function (r) { return [r[0], plain(r[1])]; });
  }
  function resultsFor(o) {
    if (o.sensitivity && o.sensitivity.blocked) return [o.sensitivity.notice];
    if (o.sensitivity && o.sensitivity.partial) return [A.editorialTitle?A.editorialTitle(o):o.verdict,o.sensitivity.notice].map(plain).filter(Boolean);
    var k = o.key && o.key.length ? o.key.slice() : [o.verdict].concat((o.three || []).map(function (q) { return q[0] + ': ' + q[1]; }));
    var t = A.editorialTitle ? A.editorialTitle(o) : '';
    if (t) k[0] = t; // el titular redactado sustituye al veredicto formal, que ya figura en el contraste aplicado
    return k.map(plain).filter(Boolean).slice(0, 4);
  }
  function tweetFor(o, fig) {
    var head = fig.results[0] || plain(o.verdict), body = fig.results[1] || '';
    var sc = st.meta.ess ? countryNames() : '', tail = (o.reliab && o.reliab.state !== 'ok' ? ' ' + o.reliab.label + '.' : '') + (st.meta.ess ? ' Datos: ESS11, residentes 15+' + (sc && sc.length <= 40 ? ' (' + sc + ')' : '') : ' Datos: archivo importado; población no verificada') + ', n = ' + f(o.n, 0) + '. majesus.github.io/mediaESS';
    if(o.sensitivity&&o.sensitivity.blocked)head='Resultado no concluyente bajo la sensibilidad conservadora.';
    var t = trunc(head, 120) + ' ' + trunc(body, 280 - tail.length - 124 > 40 ? 280 - tail.length - 124 : 40) + tail;
    return t.length > 280 ? trunc(t.slice(0, 250), 250) + tail.slice(0, 30) : t;
  }
  var searches = new Map();
  function render(o) {
    var scope = countryNames();
    $('result-scope').textContent = scope ? 'Ámbito seleccionado: ' + scope : '';
    var plotNote = o.primarySampleProfile?.note;
    $('chart-scope').textContent = [$('result-scope').textContent, plotNote].filter(Boolean).join(' · ');
    var settings = st.mode === 'manual' && o.manual?.tab === 'two' ? o.manual : { tab: st.tab, sel: st.sel };
    var recipe = { dataset: st.meta.id, source: dataText(), countries: codesNow().slice(), mode: st.mode, tab: settings.tab, settings: JSON.parse(JSON.stringify(settings.sel)) };
    var signature = JSON.stringify(recipe);
    if (!searches.has(signature)) searches.set(signature, {recipe:recipe, time:new Date().toISOString()});
    o.recipe = recipe;
    if (o.exploratory) { cur = null; $('figxWrap').style.display = 'none'; document.querySelector('.fx-act').style.display = 'none'; return; }
    var fig = { title: plain(o.cap || o.test).replace(/^La inmigración mejora el país/i, 'Opinión sobre si la inmigración mejora el país'), kicker: plain(o.test), results: resultsFor(o), ficha: fichaFor(o), chips: chipsFor(o), scope: scope };
    if (plotNote) {
      fig.plotNote = plotNote;
      fig.chips = fig.chips.map(function (chip) { return chip[0] === 'Estimación' ? ['Contrastes', chip[1]] : chip; });
    }
    fig.tweet = tweetFor(o, fig); fig.o = o; cur = fig;
    $('fxres').innerHTML = fig.results.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    $('fxfic').innerHTML = fig.ficha.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('');
    $('figxWrap').style.display = ''; document.querySelector('.fx-act').style.display = '';
  }
  EXT.after.push(render);
  EXT.reset.push(function () { cur = null; $('chart-scope').textContent = $('result-scope').textContent = ''; $('figxWrap').style.display = 'none'; document.querySelector('.fx-act').style.display = 'none'; });

  // ---------------------------------------------------------------- composición de la imagen
  function wrap(text, px, size, bold) {
    var cpl = Math.max(8, Math.floor(px / (size * (bold ? .58 : .535)))), words = String(text).split(' '), lines = [], line = '';
    words.forEach(function (w) { while (w.length > cpl) { if (line) { lines.push(line); line = ''; } lines.push(w.slice(0, cpl - 1) + '-'); w = w.slice(cpl - 1); } if ((line + ' ' + w).trim().length > cpl) { lines.push(line); line = w; } else line = (line + ' ' + w).trim(); });
    if (line) lines.push(line); return lines;
  }
  var FONT = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif", FONTD = "'Bebas Neue', Impact, 'Arial Narrow', sans-serif";
  function T(x, y, s, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-family="' + (o.d ? FONTD : FONT) + '" font-size="' + (o.s || 16) + '" font-weight="' + (o.w || 500) + '" fill="' + (o.c || DARK) + '"' + (o.ls ? ' letter-spacing="' + o.ls + '"' : '') + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.op ? ' fill-opacity="' + o.op + '"' : '') + '>' + esc(s) + '</text>'; }
  // Composición editorial: gráfico a todo el ancho, sin comprimir la ficha completa en una imagen.
  function figureSVG(fig) {
    var W=1600, pad=64, width=W-2*pad, vb=(fig.viewBox||$('svg').getAttribute('viewBox')).split(/\s+/).map(Number), ratio=vb[3]/vb[2], gh=Math.round(width*ratio), y=68, s='';
    function lines(t,size,weight,color){wrap(t,width,size,weight>=700).forEach(function(l){s+=T(pad,y,l,{s:size,w:weight,c:color});y+=Math.round(size*1.24);});}
    lines('MEDIAESS · '+fig.kicker.toUpperCase(),22,800,RED); y+=12;
    lines(fig.title,44,800,DARK); y+=10;
    if(fig.scope) lines('Países: '+fig.scope,25,600,DARK);
    lines(fig.chips.map(function(c){return c[0]+': '+c[1];}).join('  ·  '),23,600,DARK); y+=18;
    if (fig.plotNote) { lines(fig.plotNote, 23, 600, DARK); y += 12; }
    s+='<rect x="'+pad+'" y="'+y+'" width="'+width+'" height="'+gh+'" fill="#fff"/>';
    s+='<svg x="'+pad+'" y="'+y+'" width="'+width+'" height="'+gh+'" viewBox="'+vb.join(' ')+'">'+fig.o.svg+'</svg>'; y+=gh+42;
    if(fig.results.length){lines('LECTURA DEL RESULTADO',20,800,RED); y+=4; fig.results.slice(0,3).forEach(function(t){lines(t,25,600,DARK);y+=5;});}
    // D5: el aviso de fiabilidad y el universo viajan con la imagen, no solo con la consola.
    if(fig.o.reliab&&fig.o.reliab.state!=='ok'){y+=4;lines('FIABILIDAD: '+fig.o.reliab.label.toUpperCase()+(fig.o.reliab.why.length?' · '+fig.o.reliab.why.join('; '):''),21,700,RED);}
    var un=fig.universe||universeNotes(); if(un.length) lines('Universo: '+un.join(' '),20,600,DARK);
    y+=12;
    s+='<line x1="'+pad+'" y1="'+y+'" x2="'+(W-pad)+'" y2="'+y+'" stroke="'+DARK+'" stroke-width="2"/>';y+=32;
    lines(fig.sourceLine||(st.meta.ess?'Fuente: ESS11, ed. 4.2 · DOI 10.21338/ess11e04_2 · CC BY-NC-SA 4.0 · datos adaptados.':'Fuente: '+dataText()),22,600,DARK);
    lines('No implica causalidad. Ficha técnica y condiciones de uso: majesus.github.io/mediaESS',21,600,DARK);
    var H=Math.max(900,y+24);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><rect width="100%" height="100%" fill="'+CREAM+'"/><rect width="100%" height="12" fill="'+RED+'"/>'+s+'</svg>';
  }
  function slug() { var t = (cur ? cur.kicker : 'analisis').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40); return 'mediaESS_' + t + '_' + new Date().toISOString().slice(0, 10); }
  function download(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  // La misma composición editorial y el mismo rasterizado para los gráficos avanzados.
  function exportFigure(fig,format,name,status){
    var svg=figureSVG(fig);
    if(format==='svg'){download(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),name+'.svg');status('SVG descargado.');return;}
    var img=new Image(),u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
    img.onload=function(){var c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;URL.revokeObjectURL(u);try{c.getContext('2d').drawImage(img,0,0);c.toBlob(function(b){if(b){download(b,name+'.png');status('PNG descargado.');}else status('No se pudo generar PNG; utilice SVG.');},'image/png');}catch(e){status('No se pudo generar PNG; utilice SVG.');}};
    img.onerror=function(){URL.revokeObjectURL(u);status('No se pudo generar PNG; utilice SVG.');};img.src=u;
  }
  $('dlrecipe').addEventListener('click', function () {
    if (!cur) return;
    var mi = cur.o.missing || null;
    var payload = { analysis: cur.o.recipe, results: cur.results, methodology: cur.ficha, commonResult: cur.o.resultadoComun || null, reliability: cur.o.reliab || null, predictiveMargins: cur.o.margenes || null, interaction: cur.o.interaccion || null, universe: universeNotes(), missingByReason: mi ? { scope: mi.scope, variables: mi.data } : null, codeR: cur.o.code, exploration: { uniqueConfigurations: searches.size, history: Array.from(searches.values()), note:'Análisis exploratorio interactivo; la búsqueda múltiple no queda corregida automáticamente.' } };
    download(new Blob([JSON.stringify(payload,null,2)], {type:'application/json'}), slug() + '-ficha.json');
  });
  function say(t) { var h = $('fxhint'); h.textContent = t; setTimeout(function () { h.textContent = 'Imagen editorial con gráfico, ámbito y fuente. Consulte la ficha técnica completa antes de publicar.'; }, 3500); }
  $('dlsvg').addEventListener('click', function () { if (!cur) return; download(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + figureSVG(cur)], { type: 'image/svg+xml' }), slug() + '.svg'); say('SVG descargado.'); });
  $('dlpng').addEventListener('click', function () {
    if (!cur) return; var svg = figureSVG(cur), img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = function () { var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; var g = c.getContext('2d'); g.drawImage(img, 0, 0); URL.revokeObjectURL(u); c.toBlob(function (b) { if (b) { download(b, slug() + '.png'); say('PNG descargado ('+c.width+' × '+c.height+' px).'); } else say('No se pudo generar el PNG; use la descarga SVG.'); }, 'image/png'); };
    img.onerror = function () { URL.revokeObjectURL(u); say('No se pudo generar el PNG; use la descarga SVG.'); };
    img.src = u;
  });
  $('cptw').addEventListener('click', function () {
    if (!cur) return; var t = cur.tweet, b = $('cptw');
    function ok() { b.textContent = 'Copiado (' + t.length + ' caracteres)'; setTimeout(function () { b.textContent = 'Copiar texto para X'; }, 2200); }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () {}); else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (x) {} document.body.removeChild(ta); }
  });
  window.__essFigura = { svg: function () { return cur ? figureSVG(cur) : ''; }, current: function () { return cur; }, compose:figureSVG, exportFigure:exportFigure };
})();
