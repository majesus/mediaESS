/* mediaESS · interfaz de la consola (sin dependencias; usa window.Stats) */
(function () {
  'use strict';
  var S = window.Stats;
  var RED = '#C8102E', GOLD = '#D69E2E', SLATE = '#3F4A5A', DARK = '#1A1A1A';
  var PALETTE = [RED, SLATE, GOLD, DARK, '#7A8B99', '#8B0B1F'];
  var W = 600, H = 340, curH = 340, curK = null;

  var DATASETS = [
    { id: 'ess11_europa', ess: true, name: 'ESS ronda 11 · 30 países (n = 50.116)', csv: 'data/ess11_europa.csv', dic: 'data/ess11_europa_diccionario.json', motivos: 'data/ess11_europa_motivos.csv',
      src: 'Fuente: European Social Survey European Research Infrastructure (ESS ERIC) (2026), <em>ESS11 integrated file, edition 4.2</em> [Data set], Sikt, <a href="https://doi.org/10.21338/ess11e04_2">doi:10.21338/ess11e04_2</a>; 30 países, variables recodificadas según el codebook («Adapted from ESS11 e04.2»). Datos CC BY-NC-SA 4.0 (uso no comercial); documentación CC BY-SA 4.0. Los contrastes con diseño muestral ponderan con <code>anweight</code> y usan <code>psu</code> y <code>stratum</code>. Valores de Schwartz 1–6 (6 = «se parece mucho a mí»). Asociación no implica causalidad.',
      cty: { y: 'stflife', lv: '', gx: '', ga: '', gb: '' },   // A01: punto de partida con una escala 0–10 aceptada como aproximadamente métrica, no con un ítem ordinal de 7 categorías
      ctyPresets: [['Satisfacción con la vida', 'stflife'], ['Gusto por el riesgo (ordinal, aproximación métrica)', 'likrisk'], ['Fuma (%)', 'fuma', 'Sí'], ['Brecha por sexo · riesgo', 'likrisk', '', 'sexo', 'Mujer', 'Hombre'], ['Minutos en Internet', 'netustm'], ['Inmigración', 'imwbcnt'], ['Brecha 15-29 vs 60-74 · diversión', 'i_fun', '', 'edad_t', '15-29', '60-74']],
      presets: [['Edad × diversión','edad_t','i_fun','num'],['Sexo × riesgo','sexo','likrisk','num'],['Edad × minutos en Internet','edad','netustm','num'],['Estudios × inmigración','estudios','imwbcnt','num'],['Edad × tradición (%)','edad_t','i_tra','cat'],['Sexo × fumar','sexo','fuma','cat']],
      def: { auto: { x: 'edad_t', y: 'i_fun' }, chi: { x: 'sexo', y: 'fuma' }, bin: { v: 'fuma', lv: 'Sí', p0: 0.25 }, t: { y: 'likrisk', x: 'sexo' }, anova: { y: 'imwbcnt', x: 'edad_t', z: 'sexo' }, two: { y: 'i_fun', a: 'edad_t', b: 'sexo' }, cor: { x: 'edad', y: 'netustm' } } }
  ];
  var TABS = [
    { id: 'chi', n: '01', l: 'Chi-cuadrado' }, { id: 'bin', n: '02', l: 'Binomial' }, { id: 't', n: '03', l: 'Prueba t' },
    { id: 'anova', n: '04', l: 'ANOVA' }, { id: 'cor', n: '05', l: 'Correlación' }
  ];

  var $ = function (id) { return document.getElementById(id); };
  var st = { mode: 'auto', tab: 'chi', saved: {}, ds: null, full: null, dic: null, ctys: ['ES'], meta: DATASETS[0], sel: {}, blobUrl: null, ui: { open: {}, q: {} } };
  var CNAME = (function () { try { var dn = new Intl.DisplayNames(['es'], { type: 'region' }); return function (c) { try { return dn.of(c) || c; } catch (e) { return c; } }; } catch (e) { return function (c) { return c; }; } })();

  // ------------------------------------------------------------------ formato
  function f(v, d) { return v !== null && v !== undefined && isFinite(v) ? v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; }
  function fp(p) { return p === null || p === undefined || !isFinite(p) ? '—' : p < 0.001 ? '< 0,001' : f(p, 3); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function rn(n) { return /^[A-Za-z.][A-Za-z0-9._]*$/.test(n) ? n : '`' + n + '`'; }
  function rs(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
  function rv(a) { return 'c(' + a.map(rs).join(', ') + ')'; }
  // A07: especificación única de lectura para R. En el ESS integrado el CSV es el publicado en data/ y read.csv basta; en un archivo
  // importado se reproduce exactamente la lectura de la consola: delimitador detectado, todo como texto con espacios recortados, nombres
  // originales (check.names = FALSE), mismos códigos de ausencia y conversión numérica (coma decimal admitida) solo en las columnas numéricas.
  function rRead() {
    var meta = st.meta || {}, path = meta.csv || ('data/' + meta.name);
    if (meta.id !== 'up' || !st.full) return 'datos <- read.csv(' + rs(path) + ', stringsAsFactors = FALSE, na.strings = c("", "NA"))\n';
    var delim = st.full.delim === '\t' ? '\\t' : st.full.delim, nas = Object.keys(NA);
    var num = st.full.cols.filter(function (c) { return c.type === 'num'; });
    return '# Archivo importado: misma lectura que la consola (todo como texto; las columnas numéricas se convierten después). Ajuste la ruta si hace falta.\n' +
      'datos <- read.csv(' + rs(path) + ', sep = "' + delim + '", quote = "\\"", fileEncoding = "UTF-8-BOM", check.names = FALSE, colClasses = "character",\n' +
      '                  strip.white = TRUE, stringsAsFactors = FALSE, na.strings = ' + rv(Object.keys(NA)) + ')\n' +
      num.map(function (c) { return 'datos$' + rn(c.k) + ' <- as.numeric(sub(",", ".", datos$' + rn(c.k) + ', fixed = TRUE))'; }).join('\n') + (num.length ? '\n' : '');
  }

  // ------------------------------------------------------------------ lectura de CSV
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    var first = text.split(/\r?\n/, 1)[0], delim = ',';
    var cnt = { ',': 0, ';': 0, '\t': 0 };
    for (var i = 0, q = false; i < first.length; i++) { var c = first[i]; if (c === '"') q = !q; else if (!q && cnt[c] !== undefined) cnt[c]++; }
    delim = cnt[';'] > cnt[','] ? ';' : (cnt['\t'] > cnt[','] ? '\t' : ',');
    var rows = [], row = [], cell = '', inq = false;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (inq) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inq = false; } else cell += c; }
      else if (c === '"') inq = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
      else cell += c;
    }
    if (inq) throw new Error('El archivo termina dentro de unas comillas sin cerrar; revise las comillas del CSV.');
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return { rows: rows, delim: delim };
  }
  var NA = { '': 1, 'NA': 1, 'N/A': 1, 'NaN': 1, 'nan': 1, 'null': 1, '.': 1, '-': 1 };
  function buildDataset(parsed, dic, name, declared) {
    var rows = parsed.rows, head = rows[0].map(function (h) { return h.trim(); }), n = rows.length - 1, decComma = parsed.delim !== ',';
    var seen = Object.create(null);
    head.forEach(function (h) { if (h === '') throw new Error('El archivo tiene una columna sin nombre en la cabecera.'); if (seen[h]) throw new Error('El archivo tiene la columna «' + h + '» repetida; cada variable debe tener un nombre único.'); seen[h] = 1; });
    for (var r = 1; r <= n; r++) if (rows[r].length !== head.length) throw new Error('La fila ' + (r + 1) + ' tiene ' + rows[r].length + ' campos y la cabecera ' + head.length + '; el archivo está mal formado (¿comillas sin cerrar o separador inconsistente?). No se analiza para no desalinear variables.');
    var dmap = Object.create(null); if (dic) dic.variables.forEach(function (v) { dmap[v.k] = v; });
    var cols = [];
    head.forEach(function (h, j) {
      var raw = [], numOk = 0, nn = 0, i;
      for (i = 1; i <= n; i++) { var s = (rows[i][j] === undefined ? '' : rows[i][j]).trim(); if (NA[s]) raw.push(null); else { raw.push(s); nn++; if (/^[-+]?(\d+([.,]\d*)?|[.,]\d+)([eE][-+]?\d+)?$/.test(s)) numOk++; } }
      var d = dmap[h] || {}, numeric=nn>0&&numOk===nn, m=S.measurementType(h,d,numeric,declared&&declared[h]);
      var col = { k: h, l: d.l || h, type: m.type, measure: m.measure, numericCandidate:numeric, locked:m.locked, unit: d.unit, universe: d.universe, metricNote: d.metricNote, cut: d.cut, cutLabels: d.cutLabels, dicLevels: d.levels, hidden:m.hidden, role:m.role, g: d.g, obs: !!(dic && dic.observable && dic.observable.indexOf(h) >= 0) };
      if (m.type==='num') col.v = raw.map(function (s) { if (s === null) return null; var x = Number(s.replace(',', '.')); return Number.isFinite(x) ? x : null; });
      else col.v = raw;
      var u = {}; col.v.forEach(function (x) { if (x !== null) u[x] = 1; }); col.nuniq = Object.keys(u).length;
      cols.push(col);
    });
    return { name: name, n: n, delim: parsed.delim, decComma: decComma, hasObs: !!(dic && dic.observable), dic: dic, cols: cols, byK: cols.reduce(function (a, c) { a[c.k] = c; return a; }, {}), text: null };
  }

  // ------------------------------------------------------------------ factores
  var cache = new WeakMap();
  function factorOf(col) {
    if(!col)return {codes:[],levels:[],binned:false};
    if (cache.has(col)) return cache.get(col);
    var codes = [], levels, binned = false, code = null, m = {}, i;
    if (col.type === 'cat') {
      var present = {}; col.v.forEach(function (x) { if (x !== null) present[x] = 1; });
      levels = (col.dicLevels || []).filter(function (l) { return present[l]; });
      Object.keys(present).sort(function (a, b) { return col.measure==='ordinal'&&col.numericCandidate?Number(a)-Number(b):a.localeCompare(b, 'en'); }).forEach(function (l) { if (levels.indexOf(l) < 0) levels.push(l); });
      levels.forEach(function (l, j) { m[l] = j; });
      codes = col.v.map(function (x) { return x === null ? null : m[x]; });
    } else if (col.cut && col.cutLabels) {
      binned = true; levels = col.cutLabels;
      codes = col.v.map(function (x) { return x === null ? null : (x < col.cut[0] ? 0 : (x < col.cut[1] ? 1 : 2)); });
      code = { breaks: [-Infinity, col.cut[0], col.cut[1], Infinity], right: false, labels: levels };
    } else if (col.nuniq <= 6) {
      var us = {}; col.v.forEach(function (x) { if (x !== null) us[x] = 1; });
      var vals = Object.keys(us).map(Number).sort(function (a, b) { return a - b; });
      levels = vals.map(String); vals.forEach(function (x, j) { m[x] = j; });
      codes = col.v.map(function (x) { return x === null ? null : m[x]; });
    } else {
      binned = true;
      var s = col.v.filter(function (x) { return x !== null; }).sort(function (a, b) { return a - b; });
      var q1 = S.quantile(s, 1 / 3), q2 = S.quantile(s, 2 / 3);
      // D11: con diseño muestral los terciles son cuantiles ponderados (inversa de la CDF ponderada por anweight)
      var aw = st.ds && st.ds.byK.anweight && st.ds.byK.anweight.v;
      if (aw && hasDesign() && aw.length === col.v.length) {
        var tq = S.wquantile(col.v.map(function (x) { return x === null ? NaN : x; }), aw, [1 / 3, 2 / 3]);
        q1 = tq[0]; q2 = tq[1];
      }
      // A08: se cuentan los casos de cada intervalo con las mismas desigualdades que el corte (≤ q1, (q1, q2], > q2) y solo se colapsa
      // cuando un intervalo está realmente vacío; que un corte coincida con el mínimo, el máximo o con el otro corte no basta.
      var n1 = 0, n2 = 0, n3 = 0;
      s.forEach(function (x) { if (x <= q1) n1++; else if (x <= q2) n2++; else n3++; });
      if (n1 === 0 || n2 === 0 || n3 === 0) { // un intervalo vacío: un solo corte que separa los dos grupos no vacíos (cut() de R no admite cortes repetidos)
        var qc = n1 === 0 ? q2 : q1;
        levels = ['Bajo (≤ ' + f(qc, 2) + ')', 'Alto (> ' + f(qc, 2) + ')'];
        codes = col.v.map(function (x) { return x === null ? null : (x <= qc ? 0 : 1); });
        code = { breaks: [-Infinity, qc, Infinity], right: true, labels: levels };
      } else {
        levels = ['Bajo (≤ ' + f(q1, 2) + ')', 'Medio', 'Alto (> ' + f(q2, 2) + ')'];
        codes = col.v.map(function (x) { return x === null ? null : (x <= q1 ? 0 : (x <= q2 ? 1 : 2)); });
        code = { breaks: [-Infinity, q1, q2, Infinity], right: true, labels: levels };
      }
    }
    var result={ codes: codes, levels: levels, binned: binned, code: code, col: col };cache.set(col,result);return result;
  }
  function rFactor(fa) { // línea de R que reproduce el factor
    var c = fa.col, v = 'datos$' + rn(c.k);
    if (fa.binned) {
      var b = fa.code.breaks.map(function (x) { return x === -Infinity ? '-Inf' : x === Infinity ? 'Inf' : String(x); }).join(', ');
      return v + '_f <- cut(' + v + ', breaks = c(' + b + '), right = ' + (fa.code.right ? 'TRUE' : 'FALSE') + ',\n    labels = ' + rv(fa.levels) + ')';
    }
    if (c.type === 'cat') return v + ' <- factor(' + v + ', levels = ' + rv(fa.levels) + ')';
    return v + '_f <- factor(' + v + ')';
  }
  function rRef(fa) { return 'datos$' + rn(fa.col.k + (fa.col.type === 'num' ? '_f' : '')); }
  function fname(fa) { return rn(fa.col.k + (fa.col.type === 'num' ? '_f' : '')); }

  // ------------------------------------------------------------------ listas de variables
  function visible() { return st.ds.cols.filter(function (c) { return !c.hidden; }); }
  function anyCols() { return visible().filter(function (c) { return c.type === 'cat' ? c.nuniq >= 2 : c.nuniq >= 2; }); }
  function facCols() { return visible().filter(function (c) { return c.nuniq >= 2 && (c.type === 'cat' ? c.nuniq <= 30 : c.nuniq <= 6); }); }
  function numCols() { return visible().filter(function (c) { return c.type === 'num' && c.nuniq > 2; }); }
  function catOnly() { return visible().filter(function (c) { return c.type === 'cat' && c.nuniq >= 2 && c.nuniq <= 30; }); }

  // ------------------------------------------------------------------ interfaz
  // ganchos para los módulos de análisis adicionales (analisis.js: clusterización y regresión; figura.js: ficha y descargas)
  var EXT = { controls: {}, defaults: {}, change: {}, click: {}, after: [], onData: [], reset: [] };
  var MODES = { auto: 1, cty: 1, clu: 1, reg: 1 };
  function key() { return MODES[st.mode] ? st.mode : st.tab; }
  function init() {
    $('ds').innerHTML = DATASETS.map(function (d, i) { return '<option value="' + i + '">' + esc(d.name) + '</option>'; }).join('') + '<option value="up" hidden></option>';
    $('tabs').innerHTML = TABS.map(function (t) { return '<button type="button" data-t="' + t.id + '"><em>' + t.n + '</em>' + esc(t.l) + '</button>'; }).join('');
    $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || st.mode !== 'manual') return; st.tab = b.getAttribute('data-t'); setDefaults(); renderAll(); });
    $('modeseg').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var m = b.getAttribute('data-m'); if (m === st.mode) return;
      if (m === 'cty' && !hasDesign()) return;
      var prev = st.mode, cur = window.__mediaESS && window.__mediaESS.result; st.saved[prev] = { sel: st.sel, tab: st.tab };
      st.mode = m;
      if (m === 'manual' && prev === 'auto' && cur && cur.manual) { st.tab = cur.manual.tab; st.sel = cur.manual.sel; }
      else if (st.saved[m]) { st.sel = st.saved[m].sel; if (m === 'manual') st.tab = st.saved[m].tab; if ((m === 'auto' || m === 'manual') && !selValid(st.sel)) setDefaults(); }
      else setDefaults();
      renderAll();
    });
    $('ds').addEventListener('change', function () { if ($('ds').value !== 'up') loadBuiltin(DATASETS[+$('ds').value]); });
    $('file').addEventListener('change', function (e) {
      var fl = e.target.files[0]; if (!fl) return;
      var rd = new FileReader();
      rd.onload = function () { var types=Object.create(null), ds; try { ds = buildDataset(parseCSV(rd.result), null, fl.name,types); } catch (err) { e.target.value = ''; window.alert('No se pudo cargar «' + fl.name + '»: ' + err.message); return; } useDataset(ds, { id: 'up', name: fl.name, src: 'Archivo cargado por el usuario (' + esc(fl.name) + '); no se envía a ningún servidor.', def: {},measureTypes:types }, rd.result, fl.name); };
      rd.readAsText(fl, 'utf-8');
    });
    $('copy').addEventListener('click', function () {
      var t = $('rcode').textContent, b = $('copy');
      function ok() { b.textContent = 'Copiado'; setTimeout(function () { b.textContent = 'Copiar'; }, 1400); }
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, function () {}); else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (x) {} document.body.removeChild(ta); }
    });
    $('manifest-dl').addEventListener('click',function(){
      if(st.meta.id!=='up'||!st.full)return; var text=st.full.text||'', M=window.Manifiesto;
      function emit(sha){var m=M.construir({ds:st.full,nombre:st.meta.name,bytes:new Blob([text]).size,sha256:sha,declaradas:st.meta.measureTypes,valoresPerdidos:Object.keys(NA),problemaDiseno:hasDesign()?'':designIssue(),fecha:new Date().toISOString()});
        var url=URL.createObjectURL(new Blob([JSON.stringify(m,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='mediaESS-manifiesto.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);}
      if(window.crypto&&crypto.subtle)crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)).then(function(h){emit(Array.from(new Uint8Array(h)).map(function(b){return ('0'+b.toString(16)).slice(-2);}).join(''));},function(){emit(null);}); else emit(null);
    });
    $('variable-types').addEventListener('change',function(e){var k=e.target.dataset.measure;if(!k||st.meta.id!=='up')return;var meta=st.meta, text=st.full.text;meta.measureTypes[k]=e.target.value;useDataset(buildDataset(parseCSV(text),null,meta.name,meta.measureTypes),meta,text,meta.name);});
    loadBuiltin(DATASETS[0]);
  }
  // Registro de carga (verbose discreto): cada fase con su estado y la descarga con su avance real. Se ve bajo el menú de módulos
  // mientras llegan los datos y se retira solo unos segundos después de terminar.
  var loadLog = (function () {
    var host = null, steps = [], t0 = 0, hideT = null, mb = function (n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; };
    function paint() {
      if (!host) return;
      host.innerHTML = '<ol class="ll-steps">' + steps.map(function (x) { return '<li class="' + x.st + '"><span class="ll-mark" aria-hidden="true">' + (x.st === 'done' ? '✓' : x.st === 'active' ? '›' : x.st === 'fail' ? '✕' : '·') + '</span>' + esc(x.t) + '</li>'; }).join('') + '</ol>' +
        '<div class="ll-bar" aria-hidden="true"><i' + (steps.some(function (x) { return x.st === 'active' && x.ind; }) ? ' class="ind"' : ' style="width:' + Math.round(100 * (steps.filter(function (x) { return x.st === 'done'; }).length + (steps.find(function (x) { return x.st === 'active'; }) || { p: 0 }).p) / steps.length) + '%"') + '></i></div>';
    }
    return {
      start: function (meta) {
        host = $('loadlog'); if (!host) return; clearTimeout(hideT); t0 = performance.now(); host.hidden = false; host.classList.remove('end');
        steps = [{ t: 'Descargando ' + meta.csv.split('/').pop(), st: 'active', p: 0, ind: true }, { t: 'Leyendo el diccionario de variables', st: 'todo' }, { t: 'Analizando entrevistas y diseño muestral', st: 'todo' }, { t: 'Preparando el Asistente', st: 'todo' }];
        paint();
      },
      progress: function (got, total, name) { if (!host) return; var x = steps[0]; x.t = 'Descargando ' + name + ' · ' + (total ? mb(got).replace(' MB', '') + ' de ' + mb(total) + ' (' + Math.min(100, Math.round(100 * got / total)) + ' %)' : mb(got)); x.ind = !total; x.p = total ? Math.min(1, got / total) : 0; paint(); },
      step: function (i, txt) { if (!host) return; steps.forEach(function (x, j) { if (j < i) x.st = 'done'; else if (j === i) { x.st = 'active'; x.ind = false; x.p = 0.4; if (txt) x.t = txt; } }); paint(); },
      done: function (txt) { if (!host) return; steps.forEach(function (x) { x.st = 'done'; }); var sec = ((performance.now() - t0) / 1000).toFixed(1).replace('.', ',');
        host.classList.add('end'); host.innerHTML = '<p class="ll-end"><span class="ll-mark" aria-hidden="true">✓</span>' + esc(txt) + ' · cargado en ' + sec + ' s</p>'; hideT = setTimeout(function () { host.hidden = true; }, 5000); },
      fail: function () { if (!host) return; steps.forEach(function (x) { if (x.st === 'active') x.st = 'fail'; }); host.querySelector && paint(); }
    };
  })();
  var nextFrame = function () { return new Promise(function (r) { (window.requestAnimationFrame || setTimeout)(function () { setTimeout(r, 0); }); }); };
  // Descarga de texto con avance: el cuerpo se lee en bloques. Si el servidor comprime (Content-Encoding) el tamaño anunciado no es el
  // descomprimido, así que entonces solo se muestran los MB recibidos.
  function fetchText(url, onProgress) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (!r.body || !r.body.getReader || !onProgress) return r.text();
      var total = r.headers.get('Content-Encoding') ? 0 : Number(r.headers.get('Content-Length')) || 0, reader = r.body.getReader(), dec = new TextDecoder('utf-8'), got = 0, out = '';
      return (function pump() { return reader.read().then(function (c) { if (c.done) return out + dec.decode(); got += c.value.length; out += dec.decode(c.value, { stream: true }); onProgress(got, total); return pump(); }); })();
    });
  }
  function loadBuiltin(meta) {
    $('msg').innerHTML = '';
    var name = meta.csv.split('/').pop(); loadLog.start(meta);
    Promise.all([fetchText(meta.csv, function (g, t) { loadLog.progress(g, t, name); }), fetch(meta.dic).then(function (r) { if(!r.ok)throw new Error('Diccionario no disponible: '+r.status);return r.json(); }),
      // D5: motivo de cada vacío (no aplicable frente a no respuesta). Opcional: sin él, la consola funciona igual y no desglosa.
      meta.motivos ? fetch(meta.motivos).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }) : null])
      .then(function (a) { loadLog.step(1); return nextFrame().then(function () { return a; }); })
      .then(function (a) {
        loadLog.step(2, 'Analizando ' + (a[0].split('\n').length - 1).toLocaleString('es-ES') + ' filas y el diseño muestral'); return nextFrame().then(function () { return a; }); })
      .then(function (a) {
        var ds = buildDataset(parseCSV(a[0]), a[1], meta.name);
        st.motivos = null;
        if (a[2] && window.Perdidos) { var res = window.Perdidos.adjuntar(parseCSV(a[2]).rows, ds); st.motivos = res.ok ? res : null; if (!res.ok && window.console) console.warn('Motivos de perdidos no aplicados: ' + res.error); }
        loadLog.step(3); return nextFrame().then(function () { useDataset(ds, meta, a[0], meta.csv.split('/').pop(), meta.csv); loadLog.done('Datos listos · ' + (ds.n || 0).toLocaleString('es-ES') + ' entrevistas'); }); })
      .catch(function (e) {
        loadLog.fail();
        $('msg').innerHTML = '<div class="err">No se pudo cargar <code>' + esc(meta.csv) + '</code> (' + esc(e.message) + '). Si abrió el archivo con doble clic (<code>file://</code>), sirva la carpeta con <code>python -m http.server</code> o utilice «Subir mi CSV».</div>';
      });
  }
  // vista filtrada por país: mismas columnas, solo las filas del país elegido ('*' = todos)
  function countryView(full, codes) {
    var cc = full.byK.cntry; if (!cc || !codes.length || codes.length === factorOf(cc).levels.length) return full;
    var set = {}; codes.forEach(function (c) { set[c] = 1; });
    var idx = []; for (var i = 0; i < full.n; i++) if (set[cc.v[i]]) idx.push(i);
    var cols = full.cols.map(function (c) {
      var o = {}; Object.keys(c).forEach(function (k) { o[k] = c[k]; });
      o.v = idx.map(function (i) { return c.v[i]; });
      if (c.why) o.why = idx.map(function (i) { return c.why[i]; });
      var u = {}; o.v.forEach(function (x) { if (x !== null) u[x] = 1; }); o.nuniq = Object.keys(u).length; return o;
    });
    return { name: full.name, n: idx.length, hasObs: full.hasObs, dic: full.dic, cols: cols, byK: cols.reduce(function (a, c) { a[c.k] = c; return a; }, {}), text: full.text, rows: idx };
  }
  // ------------------------------------------------------------------ selección de países (desplegable con casillas)
  function ctyAll() { var cc = st.full && st.full.byK.cntry; return cc ? factorOf(cc).levels.slice().sort(function (a, b) { return CNAME(a).localeCompare(CNAME(b), 'es'); }) : []; }
  function ctyIsAll() { return st.ctys.length === ctyAll().length; }
  function ctyOne() { return st.ctys.length === 1 ? st.ctys[0] : null; }
  function ctyLabel(codes) {
    codes = codes || st.ctys; if (!st.full || !st.full.byK.cntry) return '';
    if (codes.length === ctyAll().length) return 'Todos los países (' + codes.length + ')';
    if (codes.length === 1) return CNAME(codes[0]) + ' (' + codes[0] + ')';
    var g = GROUPS.filter(function (q) { return q[1].length === codes.length && q[1].every(function (c) { return codes.indexOf(c) >= 0; }); })[0];
    return (g ? g[0] + ' · ' : '') + codes.length + ' países';
  }
  // agrupaciones de referencia (convención geográfica y política; el usuario puede editar la selección)
  var GROUPS = [
    ['Nórdicos', ['FI', 'IS', 'NO', 'SE']], ['Bálticos', ['EE', 'LV', 'LT']], ['Mediterráneos', ['ES', 'IT', 'PT', 'GR', 'CY']],
    ['Europa continental', ['AT', 'BE', 'CH', 'DE', 'FR', 'NL']], ['Anglosajones', ['GB', 'IE']], ['Centro-este', ['HU', 'PL', 'SK', 'SI']],
    ['Balcanes', ['BG', 'HR', 'ME', 'RS']], ['Unión Europea', ['AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LV', 'NL', 'PL', 'PT', 'SE', 'SI', 'SK']]
  ];
  // componente genérico de selección múltiple: desplegable con casillas, buscador y atajos
  var MS = {};
  // claves que fija cada atajo y atajo activo (selección idéntica): se resalta en rojo tenue
  function msKeys(o, a) {
    if (a === 'all') return o.items.filter(function (c) { return !(o.ban && o.ban(c.k)); }).map(function (c) { return c.k; });
    if (a === 'none') return [];
    return o.presets[+a.slice(1)][1].filter(function (k) { return o.items.some(function (c) { return c.k === k; }) && !(o.ban && o.ban(k)); });
  }
  function msOn(o, a, cur) { var ks = msKeys(o, a); return ks.length === cur.length && ks.every(function (k) { return cur.indexOf(k) >= 0; }); }
  function mselHTML(id, o) {
    MS[id] = o; var n = o.get().length, tot = o.items.length;
    var h = '<details class="msel" id="' + id + '"' + (st.ui.open[id] ? ' open' : '') + '><summary><span class="ms-sum">' + esc(o.summary ? o.summary() : (n + ' de ' + tot + ' seleccionados')) + '</span></summary><div class="ms-pop">';
    if (o.items.length > 8) h += '<input type="text" class="ms-q" placeholder="Buscar…" value="' + esc(st.ui.q[id] || '') + '" aria-label="Buscar">';
    var cur0 = o.get(), on0 = function (a) { return msOn(o, a, cur0) ? ' class="on"' : ''; };
    h += '<div class="ms-act"><button type="button" data-ms="all"' + on0('all') + '>Todos</button><button type="button" data-ms="none"' + on0('none') + '>Ninguno</button>' + (o.presets || []).map(function (q, i) { return '<button type="button" data-ms="p' + i + '"' + on0('p' + i) + ' title="' + esc(q[1].length + ' elementos') + '">' + esc(q[0]) + '</button>'; }).join('') + '</div>';
    h += '<div class="ms-list">' + o.items.map(function (c) { var dis = o.ban && o.ban(c.k); return '<label' + (dis ? ' class="dis" title="' + esc(dis) + '"' : '') + ' data-t="' + esc((c.l + ' ' + c.k).toLowerCase()) + '"><input type="checkbox" data-msk="' + esc(c.k) + '"' + (o.get().indexOf(c.k) >= 0 ? ' checked' : '') + (dis ? ' disabled' : '') + '><span>' + esc(c.l) + (c.sub ? '<small>' + esc(c.sub) + '</small>' : '') + (dis ? '<small class="why-dis">' + esc(dis) + '</small>' : '') + '</span></label>'; }).join('') + '</div></div></details>';
    return h;
  }
  function mselSync(id) {
    var o = MS[id], el = $(id); if (!o || !el) return; var cur = o.get();
    [].forEach.call(el.querySelectorAll('input[data-msk]'), function (i) { i.checked = cur.indexOf(i.getAttribute('data-msk')) >= 0; });
    [].forEach.call(el.querySelectorAll('.ms-act button[data-ms]'), function (b) { b.classList.toggle('on', msOn(o, b.getAttribute('data-ms'), cur)); });
    el.querySelector('.ms-sum').textContent = o.summary ? o.summary() : (cur.length + ' de ' + o.items.length + ' seleccionados');
  }
  function mselFilter(el, q) { q = q.toLowerCase().trim(); [].forEach.call(el.querySelectorAll('.ms-list label'), function (l) { l.style.display = !q || l.getAttribute('data-t').indexOf(q) >= 0 ? '' : 'none'; }); }
  document.addEventListener('change', function (e) {
    var cb = e.target.closest && e.target.closest('input[data-msk]'); if (!cb) return;
    var d = cb.closest('details.msel'), o = MS[d.id]; if (!o) return;
    var keys = [].map.call(d.querySelectorAll('input[data-msk]:checked'), function (i) { return i.getAttribute('data-msk'); });
    o.set(keys); mselSync(d.id);
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-ms]'), d;
    if (b && (d = b.closest('details.msel'))) {
      var o = MS[d.id], a = b.getAttribute('data-ms'), keys;
      keys = msKeys(o, a);
      o.set(keys); mselSync(d.id); return;
    }
    [].forEach.call(document.querySelectorAll('details.msel[open]'), function (x) { if (!x.contains(e.target)) { x.open = false; st.ui.open[x.id] = false; } });
  });
  document.addEventListener('input', function (e) { var q = e.target.closest && e.target.closest('input.ms-q'); if (q) { var d = q.closest('details.msel'); st.ui.q[d.id] = q.value; mselFilter(d, q.value); } });
  document.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('msel')) { st.ui.open[e.target.id] = e.target.open; if (e.target.open) { var q = e.target.querySelector('.ms-q'); if (q) mselFilter(e.target, q.value); } } }, true);

  function setCountries(codes) {
    var all = ctyAll(); codes = all.filter(function (c) { return codes.indexOf(c) >= 0; });
    if (!codes.length) codes = [st.ctys[0] || all[0]]; // siempre hay al menos un país
    var same = codes.length === st.ctys.length && codes.every(function (c) { return st.ctys.indexOf(c) >= 0; }); if (same) { mselSync('ctysel'); return; }
    st.ctys = codes; var keep = st.sel; applyCountry();
    if (st.mode === 'cty') { if (st.ctys.indexOf(st.sel.ref) < 0) st.sel.ref = ctyOne() || (st.ctys.indexOf('ES') >= 0 ? 'ES' : st.ctys[0]); }
    else if (st.mode !== 'clu' && st.mode !== 'reg' && !selValid(keep)) setDefaults();
    mselSync('ctysel'); renderAll();
  }
  function renderCtySelect() {
    var cc = st.full && st.full.byK.cntry, box = $('ctybox');
    if (!cc) { box.style.display = 'none'; st.ctys = []; return; }
    box.style.display = '';
    var cs = ctyAll(), cnt = {}; cc.v.forEach(function (x) { if (x !== null) cnt[x] = (cnt[x] || 0) + 1; });
    st.ctys = st.ctys.filter(function (c) { return cs.indexOf(c) >= 0; }); if (!st.ctys.length) st.ctys = [cs.indexOf('ES') >= 0 ? 'ES' : cs[0]];
    $('ctyhost').innerHTML = mselHTML('ctysel', { items: cs.map(function (c) { return { k: c, l: CNAME(c) + ' · ' + c, sub: 'n = ' + f(cnt[c], 0) }; }), get: function () { return st.ctys; }, set: setCountries, summary: function () { return ctyLabel(); }, presets: GROUPS });
  }
  function applyCountry() {
    cache = new WeakMap(); st.ds = countryView(st.full, st.ctys);
    var ds = st.ds, nn = ds.cols.filter(function (c) { return !c.hidden; });
    $('dsinfo').innerHTML = (st.full.byK.cntry ? '<b>' + esc(ctyLabel()) + '</b> · ' : '') + '<b>' + f(ds.n, 0) + '</b> filas · <b>' + nn.length + '</b> variables (' + nn.filter(function (c) { return c.type === 'num'; }).length + ' numéricas, ' + nn.filter(function (c) { return c.type === 'cat'; }).length + ' categóricas)' + (st.full.byK.anweight ? ' · con pesos y diseño (<code>anweight</code>, <code>psu</code>, <code>stratum</code>)' : '');
    renderPreview();
  }
  function useDataset(ds, meta, text, fname_, href) {
    cache = new WeakMap(); st.full = ds; st.meta = meta; ds.text = text; st.ctyIdx = null;
    if (st.mode === 'cty' && !hasDesign()) st.mode = 'auto';
    renderCtySelect(); cache = new WeakMap();
    var sel = $('ds'); if (meta.id === 'up') { var o = sel.querySelector('option[value="up"]'); o.hidden = false; o.textContent = 'Archivo propio · ' + meta.name; sel.value = 'up'; } else sel.value = String(DATASETS.indexOf(meta));
    if (st.blobUrl) { URL.revokeObjectURL(st.blobUrl); st.blobUrl = null; }
    var dl = $('dl'); if (href) dl.setAttribute('href', href); else { st.blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); dl.setAttribute('href', st.blobUrl); }
    dl.setAttribute('download', fname_ || 'datos.csv');
    $('src').innerHTML = meta.src;
    renderVariableTypes();
    // La carga de datos no cambia de módulo: el modo inicial es Asistente.
    applyCountry(); st.saved = {}; setDefaults(); renderAll();
    EXT.onData.forEach(function (fn) { fn(); });
  }
  function renderVariableTypes(){var host=$('variable-types'), imported=st.meta.id==='up';host.hidden=!imported;if(!imported){$('variable-type-list').innerHTML='';return;}if(st.full.cols.some(c=>c.measure==='unknown'))host.open=true;
    var labels={unknown:'Sin declarar · excluida de análisis',quantitative:'Cuantitativa (distancias con sentido)',ordinal:'Ordinal (códigos numéricos ordenados)',nominal:'Categórica nominal',id:'Identificador · excluir'};
    $('variable-type-list').innerHTML=st.full.cols.map(function(c){if(c.locked)return '<div class="variable-type"><span>'+esc(c.l)+'</span><span class="hint">'+(c.measure==='id'?'Identificador · excluido':c.measure==='design'?'Variable técnica · excluida':'Categoría documentada')+'</span></div>';
      var choices=c.numericCandidate?['unknown','quantitative','ordinal','nominal','id']:['nominal','id'];return '<label class="variable-type"><span>'+esc(c.l)+'</span><select data-measure="'+esc(c.k)+'">'+choices.map(function(t){return '<option value="'+t+'"'+(t===c.measure?' selected':'')+'>'+labels[t]+'</option>';}).join('')+'</select></label>';}).join('');
  }
  function renderPreview() {
    var ds = st.ds, cols = ds.cols, k = Math.min(ds.n, 25), h = '<table><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c.k) + '</th>'; }).join('') + '</tr></thead><tbody>';
    for (var i = 0; i < k; i++) h += '<tr>' + cols.map(function (c) { var v = c.v[i]; return '<td>' + (v === null ? '<span style="opacity:.4">NA</span>' : esc(typeof v === 'number' ? f(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 2) : v)) + '</td>'; }).join('') + '</tr>';
    $('preview').innerHTML = h + '</tbody></table>';
  }

  // ------------------------------------------------------------------ selección por defecto
  function pick(list, k) { for (var i = 0; i < list.length; i++) if (list[i].k === k) return k; return list.length ? list[0].k : null; }
  // ¿siguen existiendo (y variando) en el país elegido las variables y niveles de una selección guardada?
  function selValid(sel) {
    var ok = ['x', 'y', 'v', 'a', 'b', 'z'].every(function (k) { return !sel[k] || (st.ds.byK[sel[k]] && st.ds.byK[sel[k]].nuniq >= 2); });
    if (ok && key() === 't') { var tl = factorOf(st.ds.byK[sel.x]).levels; ok = tl.indexOf(sel.l1) >= 0 && tl.indexOf(sel.l2) >= 0; }
    if (ok && key() === 'bin') ok = factorOf(st.ds.byK[sel.v]).levels.indexOf(sel.lv) >= 0;
    return ok;
  }
  function setDefaults() {
    if (EXT.defaults[key()]) { st.sel = EXT.defaults[key()](); return; }
    if (key() === 'cty') { var c0 = st.meta.cty || {}, Y = ctyYCols(); st.sel = { y: pick(Y, c0.y), lv: c0.lv || '', gx: '', ga: '', gb: '', ref: ctyOne() || (st.ctys.indexOf('ES') >= 0 ? 'ES' : (st.ctys[0] || 'ES')) }; return; }
    var d = (st.meta.def || {})[key()] || {}, s = {};
    var F = facCols(), N = numCols(), A = anyCols(), C = catOnly();
    function other(list, not) { for (var i = 0; i < list.length; i++) if (list[i].k !== not) return list[i].k; return list.length ? list[0].k : null; }
    if (key() === 'auto') { s.x = pick(A, d.x); s.y = d.y && st.ds.byK[d.y] ? d.y : other(A, s.x); s.mode = 'num'; }
    else if (key() === 'chi') { s.x = pick(C.length ? C : A, d.x); s.y = d.y && st.ds.byK[d.y] && !(st.ds.hasObs && st.ds.byK[d.y].obs) ? d.y : other(profList(A), s.x); s.gof = false; s.yates = true; }
    else if (key() === 'bin') { s.v = pick(C.length ? C : F, d.v); var fa = factorOf(st.ds.byK[s.v]); s.lv = d.lv && fa.levels.indexOf(d.lv) >= 0 ? d.lv : fa.levels[0]; s.p0 = d.p0 !== undefined ? d.p0 : 0.5; s.alt = 'two.sided'; }
    else if (key() === 't') { s.y = pick(profList(N), d.y); s.x = pick(F, d.x); var fl = factorOf(st.ds.byK[s.x]).levels; s.l1 = fl[0]; s.l2 = fl[1]; s.welch = true; }
    else if (key() === 'anova') { s.y = pick(profList(N), d.y); s.x = pick(F, d.x); }
    else if (key() === 'two') { s.y = pick(profList(N), d.y); s.a = pick(F, d.a); s.b = d.b && st.ds.byK[d.b] ? d.b : other(F, s.a); s.inter = true; }
    else { s.x = pick(N, d.x); s.y = d.y && st.ds.byK[d.y] && !(st.ds.hasObs && st.ds.byK[d.y].obs) ? d.y : other(profList(N), s.x); }
    s.z = key() === 'anova' && d.z && st.ds.byK[d.z] && d.z !== s.x && d.z !== s.y ? d.z : ''; s.zi = true; s.zm = 'cat';
    st.sel = s;
  }

  // ------------------------------------------------------------------ reglas de compatibilidad entre roles
  // Una variable no puede ocupar dos roles a la vez (observable, profunda, control o interacción) ni acompañarse de otra que
  // contenga la misma información: edad y tramos de edad, un índice de Schwartz y los ítems que lo componen, Internet a diario y minutos.
  var PARENT = { i_fun: 'v_ape', i_adv: 'v_ape', i_nov: 'v_ape', i_cre: 'v_ape', i_env: 'v_tra', i_tra: 'v_con', i_seg: 'v_con', i_ric: 'v_pro', i_exi: 'v_pro' };
  var SAMEV = { edad: 'edad', edad_t: 'edad' }, LINKED = [['netdia', 'netustm']];
  var ROLES = { auto: ['x', 'y', 'z'], chi: ['x', 'y', 'z'], bin: [], t: ['x', 'y', 'z'], anova: ['x', 'y', 'z'], two: ['y', 'a', 'b'], cor: ['x', 'y', 'z'] };
  var RN = { x: 'X', y: 'Y', a: 'factor A', b: 'factor B', z: 'control' };
  function overlap(a, b) { // motivo por el que dos variables no pueden convivir, o ''
    if (!a || !b) return '';
    if (a === b) return 'es la misma variable';
    if (SAMEV[a] && SAMEV[a] === SAMEV[b]) return 'mide lo mismo que ' + b;
    if (PARENT[a] === b) return a + ' forma parte del índice ' + b;
    if (PARENT[b] === a) return b + ' forma parte del índice ' + a;
    if (PARENT[a] && PARENT[a] === PARENT[b] && false) return '';
    for (var i = 0; i < LINKED.length; i++) if ((LINKED[i][0] === a && LINKED[i][1] === b) || (LINKED[i][1] === a && LINKED[i][0] === b)) return a + ' y ' + b + ' están definidas una sobre otra';
    return '';
  }
  function banFn(s, role) { // motivo de bloqueo de una variable para un rol, dado lo ya elegido en los demás
    var used = ROLES[key()] || [];
    return function (c) {
      for (var i = 0; i < used.length; i++) { var r = used[i]; if (r === role || !s[r]) continue; if (c.k === s[r]) return 'ya es ' + RN[r]; var w = overlap(c.k, s[r]); if (w) return w + ' (' + RN[r] + ')'; }
      return '';
    };
  }
  function profList(list) { return st.ds.hasObs ? list.filter(function (c) { return !c.obs; }) : list; } // una variable observable no puede ser la profunda
  function repair(changed) { // tras un cambio, reubica las variables de otros roles que ya no son compatibles
    var s = st.sel, used = ROLES[key()] || [];
    used.forEach(function (r) {
      if (r === changed || !s[r] || !overlap(s[r], s[changed])) return;
      var L = (st.lists && st.lists[r]) || [], ban = banFn(s, r), alt = '';
      if (r !== 'z') for (var i = 0; i < L.length; i++) if (!ban(L[i])) { alt = L[i].k; break; }
      s[r] = alt;
      if (r === 'x' && key() === 't' && alt) { var fl = factorOf(st.ds.byK[alt]).levels; s.l1 = fl[0]; s.l2 = fl[1]; }
    });
  }
  function optHTML(c, val, ban) { var why = ban ? ban(c) : '', t = c.l === c.k ? c.k : c.l + ' (' + c.k + ')'; return '<option value="' + esc(c.k) + '"' + (c.k === val ? ' selected' : '') + (why && c.k !== val ? ' disabled' : '') + '>' + esc(t) + (why ? ' — ' + esc(why) : '') + '</option>'; }
  function selectHTML(id, label, num, list, val, ban) {
    if (st.lists) st.lists[id] = list;
    return '<div class="ctl"><span><em>' + num + '</em>' + esc(label) + '</span><select data-k="' + id + '">' + list.map(function (c) { return optHTML(c, val, ban); }).join('') + '</select></div>';
  }
  function levelSelect(id, label, num, levels, val) {
    return '<div class="ctl"><span><em>' + num + '</em>' + esc(label) + '</span><select data-k="' + id + '">' + levels.map(function (l) { return '<option value="' + esc(l) + '"' + (l === val ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>';
  }
  function chk(id, label, on) { return '<label class="chk"><input type="checkbox" data-k="' + id + '"' + (on ? ' checked' : '') + '><span>' + label + '</span></label>'; }

  function thirdBlock(s, num) {
    var all = anyCols(), ban = banFn(s, 'z'), zc = st.ds.byK[s.z], numZ = zc && zc.type === 'num' && zc.nuniq > 2;
    if (st.lists) st.lists.z = all;
    var label = key() === 'anova' ? 'Segunda variable Z (opcional)' : 'Variable control o interacción';
    var h = '<div class="ctl ctl4"><span><em>' + num + '</em>' + label + '</span><select data-k="z"><option value="">— ninguna —</option>' + all.map(function (c) { return optHTML(c, s.z, ban); }).join('') + '</select></div>';
    if (numZ) h += '<div class="ctl"><span>Tratar Z como</span><div class="seg" role="group" aria-label="Tipo de la variable de control"><button type="button" data-zm="num" class="' + (s.zm === 'num' ? 'on' : '') + '">Escala</button><button type="button" data-zm="cat" class="' + (s.zm === 'cat' ? 'on' : '') + '">Categorías</button></div></div>';
    if (s.z) h += chk('zi', 'Incluir la interacción X × Z', s.zi);
    if (key() === 'anova') h += '<p class="hint">Sin Z, se comparan las medias por X. Si Z se trata como categorías, se muestran los contrastes de ambos factores y el gráfico por combinación. Si Z se trata como escala, se ajusta por una covariable.</p>';
    else h += '<p class="hint">Compare descriptivamente la asociación inicial y condicionada por Z; una interacción requiere un contraste específico. El cambio de significación no acredita confusión ni mediación. Las variables ya usadas en otro rol, o redundantes con ellas, aparecen desactivadas.</p>';
    return h;
  }
  function renderControls() {
    if (EXT.controls[key()]) { $('controls').innerHTML = EXT.controls[key()](st.sel); return; }
    if (key() === 'cty') { $('controls').innerHTML = ctyControls(st.sel); return; }
    var s = st.sel, h = '', F = facCols(), N = numCols(), A = anyCols(), C = catOnly(), nz = '03';
    st.lists = {};
    if (key() === 'auto') {
      var cyA = st.ds.byK[s.y], hasObs = st.ds.hasObs, XL = hasObs ? A.filter(function (c) { return c.obs; }) : A, YL = hasObs ? A.filter(function (c) { return !c.obs; }) : A;
      var catOnlyY = cyA && !(cyA.type === 'num' && cyA.nuniq > 2);
      // A01: el estimando por defecto lo fija la escala de medida (measure), no el almacenamiento numérico: con Y ordinal se parte de la
      // distribución en categorías con nombre; «Escala · medias» solo si se elige expresamente (s.modeSet) y queda registrado como aproximación.
      if (cyA && !s.modeSet) s.mode = isOrdinalY(cyA) ? 'cat' : 'num';
      if (catOnlyY) s.mode = 'cat';
      h += selectHTML('x', 'Variable observable', '01', XL, s.x, banFn(s, 'x')); nz = '04';
      var groups = [], gh = '';
      YL.forEach(function (c) { var g = c.g || 'Variables'; if (groups.indexOf(g) < 0) groups.push(g); });
      var banY = banFn(s, 'y');
      groups.forEach(function (g) { gh += '<optgroup label="' + esc(g) + '">' + YL.filter(function (c) { return (c.g || 'Variables') === g; }).map(function (c) { var w = banY(c); return '<option value="' + esc(c.k) + '"' + (c.k === s.y ? ' selected' : '') + (w && c.k !== s.y ? ' disabled' : '') + '>' + esc(c.l) + (w ? ' — ' + esc(w) : '') + '</option>'; }).join('') + '</optgroup>'; });
      st.lists.y = YL; h += '<div class="ctl"><span><em>02</em>Variable profunda</span><select data-k="y">' + gh + '</select></div>';
      h += '<div class="ctl"><span><em>03</em>Tratar la profunda como</span><div class="seg" role="group" aria-label="Tipo de la variable profunda"><button type="button" data-mode="num" class="' + (s.mode === 'num' ? 'on' : '') + '"' + (catOnlyY ? ' disabled' : '') + '>Escala · medias</button><button type="button" data-mode="cat" class="' + (s.mode === 'cat' ? 'on' : '') + '">Categorías · %</button></div></div>';
      var pr = st.meta.presets || [];
      if (pr.length) h += '<div class="ctl"><span>Ejemplos rápidos</span><div class="chips">' + pr.map(function (q, i) { return '<button type="button" data-preset="' + i + '">' + esc(q[0]) + '</button>'; }).join('') + '</div></div>';
    } else if (key() === 'chi') {
      A = A.map(function (c) { return c.type === 'num' && c.nuniq > 2 ? { k: c.k, l: c.l + ' — numérica, se agrupa', nuniq: c.nuniq, type: c.type, obs: c.obs } : c; });
      h += selectHTML('x', s.gof ? 'Variable categórica' : 'Filas (X)', '01', C.length ? C : A, s.x, banFn(s, 'x'));
      if (!s.gof) h += selectHTML('y', 'Columnas (Y · profunda)', '02', profList(A), s.y, banFn(s, 'y'));
      nz = s.gof ? '02' : '03';
      h += chk('gof', 'Bondad de ajuste (una sola variable, proporciones iguales)', s.gof);
      if (!s.gof) h += chk('yates', 'Corrección de Yates en tablas 2 × 2 (como <code>chisq.test</code>)', s.yates);
      h += '<p class="hint">Aquí las variables numéricas deben agruparse para formar la tabla (cortes del diccionario o terciles). Para contrastar una variable categórica con una numérica sin agrupar use el <strong>Asistente</strong> (prueba t o ANOVA).</p>';
    } else if (key() === 'bin') {
      var fa = factorOf(st.ds.byK[s.v]);
      h += selectHTML('v', 'Variable', '01', C.length ? C : F, s.v) + levelSelect('lv', 'Nivel «éxito»', '02', fa.levels, s.lv);
      h += '<div class="ctl"><span><em>03</em>Proporción de referencia p₀</span><input type="number" data-k="p0" min="0.001" max="0.999" step="0.01" value="' + s.p0 + '"></div>';
      h += '<div class="ctl"><span><em>04</em>Hipótesis alternativa</span><select data-k="alt"><option value="two.sided"' + (s.alt === 'two.sided' ? ' selected' : '') + '>p ≠ p₀ (bilateral)</option><option value="greater"' + (s.alt === 'greater' ? ' selected' : '') + '>p &gt; p₀</option><option value="less"' + (s.alt === 'less' ? ' selected' : '') + '>p &lt; p₀</option></select></div>';
      h += '<p class="hint">p₀ es un supuesto del analista (p. ej. 10 % en el cap. 6), no un dato de la muestra.</p>';
    } else if (key() === 't') {
      var fx = factorOf(st.ds.byK[s.x]);
      h += selectHTML('y', 'Variable numérica (Y)', '01', profList(N), s.y, banFn(s, 'y')) + selectHTML('x', 'Grupos (X)', '02', F, s.x, banFn(s, 'x'));
      if (fx.levels.length > 2) { h += levelSelect('l1', 'Grupo 1', '03', fx.levels, s.l1) + levelSelect('l2', 'Grupo 2', '04', fx.levels, s.l2); nz = '05'; }
      h += chk('welch', 'Varianzas desiguales (Welch, valor por defecto de R)', s.welch);
    } else if (key() === 'anova') {
      h += selectHTML('y', 'Variable numérica (Y)', '01', profList(N), s.y, banFn(s, 'y')) + selectHTML('x', 'Factor (X)', '02', F, s.x, banFn(s, 'x'));
      if (!factorialSettings()) h += '<p class="hint">Comparaciones por pares del primer factor con corrección de Holm.</p>';
    } else if (key() === 'two') {
      h += selectHTML('y', 'Variable numérica (Y)', '01', profList(N), s.y, banFn(s, 'y')) + selectHTML('a', 'Factor A (se evalúa primero)', '02', F, s.a, banFn(s, 'a')) + selectHTML('b', 'Factor B (se evalúa tras A)', '03', F, s.b, banFn(s, 'b'));
      h += chk('inter', 'Incluir la interacción A:B', s.inter) + '<p class="hint">En <code>anova()</code> el orden importa: cada término se evalúa después de los anteriores (sumas de cuadrados secuenciales).</p>';
    } else {
      h += selectHTML('x', 'Variable X', '01', N, s.x, banFn(s, 'x')) + selectHTML('y', 'Variable Y (profunda)', '02', profList(N), s.y, banFn(s, 'y'));
    }
    if (key() !== 'bin' && key() !== 'two') h += thirdBlock(s, nz);
    $('controls').innerHTML = h;
  }
  $('controls').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (EXT.click[key()] && EXT.click[key()](b)) return;
    if (b.hasAttribute('data-mode')) { st.sel.mode = b.getAttribute('data-mode'); st.sel.modeSet = true; renderAll(); }
    else if (b.hasAttribute('data-zm')) { st.sel.zm = b.getAttribute('data-zm'); renderAll(); }
    else if (b.hasAttribute('data-cpreset')) { var cq = st.meta.ctyPresets[+b.getAttribute('data-cpreset')]; if (st.full.byK[cq[1]]) { st.sel.y = cq[1]; st.sel.lv = cq[2] || ''; st.sel.gx = cq[3] || ''; st.sel.ga = cq[4] || ''; st.sel.gb = cq[5] || ''; renderAll(); } }
    else if (b.hasAttribute('data-preset')) { var q = st.meta.presets[+b.getAttribute('data-preset')]; if (st.ds.byK[q[1]] && st.ds.byK[q[2]]) { st.sel.x = q[1]; st.sel.y = q[2]; st.sel.mode = q[3]; st.sel.modeSet = q[3] === 'cat'; renderAll(); } }
  });
  $('controls').addEventListener('change', function (e) {
    var el = e.target, k = el.getAttribute('data-k'); if (!k) return;
    var v = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? parseFloat(el.value) : el.value), s = st.sel;
    if (EXT.change[key()]) { EXT.change[key()](k, v, s); renderAll(); return; }
    s[k] = v;
    if (key() === 'cty') { if (k === 'y') s.lv = ''; if (k === 'gx') { s.ga = ''; s.gb = ''; } if (k === 'ga' && s.gb === v) s.gb = ''; if (k === 'gb' && s.ga === v) s.ga = ''; renderAll(); return; }
    if (k === 'z') { var zz = st.ds.byK[v]; s.zm = zz ? zDefaultMode(zz) : 'cat'; if (v) s.zopen = true; }
    if (k === 'v') { var fa = factorOf(st.ds.byK[v]); s.lv = fa.levels[0]; }
    if (k === 'x' && key() === 't') { var fl = factorOf(st.ds.byK[v]).levels; s.l1 = fl[0]; s.l2 = fl[1]; }
    if (key() === 'two' && (k === 'a' || k === 'b') && s.a === s.b) { var F = facCols(); for (var i = 0; i < F.length; i++) if (F[i].k !== s[k]) { s[k === 'a' ? 'b' : 'a'] = F[i].k; break; } }
    if (v && ROLES[key()] && ROLES[key()].indexOf(k) >= 0) repair(k);
    renderAll();
  });

  // ------------------------------------------------------------------ gráficos SVG
  function txt(x, y, s, o) {
    o = o || {};
    return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + ' font-size="' + (o.s || 11) + '" font-weight="' + (o.w || 600) + '" fill="' + (o.c || DARK) + '"' + (o.op ? ' fill-opacity="' + o.op + '"' : '') + ' font-family="Inter, Arial, sans-serif">' + esc(s) + '</text>';
  }
  function ticks(lo, hi, n) { var span = hi - lo || 1, stp = Math.pow(10, Math.floor(Math.log10(span / n))), e = span / n / stp; stp *= e >= 5 ? 5 : e >= 2 ? 2 : 1; var out = []; if (!(stp > 0) || !isFinite(stp)) return out;
    var start = Math.ceil(lo / stp);
    for (var j=0; j<4*n+4; j++) {
      var v=(start+j)*stp;
      if (v>hi+stp*1e-8) break;
      out.push(stp<1e-7 ? +v.toPrecision(12) : +v.toFixed(8));
    } return out; }
  function tf(v, span) { return f(v, span >= 20 ? 0 : span >= 2 ? 1 : 2); }

  function chartMeans(labels, groups, gm, note) {
    var L = 150, R = 74, T = 30, B = 40, pw = W - L - R, rowH = 44, hh = T + rowH * labels.length + B, lo = Infinity, hi = -Infinity; curH = hh; curK = 'means';
    groups.forEach(function (g) { [g.m, g.ci[0], g.ci[1]].forEach(function (v) { if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    var pad = (hi - lo) * 0.12 || 0.5; lo -= pad; hi += pad;
    var X0 = function (v) { return L + (v - lo) / (hi - lo) * pw; }, s = '', yEnd = T + rowH * labels.length, tk = ticks(lo, hi, 5);
    tk.forEach(function (v) { var x = X0(v); s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + yEnd + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(x, yEnd + 15, tf(v, hi - lo), { a: 'middle', s: 10, op: .6 }); });
    if (isFinite(gm)) { var xg = X0(gm); s += '<line x1="' + xg.toFixed(1) + '" y1="' + (T - 6) + '" x2="' + xg.toFixed(1) + '" y2="' + yEnd + '" stroke="' + DARK + '" stroke-dasharray="4 4" stroke-opacity=".55"/>' + txt(xg, T - 10, 'media global ' + f(gm, 2), { a: 'middle', s: 9.5, op: .7, w: 700 }); }
    var best = 0, worst = 0; groups.forEach(function (g, i) { if (g.m > groups[best].m) best = i; if (g.m < groups[worst].m) worst = i; });
    groups.forEach(function (g, i) {
      var y = T + rowH * (i + .5), c = i === best ? RED : (i === worst ? SLATE : DARK);
      if (i % 2 === 0) s += '<rect x="0" y="' + (y - rowH / 2).toFixed(1) + '" width="' + W + '" height="' + rowH.toFixed(1) + '" fill="#F5F0E8" fill-opacity=".55"/>';
      s += txt(L - 12, y - 1, labels[i].length > 22 ? labels[i].slice(0, 21) + '…' : labels[i], { a: 'end', s: 12, w: 700 }) + txt(L - 12, y + 12, 'n = ' + f(g.n, 0), { a: 'end', s: 9.5, op: .55 });
      if (isFinite(g.ci[0]) && isFinite(g.ci[1])) s += '<line x1="' + X0(g.ci[0]).toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + X0(g.ci[1]).toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + c + '" stroke-width="3" stroke-linecap="round" stroke-opacity=".55"/>';
      s += '<circle cx="' + X0(g.m).toFixed(1) + '" cy="' + y.toFixed(1) + '" r="7" fill="' + c + '"/>' + txt(W - R + 10, y + 4, f(g.m, Math.abs(g.m) >= 100 ? 0 : 2), { s: 13, w: 800, c: c });
    });
    return s + txt(L, hh - 8, note || 'Media e IC 95 %', { s: 9.5, op: .6, w: 700 });
  }
  // opt (opcional): ns = n sin ponderar por fila y total (si tab no son recuentos), note = pie del gráfico.
  // Umbrales de la V de Cramér según Cohen (1988): w = 0,1 / 0,3 / 0,5 dividido por √(mín(filas, columnas) − 1).
  // En 2 × 2 coinciden con los de w; en tablas mayores bajan (3 × 3: 0,07 / 0,21 / 0,35).
  function vCuts(nr, nc) { var k = Math.sqrt(Math.max(1, Math.min(nr, nc) - 1)); return [.1 / k, .3 / k, .5 / k]; }
  function chartStack(rowsL, tab, colsL, res, opt) {
    opt = opt || {};
    var L = 150, R = 14, T = 44, B = 28, pw = W - L - R, n = rowsL.length + 1, rowH = 42, hh = T + rowH * n + B - 8; curH = hh; curK = 'stack'; var cols = colsL.length === 2 ? [SLATE, RED] : [SLATE, GOLD, RED, DARK, '#7A8B99'];
    var s = '', lx = L;
    colsL.forEach(function (c, j) { if (lx > W - 60) return; s += '<rect x="' + lx + '" y="8" width="11" height="11" fill="' + cols[j % cols.length] + '" fill-opacity=".85"/>' + txt(lx + 15, 17.5, c.length > 24 ? c.slice(0, 23) + '…' : c, { s: 10, w: 700 }); lx += 30 + Math.min(c.length, 24) * 5.6; });
    var tot = colsL.map(function (_, j) { var a = 0; tab.forEach(function (r) { a += r[j]; }); return a; }), all = tab.concat([tot]), labs = rowsL.concat(['Total']);
    all.forEach(function (r, i) {
      var y = T + rowH * i, sm = S.sum(r), x = L, h = rowH * .62;
      if (i === all.length - 1) s += '<line x1="' + L + '" y1="' + (y - 4) + '" x2="' + (W - R) + '" y2="' + (y - 4) + '" stroke="' + DARK + '" stroke-width="1.5"/>';
      s += txt(L - 12, y + h / 2 - 1, labs[i].length > 22 ? labs[i].slice(0, 21) + '…' : labs[i], { a: 'end', s: 12, w: 700 }) + txt(L - 12, y + h / 2 + 12, 'n = ' + f(opt.ns ? opt.ns[i] : sm, 0), { a: 'end', s: 9.5, op: .55 });
      r.forEach(function (v, j) {
        var w = sm ? v / sm * pw : 0, z = i < res.length ? res[i][j] : 0, c = cols[j % cols.length];
        s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w - 1).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + c + '" fill-opacity="' + (i === all.length - 1 ? .45 : .85) + '"/>';
        if (w > 34) s += txt(x + w / 2, y + h / 2 + 4, f(v / sm * 100, 0) + ' %', { a: 'middle', s: 11, w: 800, c: c === GOLD ? DARK : '#fff' });
        if (Math.abs(z) > 1.96 && w > 14) s += txt(x + w / 2, y + h + 11, z > 0 ? '▲' : '▼', { a: 'middle', s: 10, w: 800, c: z > 0 ? RED : SLATE });
        x += w;
      });
    });
    return s + txt(L, hh - 6, opt.note || '% de cada fila · ▲/▼ residuo tipificado > |1,96|: más / menos casos de los esperados', { s: 9.5, op: .6, w: 700 });
  }
  function chartBinom(n, p0, x, alt) {
    curK = 'binom';
    var L = 46, R = 16, T = 22, B = 44, pw = W - L - R, ph = H - T - B, sd = Math.sqrt(n * p0 * (1 - p0)), m = n * p0;
    var a = Math.max(0, Math.floor(Math.min(m - 4.2 * sd, x - 2 * sd - 2))), b = Math.min(n, Math.ceil(Math.max(m + 4.2 * sd, x + 2 * sd + 2)));
    var pmf = [], mx = 0, d0 = S.dbinom(x, n, p0), k;
    for (k = a; k <= b; k++) { var p = S.dbinom(k, n, p0); pmf.push(p); mx = Math.max(mx, p); }
    var bw = pw / (b - a + 1), s = '';
    var inTail = function (k2) { var d = S.dbinom(k2, n, p0); return alt === 'greater' ? k2 >= x : alt === 'less' ? k2 <= x : d <= d0 * (1 + 1e-7); };
    pmf.forEach(function (p, i) { var k2 = a + i, h = p / mx * ph; s += '<rect x="' + (L + i * bw).toFixed(1) + '" y="' + (T + ph - h).toFixed(1) + '" width="' + Math.max(.6, bw - (bw > 4 ? 1 : .2)).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + (inTail(k2) ? RED : SLATE) + '" fill-opacity="' + (inTail(k2) ? .85 : .45) + '"/>'; });
    ticks(a, b, 8).forEach(function (v) { s += txt(L + (v - a + .5) * bw, T + ph + 15, f(v, 0), { a: 'middle', s: 10, op: .6 }); });
    var xo = L + (x - a + .5) * bw; s += '<line x1="' + xo.toFixed(1) + '" y1="' + (T - 6) + '" x2="' + xo.toFixed(1) + '" y2="' + (T + ph) + '" stroke="' + DARK + '" stroke-width="2"/>' + txt(xo, T - 9, 'observado: ' + x, { a: 'middle', s: 10.5, w: 800 });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (W - R) + '" y2="' + (T + ph) + '" stroke="' + DARK + '" stroke-width="1.5"/>';
    return s + txt(L, H - 8, 'Distribución B(n = ' + n + ', p₀ = ' + f(p0, 3) + ') bajo H₀ · en rojo: resultados al menos tan extremos que el observado (p)', { s: 9.5, op: .6, w: 700 });
  }
  // Proporción ponderada con su IC 95 % de diseño frente a la referencia p₀ (pestaña Binomial con diseño muestral).
  function chartPropRef(label, est, ci, n, p0, bound) {
    var L = 150, R = 74, T = 34, B = 44, pw = W - L - R, rowH = 56, hh = T + rowH + B; curH = hh; curK = 'propRef';
    var v = [est, ci[0], ci[1], p0].filter(isFinite).map(function (q) { return q * 100; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), pad = (hi - lo) * .25 || 2;
    lo = Math.max(0, lo - pad); hi = Math.min(100, hi + pad);
    var X0 = function (q) { return L + (q * 100 - lo) / (hi - lo) * pw; }, y = T + rowH / 2, yEnd = T + rowH, s = '', c = RED;
    ticks(lo, hi, 5).forEach(function (q) { var x = L + (q - lo) / (hi - lo) * pw; s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + yEnd + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(x, yEnd + 15, tf(q, hi - lo) + ' %', { a: 'middle', s: 10, op: .6 }); });
    var xr = X0(p0); s += '<line x1="' + xr.toFixed(1) + '" y1="' + (T - 8) + '" x2="' + xr.toFixed(1) + '" y2="' + yEnd + '" stroke="' + DARK + '" stroke-dasharray="4 4" stroke-opacity=".7"/>' + txt(xr, T - 12, 'referencia p₀ = ' + f(p0 * 100, 1) + ' %', { a: 'middle', s: 9.5, op: .8, w: 700 });
    s += '<rect x="0" y="' + T + '" width="' + W + '" height="' + rowH + '" fill="#F5F0E8" fill-opacity=".55"/>' + txt(L - 12, y - 1, label.length > 22 ? label.slice(0, 21) + '…' : label, { a: 'end', s: 12, w: 700 }) + txt(L - 12, y + 12, 'n = ' + f(n, 0), { a: 'end', s: 9.5, op: .55 });
    if (bound && isFinite(bound.value)) { // A02: alternativa unilateral → semirrecta desde el límite unilateral del 95 %, no el IC bilateral
      var xb = X0(bound.value), xe = bound.side === 'lower' ? L + pw : L;
      s += '<line x1="' + xb.toFixed(1) + '" y1="' + y + '" x2="' + xe.toFixed(1) + '" y2="' + y + '" stroke="' + c + '" stroke-width="3" stroke-linecap="round" stroke-opacity=".55"/><line x1="' + xb.toFixed(1) + '" y1="' + (y - 8) + '" x2="' + xb.toFixed(1) + '" y2="' + (y + 8) + '" stroke="' + c + '" stroke-width="3"/>';
    } else if (isFinite(ci[0]) && isFinite(ci[1])) s += '<line x1="' + X0(ci[0]).toFixed(1) + '" y1="' + y + '" x2="' + X0(ci[1]).toFixed(1) + '" y2="' + y + '" stroke="' + c + '" stroke-width="3" stroke-linecap="round" stroke-opacity=".55"/>';
    s += '<circle cx="' + X0(est).toFixed(1) + '" cy="' + y + '" r="7" fill="' + c + '"/>' + txt(W - R + 10, y + 4, f(est * 100, 1) + ' %', { s: 13, w: 800, c: c });
    return s + txt(L, hh - 8, 'Proporción ponderada (anweight) y ' + (bound ? 'límite ' + (bound.side === 'lower' ? 'inferior' : 'superior') + ' unilateral 95 %' : 'IC 95 %') + ' de diseño (logit) · discontinua: referencia p₀', { s: 9.5, op: .6, w: 700 });
  }
  function chartScatter(xs, ys, cr, xl, yl, note) {
    curK = 'scatter';
    var L = 58, R = 16, T = 16, B = 42, pw = W - L - R, ph = H - T - B;
    var xlo = Math.min.apply(null, xs), xhi = Math.max.apply(null, xs), ylo = Math.min.apply(null, ys), yhi = Math.max.apply(null, ys);
    var py = (yhi - ylo) * .04 || 1, px = (xhi - xlo) * .02 || 1; ylo -= py; yhi += py; xlo -= px; xhi += px;
    var X0 = function (v) { return L + (v - xlo) / (xhi - xlo) * pw; }, Y0 = function (v) { return T + ph - (v - ylo) / (yhi - ylo) * ph; }, s = '';
    ticks(ylo, yhi, 5).forEach(function (v) { var y = Y0(v); s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(L - 6, y + 3.5, tf(v, yhi - ylo), { a: 'end', s: 10, op: .6 }); });
    ticks(xlo, xhi, 7).forEach(function (v) { s += txt(X0(v), T + ph + 15, tf(v, xhi - xlo), { a: 'middle', s: 10, op: .6 }); });
    var step = Math.max(1, Math.floor(xs.length / 900)); for (var i = 0; i < xs.length; i += step) s += '<circle cx="' + X0(xs[i]).toFixed(1) + '" cy="' + Y0(ys[i]).toFixed(1) + '" r="2.6" fill="' + RED + '" fill-opacity=".28"/>';
    s += '<line x1="' + X0(xlo).toFixed(1) + '" y1="' + Y0(cr.a + cr.b * xlo).toFixed(1) + '" x2="' + X0(xhi).toFixed(1) + '" y2="' + Y0(cr.a + cr.b * xhi).toFixed(1) + '" stroke="' + DARK + '" stroke-width="2" stroke-dasharray="6 4"/>';
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (W - R) + '" y2="' + (T + ph) + '" stroke="' + DARK + '" stroke-width="1.5"/>';
    return s + txt(L, H - 8, 'X: ' + xl + ' · Y: ' + yl + ' · línea: ' + (note || 'recta de regresión por mínimos cuadrados'), { s: 9.5, op: .6, w: 700 });
  }
  // líneas por niveles de un moderador (gráfico clásico de interacción): puntos con IC 95 %, ligeramente desplazados
  function chartLines(xL, series, o) {
    o = o || {}; curH = H; curK = 'lines';
    var L = 58, R = 138, T = 22, B = 50, pw = W - L - R, ph = H - T - B, lo = Infinity, hi = -Infinity, pct = !!o.pct;
    series.forEach(function (sr) { sr.pts.forEach(function (c) { if (c && c.n) { lo = Math.min(lo, isFinite(c.lo) ? c.lo : c.m, c.m); hi = Math.max(hi, isFinite(c.hi) ? c.hi : c.m, c.m); } }); });
    var pad = (hi - lo) * .12 || 1; lo -= pad; hi += pad; if (pct) { lo = Math.max(0, lo); hi = Math.min(1, hi); }
    var step = xL.length === 1 ? 0 : pw / (xL.length - 1), dodge = Math.min(11, step / (series.length + 1) || 0);
    var X0 = function (i, j) { return L + (xL.length === 1 ? pw / 2 : (i / (xL.length - 1)) * pw * .86 + pw * .07) + (j - (series.length - 1) / 2) * dodge; };
    var Y0 = function (v) { return T + ph - (v - lo) / (hi - lo) * ph; }, s = '', fy = function (v) { return pct ? f(v * 100, 0) + ' %' : tf(v, hi - lo); };
    ticks(lo, hi, 5).forEach(function (v) { var y = Y0(v); s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(L - 6, y + 3.5, fy(v), { a: 'end', s: 10, op: .6 }); });
    xL.forEach(function (l, i) { s += txt(X0(i, (series.length - 1) / 2), T + ph + 16, l.length > 14 ? l.slice(0, 13) + '…' : l, { a: 'middle', s: 10.5, w: 700 }); });
    series.forEach(function (sr, j) {
      var c = sr.color, pts = [];
      sr.pts.forEach(function (cell, i) { if (cell && cell.n) pts.push({ x: X0(i, j), y: Y0(cell.m), lo: cell.lo, hi: cell.hi }); });
      s += '<polyline fill="none" stroke="' + c + '" stroke-width="' + (sr.dash ? 1.8 : 2.4) + '"' + (sr.dash ? ' stroke-dasharray="5 4" stroke-opacity=".7"' : '') + ' points="' + pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>';
      if (!sr.dash) pts.forEach(function (p) {
        if (isFinite(p.lo) && isFinite(p.hi)) s += '<line x1="' + p.x.toFixed(1) + '" y1="' + Y0(p.lo).toFixed(1) + '" x2="' + p.x.toFixed(1) + '" y2="' + Y0(p.hi).toFixed(1) + '" stroke="' + c + '" stroke-width="1.6" stroke-opacity=".5"/><line x1="' + (p.x - 3).toFixed(1) + '" y1="' + Y0(p.lo).toFixed(1) + '" x2="' + (p.x + 3).toFixed(1) + '" y2="' + Y0(p.lo).toFixed(1) + '" stroke="' + c + '" stroke-opacity=".5"/><line x1="' + (p.x - 3).toFixed(1) + '" y1="' + Y0(p.hi).toFixed(1) + '" x2="' + (p.x + 3).toFixed(1) + '" y2="' + Y0(p.hi).toFixed(1) + '" stroke="' + c + '" stroke-opacity=".5"/>';
        s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.5" fill="' + c + '" stroke="#fff" stroke-width="1"/>';
      });
      var ly = T + 8 + j * 19;
      s += '<line x1="' + (W - R + 14) + '" y1="' + (ly + 5) + '" x2="' + (W - R + 28) + '" y2="' + (ly + 5) + '" stroke="' + c + '" stroke-width="' + (sr.dash ? 1.8 : 3) + '"' + (sr.dash ? ' stroke-dasharray="4 3"' : '') + '/>' + txt(W - R + 33, ly + 9, sr.label.length > 14 ? sr.label.slice(0, 13) + '…' : sr.label, { s: 10.5, w: 700 });
    });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (W - R) + '" y2="' + (T + ph) + '" stroke="' + DARK + '" stroke-width="1.5"/>';
    return s + txt(L, H - 8, o.note || 'Líneas no paralelas sugieren interacción · barras: IC 95 %', { s: 9.5, op: .6, w: 700 });
  }
  // rectas por grupo (o pendientes simples) sobre la nube de puntos
  function chartSlopes(groups, xl, yl, note) {
    curH = H; curK = 'slopes';
    var L = 58, R = 138, T = 16, B = 44, pw = W - L - R, ph = H - T - B, xlo = Infinity, xhi = -Infinity, ylo = Infinity, yhi = -Infinity;
    groups.forEach(function (g) { g.xs.forEach(function (v, i) { xlo = Math.min(xlo, v); xhi = Math.max(xhi, v); ylo = Math.min(ylo, g.ys[i]); yhi = Math.max(yhi, g.ys[i]); }); });
    var py = (yhi - ylo) * .04 || 1, px = (xhi - xlo) * .02 || 1; ylo -= py; yhi += py; xlo -= px; xhi += px;
    var X0 = function (v) { return L + (v - xlo) / (xhi - xlo) * pw; }, Y0 = function (v) { return T + ph - (v - ylo) / (yhi - ylo) * ph; }, s = '';
    ticks(ylo, yhi, 5).forEach(function (v) { var y = Y0(v); s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(L - 6, y + 3.5, tf(v, yhi - ylo), { a: 'end', s: 10, op: .6 }); });
    ticks(xlo, xhi, 7).forEach(function (v) { s += txt(X0(v), T + ph + 15, tf(v, xhi - xlo), { a: 'middle', s: 10, op: .6 }); });
    groups.forEach(function (g) { if (!g.xs.length) return; var stp = Math.max(1, Math.floor(g.xs.length / 500)); for (var i = 0; i < g.xs.length; i += stp) s += '<circle cx="' + X0(g.xs[i]).toFixed(1) + '" cy="' + Y0(g.ys[i]).toFixed(1) + '" r="2.4" fill="' + g.color + '" fill-opacity="' + (g.faint ? .12 : .24) + '"/>'; });
    groups.forEach(function (g, j) {
      s += '<line x1="' + X0(g.x0).toFixed(1) + '" y1="' + Y0(g.a + g.b * g.x0).toFixed(1) + '" x2="' + X0(g.x1).toFixed(1) + '" y2="' + Y0(g.a + g.b * g.x1).toFixed(1) + '" stroke="' + g.color + '" stroke-width="2.6" stroke-linecap="round"/>';
      var ly = T + 8 + j * 19; s += '<line x1="' + (W - R + 14) + '" y1="' + (ly + 5) + '" x2="' + (W - R + 28) + '" y2="' + (ly + 5) + '" stroke="' + g.color + '" stroke-width="3"/>' + txt(W - R + 33, ly + 9, g.label.length > 15 ? g.label.slice(0, 14) + '…' : g.label, { s: 10.5, w: 700 });
    });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (W - R) + '" y2="' + (T + ph) + '" stroke="' + DARK + '" stroke-width="1.5"/>';
    return s + txt(L, H - 8, note || ('X: ' + xl + ' · Y: ' + yl), { s: 9.5, op: .6, w: 700 });
  }

  // ------------------------------------------------------------------ textos de lectura
  function relevance(p, eff, what, dz) {
    if (!Number.isFinite(p)) return 'No se puede evaluar la evidencia estadística con estos datos.';
    if (p >= .05) return 'No hay evidencia suficiente para actuar sobre ' + what + '. Antes de concluir que «no hay diferencia», recuerde que una muestra pequeña puede no detectarla: no significativo no equivale a igual.';
    if (eff === 'despreciable' || eff === 'pequeño') return 'La diferencia es estadísticamente detectable pero ' + (eff === 'despreciable' ? 'mínima' : 'pequeña') + ': valore si compensa el coste de actuar sobre ' + what + ' antes de tomar una decisión.';
    if (dz) return 'La diferencia es detectable con el diseño muestral del ESS y con un efecto ' + eff + '. Evalúe su relevancia práctica y recuerde que describe una asociación, no una causa.';
    return 'La diferencia es detectable bajo los supuestos del contraste y con un efecto ' + eff + '. Evalúe su relevancia y valide cualquier uso predictivo antes de decidir.';
  }
  function vd(p, yes, no) { return !isFinite(p) ? 'Contraste no estimable: no hay condiciones para calcular su incertidumbre (no equivale a «no significativo»)' : p < .05 ? yes + ' (p < 0,05)' : no; }
  // A02: la dirección de la alternativa viaja a la decisión, al texto, a las cifras y al R; un p unilateral nunca se rotula como prueba de «difiere».
  function altWord(alt) { return alt === 'greater' ? 'mayor que' : alt === 'less' ? 'menor que' : 'distinta de'; }
  function vdBin(p, alt, p0) {
    var pt = f(p0 * 100, 1) + ' %';
    return vd(p, alt === 'two.sided' ? 'Se rechaza H₀: la proporción difiere de p₀' : 'Se rechaza H₀: la proporción es ' + altWord(alt) + ' p₀ (prueba unilateral)', alt === 'two.sided' ? 'No se rechaza H₀: compatible con p₀ = ' + pt : 'No se rechaza H₀: sin evidencia de que la proporción sea ' + altWord(alt) + ' p₀ = ' + pt + ' (prueba unilateral)');
  }
  function oneBound(alt, ci) { return alt === 'greater' ? { side: 'lower', value: ci[0] } : alt === 'less' ? { side: 'upper', value: ci[1] } : null; }
  function boundTxt(alt, lo, hi, p0, name) { // frase del intervalo dual de la alternativa
    if (alt === 'greater') return 'El límite inferior unilateral del 95 % ' + name + ' es ' + f(lo * 100, 1) + ' %: ' + (lo > p0 ? 'queda por encima de' : 'no supera a') + ' p₀.';
    if (alt === 'less') return 'El límite superior unilateral del 95 % ' + name + ' es ' + f(hi * 100, 1) + ' %: ' + (hi < p0 ? 'queda por debajo de' : 'no es inferior a') + ' p₀.';
    return 'El IC 95 % ' + name + ' (' + f(lo * 100, 1) + ' %–' + f(hi * 100, 1) + ' %) ' + (p0 >= lo && p0 <= hi ? 'incluye' : 'no incluye') + ' p₀.';
  }
  function poles(yl) { var m = /([^:–\-(]+?)\s*\(\s*-?\d+\s*\)\s*[–-]\s*([^()]+?)\s*\(\s*-?\d+\s*\)\s*$/.exec(yl || ''); return m ? { lo: m[1].trim(), hi: m[2].trim() } : null; }
  function dirGrp(cy, label, high) { var pl = poles(cy.l); return ' · «' + label + '» con el mayor valor' + (pl ? ', más hacia «' + (high ? pl.hi : pl.lo) + '»' : ''); }
  function dirCor(cx, cy, r) { var pl = poles(cy.l); return ' · relación ' + (r > 0 ? 'positiva' : 'negativa') + ': a mayor «' + cx.l + '», ' + (pl ? 'más hacia «' + (r > 0 ? pl.hi : pl.lo) + '»' : (r > 0 ? 'mayor' : 'menor') + ' «' + cy.l + '»'); }
  function vdD(p, cx, cy, extra) { return vd(p, VY(cx, cy) + extra, VN(cx, cy)); }
  function VY(a, b) { return 'Se rechaza H₀: hay asociación entre «' + a.l + '» y «' + b.l + '»'; }
  function VN(a, b) { return 'No se rechaza H₀: sin evidencia de asociación entre «' + a.l + '» y «' + b.l + '»'; }
  function planning(eff, p, xl, yl, dz) { // redacción de la slide 132
    xl = xl.toLowerCase();
    if (!st.meta.ess) return ' <strong>Implicación práctica</strong>: ' + relevance(p, eff, '«' + xl + '»');
    if (dz) return p >= .05 ? ' <strong>Implicación práctica</strong>: con el diseño muestral del ESS no se detecta asociación con «' + xl + '». No demuestra ausencia de asociación; consulte magnitud e incertidumbre.' : ' <strong>Implicación práctica</strong>: asociación detectable con el diseño muestral del ESS, con un efecto ' + eff + '. Describe a la población de los países seleccionados bajo los supuestos del diseño; no es causal ni acredita utilidad predictiva. Valide cualquier segmentación antes de aplicarla.';
    if (p >= .05) return ' <strong>Implicación práctica</strong>: estos datos no aportan evidencia suficiente de asociación con «'+xl+'». No demuestra ausencia de asociación; consulte magnitud e incertidumbre.';
    return ' <strong>Implicación práctica</strong>: asociación detectable bajo el contraste clásico, con un efecto '+eff+'. Es exploratoria, sin ajuste por diseño ESS; no acredita generalización ni utilidad predictiva. Valide cualquier segmentación antes de aplicarla.';
  }

  // E02 (12-dic): recuento de pares separado en previstos, estimables y significativos. Un p no estimable (NaN) no es «no significativo»
  // y no entra en ningún recuento de significación; si ninguno es estimable, el botón lo dice y no muestra «0 de m».
  function pairsCount(ps, m, reason) {
    var est = ps.filter(function (p) { return window.Resultado.pValido(p); }), sig = est.filter(function (p) { return p < .05; }).length;
    var c = { previstos: m, estimables: est.length, significativos: est.length ? sig : null, noEstimables: m - est.length };
    c.label = !est.length ? m + (m === 1 ? ' diferencia observada' : ' diferencias observadas') + '. Ninguna comparación estimable' + (reason ? ' porque ' + reason : '') :
      est.length < m ? sig + ' de ' + est.length + ' pares estimables difieren (p<sub>Holm</sub> &lt; 0,05); ' + c.noEstimables + ' de ' + m + ' no estimables' :
      sig + ' de ' + m + ' pares difieren (p<sub>Holm</sub> &lt; 0,05)';
    c.stat = !est.length ? 'no estimables' : est.length < m ? sig + ' / ' + est.length + ' estimables' : sig + ' / ' + m;
    c.button = '<button type="button" class="bbtn" id="bbtn"><span><b>Comparaciones por pares · Holm</b>' + c.label + '</span><i aria-hidden="true">Ver tabla ▸</i></button>';
    return c;
  }
  // Lectura del contraste global condicionada a su resultado: «hay diferencias en algún sitio» solo si p < 0,05.
  function anovaEvidence(head, p, reason) {
    return window.Resultado.elige(p, head + '. Indica que hay diferencias entre las medias en algún sitio; las comparaciones por pares dicen dónde.',
      head + '. No se detectan diferencias entre las medias; no demuestra que sean iguales. Las comparaciones por pares se muestran solo como referencia.',
      'Contraste no estimable' + (reason ? ': ' + reason : '') + '. Las medias y sus diferencias se describen, pero no puede concluirse si difieren en la población.');
  }

  // ------------------------------------------------------------------ inferencia con diseño muestral en los contrastes 01–05
  // Capa sobre assets/js/disenio.js (Survey2: linealización de Taylor, política «fail»); referencia: R survey.
  function dsg(kind, ctx) {
    var B = st.ds && st.ds.byK;
    if (!st.meta.ess || !window.DesignTests || !B || !B.anweight || !B.stratum || !B.psu || !B.cntry) return null;
    try { return { ok: true, r: window.DesignTests.test(kind, Object.assign({ w: B.anweight.v, h: B.stratum.v, p: B.psu.v, c: B.cntry.v }, ctx)) }; }
    catch (e) { return { ok: false, why: e.message }; }
  }
  function lab(fa) { return fa.codes.map(function (c) { return c === null ? null : fa.levels[c]; }); }
  function dsgSetup() { return 'library(survey)\noptions(survey.lonely.psu = "fail")\ndes <- svydesign(ids = ~psu, strata = ~interaction(cntry, stratum, drop=TRUE), weights = ~anweight, nest = TRUE, data = datos)\n'; }
  function dsgNote(r, classic) {
    return '<p class="design-note">Ponderación <code>anweight</code>, estratos y conglomerados (linealización de Taylor); ' + (Number.isFinite(r.df) ? f(r.df, 0) + ' gl de diseño' : 'gl de residuo del modelo con diseño') + '. Es la inferencia que se publica: sus estadísticos y valores p son los de las secciones anteriores.</p><p class="design-ref"><b class="ref-label">Contraste clásico sin diseño (solo referencia)</b> ' + classic + '. Supone muestreo aleatorio simple sin ponderar; no sustituye al contraste con diseño.</p>';
  }
  function dsgDone(o, D, classicNote) {
    o.dsg = D.r; o.exploratory = false; o.pLabel = 'Valor p (diseño)';
    o.sensitivity=window.Resultado.sensibilidadPublicacion(D.r);
    o.designNote = dsgNote(D.r, classicNote);
    var rows = D.r.rows || D.r.cells || [], small = rows.filter(function (e) { return e.thin || (Number.isFinite(e.n) && e.n < window.Resultado.MIN_N); });
    if (small.length) o.thin = small.map(function (e) { return String(e.label !== undefined ? e.label : [e.a, e.b].filter(function (x) { return x !== undefined; }).join(' / ')) + ' (n = ' + e.n + (Number.isFinite(e.psu) ? ', PSU = ' + e.psu : '') + ')'; });
    o.noInfDomains = rows.filter(function (e) { return e.noInference; }).length;
    // La fracción de PSU contribuyentes no demuestra concentración problemática.
    o.domainAvisos = rows.filter(function(e){return Number.isFinite(e.supportDf)&&e.supportDf<=0;}).map(function(e){return '«'+e.label+'»: sin grados de libertad de soporte para la sensibilidad conservadora.';});
  }
  function dsgFinish(o, D, code, rcode) {
    if (D && D.ok) { o.code = head() + rcode + (o.rSensitivity?'\n\n# Sensibilidad conservadora (misma varianza Taylor)\nmediaess_support <- function(ok){a<-datos[which(ok),c("cntry","stratum","psu"),drop=FALSE];nrow(unique(a))-nrow(unique(a[,c("cntry","stratum"),drop=FALSE]))}\n'+o.rSensitivity:'') + '\n\n# --- Contraste clásico, sin diseño (solo orientativo) ---\n' + code.replace(head(), ''); return o; }
    if (D) o.dsgFail = D.why;
    o.code = code; return o;
  }

  function dupes(cols) { var idx = []; for (var i = 0; i < cols[0].length; i++) { var ok = true; for (var j = 0; j < cols.length; j++) if (cols[j][i] === null || cols[j][i] === undefined) { ok = false; break; } if (ok) idx.push(i); } return idx; }
  function head() {
    var path = st.meta.csv || ('data/' + st.meta.name), one = st.full && st.full.byK.cntry && !ctyIsAll();
    return rRead() + (one ? (st.ctys.length === 1 ? 'datos <- subset(datos, cntry == ' + rs(st.ctys[0]) + ')   # ' + CNAME(st.ctys[0]) + '\n' : 'datos <- subset(datos, cntry %in% ' + rv(st.ctys) + ')   # ' + ctyLabel() + '\n') : '');
  }

  function isOrdinalY(c) { return !!c && c.type === 'num' && c.measure === 'ordinal'; }
  // ------------------------------------------------------------------ cálculos por pestaña
  var calc = {};

  calc.auto = function (s) {
    if (s.x === s.y) return err('Elija dos variables distintas.');
    var cx = st.ds.byK[s.x], cy = st.ds.byK[s.y], xCat = cx.type === 'cat' || cx.nuniq === 2;
    var yNum = cy.type === 'num' && cy.nuniq > 2 && s.mode !== 'cat', o, how;
    function present(catCol, numCol) { // niveles de catCol con al menos 2 datos de numCol
      var fa = factorOf(catCol), cnt = fa.levels.map(function () { return 0; });
      fa.codes.forEach(function (c, i) { if (c !== null && numCol.v[i] !== null) cnt[c]++; });
      return fa.levels.filter(function (l, j) { return cnt[j] > 1; });
    }
    function viaGroups(numCol, catCol, why) {
      var lv = present(catCol, numCol);
      if (lv.length < 2) return err('Se necesitan al menos dos grupos con más de una observación.');
      var r = lv.length === 2 ? calc.t({ y: numCol.k, x: catCol.k, l1: lv[0], l2: lv[1], welch: true }) : calc.anova({ y: numCol.k, x: catCol.k });
      if (!r.error) r.manual = lv.length === 2 ? { tab: 't', sel: { y: numCol.k, x: catCol.k, l1: lv[0], l2: lv[1], welch: true } } : { tab: 'anova', sel: { y: numCol.k, x: catCol.k } };
      if (!r.error) r.why = why + ' → ' + (lv.length === 2 ? 'prueba t (2 grupos)' : 'ANOVA (' + lv.length + ' grupos)'); return r;
    }
    if (xCat && yNum) o = viaGroups(cy, cx, 'X categórica · Y numérica');
    else if (!xCat && yNum) { o = calc.cor({ x: s.x, y: s.y }); if (!o.error) o.manual = { tab: 'cor', sel: { x: s.x, y: s.y } }; if (!o.error) o.why = 'X numérica · Y numérica → r de Pearson'; }
    else if (xCat && !yNum) { o = calc.chi({ x: s.x, y: s.y, yates: true, gof: false }); if (!o.error) o.manual = { tab: 'chi', sel: { x: s.x, y: s.y, yates: true, gof: false } }; if (!o.error) o.why = 'X categórica · Y ' + (cy.type === 'num' ? 'agrupada en categorías' : 'categórica') + ' → χ²'; }
    else { o = viaGroups(cx, cy, 'X numérica · Y ' + (cy.type === 'num' ? 'agrupada en categorías' : 'categórica') + ' (se compara la media de X entre las categorías de Y)'); }
    if (!o.error && !yNum && cy.type === 'num') o.why += ' · cortes: ' + factorOf(cy).levels.join(' | ');
    if (!o.error && yNum && isOrdinalY(cy)) { // A01: medias de una escala ordinal elegidas expresamente → aproximación métrica registrada en lectura y ficha
      o.metricApprox = true; o.why += ' · medias sobre una escala ordinal (aproximación métrica elegida)';
      o.read = (o.read ? o.read + ' ' : '') + 'Las medias suponen distancias iguales entre las categorías de «' + cy.l + '» (escala ordinal): es una aproximación métrica elegida expresamente. La distribución por categorías es la lectura sin ese supuesto.';
    }
    if (!o.error) {
      if (xCat && !yNum) o.treeRow = factorOf(cx).levels.length === 2 ? 1 : 2;
      if (!xCat && !yNum) {
        o.tree = 'anovaX'; o.treeRow = 3;
        var effX = o.eff || 'moderado';
        o.read = 'Con la variable profunda en categorías, el contraste se invierte: se compara la media de «' + cx.l + '» en cada categoría de «' + cy.l + '».' + planning(effX, o.p, cx.l, cy.l);
      }
    }
    return o;
  };

  calc.chi = function (s) {
    var cx = st.ds.byK[s.x], fx = factorOf(cx), o = { tree: 'chi' }, code = head(), tab, rl, cl, i;
    if (s.gof) {
      var cnt = fx.levels.map(function () { return 0; }), n = 0; fx.codes.forEach(function (c) { if (c !== null) { cnt[c]++; n++; } });
      var g = S.chisqGof(cnt);
      o.test = 'χ² de bondad de ajuste'; o.why = '1 variable categórica · proporciones iguales'; o.p = g.p; o.n = n;
      o.editorialClassic={kind:'gof',x:cx.l,low:g.low,cells:cnt.length};
      o.stats = [['χ² (gl ' + g.df + ')', f(g.stat, 2)], ['celdas E < 5', g.low], ['n', f(n, 0)]];
      var T0 = fx.levels.map(function (l, j) { return [cnt[j]]; });
      o.svg = chartStack(['Observado'], [cnt], fx.levels, [g.stdres]); window.__zres = { kind: 'gof', z: g.stdres, lv: fx.levels, O: cnt, E: g.E, pr: g.probs, N: n, k: cnt.length }; o.cap = cx.l + ' · distribución observada';
      o.verdict = vd(g.p, 'Se rechaza H₀: las categorías no son equiprobables', 'No se rechaza H₀: compatible con proporciones iguales');
      o.three = [['Evidencia', 'χ² = ' + f(g.stat, 2) + ', gl = ' + g.df + ', p ' + (g.p < .001 ? '< 0,001' : '= ' + f(g.p, 3)) + '.'], ['Tamaño', 'Frecuencias observadas: ' + fx.levels.map(function (l, j) { return l + ' ' + cnt[j] + ' (' + f(cnt[j] / n * 100, 1) + ' %)'; }).join(' · ') + '.'], ['Relevancia', window.Resultado.elige(g.p, 'La distribución no es uniforme; compare con la composición esperada antes de interpretar.', 'No hay evidencia de desequilibrio; la muestra es compatible con una distribución uniforme.', 'El contraste de uniformidad no es estimable.')]];
      o.post = '<button type="button" class="lnk" id="zbtn" style="padding:0">¿Qué es un residuo tipificado? Ver explicación ▸</button>'; code += (fx.binned ? rFactor(fx) + '\n' : rFactor(fx) + '\n') + 'chisq.test(table(' + rRef(fx) + '))';
      var DG = dsg('gof', { x: lab(fx), lv: fx.levels });
      if (DG && DG.ok) {
        var rg = DG.r, big = 0; rg.props.forEach(function (q, j) { if (Math.abs(q - 1 / rg.k) > Math.abs(rg.props[big] - 1 / rg.k)) big = j; });
        o.test = 'Bondad de ajuste · F de Wald (diseño ESS)'; o.p = rg.p; o.n = rg.n; o.tree = 'chi';
        o.stats = [['F de Wald (' + rg.q + '; ' + f(rg.df, 0) + ')', f(rg.F, 2)], ['proporción esperada', f(100 / rg.k, 1) + ' %'], ['gl de diseño', f(rg.df, 0)]];
        o.verdict = vd(rg.p, 'Se rechaza H₀: las categorías no son equiprobables', 'No se rechaza H₀: compatible con proporciones iguales');
        o.three = [['Evidencia', 'F de Wald = ' + f(rg.F, 2) + ', gl = ' + rg.q + '; ' + f(rg.df, 0) + ', p ' + (rg.p < .001 ? '< 0,001' : '= ' + f(rg.p, 3)) + '. Con ' + f(rg.n, 0) + ' casos válidos, ponderados con anweight y con errores de diseño.'],
          ['Tamaño', 'Proporciones ponderadas: ' + rg.levels.map(function (l, j) { return l + ' ' + f(rg.props[j] * 100, 1) + ' %'; }).join(' · ') + '. Mayor desviación de lo esperado: «' + rg.levels[big] + '» (' + f(rg.props[big] * 100, 1) + ' % frente a ' + f(100 / rg.k, 1) + ' %).'],
          ['Relevancia', rg.p < .05 ? 'La distribución poblacional no es uniforme; compare con la composición esperada antes de interpretar.' : 'No hay evidencia de desequilibrio; es compatible con una distribución uniforme en la población.']];
        o.editorialClassic = { kind: 'gof', x: cx.l, low: 0, cells: rg.k };
        var pw0 = fx.levels.map(function (l) { var j = rg.levels.map(String).indexOf(String(l)); return j < 0 ? 0 : rg.props[j]; });
        o.svg = chartStack(['Ponderado'], [pw0], fx.levels, [], { ns: [rg.n, rg.n], note: '% ponderados (anweight) · n sin ponderar' }); o.cap = cx.l + ' · distribución ponderada';
        o.post = o.post.replace(/<button[^]*$/, '') + '<p class="hint">El gráfico muestra las proporciones ponderadas con <code>anweight</code>, las mismas que la tabla y el titular.</p>';
        dsgDone(o, DG, 'χ² = ' + f(g.stat, 2) + ', gl = ' + g.df + ', p ' + (g.p < .001 ? '< 0,001' : '= ' + f(g.p, 3)));
        o.p = rg.p;
        return dsgFinish(o, DG, code, rFactor(fx) + '\n' + dsgSetup() + 'm <- svymean(~' + fname(fx) + ', des, na.rm = TRUE)\nk <- length(coef(m)); b <- (coef(m) - 1/k)[-k]\nW <- as.numeric(t(b) %*% solve(vcov(m)[-k, -k]) %*% b)\npf(W/(k - 1), k - 1, degf(des), lower.tail = FALSE)   # F de Wald, H0: proporciones iguales');
      }
      if (DG) o.dsgFail = DG.why;
      return finish(o, code);
    }
    var cy = st.ds.byK[s.y], fy = factorOf(cy);
    var idx = dupes([fx.codes, fy.codes]); tab = fx.levels.map(function () { return fy.levels.map(function () { return 0; }); });
    idx.forEach(function (j) { tab[fx.codes[j]][fy.codes[j]]++; });
    rl = []; var tb = []; tab.forEach(function (r, j) { if (S.sum(r) > 0) { rl.push(fx.levels[j]); tb.push(r); } });
    var keepC = fy.levels.map(function (_, j) { return tb.some(function (r) { return r[j] > 0; }); }); cl = fy.levels.filter(function (_, j) { return keepC[j]; });
    tb = tb.map(function (r) { return r.filter(function (_, j) { return keepC[j]; }); });
    if (rl.length < 2 || cl.length < 2) return err('La tabla de contingencia necesita al menos dos filas y dos columnas con datos.');
    var c = S.chisqTest(tb, s.yates), eff = S.magnitude(c.V, vCuts(rl.length, cl.length));
    o.test = c.yates ? 'χ² de independencia (Yates)' : 'χ² de independencia'; o.why = 'X categórica · Y categórica'; o.p = c.p; o.n = c.N;
    o.editorialClassic={kind:'chi',x:cx.l,y:cy.l,v:c.V,low:c.low,cells:c.cells};
    // Mayor desviación observada: la celda cuyo porcentaje dentro de la fila más se aparta del porcentaje de su columna en el total (cifras reales de la tabla).
    (function () { var tot = 0, colT = cl.map(function () { return 0; }); tb.forEach(function (r) { r.forEach(function (v, j) { tot += v; colT[j] += v; }); });
      var best = null; tb.forEach(function (r, i) { var rt = S.sum(r); if (rt < 1) return; r.forEach(function (v, j) { var d = v / rt - colT[j] / tot; if (!best || Math.abs(d) > Math.abs(best.d)) best = { d: d, row: rl[i], col: cl[j], rowPct: v / rt, allPct: colT[j] / tot }; }); });
      if (best) o.editorialClassic.top = best; })();
    o.treeRow = rl.length === 2 && cl.length === 2 ? 1 : 2;
    o.stats = [['χ² (gl ' + c.df + ')', f(c.stat, 2)], ['V de Cramér', f(c.V, 3)], ['celdas E < 5', c.low + ' / ' + c.cells]];
    o.svg = chartStack(rl, tb, cl, c.stdres); o.cap = cy.l + ' según ' + cx.l.toLowerCase();
    var bi = 0, bj = 0; c.stdres.forEach(function (r, a) { r.forEach(function (z, b) { if (z > c.stdres[bi][bj]) { bi = a; bj = b; } }); });
    o.verdict = vd(c.p, VY(cx, cy), VN(cx, cy)); o.tree = 'chi';
    o.read = 'Mayor exceso sobre lo esperado: ' + rl[bi].toLowerCase() + ' en «' + cl[bj] + '» (' + f(tb[bi][bj] / c.rs[bi] * 100, 0) + ' % frente al ' + f(c.cs[bj] / c.N * 100, 0) + ' % del total; residuo ' + f(c.stdres[bi][bj], 1) + '). Efecto ' + eff + ' (V = ' + f(c.V, 2) + ').' + planning(eff, c.p, cx.l, cy.l);
    o.three = [['Evidencia', 'χ² = ' + f(c.stat, 2) + ', gl = ' + c.df + ', p ' + (c.p < .001 ? '< 0,001' : '= ' + f(c.p, 3)) + (c.low ? '. Atención: ' + c.low + ' celdas con frecuencia esperada < 5; el contraste puede no ser fiable.' : '.')],
      ['Tamaño', 'V de Cramér = ' + f(c.V, 2) + ' (efecto ' + eff + ' según los umbrales de Cohen para una tabla ' + rl.length + ' × ' + cl.length + '). Mayor exceso sobre lo esperado: «' + rl[bi] + '» en «' + cl[bj] + '» (' + f(tb[bi][bj] / c.rs[bi] * 100, 0) + ' % de la fila frente al ' + f(c.cs[bj] / c.N * 100, 0) + ' % del total).'],
      ['Relevancia', relevance(c.p, eff, 'la segmentación por «' + cx.l + '»')]];
    var cells = []; c.stdres.forEach(function (r, a) { r.forEach(function (z, b) { cells.push({ a: a, b: b, z: z }); }); });
    cells.sort(function (u, v) { return Math.abs(v.z) - Math.abs(u.z); });
    window.__zres = { kind: 'chi', rl: rl, cl: cl, tb: tb, c: c, cx: cx.l, cy: cy.l };
    o.post = '<b class="post-h">Residuos tipificados corregidos (mayores |z|)<button type="button" class="lnk" id="zbtn">¿qué es?</button></b><table class="res"><tbody>' + cells.slice(0, 6).map(function (q) { return '<tr><td>' + esc(rl[q.a]) + ' · ' + esc(cl[q.b]) + '</td><td class="r">z = ' + f(q.z, 1) + '</td><td class="' + (Math.abs(q.z) > 1.96 ? 's' : '') + '">' + (q.z > 1.96 ? '▲' : q.z < -1.96 ? '▼' : '·') + '</td></tr>'; }).join('') + '</tbody></table>';
    code += (cx.type === 'num' || cx.type === 'cat' ? rFactor(fx) + '\n' : '') + rFactor(fy) + '\ntabla <- table(' + rRef(fy) + ', ' + rRef(fx) + ')\ntabla\nchisq.test(tabla' + (c.yates ? '' : (rl.length === 2 && cl.length === 2 ? ', correct = FALSE' : '')) + ')\nchisq.test(tabla)$stdres   # residuos tipificados';
    if (rl.length === 2 && cl.length === 2) code = code.replace('chisq.test(tabla)$stdres', 'chisq.test(tabla, correct = FALSE)$stdres');
    var D = dsg('chi', { x: lab(fx), y: lab(fy) });
    if (D && D.ok) {
      var r = D.r, effD = S.magnitude(r.v, vCuts(rl.length, cl.length)), rowP = {}, colP = {}, bd = null, nl = o.post;
      r.cells.forEach(function (q) { rowP[q.x] = (rowP[q.x] || 0) + q.prop; colP[q.y] = (colP[q.y] || 0) + q.prop; });
      r.cells.forEach(function (q) { var e = rowP[q.x] * colP[q.y], u = (q.prop - e) * (q.prop - e) / e; if (q.prop > e && (!bd || u > bd.u)) bd = { q: q, u: u }; });
      var exc = bd ? '«' + bd.q.x + '» en «' + bd.q.y + '» (' + f(bd.q.rowProp * 100, 0) + ' % de la fila frente al ' + f(colP[bd.q.y] * 100, 0) + ' % del total, ponderado)' : '';
      o.test = 'χ² de independencia · F de Rao–Scott (diseño ESS)'; o.p = r.p; o.n = r.n; o.tree = 'chi';
      // El gráfico publica los mismos porcentajes ponderados que el titular y la tabla (antes mostraba los de la muestra sin ponderar).
      var cellW = function (xl, yl) { return r.cells.filter(function (q) { return String(q.x) === String(xl) && String(q.y) === String(yl); })[0]; };
      var tbW = rl.map(function (xl) { return cl.map(function (yl) { var q = cellW(xl, yl); return q ? q.prop : 0; }); }), nsW = rl.map(function (xl) { return cl.reduce(function (a, yl) { var q = cellW(xl, yl); return a + (q ? q.n : 0); }, 0); });
      if (tbW.every(function (row) { return S.sum(row) > 0; })) o.svg = chartStack(rl, tbW, cl, [], { ns: nsW.concat([S.sum(nsW)]), note: '% ponderados (anweight) de cada fila · n sin ponderar' });
      o.editorialClassic = { kind: 'chi', x: cx.l, y: cy.l, v: r.v, low: 0, cells: r.cells.length };
      o.stats = [['F Rao–Scott (' + f(r.df1, Math.abs(r.df1 - Math.round(r.df1)) < 1e-9 ? 0 : 2) + '; ' + f(r.df2, 0) + ')', f(r.F, 2)], ['V de Cramér pond.', f(r.v, 3)], ['gl de diseño', f(r.df, 0)]];
      o.raw = { F: r.F, df1: r.df1, df2: r.df2, p: r.p, v: r.v };   // cifras sin formatear (verificación con R)
      o.verdict = vd(r.p, VY(cx, cy), VN(cx, cy));
      o.read = (exc ? 'Mayor exceso sobre lo esperado: ' + exc + '. ' : '') + 'Efecto ' + effD + ' (V = ' + f(r.v, 2) + ').' + planning(effD, r.p, cx.l, cy.l, true);
      o.three = [['Evidencia', 'F de Rao–Scott = ' + f(r.F, 2) + ', gl = ' + f(r.df1, 2) + '; ' + f(r.df2, 1) + ', p ' + (r.p < .001 ? '< 0,001' : '= ' + f(r.p, 3)) + '. Con ' + f(r.n, 0) + ' casos válidos, ponderados con anweight y con errores de diseño.'],
        ['Tamaño', 'V de Cramér ponderada = ' + f(r.v, 2) + ' (efecto ' + effD + ' según los umbrales de Cohen para una tabla ' + rl.length + ' × ' + cl.length + ')' + (exc ? '. Mayor exceso sobre lo esperado: ' + exc : '') + '.'],
        ['Relevancia', relevance(r.p, effD, 'la segmentación por «' + cx.l + '»', true)]];
      o.post = '';   // Con diseño no se listan residuos de la muestra sin ponderar: la celda más desviada ya figura ponderada en el titular y la tabla.
      o.post = '<b class="post-h">Distribución de respuestas por grupo · ponderada</b><div class="datawrap"><table><thead><tr><th>Grupo X</th><th>Respuesta Y</th><th>n válido</th><th>% total</th><th>% dentro de X</th></tr></thead><tbody>'+r.cells.map(function(q){return '<tr><td>'+esc(q.x)+'</td><td>'+esc(q.y)+'</td><td>'+f(q.n,0)+'</td><td>'+f(q.prop*100,1)+'</td><td>'+f(q.rowProp*100,1)+'</td></tr>';}).join('')+'</tbody></table></div><p class="hint">Compare el % dentro de X para una misma respuesta. Los porcentajes usan los pesos ESS y los casos válidos en ambas variables; n es el recuento sin ponderar.</p>'+o.post;
      dsgDone(o, D, 'χ² = ' + f(c.stat, 2) + ', gl = ' + c.df + ', p ' + (c.p < .001 ? '< 0,001' : '= ' + f(c.p, 3)));
      o.rSensitivity='dfs<-min(degf(des),mediaess_support(!is.na('+rRef(fx)+')&!is.na('+rRef(fy)+')))\nif(dfs>0)print(c(df=dfs,p=pf(as.numeric(sc$statistic),as.numeric(sc$parameter[1]),as.numeric(sc$parameter[1])*dfs,lower.tail=FALSE))) else print("Sensibilidad no estimable")';
      return dsgFinish(o, D, code, (cx.type === 'num' || cx.type === 'cat' ? rFactor(fx) + '\n' : '') + rFactor(fy) + '\n' + dsgSetup() + 'sc <- svychisq(~' + fname(fx) + ' + ' + fname(fy) + ', des, statistic = "F")   # F de Rao–Scott de segundo orden\nsvytable(~' + fname(fx) + ' + ' + fname(fy) + ', des)         # tabla ponderada');
    }
    return dsgFinish(o, D, code);
  };

  calc.bin = function (s) {
    var cv = st.ds.byK[s.v], fv = factorOf(cv), li = fv.levels.indexOf(s.lv), x = 0, n = 0;
    if (!(s.p0 > 0 && s.p0 < 1)) return err('La proporción de referencia p₀ debe estar entre 0 y 1.');
    fv.codes.forEach(function (c) { if (c !== null) { n++; if (c === li) x++; } });
    var b = S.binomTest(x, n, s.p0, s.alt), eff = S.magnitude(b.h, [.2, .5, .8]), o = { tree: 'bin', n: n };
    o.test = 'Prueba binomial exacta'; o.why = '1 proporción · frente a un valor de referencia'; o.p = b.p;
    o.rawClassic = { x: x, n: n, est: b.est, lo: b.ci[0], hi: b.ci[1], p: b.p };   // cifras del contraste clásico sin formatear (verificación con R)
    o.editorialClassic={kind:'bin',y:cv.l,level:s.lv,reference:s.p0,alternative:s.alt,estimate:b.est,ci:b.ci,bound:oneBound(s.alt,b.ci)};
    var oneB = s.alt === 'greater' || s.alt === 'less';
    o.stats = [['éxitos / n', f(x, 0) + ' / ' + f(n, 0)], ['proporción', f(b.est * 100, 1) + ' %'], oneB ? [s.alt === 'greater' ? 'Límite inf. unilateral 95 %' : 'Límite sup. unilateral 95 %', f((s.alt === 'greater' ? b.ci[0] : b.ci[1]) * 100, 1) + ' %'] : ['IC 95 %', f(b.ci[0] * 100, 1) + '–' + f(b.ci[1] * 100, 1) + ' %']];
    o.svg = chartBinom(n, s.p0, x, s.alt); o.cap = cv.l + ' = «' + s.lv + '» frente a p₀ = ' + f(s.p0 * 100, 1) + ' %';
    var inCI = s.p0 >= b.ci[0] && s.p0 <= b.ci[1];
    o.verdict = vdBin(b.p, s.alt, s.p0);
    o.three = [['Evidencia', x + ' de ' + n + ' casos (' + f(b.est * 100, 1) + ' %); p exacto ' + (oneB ? 'unilateral ' : '') + (b.p < .001 ? '< 0,001' : '= ' + f(b.p, 3)) + '. ' + boundTxt(s.alt, b.ci[0], b.ci[1], s.p0, 'de Clopper-Pearson')],
      ['Tamaño', 'Diferencia de ' + f((b.est - s.p0) * 100, 1) + ' puntos porcentuales respecto de p₀ (h de Cohen = ' + f(b.h, 2) + ', efecto ' + eff + ').'],
      ['Relevancia', b.p >= .05 ? 'Resultado no concluyente: el intervalo es amplio. Con más casos la prueba tendría más potencia para detectar una desviación de este tamaño.' : 'La proporción real difiere de la referencia: revise si p₀ era un supuesto razonable y si la desviación tiene consecuencias comerciales.']];
    o.post = '';
    var code = head() + rFactor(fv) + '\nx <- sum(' + rRef(fv) + ' == ' + rs(s.lv) + ', na.rm = TRUE)\nn <- sum(!is.na(' + rRef(fv) + '))\nbinom.test(x, n, p = ' + s.p0 + (s.alt !== 'two.sided' ? ', alternative = ' + rs(s.alt) : '') + ')';
    var D = dsg('bin', { ind: lab(fv).map(function (l) { return l === null ? null : Number(l === s.lv); }), p0: s.p0, alt: s.alt });
    if (D && D.ok) {
      var q = D.r, effD = S.magnitude(q.h, [.2, .5, .8]), inD = s.p0 >= q.ci[0] && s.p0 <= q.ci[1];
      o.test = 'Proporción frente a p₀ · t de Wald con diseño (ESS)'; o.p = q.p; o.n = q.n;
      o.editorialClassic = { kind: 'bin', y: cv.l, level: s.lv, reference: s.p0, alternative: s.alt, estimate: q.est, ci: q.ci, bound: q.bound };
      o.stats = [['n válidos', f(q.n, 0)], ['proporción pond.', f(q.est * 100, 1) + ' %'], q.bound ? [q.bound.side === 'lower' ? 'Límite inf. unilateral 95 % (logit)' : 'Límite sup. unilateral 95 % (logit)', f(q.bound.value * 100, 1) + ' %'] : ['IC 95 % (logit)', f(q.ci[0] * 100, 1) + '–' + f(q.ci[1] * 100, 1) + ' %']];
      o.svg = chartPropRef('«' + s.lv + '»', q.est, q.ci, q.n, s.p0, q.bound);
      o.verdict = vdBin(q.p, s.alt, s.p0);
      o.three = [['Evidencia', 'Proporción ponderada ' + f(q.est * 100, 1) + ' % (EE ' + f(q.se * 100, 2) + ' puntos, ' + f(q.n, 0) + ' casos válidos); t(' + f(q.df, 0) + ') = ' + f(q.t, 2) + ' (escala logit), p ' + (q.bound ? 'unilateral ' : '') + (q.p < .001 ? '< 0,001' : '= ' + f(q.p, 3)) + '. ' + (q.bound ? boundTxt(s.alt, q.bound.side === 'lower' ? q.bound.value : 0, q.bound.side === 'upper' ? q.bound.value : 1, s.p0, 'logit con diseño') + ' El IC bilateral (' + f(q.ci[0] * 100, 1) + ' %–' + f(q.ci[1] * 100, 1) + ' %) es otra pregunta: no equivale al contraste unilateral.' : boundTxt(s.alt, q.ci[0], q.ci[1], s.p0, 'logit con diseño'))],
        ['Tamaño', 'Diferencia de ' + f((q.est - s.p0) * 100, 1) + ' puntos porcentuales respecto de p₀ (h de Cohen = ' + f(q.h, 2) + ', efecto ' + effD + ').'],
        ['Relevancia', q.p >= .05 ? 'Resultado no concluyente: el intervalo de diseño es amplio. No demuestra que la proporción sea igual a p₀.' : 'La proporción de la población difiere de la referencia bajo el diseño: revise si p₀ era un supuesto razonable y si la desviación tiene consecuencias prácticas.']];
      dsgDone(o, D, 'p exacto ' + (b.p < .001 ? '< 0,001' : '= ' + f(b.p, 3)) + ', IC de Clopper-Pearson ' + f(b.ci[0] * 100, 1) + ' %–' + f(b.ci[1] * 100, 1) + ' %');
      o.rSensitivity='dfs<-min(degf(des),mediaess_support(!is.na('+rRef(fv)+')))\npe<-as.numeric(coef(e));sp<-as.numeric(SE(e));if(dfs>0&&sp>0&&pe>0&&pe<1){l<-qlogis(pe);q<-qt('+(s.alt==='two.sided'?'.975':'.95')+',dfs)*sp/(pe*(1-pe));print(c(df=dfs,lo='+(s.alt==='less'?'0':'plogis(l-q)')+',hi='+(s.alt==='greater'?'1':'plogis(l+q)')+',p='+ (s.alt==='greater'?'pt(tt,dfs,lower.tail=FALSE)':s.alt==='less'?'pt(tt,dfs)':'2*pt(-abs(tt),dfs)') +'))}else print("Sensibilidad no estimable")';
      return dsgFinish(o, D, code, rFactor(fv) + '\n' + dsgSetup() + 'des <- update(des, I = as.numeric(' + rRef(fv).replace('datos$', '') + ' == ' + rs(s.lv) + '))   # NA donde falta la variable\ne <- svymean(~I, des, na.rm = TRUE)\nci <- svyciprop(~I, des, method = "logit", na.rm = TRUE)\nconfint(ci)                                     # IC 95 % logit bilateral con gl de diseño\n' + (s.alt === 'two.sided' ? '' : 'e0 <- coef(e); plogis(qlogis(e0) ' + (s.alt === 'greater' ? '-' : '+') + ' qt(.95, degf(des)) * SE(e) / (e0 * (1 - e0)))   # límite ' + (s.alt === 'greater' ? 'inferior' : 'superior') + ' unilateral 95 % (dual de la alternativa)\n') + 'tt <- as.numeric((qlogis(coef(e)) - qlogis(' + s.p0 + ')) * coef(e) * (1 - coef(e)) / SE(e))   # t de Wald en escala logit (misma escala que el IC)\n' + (s.alt === 'greater' ? 'pt(tt, degf(des), lower.tail = FALSE)' : s.alt === 'less' ? 'pt(tt, degf(des))' : '2 * pt(-abs(tt), degf(des))') + '   # p de Wald (logit) con gl de diseño');
    }
    return dsgFinish(o, D, code);
  };

  function groupsOf(ycol, fx, levels) { // levels: índices de nivel
    return levels.map(function (lv) { var a = []; for (var i = 0; i < ycol.v.length; i++) if (fx.codes[i] === lv && ycol.v[i] !== null) a.push(ycol.v[i]); return a; });
  }

  calc.t = function (s) {
    var cy = st.ds.byK[s.y], cx = st.ds.byK[s.x], fx = factorOf(cx), i1 = fx.levels.indexOf(s.l1), i2 = fx.levels.indexOf(s.l2);
    if (i1 < 0 || i2 < 0 || i1 === i2) return err('Elija dos grupos distintos.');
    var gs = groupsOf(cy, fx, [i1, i2]);
    if (gs[0].length < 2 || gs[1].length < 2) return err('Cada grupo necesita al menos dos observaciones.');
    var t = S.tTest(gs[0], gs[1], !s.welch), eff = t.noInference ? 'no definido' : S.magnitude(t.d, [.2, .5, .8]), o = { tree: 't', n: gs[0].length + gs[1].length };
    o.test = s.welch ? 't de Welch' : 't de Student (varianzas iguales)'; o.why = 'X 2 grupos · Y numérica'; o.p = t.p;
    if (t.noInference) o.noInference = true;   // varianza intragrupo nula: se describe la diferencia, pero t, EE, IC, d y p no son estimables (A06)
    o.rawClassic = { t: t.t, df: t.df, p: t.p, diff: t.diff, lo: t.ci[0], hi: t.ci[1], m1: t.g[0].m, m2: t.g[1].m };   // cifras del contraste clásico sin formatear (verificación con R)
    o.editorialClassic={kind:'t',y:cy.l,x:cx.l,groups:[{label:s.l1,mean:t.g[0].m},{label:s.l2,mean:t.g[1].m}],diff:t.diff,ci:t.ci,d:t.d};
    o.stats = t.noInference ? [['t', 'no estimable'], ['d de Cohen', 'no estimable'], ['Δ medias', f(t.diff, 2)]] : [['t (gl ' + f(t.df, 1) + ')', f(t.t, 3)], ['d de Cohen', f(t.d, 2)], ['Δ medias', f(t.diff, 2)]];
    var gi = t.g.map(function (g) { var h = S.qt(.975, g.n - 1) * g.sd / Math.sqrt(g.n); return { n: g.n, m: g.m, ci: [g.m - h, g.m + h] }; });
    var all = gs[0].concat(gs[1]);
    o.svg = chartMeans([s.l1, s.l2], gi, S.mean(all), 'Media e IC 95 % de cada grupo'); o.cap = cy.l + ' según ' + cx.l.toLowerCase();
    o.verdict = vdD(t.p, cx, cy, dirGrp(cy, gi[0].m >= gi[1].m ? s.l1 : s.l2, true)); o.tree = 't'; o.eff = eff;
    if (t.noInference) {
      o.read = s.l2 + ': ' + f(t.g[1].m, 2) + ' frente a ' + f(t.g[0].m, 2) + ' (' + s.l1.toLowerCase() + '); diferencia observada de ' + f(Math.abs(t.diff), 2) + ' puntos. La variabilidad dentro de cada grupo es nula (o indistinguible de cero), de modo que no hay error típico: t, intervalo de confianza, d de Cohen y p no son estimables. No es evidencia de una diferencia infinita ni de significación.';
      o.three = [['Evidencia', 'No estimable: error típico nulo (datos esencialmente constantes dentro de los grupos). Se describe la diferencia observada, ' + f(t.diff, 2) + ' (' + s.l1 + ' − ' + s.l2 + '), sin contraste.'],
        ['Tamaño', s.l1 + ': ' + f(t.g[0].m, 2) + ' · ' + s.l2 + ': ' + f(t.g[1].m, 2) + '; diferencia ' + f(t.diff, 2) + (cy.unit ? ' ' + cy.unit : '') + '. d de Cohen no definida.'],
        ['Relevancia', 'Revise si la variable realmente carece de variabilidad (p. ej., un código o una constante) antes de plantear una prueba t.']];
    } else {
    o.read = s.l2 + ': ' + f(t.g[1].m, 2) + ' frente a ' + f(t.g[0].m, 2) + ' (' + s.l1.toLowerCase() + '); diferencia de ' + f(Math.abs(t.diff), 2) + ' puntos, efecto ' + eff + ' (d = ' + f(t.d, 2) + ').' + planning(eff, t.p, cx.l, cy.l);
    o.three = [['Evidencia', 't = ' + f(t.t, 2) + ', gl = ' + f(t.df, 1) + ', p ' + (t.p < .001 ? '< 0,001' : '= ' + f(t.p, 4)) + '. IC 95 % de la diferencia (' + s.l1 + ' − ' + s.l2 + '): ' + f(t.ci[0], 2) + ' a ' + f(t.ci[1], 2) + '.'],
      ['Tamaño', s.l1 + ': ' + f(t.g[0].m, 2) + ' · ' + s.l2 + ': ' + f(t.g[1].m, 2) + '; diferencia ' + f(t.diff, 2) + (cy.unit ? ' ' + cy.unit : '') + ', d = ' + f(t.d, 2) + ' (efecto ' + eff + ').'],
      ['Relevancia', relevance(t.p, eff, '«' + cx.l + '»') + ' Compruebe además que otra variable no explique la diferencia (cap. 6, módulo 06).']];
    }
    o.post = '';
    var code = head() + rFactor(fx) + '\nt.test(' + rn(cy.k) + ' ~ ' + fname(fx) + ',\n       data = droplevels(subset(datos, ' + fname(fx) + ' %in% ' + rv([s.l1, s.l2]) + ')),\n       var.equal = ' + (s.welch ? 'FALSE' : 'TRUE') + ')   # diferencia = media(' + s.l1 + ') − media(' + s.l2 + ')';
    var D = dsg('two', { y: cy.v, g: lab(fx), a: s.l1, b: s.l2 });
    if (D && D.ok) {
      var r = D.r, effD = S.magnitude(r.d, [.2, .5, .8]), A0 = r.rows[0], B0 = r.rows[1], tD = Math.sqrt(r.F) * (r.diff < 0 ? -1 : 1);
      o.test = 'Prueba t · Wald con diseño (ESS)'; o.why = 'X 2 grupos · Y numérica'; o.p = r.p; o.n = r.n; o.eff = effD;
      o.editorialClassic = { kind: 't', y: cy.l, x: cx.l, groups: [{ label: s.l1, mean: A0.m }, { label: s.l2, mean: B0.m }], diff: r.diff, ci: r.ci, d: r.d };
      o.stats = [['t (gl ' + f(r.df, 0) + ')', f(tD, 3)], ['d de Cohen pond.', f(r.d, 2)], ['Δ medias', f(r.diff, 2)]];
      o.svg = chartMeans([s.l1, s.l2], r.rows.map(function (g) { return { n: g.n, m: g.m, ci: [g.lo, g.hi] }; }), (A0.m * A0.sw + B0.m * B0.sw) / (A0.sw + B0.sw), 'Media ponderada e IC 95 % de diseño de cada grupo');
      o.verdict = vdD(r.p, cx, cy, dirGrp(cy, A0.m >= B0.m ? s.l1 : s.l2, true));
      o.read = s.l2 + ': ' + f(B0.m, 2) + ' frente a ' + f(A0.m, 2) + ' (' + s.l1.toLowerCase() + '); diferencia de ' + f(Math.abs(r.diff), 2) + ' puntos, efecto ' + effD + ' (d ponderada = ' + f(r.d, 2) + ').' + planning(effD, r.p, cx.l, cy.l, true);
      o.three = [['Evidencia', 't = ' + f(tD, 2) + ', gl de diseño = ' + f(r.df, 0) + ', p ' + (r.p < .001 ? '< 0,001' : '= ' + f(r.p, 4)) + '. IC 95 % de la diferencia (' + s.l1 + ' − ' + s.l2 + '): ' + f(r.ci[0], 2) + ' a ' + f(r.ci[1], 2) + ', con errores típicos de linealización de Taylor.'],
        ['Tamaño', s.l1 + ': ' + f(A0.m, 2) + ' · ' + s.l2 + ': ' + f(B0.m, 2) + '; diferencia ' + f(r.diff, 2) + (cy.unit ? ' ' + cy.unit : '') + ', d ponderada = ' + f(r.d, 2) + ' (efecto ' + effD + ').'],
        ['Relevancia', relevance(r.p, effD, '«' + cx.l + '»', true) + ' Compruebe además que otra variable no explique la diferencia (cap. 6, módulo 06).']];
      dsgDone(o, D, 't = ' + f(t.t, 2) + ', gl = ' + f(t.df, 1) + ', p ' + (t.p < .001 ? '< 0,001' : '= ' + f(t.p, 4)));
      o.rSensitivity='dfs<-min(degf(des),sapply(levels(datos$G),function(g) mediaess_support(!is.na(datos$'+rn(cy.k)+')&datos$G==g)))\nmu<-as.numeric(coef(dif));se<-as.numeric(SE(dif));if(dfs>=1&&se>0)print(c(df=dfs,lo=mu-qt(.975,dfs)*se,hi=mu+qt(.975,dfs)*se,p=2*pt(-abs(mu/se),dfs)))else print("Sensibilidad no estimable")';
      return dsgFinish(o, D, code, rFactor(fx) + '\ndatos$G <- factor(' + rRef(fx) + ', levels = ' + rv([s.l1, s.l2]) + ')\n' + dsgSetup() + 'by <- svyby(~' + rn(cy.k) + ', ~G, des, svymean, na.rm = TRUE, covmat = TRUE)\ndif <- svycontrast(by, c(1, -1))              # ' + s.l1 + ' − ' + s.l2 + '\ndif\nconfint(dif, df = degf(des))\nas.numeric(2 * pt(-abs(coef(dif) / SE(dif)), degf(des)))   # p con gl de diseño');
    }
    return dsgFinish(o, D, code);
  };

  calc.anova = function (s) {
    var cy = st.ds.byK[s.y], cx = st.ds.byK[s.x], fx = factorOf(cx), idx = [], i, gs = [], labs = [];
    var all = fx.levels.map(function (_, j) { return j; }); var raw = groupsOf(cy, fx, all);
    var excl = [];
    raw.forEach(function (g, j) { if (g.length > 1) { gs.push(g); labs.push(fx.levels[j]); } else if (g.length === 1) excl.push(fx.levels[j]); });
    if (gs.length < 2) return err('Se necesitan al menos dos grupos con más de una observación.');
    // A10: el dominio analítico (grupos con ≥ 2 casos) se decide antes de ajustar y es el mismo en pantalla, JSON y R; un grupo de un solo caso no admite varianza ni IC propios.
    var exclNote = excl.length ? 'Se excluyen del contraste los grupos con una sola observación: ' + excl.map(function (l) { return '«' + l + '»'; }).join(', ') + '. El n, los grados de libertad y el código de R corresponden a los grupos restantes.' : '';
    function finA(fin) { if (exclNote && !fin.error) { fin.read = fin.read + ' ' + exclNote; fin.post = '<p class="hint">' + esc(exclNote) + '</p>' + (fin.post || ''); fin.three[0][1] += ' ' + exclNote; } return fin; }
    var rRestrict = excl.length ? '\n' + rRef(fx) + ' <- factor(' + rRef(fx) + ', levels = ' + rv(labs) + ')   # grupos con una sola observación excluidos: ' + excl.join(', ') : '';
    var a = S.anovaOneWay(gs), eff = S.magnitude(a.eta2, [.01, .06, .14]), o = { tree: 'anova', n: gs.reduce(function (z, g) { return z + g.length; }, 0) };
    o.test = 'ANOVA de un factor'; o.why = 'X ≥ 3 grupos · Y numérica'; if (gs.length === 2) o.why = 'X 2 grupos · Y numérica (F = t²)'; o.p = a.p;
    o.editorialClassic={kind:'anova',y:cy.l,x:cx.l,eta2:a.eta2,groups:labs.map(function(l,i){return {label:l,mean:a.st[i].m};}),pairs:a.pairs.map(function(q){return {a:labs[q.i],b:labs[q.j],p:q.pb};})};
    var pc = pairsCount(a.pairs.map(function (q) { return q.pb; }), a.m, a.reason); o.pairsCount = pc;
    o.stats = [['F (' + a.d1 + '; ' + a.d2 + ')', f(a.F, 2)], ['η²', f(a.eta2, 3)], ['pares sig.', pc.stat]];
    // A11: IC t de cada media con la varianza residual común del ANOVA (a.st[i].ci, calculado por el motor con gl residuales); no una aproximación normal 1,96·s/√n.
    o.svg = chartMeans(labs, a.st, a.gm, a.noInference ? 'Media de cada grupo · sin IC: ' + a.reason : 'Media e IC 95 % t con varianza residual común · eje ampliado al rango de las medias'); o.cap = cy.l + ' según ' + cx.l.toLowerCase();
    var hi = 0, lo = 0; a.st.forEach(function (g, j) { if (g.m > a.st[hi].m) hi = j; if (g.m < a.st[lo].m) lo = j; });
    o.verdict = vdD(a.p, cx, cy, dirGrp(cy, labs[hi], true)); o.tree = 'anova'; o.eff = eff;
    o.read = 'La media va de ' + f(a.st[lo].m, 2) + ' (' + labs[lo] + ') a ' + f(a.st[hi].m, 2) + ' (' + labs[hi] + '); ' + cx.l.toLowerCase() + ' se asocia con el ' + f(a.eta2 * 100, 1) + ' % de la varianza (efecto ' + eff + '). ' + (a.noInference ? 'Ni el contraste global ni las comparaciones por pares son estimables porque ' + a.reason + '; las diferencias entre medias son descriptivas.' : 'Los valores p de los pares se ajustan con el procedimiento de Holm para controlar el error por comparaciones múltiples.') + planning(eff, a.p, cx.l, cy.l);
    window.__bonf = { an: a, labs: labs, st: a.st, xl: cx.l, yl: cy.l, scale: !!st.meta.ess && /^(i_|v_)/.test(cy.k), count: pc, reason: a.reason };
    o.three = [['Evidencia', anovaEvidence('F(' + a.d1 + '; ' + a.d2 + ') = ' + f(a.F, 2) + ', p ' + (a.p < .001 ? '< 0,001' : '= ' + f(a.p, 4)), a.p, a.reason)],
      ['Tamaño', 'Las medias van de ' + f(a.st[lo].m, 2) + ' («' + labs[lo] + '») a ' + f(a.st[hi].m, 2) + ' («' + labs[hi] + '»); ' + cx.l.toLowerCase() + ' se asocia con el ' + f(a.eta2 * 100, 1) + ' % de la varianza (η² ' + eff + ').'],
      ['Relevancia', relevance(a.p, eff, '«' + cx.l + '»')]];
    o.post = pc.button;
    var code = head() + rFactor(fx) + rRestrict + '\nmod <- aov(' + rn(cy.k) + ' ~ ' + fname(fx) + ', data = datos)\nanova(mod)\naggregate(' + rn(cy.k) + ' ~ ' + fname(fx) + ', data = datos, mean)\npairwise.t.test(datos$' + rn(cy.k) + ', ' + rRef(fx) + ', p.adjust.method = "holm")';
    var D = dsg('groups', { y: cy.v, g: lab(fx).map(function (l) { return labs.indexOf(l) >= 0 ? l : null; }) });
    if (D && D.ok) {
      var r = D.r, effD = S.magnitude(r.eta2, [.01, .06, .14]), rowsD = labs.map(function (l) { return r.rows.filter(function (x) { return x.label === l; })[0]; }), mD = rowsD.length * (rowsD.length - 1) / 2;
      var stD = rowsD.map(function (g) { return { n: g.n, m: g.m, sd: g.sd, ci: [g.lo, g.hi] }; }), prD = [];
      r.pairs.forEach(function (q) { var i = labs.indexOf(q.a), j = labs.indexOf(q.b), lo = Math.min(i, j), hi = Math.max(i, j); prD.push({ i: lo, j: hi, p: q.p, pb: q.pHolm, diff: stD[hi].m - stD[lo].m }); });
      var pcD = pairsCount(prD.map(function (q) { return q.pb; }), mD, r.test && r.test.noInference ? r.test.reason : null), hiD = 0, loD = 0; o.pairsCount = pcD;
      stD.forEach(function (g, j) { if (g.m > stD[hiD].m) hiD = j; if (g.m < stD[loD].m) loD = j; });
      o.test = 'ANOVA de un factor · Wald con diseño (ESS)'; o.p = r.p; o.n = r.n; o.eff = effD; o.tree = 'anova';
      o.editorialClassic = { kind: 'anova', y: cy.l, x: cx.l, eta2: r.eta2, groups: labs.map(function (l, i) { return { label: l, mean: stD[i].m }; }), pairs: prD.map(function (q) { return { a: labs[q.i], b: labs[q.j], p: q.pb }; }) };
      o.stats = [['F Wald (' + r.q + '; ' + f(r.df, 0) + ')', f(r.F, 2)], ['η² pond.', f(r.eta2, 3)], ['pares sig.', pcD.stat]];
      o.svg = chartMeans(labs, stD, r.gm, 'Media ponderada e IC 95 % de diseño · eje ampliado al rango de las medias');
      // Reutiliza exactamente los contrastes del motor (A − B) y su IC familiar.
      if(window.MediaESSAdvancedCharts){var fg=window.MediaESSAdvancedCharts.charts('groups',r,{})[1];if(fg)o.charts2=[{kind:'pairIntervals',title:fg.title,note:fg.note,svg:fg.svg,h:Number(fg.viewBox.split(' ')[3]),exportable:true}];}
      o.verdict = vdD(r.p, cx, cy, dirGrp(cy, labs[hiD], true));
      o.read = 'La media ponderada va de ' + f(stD[loD].m, 2) + ' (' + labs[loD] + ') a ' + f(stD[hiD].m, 2) + ' (' + labs[hiD] + '); ' + cx.l.toLowerCase() + ' se asocia con el ' + f(r.eta2 * 100, 1) + ' % de la varianza ponderada (efecto ' + effD + '). Los valores p de los pares se ajustan con el procedimiento de Holm para controlar el error por comparaciones múltiples.' + planning(effD, r.p, cx.l, cy.l, true);
      window.__bonf = { an: { pairs: prD, m: mD }, labs: labs, st: stD, xl: cx.l, yl: cy.l, scale: !!st.meta.ess && /^(i_|v_)/.test(cy.k), count: pcD };
      o.three = [['Evidencia', anovaEvidence('F de Wald(' + r.q + '; ' + f(r.df, 0) + ') = ' + f(r.F, 2) + ', p ' + (r.p < .001 ? '< 0,001' : '= ' + f(r.p, 4)), r.p, r.test && r.test.reason)],
        ['Tamaño', 'Las medias ponderadas van de ' + f(stD[loD].m, 2) + ' («' + labs[loD] + '») a ' + f(stD[hiD].m, 2) + ' («' + labs[hiD] + '»); ' + cx.l.toLowerCase() + ' se asocia con el ' + f(r.eta2 * 100, 1) + ' % de la varianza ponderada (η² ' + effD + ').'],
        ['Relevancia', relevance(r.p, effD, '«' + cx.l + '»', true)]];
      o.post = pcD.button;
      o.post += '<b class="post-h">Diferencias entre todos los pares · IC simultáneos</b><div class="datawrap"><table><thead><tr><th>Grupo A − grupo B</th><th>Diferencia</th><th>EE (Taylor)</th><th>IC 95 % simultáneo (Bonferroni)</th><th>p Holm</th></tr></thead><tbody>'+r.pairs.map(function(q){return '<tr><td>'+esc(q.a)+' − '+esc(q.b)+'</td><td>'+f(q.m,3)+'</td><td>'+f(q.se,3)+'</td><td>'+(q.noInference?'No estimable':f(q.lo,3)+' a '+f(q.hi,3))+'</td><td>'+fp(q.pHolm)+'</td></tr>';}).join('')+'</tbody></table></div><p class="hint">Se contrastan los '+mD+' pares. Holm ajusta los valores p; Bonferroni proporciona intervalos simultáneos con cobertura familiar nominal del 95 %. Un intervalo puede incluir cero aunque p Holm sea inferior a 0,05. Ninguno acredita equivalencia.</p>';
      dsgDone(o, D, 'F(' + a.d1 + '; ' + a.d2 + ') = ' + f(a.F, 2) + ', p ' + (a.p < .001 ? '< 0,001' : '= ' + f(a.p, 4)));
      if(o.sensitivity.partial){o.verdict=window.Resultado.elige(r.p,'El contraste global detecta diferencias; consulte los pares robustos.','El contraste global no detecta diferencias.','Contraste global no estimable.');o.editorialClassic.pairs=o.editorialClassic.pairs.map(function(p){var q=r.pairs.find(function(t){return t.a===p.a&&t.b===p.b||t.a===p.b&&t.b===p.a;});return Object.assign({},p,{p:q&&Number.isFinite(q.sensitivity.pHolm)&&q.sensitivity.pHolm<.05?p.p:null});});if(o.charts2)o.charts2.forEach(function(c){c.note+=' IC de referencia; consulte la sensibilidad de cada par.';});}
      o.rSensitivity='dfs<-min(degf(des),support)\nif(dfs>=k-1)print(regTermTest(fit,~'+fname(fx)+',df=dfs))else print("Contraste conjunto no estimable")\nsc_groups<-t(sapply(seq_len(k),function(i){m<-as.numeric(coef(by)[i]);se<-as.numeric(SE(by)[i]);df<-min(degf(des),support[i]);q<-if(df>0)qt(.975,df)else NA_real_;c(df=df,lo=m-q*se,hi=m+q*se)}));print(sc_groups)';
      return finA(dsgFinish(o, D, code, rFactor(fx) + rRestrict + '\n' + dsgSetup() + 'fit <- svyglm(' + rn(cy.k) + ' ~ ' + fname(fx) + ', des)\nregTermTest(fit, ~' + fname(fx) + ', df = degf(des))   # F de Wald con gl de diseño\nby <- svyby(~' + rn(cy.k) + ', ~' + fname(fx) + ', des, svymean, na.rm = TRUE, covmat = TRUE)\nby   # medias ponderadas por grupo\n# Todos los pares: IC simultáneos de Bonferroni, p ajustado de Holm\nk <- length(coef(by)); pr <- combn(k, 2); m <- ncol(pr)\ncontrast_pair <- function(i, df) { cc <- rep(0, k); cc[i[1]] <- 1; cc[i[2]] <- -1; e <- svycontrast(by, cc); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); if(df<=0 || !is.finite(se) || se<=0) return(c(df=df,est=est,se=se,lo=NA,hi=NA,p=NA)); q <- qt(1-.05/(2*m),df); c(df=df,est=est,se=se,lo=est-q*se,hi=est+q*se,p=2*pt(-abs(est/se),df)) }\nres <- t(apply(pr, 2, function(i) contrast_pair(i, degf(des))))\npares <- data.frame(par = apply(pr, 2, paste, collapse = "-"), res, p_holm = p.adjust(res[, "p"], "holm", n=m))\npares\n# Sensibilidad: gl mínimos de soporte de los dos dominios, misma varianza Taylor.\nvalid <- !is.na(datos$' + rn(cy.k) + ') & !is.na(' + rRef(fx) + ')\nsupport <- sapply(by[["' + fx.col.k + (fx.col.type==='num'?'_f':'') + '"]], function(g){ a <- datos[valid & as.character(' + rRef(fx) + ')==as.character(g),]; nrow(unique(a[,c("cntry","stratum","psu")]))-nrow(unique(a[,c("cntry","stratum")])) })\nsc <- t(apply(pr,2,function(i) contrast_pair(i,min(support[i],degf(des)))))\nprint(cbind(sc,p_holm=p.adjust(sc[,"p"],"holm",n=m)))'));
    }
    if (D && !D.ok && labs.length > 12) D.why = 'el diseño admite entre 2 y 12 grupos';
    return finA(dsgFinish(o, D, code));
  };

  function compactF(codes, levels) { var u = {}, lv = []; codes.forEach(function (c) { u[c] = 1; }); levels.forEach(function (l, j) { if (u[j]) { u[j] = lv.length; lv.push(l); } }); return { codes: codes.map(function (c) { return u[c]; }), levels: lv }; }
  function cellGrid(y, ia, ib, nA, nB) { // grid[j de B][i de A] = {n, m, lo, hi}
    var g = [], i, j; for (j = 0; j < nB; j++) { g[j] = []; for (i = 0; i < nA; i++) g[j][i] = { n: 0, s: 0, q: 0 }; }
    y.forEach(function (v, t) { var c = g[ib[t]][ia[t]]; c.n++; c.s += v; c.q += v * v; });
    g.forEach(function (r) { r.forEach(function (c) { c.m = c.n ? c.s / c.n : NaN; var sd = c.n > 1 ? Math.sqrt(Math.max(0, (c.q - c.n * c.m * c.m) / (c.n - 1))) : NaN, h = c.n > 1 ? S.qt(.975, c.n - 1) * sd / Math.sqrt(c.n) : NaN; c.lo = c.m - h; c.hi = c.m + h; }); });
    return g;
  }
  calc.two = function (s) {
    var cy = st.ds.byK[s.y], ca = st.ds.byK[s.a], cb = st.ds.byK[s.b], fa = factorOf(ca), fb = factorOf(cb);
    if (s.a === s.b) return err('Elija dos factores distintos.');
    var idx = dupes([cy.v, fa.codes, fb.codes]);
    var y = idx.map(function (i) { return cy.v[i]; }), ia = idx.map(function (i) { return fa.codes[i]; }), ib = idx.map(function (i) { return fb.codes[i]; });
    // reindexa niveles presentes
    function compact(codes, levels) { var u = {}, lv = []; codes.forEach(function (c) { u[c] = 1; }); levels.forEach(function (l, j) { if (u[j]) { u[j] = lv.length; lv.push(l); } }); return { codes: codes.map(function (c) { return u[c]; }), levels: lv }; }
    var A = compact(ia, fa.levels), B = compact(ib, fb.levels);
    if (A.levels.length < 2 || B.levels.length < 2) return err('Cada factor necesita al menos dos niveles con datos.');
    var colsA = S.dummies(A.codes, A.levels.length), colsB = S.dummies(B.codes, B.levels.length);
    var terms = [{ name: ca.k, cols: colsA }, { name: cb.k, cols: colsB }]; if (s.inter) terms.push({ name: ca.k + ':' + cb.k, cols: S.interaction(colsA, colsB) });
    var m = S.lmSequential(y, terms), mA = S.lmSequential(y, [terms[0]]), mB = S.lmSequential(y, [terms[1]]);
    var mAB = S.lmSequential(y, terms.slice(0, 2)), cmp = S.compareModels(mA, mAB), rowB = m.rows[1], rowI = s.inter ? m.rows[2] : null;
    var o = { tree: 'two', n: y.length };
    o.test = 'ANOVA de dos factores'; o.why = 'X1 y X2 categóricas · Y numérica (secuencial)'; o.p = rowB.p;
    // E1: ajuste perfecto (sin varianza residual) → sin F, p, η² parcial ni fiabilidad positiva. E4: B redundante (0 gl tras A) → no se
    // estima su contribución propia ni se clasifica su tamaño.
    var perfect = !!m.noInference, alias = !!rowB.aliased, partialB = !alias && rowB.df < colsB.length;
    if (perfect || alias) { o.noInference = true; o.p = NaN; }
    var effB = perfect || alias || !isFinite(rowB.eta2p) ? null : S.magnitude(rowB.eta2p, [.01, .06, .14]);
    o.editorialClassic={kind:'two',y:cy.l,a:ca.l,b:cb.l,eta2:effB?rowB.eta2p:NaN,r2:m.r2,interactionP:rowI?rowI.p:null};
    // U1: la cifra de la tarjeta es la prueba de la tabla (B tras A con el error del modelo ajustado); la comparación anidada A → A + B,
    // con el error del modelo aditivo, queda aparte y rotulada. R² es del modelo completo, no el efecto de B.
    var modelTxt = s.inter ? 'modelo con interacción' : 'modelo aditivo';
    o.stats = [['F ' + cb.k.slice(0, 12) + ' (' + rowB.df + '; ' + m.res.df + ')', f(rowB.F, 2)], ['p de ' + cb.k.slice(0, 10) + ' tras ' + ca.k.slice(0, 10) + ' (' + modelTxt + ')', fp(rowB.p)]].concat(rowI ? [['p de la interacción', fp(rowI.p)]] : []).concat(effB ? [['η² parcial de ' + cb.k.slice(0, 12) + ' tras ' + ca.k.slice(0, 10), f(rowB.eta2p, 3)]] : []).concat([['R² · variación explicada por el modelo completo', f(m.r2, 3)]]);
    o.pLabel = 'p de ' + cb.l + ' tras ' + ca.l + ' (' + modelTxt + ', ' + m.res.df + ' gl residuales)';
    var grid = cellGrid(y, A.codes, B.codes, A.levels.length, B.levels.length);
    o.svg = chartLines(A.levels, B.levels.map(function (l, j) { return { label: l, color: PALETTE[j % PALETTE.length], pts: grid[j] }; }), { note: 'Media por cruce de grupos · barras: IC 95 % · líneas no paralelas sugieren interacción' }); o.cap = cy.l + ' · ' + ca.l.toLowerCase() + ' × ' + cb.l.toLowerCase();
    if (B.levels.length <= ZMAX) {
      o.sampleProfile = { kind: 'lines', n: y.length, title: 'Perfil del cruce en la muestra · n = ' + f(y.length, 0),
        note: 'Medias sin ponderar en los casos completos de los dos factores. La línea discontinua es el total de la muestra por nivel del primer factor.',
        svg: sampleFactorProfile(y, A, B, grid), h: curH };
    }
    var pAlone = mB.rows[0].p, FA = mB.rows[0].F;
    var pTx = function (p) { return !isFinite(p) ? 'no estimable' : p < .001 ? '< 0,001' : '= ' + f(p, 3); };
    var PERFECT = 'Dentro de cada combinación todos los valores coinciden. Puede comparar las medias observadas, pero no estimar la incertidumbre con este modelo.';
    var ALIAS = 'El segundo factor reproduce la agrupación del primero. Elija otra variable para estudiar su contribución.';
    o.verdict = perfect ? 'Contraste no estimable: ' + PERFECT : alias ? 'Contraste no estimable: ' + ALIAS : vd(rowB.p, 'Se rechaza H₀: «' + cb.k + '» aporta tras controlar «' + ca.k + '»', 'No se rechaza H₀: «' + cb.k + '» sin evidencia suficiente tras «' + ca.k + '»');
    var interTxt = rowI ? (rowI.df === 0 ? ' La interacción no es estimable con estas celdas (0 gl).' : ' ¿Cambia la diferencia entre grupos de «' + cb.k + '» según «' + ca.k + '»? Interacción: F = ' + f(rowI.F, 2) + ', p ' + pTx(rowI.p) + (isFinite(rowI.p) ? (rowI.p < .05 ? ': sí hay evidencia de que la diferencia cambia; lea primero los efectos por nivel.' : ': sin evidencia de que cambie.') : '.')) : '';
    o.three = [['Evidencia', perfect ? PERFECT : alias ? ALIAS + ' «' + cb.k + '» aporta 0 gl tras «' + ca.k + '»; se conservan las medias observadas.' : '«' + cb.k + '» sola: F = ' + f(FA, 2) + ', p ' + pTx(pAlone) + '. Tras controlar «' + ca.k + '» (' + modelTxt + ', ' + m.res.df + ' gl residuales): F = ' + f(rowB.F, 2) + ', p ' + pTx(rowB.p) + '.' + interTxt + (partialB ? ' Algunas columnas de «' + cb.k + '» son redundantes con «' + ca.k + '»: solo ' + rowB.df + ' de ' + colsB.length + ' gl son estimables.' : '')],
      ['Tamaño', effB ? 'η² parcial de «' + cb.k + '» = ' + f(rowB.eta2p, 3) + ' (' + effB + '); de «' + ca.k + '» = ' + f(m.rows[0].eta2p, 3) + '. R² = ' + f(m.r2, 3) + ' es la variación explicada por el modelo completo, no el efecto de «' + cb.k + '».' : (alias ? ALIAS + ' No se calcula el tamaño de «' + cb.k + '»: no tiene variación propia que estimar (no equivale a un efecto nulo).' : PERFECT + ' Sin varianza residual no se calcula el η² parcial.')],
      ['Relevancia', perfect || alias ? 'Describa las medias observadas sin presentarlas como evidencia estadística.' : rowI&&rowI.p<.05?'La interacción aporta evidencia de que la asociación varía entre niveles; examine efectos simples con ajuste de multiplicidad.':(rowB.p<.05?'El contraste secuencial detecta asociación de «'+cb.k+'» tras incluir «'+ca.k+'», no en cada nivel por separado.':'No se detecta asociación en el contraste secuencial tras incluir «'+ca.k+'»; no demuestra ausencia de relación.')+' El cambio de significación no prueba confusión ni causalidad; depende del orden de entrada.']];
    var rowsH = m.rows.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="r">' + r.df + '</td><td class="r">' + f(r.F, 2) + '</td><td class="r ' + (r.p < .05 ? 's' : '') + '">' + fp(r.p) + '</td></tr>'; }).join('') + '<tr><td>Residuos</td><td class="r">' + m.res.df + '</td><td class="r">—</td><td class="r">—</td></tr>';
    o.post = '<table class="res"><thead><tr><th>Término</th><th class="r">gl</th><th class="r">F</th><th class="r">Pr(&gt;F)</th></tr></thead><tbody>' + rowsH + '</tbody></table>' + (perfect || alias ? '' : '<details class="cmp-models"><summary>Comparar modelos · ¿merece la pena añadir «' + esc(cb.k) + '» al modelo aditivo?</summary><p class="hint">anova(Y ~ A, Y ~ A + B): F(' + cmp.df + '; ' + mAB.res.df + ') = ' + f(cmp.F, 2) + ', Pr(&gt;F) = ' + fp(cmp.p) + '. El denominador es el error del modelo aditivo (' + mAB.res.df + ' gl residuales)' + (s.inter ? ', no el del modelo con interacción (' + m.res.df + ' gl) que usa la tabla; por eso los dos valores p pueden diferir y llevar a decisiones distintas cerca de 0,05. La cifra principal es la de la tabla, coherente con el modelo elegido.' : '; coincide con la fila de «' + esc(cb.k) + '» de la tabla.') + '</p></details>');
    var code = head() + rFactor(fa) + '\n' + rFactor(fb) +
      '\ndatos <- droplevels(datos[complete.cases(datos[, c(' + [rn(cy.k),fname(fa),fname(fb)].map(function(k){return rs(k.replace(/^`|`$/g,''));}).join(', ') + '), drop=FALSE]), , drop=FALSE])\nanova(aov(' + rn(cy.k) + ' ~ ' + fname(fb) + ', data = datos))                      # B sola\nanova(aov(' + rn(cy.k) + ' ~ ' + fname(fa) + ' + ' + fname(fb) + (s.inter ? ' + ' + fname(fa) + ':' + fname(fb) : '') + ', data = datos))\nanova(aov(' + rn(cy.k) + ' ~ ' + fname(fa) + ', data = datos),\n      aov(' + rn(cy.k) + ' ~ ' + fname(fa) + ' + ' + fname(fb) + ', data = datos))';
    var D = dsg('anova2', { y: cy.v, a: lab(fa), b: lab(fb), la: A.levels, lb: B.levels, inter: !!s.inter });
    if (D && D.ok) {
      var r = D.r, rB = r.bGivenA, eB = S.magnitude(r.eta2B, [.01, .06, .14]), eA = S.magnitude(r.eta2A, [.01, .06, .14]), pf = function (p) { return p < .001 ? '< 0,001' : '= ' + f(p, 3); };
      o.test = 'ANOVA de dos factores · Wald con diseño (ESS)'; o.why = 'X1 y X2 categóricas · Y numérica (modelo con diseño)'; o.p = rB.p; o.n = r.n;
      o.editorialClassic = { kind: 'two', y: cy.l, a: ca.l, b: cb.l, eta2: r.eta2B, r2: r.r2, interactionP: r.inter ? r.inter.p : null };
      var rw = function (q) { return q ? { F: q.F, q: q.q, df: q.df, p: q.p } : null; };
      o.raw = { aAlone: rw(r.aAlone), bAlone: rw(r.bAlone), aGivenB: rw(r.aGivenB), bGivenA: rw(r.bGivenA), inter: rw(r.inter) };
      o.stats = [['F ' + cb.k.slice(0, 12) + ' (' + rB.q + '; ' + f(rB.df, 0) + ')', f(rB.F, 2)], ['p de ' + cb.k.slice(0, 10) + ' tras ' + ca.k.slice(0, 10), fp(rB.p)], ['R² ponderado', f(r.r2, 3)]];
      var cellOf = function (x, z) { return r.cells.filter(function (q) { return q.a === x && q.b === z; })[0] || { n: 0 }; };
      o.svg = chartLines(A.levels, B.levels.map(function (l, j) { return { label: l, color: PALETTE[j % PALETTE.length], pts: A.levels.map(function (x) { return cellOf(x, l); }) }; }), { note: 'Media ponderada por cruce de grupos · barras: IC 95 % de diseño · líneas no paralelas sugieren interacción' });
      o.pLabel = 'p de ' + cb.l + ' tras ' + ca.l + ' (modelo aditivo)'; o.verdict = vd(rB.p, 'Se rechaza H₀: «' + cb.k + '» aporta tras controlar «' + ca.k + '»', 'No se rechaza H₀: «' + cb.k + '» sin evidencia suficiente tras «' + ca.k + '»');
      o.three = [['Evidencia', '«' + cb.k + '» sola: F = ' + f(r.bAlone.F, 2) + ', p ' + pf(r.bAlone.p) + '. Tras controlar «' + ca.k + '»: F(' + rB.q + '; ' + f(rB.df, 0) + ') = ' + f(rB.F, 2) + ', p ' + pf(rB.p) + (r.inter ? '. Interacción: F(' + r.inter.q + '; ' + f(r.inter.df, 0) + ') = ' + f(r.inter.F, 2) + ', p ' + pf(r.inter.p) + '.' : '.')],
        ['Tamaño', 'η² parcial ponderado de «' + cb.k + '» = ' + f(r.eta2B, 3) + ' (' + eB + '); de «' + ca.k + '» = ' + f(r.eta2A, 3) + ' (' + eA + ').'],
        ['Relevancia', r.inter && r.inter.p < .05 ? 'La interacción aporta evidencia de que la asociación varía entre niveles; examine efectos simples con ajuste de multiplicidad.' : (rB.p < .05 ? 'Con el diseño del ESS se detecta asociación de «' + cb.k + '» tras incluir «' + ca.k + '», no necesariamente en cada nivel por separado.' : 'Con el diseño del ESS no se detecta asociación tras incluir «' + ca.k + '»; no demuestra ausencia de relación.') + ' El cambio de significación no prueba confusión ni causalidad.']];
      var rowsD = [[ca.k + ' (sola)', r.aAlone], [cb.k + ' (sola)', r.bAlone], [ca.k + ' | ' + cb.k, r.aGivenB], [cb.k + ' | ' + ca.k, r.bGivenA]].concat(r.inter ? [[ca.k + ':' + cb.k, r.inter]] : []);
      o.post = '<table class="res"><thead><tr><th>Contraste de Wald</th><th class="r">gl</th><th class="r">F</th><th class="r">Pr(&gt;F)</th></tr></thead><tbody>' + rowsD.map(function (q) { return '<tr><td>' + esc(q[0]) + '</td><td class="r">' + q[1].q + '; ' + f(q[1].df, 0) + '</td><td class="r">' + f(q[1].F, 2) + '</td><td class="r ' + (q[1].p < .05 ? 's' : '') + '">' + fp(q[1].p) + '</td></tr>'; }).join('') + '</tbody></table><p class="hint" style="margin-top:6px">Cada contraste procede de un <code>svyglm</code> con diseño; «A | B» es el efecto de A una vez incluido B.</p>';
      dsgDone(o, D, 'Pr(>F) de «' + cb.k + '» tras «' + ca.k + '» = ' + fp(cmp.p));
      return dsgFinish(o, D, code, rFactor(fa) + '\n' + rFactor(fb) + '\n' + dsgSetup() + 'des <- subset(des, !is.na(' + rn(cy.k) + ') & !is.na(' + fname(fa) + ') & !is.na(' + fname(fb) + '))   # misma muestra para todos los modelos\nfit <- svyglm(' + rn(cy.k) + ' ~ ' + fname(fa) + ' + ' + fname(fb) + ', des)\nrtB <- regTermTest(fit, ~' + fname(fb) + ')   # B tras A\nrtA <- regTermTest(fit, ~' + fname(fa) + ')   # A tras B\nrtAs <- regTermTest(svyglm(' + rn(cy.k) + ' ~ ' + fname(fa) + ', des), ~' + fname(fa) + ')   # A sola\nrtBs <- regTermTest(svyglm(' + rn(cy.k) + ' ~ ' + fname(fb) + ', des), ~' + fname(fb) + ')   # B sola' + (s.inter ? '\nrtI <- regTermTest(svyglm(' + rn(cy.k) + ' ~ ' + fname(fa) + ' * ' + fname(fb) + ', des), ~' + fname(fa) + ':' + fname(fb) + ')   # interacción' : '') + '\nprint(list(A_sola=rtAs, B_sola=rtBs, A_tras_B=rtA, B_tras_A=rtB' + (s.inter ? ', interaccion=rtI' : '') + '))');
    }
    return dsgFinish(o, D, code);
  };

  // Pendiente en lenguaje transversal (comparación entre personas, no cambio en una persona); paso de 10 unidades solo si X recorre ≥ 30.
  // E04 (12-dic): una pendiente nula no tiene dirección. Se trata como nula si b = 0 o |r| < 1e-12 (ruido de coma flotante); una pendiente
  // pequeña distinta de cero conserva su signo y gana decimales hasta mostrar su primera cifra significativa (Resultado.numero).
  function slopeIsZero(b, r) { return b === 0 || (Number.isFinite(r) && Math.abs(r) < 1e-12); }
  var FLAT = 'La recta estimada es horizontal. Estos datos no muestran una tendencia lineal; no implica independencia, porque puede haber una relación no lineal (por ejemplo, en U)';
  function slopeRead(cx, cy, b, xs, r) {
    if (slopeIsZero(b, r)) return FLAT;
    var lo = Infinity, hi = -Infinity; xs.forEach(function (v) { if (v < lo) lo = v; if (v > hi) hi = v; });
    var k = hi - lo >= 30 ? 10 : 1, step = k === 10 ? '10 ' + (cx.unit || 'unidades') : (cx.unit ? 'una unidad (' + cx.unit + ')' : 'un punto');
    return 'Las personas con ' + step + ' más de «' + cx.l + '» puntúan, en promedio, ' + window.Resultado.numero(Math.abs(b * k), 2) + (cy.unit ? ' ' + cy.unit : ' puntos') + ' ' + (b > 0 ? 'más' : 'menos') + ' en «' + cy.l + '»';
  }
  function slopeSize(cx, cy, b, r, tail) {
    if (slopeIsZero(b, r)) return FLAT + tail;
    return 'Por cada unidad más de «' + cx.l + '», «' + cy.l + '» ' + (b > 0 ? 'es mayor' : 'es menor') + ' en promedio en ' + window.Resultado.numero(Math.abs(b), 3);
  }
  calc.cor = function (s) {
    var cx = st.ds.byK[s.x], cy = st.ds.byK[s.y];
    if (s.x === s.y) return err('Elija dos variables distintas.');
    var idx = dupes([cx.v, cy.v]), xs = idx.map(function (i) { return cx.v[i]; }), ys = idx.map(function (i) { return cy.v[i]; });
    if (xs.length < 4) return err('Se necesitan al menos 4 pares completos.');
    var r = S.corTest(xs, ys), eff = S.magnitude(r.r, [.1, .3, .5]), o = { tree: 'cor', n: xs.length };
    o.test = 'Correlación r de Pearson'; o.why = 'X numérica · Y numérica'; o.p = r.p;
    o.rawClassic = { r: r.r, t: r.t, df: r.df, p: r.p, lo: r.ci[0], hi: r.ci[1], b: r.b, a: r.a };   // cifras del contraste clásico sin formatear (verificación con R)
    o.editorialClassic={kind:'cor',x:cx.l,y:cy.l,r:r.r,ci:r.ci};
    o.stats = [['r', f(r.r, 3)], ['t (gl ' + r.df + ')', f(r.t, 2)], ['r²', f(r.r * r.r * 100, 1) + ' %']];
    o.svg = chartScatter(xs, ys, r, cx.l, cy.l); o.cap = cx.l + ' × ' + cy.l;
    o.verdict = vdD(r.p, cx, cy, dirCor(cx, cy, r.r)); o.tree = 'r';
    o.read = slopeRead(cx, cy, r.b, xs, r.r) + '. La relación lineal con «' + cx.l + '» da cuenta del ' + f(r.r * r.r * 100, 1) + ' % de la variación de «' + cy.l + '» (r², efecto ' + eff + '); es una asociación, no una causa.' + planning(eff, r.p, cx.l, cy.l);
    o.three = [['Evidencia', 'r = ' + f(r.r, 3) + ', t(' + r.df + ') = ' + f(r.t, 2) + ', p ' + (r.p < .001 ? '< 0,001' : '= ' + f(r.p, 3)) + '; IC 95 % de r: ' + f(r.ci[0], 2) + ' a ' + f(r.ci[1], 2) + '.'],
      ['Tamaño', slopeSize(cx, cy, r.b, r.r, '') + ' (recta: Y = ' + f(r.a, 2) + (slopeIsZero(r.b, r.r) ? '' : ' ' + (r.b < 0 ? '−' : '+') + ' ' + window.Resultado.numero(Math.abs(r.b), 3) + ' X') + '). Se asocia con el ' + f(r.r * r.r * 100, 1) + ' % de la varianza (efecto ' + eff + ').'],
      ['Relevancia', relevance(r.p, eff, 'esta relación') + ' Correlación no implica causalidad.']];
    o.post = '';
    var code = head() + 'cor.test(datos$' + rn(cx.k) + ', datos$' + rn(cy.k) + ')\nsummary(lm(' + rn(cy.k) + ' ~ ' + rn(cx.k) + ', data = datos))';
    var D = dsg('cor', { x: cx.v, y: cy.v });
    if (D && D.ok) {
      var q = D.r, effD = S.magnitude(q.r, [.1, .3, .5]), tD = q.t;
      o.test = 'Correlación de Pearson ponderada (diseño ESS)'; o.p = q.p; o.n = q.n; o.tree = 'r';
      o.editorialClassic = { kind: 'cor', x: cx.l, y: cy.l, r: q.r, ci: q.ci };
      o.raw = { r: q.r, se: q.se, p: q.p, df: q.df, lo: q.ci[0], hi: q.ci[1] };   // cifras sin formatear (verificación con R)
      o.stats = [['r ponderada', f(q.r, 3)], ['EE (Taylor)', f(q.se, 3)], ['r²', f(q.r * q.r * 100, 1) + ' %']];
      if(Number.isFinite(q.kish))o.more=(o.more||[]).concat([['n efectivo Kish (solo pesos)',f(q.kish,0)]]);
      o.svg = chartScatter(xs, ys, { a: q.a, b: q.b }, cx.l, cy.l, 'recta de mínimos cuadrados ponderados (anweight)');
      o.verdict = vdD(q.p, cx, cy, dirCor(cx, cy, q.r));
      o.read = slopeRead(cx, cy, q.b, xs, q.r) + ' (recta ponderada). La relación lineal con «' + cx.l + '» da cuenta del ' + f(q.r * q.r * 100, 1) + ' % de la variación ponderada de «' + cy.l + '» (r², efecto ' + effD + '); es una asociación, no una causa.' + planning(effD, q.p, cx.l, cy.l, true);
      o.three = [['Evidencia', 'r ponderada = ' + f(q.r, 3) + ', EE = ' + f(q.se, 3) + ', t(' + f(q.df, 0) + ') = ' + f(tD, 2) + ' (escala de Fisher), p ' + (q.p < .001 ? '< 0,001' : '= ' + f(q.p, 3)) + '; IC 95 % (delta, escala de Fisher): ' + f(q.ci[0], 2) + ' a ' + f(q.ci[1], 2) + '.'],
        ['Tamaño', slopeSize(cx, cy, q.b, q.r, '') + ' (recta ponderada). Se asocia con el ' + f(q.r * q.r * 100, 1) + ' % de la variación ponderada (efecto ' + effD + ').'],
        ['Relevancia', relevance(q.p, effD, 'esta relación', true) + ' Correlación no implica causalidad.']];
      dsgDone(o, D, 'r = ' + f(r.r, 3) + ', t(' + r.df + ') = ' + f(r.t, 2) + ', p ' + (r.p < .001 ? '< 0,001' : '= ' + f(r.p, 3)));
      o.rSensitivity='dfs<-min(degf(des),mediaess_support(!is.na(datos$'+rn(cx.k)+')&!is.na(datos$'+rn(cy.k)+')))\nif(dfs>0&&se>0&&abs(r)<1){q<-qt(.975,dfs)*se/(1-r^2);print(c(df=dfs,lo=tanh(atanh(r)-q),hi=tanh(atanh(r)+q),p=2*pt(-abs(atanh(r)*(1-r^2)/se),dfs)))}else print("Sensibilidad no estimable")';
      return dsgFinish(o, D, code, dsgSetup() + 'des <- update(des, XX = ' + rn(cx.k) + '^2, YY = ' + rn(cy.k) + '^2, XY = ' + rn(cx.k) + ' * ' + rn(cy.k) + ')\nm <- svymean(~' + rn(cx.k) + ' + ' + rn(cy.k) + ' + XX + YY + XY, des, na.rm = TRUE)\nrc <- svycontrast(m, quote((XY - ' + rn(cx.k) + ' * ' + rn(cy.k) + ') / sqrt((XX - ' + rn(cx.k) + '^2) * (YY - ' + rn(cy.k) + '^2))))   # r ponderada y su EE\nr <- as.numeric(coef(rc)); se <- as.numeric(SE(rc)); g <- degf(des)\nc(r = r, ee = se, p = 2 * pt(-abs(atanh(r) * (1 - r^2) / se), g), lo = tanh(atanh(r) - qt(.975, g) * se / (1 - r^2)), hi = tanh(atanh(r) + qt(.975, g) * se / (1 - r^2)))   # p e IC delta en la misma escala (z de Fisher), con gl de diseño');
    }
    return dsgFinish(o, D, code);
  };

  // ------------------------------------------------------------------ comparación entre países con diseño muestral
  // H18: el diseño solo se certifica si las columnas existen Y son utilizables (peso numérico positivo, identificadores completos, ≥ 2 PSU).
  function designIssue() {
    var F = st.full; if (!F) return 'sin datos';
    var K = ['cntry', 'anweight', 'psu', 'stratum'], miss = K.filter(function (k) { return !F.byK[k]; });
    if (miss.length) return 'faltan las columnas ' + miss.join(', ');
    if (F._dsgIssue !== undefined) return F._dsgIssue;
    // Política única en Manifiesto.validarDiseno (también la del manifiesto descargable): peso numérico, positivo y finito,
    // identificadores completos, ≥ 2 PSU por estrato y ≥ 1 gl; la misma que Survey2.design.
    var issue = window.Manifiesto.validarDiseno(F);
    return (F._dsgIssue = issue);
  }
  function hasDesign() { return !designIssue(); }
  function levelsOf(col) { // niveles presentes en el conjunto completo, en el orden del diccionario
    var present = {}; col.v.forEach(function (x) { if (x !== null) present[x] = 1; });
    var lv = (col.dicLevels || []).filter(function (l) { return present[l]; });
    Object.keys(present).sort(function (a, b) { return a.localeCompare(b, 'en'); }).forEach(function (l) { if (lv.indexOf(l) < 0) lv.push(l); });
    return lv;
  }
  function ctyYCols() { return st.full.cols.filter(function (c) { return !c.hidden && c.k !== 'cntry' && c.nuniq >= 2; }); }
  function ctyGCols() { return st.full.cols.filter(function (c) { return !c.hidden && c.k !== 'cntry' && c.type === 'cat' && c.nuniq >= 2 && c.nuniq <= 30; }); }
  function ctyIndex() { // filas de cada país (se calcula una vez por conjunto)
    if (st.ctyIdx) return st.ctyIdx;
    var cn = st.full.byK.cntry.v, m = {}; cn.forEach(function (c, i) { if (c !== null) (m[c] || (m[c] = [])).push(i); });
    return (st.ctyIdx = m);
  }
  function isCatY(col) { return col.type === 'cat'; }
  function ctyControls(s) {
    var Y = ctyYCols(), G = ctyGCols(), cy = st.full.byK[s.y], h = '', groups = [], gh = '';
    Y.forEach(function (c) { var g = c.g || 'Variables'; if (groups.indexOf(g) < 0) groups.push(g); });
    groups.forEach(function (g) { gh += '<optgroup label="' + esc(g) + '">' + Y.filter(function (c) { return (c.g || 'Variables') === g; }).map(function (c) { return '<option value="' + esc(c.k) + '"' + (c.k === s.y ? ' selected' : '') + '>' + esc(c.l) + '</option>'; }).join('') + '</optgroup>'; });
    h += '<div class="ctl"><span><em>01</em>Variable que se compara (Y)</span><select data-k="y">' + gh + '</select></div>';
    if (cy && isCatY(cy)) h += levelSelect('lv', 'Proporción de la categoría', '02', levelsOf(cy), s.lv);
    h += '<div class="ctl"><span><em>' + (cy && isCatY(cy) ? '03' : '02') + '</em>Brecha entre dos grupos (opcional)</span><select data-k="gx"><option value="">— ninguna: ' + (cy && isCatY(cy) ? 'proporción' : 'media') + ' por país —</option>' + G.filter(function (c) { return c.k !== s.y; }).map(function (c) { return '<option value="' + esc(c.k) + '"' + (c.k === s.gx ? ' selected' : '') + '>' + esc(c.l) + '</option>'; }).join('') + '</select></div>';
    if (s.gx && st.full.byK[s.gx]) { var gl = levelsOf(st.full.byK[s.gx]); h += levelSelect('ga', 'Grupo A', 'A', gl, s.ga) + levelSelect('gb', 'Grupo B (brecha = A − B)', 'B', gl, s.gb); }
    var cs = st.ctys.slice().sort(function (a, b) { return CNAME(a).localeCompare(CNAME(b), 'es'); });
    h += '<div class="ctl"><span><em>RF</em>País de referencia</span><select data-k="ref">' + cs.map(function (c) { return '<option value="' + esc(c) + '"' + (c === s.ref ? ' selected' : '') + '>' + esc(CNAME(c)) + ' (' + c + ')</option>'; }).join('') + '</select></div>';
    var pr = st.meta.ctyPresets || [];
    if (pr.length) h += '<div class="ctl"><span>Ejemplos rápidos</span><div class="chips">' + pr.map(function (q, i) { return '<button type="button" data-cpreset="' + i + '">' + esc(q[0]) + '</button>'; }).join('') + '</div></div>';
    h += '<p class="hint">Estimaciones ponderadas con <code>anweight</code> y errores típicos de diseño (linealización de Taylor con <code>psu</code> y <code>stratum</code>), como <code>survey::svydesign()</code>. Compara los países elegidos en el desplegable de la parte superior (solo la selección).</p>';
    return h;
  }
  function chartCountries(list, ref, eu, o) {
    var L = 150, R = 70, T = 30, B = 34, rowH = 19, pw = W - L - R, hh = T + rowH * list.length + B, lo = Infinity, hi = -Infinity, k = (o.pct || o.pp) ? 100 : 1; curH = hh; curK = 'countries';
    list.forEach(function (q) { lo = Math.min(lo, q.e.ci[0]); hi = Math.max(hi, q.e.ci[1]); });
    if (o.gap) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    lo = Math.min(lo, eu.m); hi = Math.max(hi, eu.m);
    var pad = (hi - lo) * .06 || .5; lo -= pad; hi += pad;
    var X0 = function (v) { return L + (v - lo) / (hi - lo) * pw; }, yEnd = T + rowH * list.length, s = '';
    ticks(lo * k, hi * k, 6).forEach(function (v) { v = v === 0 ? 0 : v; var x = X0(v / k); s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + yEnd + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + txt(x, yEnd + 14, tf(v, (hi - lo) * k) + (o.pct ? ' %' : ''), { a: 'middle', s: 10, op: .6 }); });
    if (o.gap) { var x0 = X0(0); s += '<line x1="' + x0.toFixed(1) + '" y1="' + T + '" x2="' + x0.toFixed(1) + '" y2="' + yEnd + '" stroke="' + DARK + '" stroke-width="1.5"/>'; }
    var xe = X0(eu.m); s += '<line x1="' + xe.toFixed(1) + '" y1="' + (T - 6) + '" x2="' + xe.toFixed(1) + '" y2="' + yEnd + '" stroke="' + GOLD + '" stroke-width="2" stroke-dasharray="5 4"/>' + txt(xe, T - 10, (o.bn || 'conjunto ESS11') + ' ' + f(eu.m * k, 2) + (o.pct ? ' %' : ''), { a: 'middle', s: 9.5, w: 800, c: DARK });
    list.forEach(function (q, i) {
      var y = T + rowH * (i + .5), isRef = q.c === ref, col = isRef ? RED : (q.sig ? DARK : '#7A8B99');
      if (isRef) s += '<rect x="0" y="' + (y - rowH / 2).toFixed(1) + '" width="' + W + '" height="' + rowH + '" fill="' + RED + '" fill-opacity=".08"/>';
      else if (i % 2 === 0) s += '<rect x="0" y="' + (y - rowH / 2).toFixed(1) + '" width="' + W + '" height="' + rowH + '" fill="#F5F0E8" fill-opacity=".55"/>';
      var nm = CNAME(q.c); nm = nm.length > 20 ? nm.slice(0, 19) + '…' : nm;
      s += txt(L - 10, y + 3.8, nm + ' · ' + q.c, { a: 'end', s: 10.5, w: isRef ? 800 : 600, c: isRef ? RED : DARK });
      s += '<line x1="' + X0(q.e.ci[0]).toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + X0(q.e.ci[1]).toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + col + '" stroke-width="2.4" stroke-linecap="round" stroke-opacity=".6"/>';
      s += '<circle cx="' + X0(q.e.m).toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (isRef ? 5.5 : 4.2) + '" fill="' + (q.sig || isRef ? col : '#fff') + '" stroke="' + col + '" stroke-width="1.6"/>';
      s += txt(W - R + 8, y + 3.8, f(q.e.m * k, Math.abs(q.e.m * k) >= 100 ? 0 : 2) + (o.pct ? ' %' : ''), { s: 10.5, w: 800, c: col });
    });
    return s + txt(8, hh - 8, (o.gap ? 'Brecha (A − B) ponderada' : (o.pct ? 'Proporción' : 'Media') + ' ponderada') + ' e IC 95 % de diseño · relleno: difiere de ' + CNAME(ref) + ' (Holm) · línea dorada: ' + (o.bn ? 'conjunto' : 'conjunto ESS11'), { s: 9.5, op: .65, w: 700 });
  }
  function chartNationalBox(d,e) {
    var lo=Math.min(d.min,e.ci[0]), hi=Math.max(d.max,e.ci[1]), pad=(hi-lo||1)*.06;lo-=pad;hi+=pad;
    var X=function(v){return 45+(W-90)*(v-lo)/(hi-lo);}, s='', H=208;curH=H;curK='national';
    function line(x1,y1,x2,y2,c,w){return '<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="'+w+'"/>';}
    function circle(v,y,r,c){return '<circle cx="'+X(v)+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';}
    s+=txt(12,21,'Distribución de respuestas · ponderada (anweight)',{s:12,w:800});
    ticks(lo,hi,7).forEach(function(v){var x=X(v);s+=line(x,42,x,161,'#dedbd6',1)+txt(x,177,tf(v,hi-lo),{a:'middle',s:10});});
    s+=line(X(d.low),75,X(d.high),75,DARK,2)+line(X(d.low),62,X(d.low),88,DARK,2)+line(X(d.high),62,X(d.high),88,DARK,2);
    s+='<rect x="'+X(d.q1)+'" y="56" width="'+Math.max(1,X(d.q3)-X(d.q1))+'" height="38" fill="#e5e9ec" stroke="'+DARK+'"/>'+line(X(d.med),56,X(d.med),94,DARK,2);
    d.extremes.forEach(function(v){s+=circle(v,75,2.4,'#7A8B99');});
    s+=txt(12,115,'Media estimada e IC 95 % de diseño',{s:11,w:700,c:RED});
    s+=line(X(e.ci[0]),136,X(e.ci[1]),136,RED,2.5)+line(X(e.ci[0]),130,X(e.ci[0]),142,RED,2)+line(X(e.ci[1]),130,X(e.ci[1]),142,RED,2)+circle(e.m,136,4.5,RED);
    return s+txt(12,198,'Caja: Q1–Q3 · mediana · bigotes: valores dentro de 1,5 × RIC · puntos: extremos',{s:9.5,op:.75});
  }
  calc.cty = function (s) {
    if (!hasDesign()) return err('Este modo necesita las columnas cntry, anweight, psu y stratum.');
    var F = st.full, cy = F.byK[s.y]; if (!cy) return err('Elija la variable que se compara.');
    var cat = isCatY(cy), lvls = cat ? levelsOf(cy) : null;
    if (cat && lvls.indexOf(s.lv) < 0) s.lv = lvls[lvls.length - 1];
    var y = cat ? cy.v.map(function (x) { return x === null ? null : (x === s.lv ? 1 : 0); }) : cy.v;
    var gap = !!(s.gx && F.byK[s.gx]), gcol = gap ? F.byK[s.gx] : null;
    if (gap) { var gl = levelsOf(gcol); if (gl.indexOf(s.ga) < 0) s.ga = gl[0]; if (gl.indexOf(s.gb) < 0 || s.gb === s.ga) s.gb = gl[gl[0] === s.ga ? 1 : 0]; if (s.ga === s.gb) return err('Elija dos grupos distintos.'); }
    var g = gap ? gcol.v.map(function (x) { return x === s.ga ? 0 : x === s.gb ? 1 : null; }) : null;
    var w = F.byK.anweight.v, hs = S.countryStrata(F.byK.stratum.v,F.byK.cntry.v), cs = F.byK.psu.v, IXall = ctyIndex(), IX = {}, list = [], skipped = [];
    var subset = !ctyIsAll(), eix = null;
    Object.keys(IXall).forEach(function (c) { if (!subset || st.ctys.indexOf(c) >= 0) IX[c] = IXall[c]; });
    if (subset) { eix = []; Object.keys(IX).forEach(function (c) { eix = eix.concat(IX[c]); }); }
    var NC = Object.keys(IX).length, bn = 'Conjunto de ' + NC + ' países' + (st.meta.ess?' ESS':''), bs = st.meta.ess?'Conjunto ESS':'Conjunto del archivo';
    function est(ix) {
      var pk = function (a) { return ix ? ix.map(function (i) { return a[i]; }) : a; };
      return gap ? S.svyGap(pk(y), pk(w), pk(hs), pk(cs), pk(g)) : (cat ? S.svyProp : S.svyMean)(pk(y), pk(w), pk(hs), pk(cs));
    }
    Object.keys(IX).forEach(function (c) { var e = est(IX[c]); if (e && e.se > 0) list.push({ c: c, e: e }); else skipped.push(c); });
    if (skipped.length) return err('Estimación no publicable en la selección completa: incertidumbre no estimable en ' + skipped.map(CNAME).join(', ') + '. Revise la selección.');
    if (!list.length) return err('No hay datos suficientes en la selección.');
    if (list.length === 1) {
      var one = list[0], e = one.e, mul = cat ? 100 : 1, unit1 = cat ? (gap ? ' pp' : ' %') : '';
      var fmt = function (v) { return window.Resultado.numero(v * mul, 2) + unit1; };
      var title = (gap ? 'Brecha ' + s.ga + ' − ' + s.gb + ' · ' : cat ? 'Proporción ' + s.lv + ' · ' : 'Media · ') + cy.l;
      var ci1 = fmt(e.ci[0]) + ' a ' + fmt(e.ci[1]) + (gap && isFinite(e.ci[0]) && isFinite(e.ci[1]) ? ' (' + window.Resultado.marcaIntervalo(e.ci[0], e.ci[1], 0) + ')' : '');
      var title1 = CNAME(one.c) + ': ' + fmt(e.m) + ' (IC 95 % ' + ci1 + ')';
      var code1 = '# ESS11: selección nacional, estimación de diseño\n' +
        'library(survey)\noptions(survey.lonely.psu = "fail")\n' + rRead() +
        'datos <- subset(datos, cntry == ' + rs(one.c) + ')\ndatos$y <- ' + (cat ? 'as.numeric(datos$' + rn(cy.k) + ' == ' + rs(s.lv) + ')' : 'datos$' + rn(cy.k)) + '\n' +
        (gap ? 'datos$g <- factor(datos$' + rn(gcol.k) + ', levels=' + rv([s.ga,s.gb]) + ')\n' : '') +
        'datos$h <- interaction(datos$cntry, datos$stratum, drop=TRUE)\ndes <- svydesign(ids=~psu, strata=~h, weights=~anweight, nest=TRUE, data=datos)\n' +
        (gap ? 'b <- svyby(~y, ~g, subset(des, !is.na(g)), svymean, na.rm=TRUE, covmat=TRUE)\ne <- svycontrast(b, c(1,-1))\n' : cat ? 'e <- svyciprop(~I(y==1), des, method="logit", na.rm=TRUE)\n' : 'e <- svymean(~y, des, na.rm=TRUE)\n') +
        'print(e)\nprint(confint(e, df=degf(des)))\n';
      code1+='\n# Sensibilidad conservadora con la misma varianza Taylor.\nsupport<-function(ok){a<-datos[which(ok),c("h","psu"),drop=FALSE];nrow(unique(a))-length(unique(a$h))}\ndfs<-min(degf(des),'+(gap?'sapply(levels(datos$g),function(g)support(!is.na(datos$y)&datos$g==g))':'support(!is.na(datos$y))')+')\n'+(cat&&!gap?'v<-svymean(~y,des,na.rm=TRUE)':'v<-e')+'\nm<-as.numeric(coef(v));se<-as.numeric(SE(v));if(dfs>0&&se>0){q<-qt(.975,dfs);'+(cat&&!gap?'if(m>0&&m<1){h<-q*se/(m*(1-m));print(c(df=dfs,lo=plogis(qlogis(m)-h),hi=plogis(qlogis(m)+h)))}':'print(c(df=dfs,lo=m-q*se,hi=m+q*se'+(gap?',p=2*pt(-abs(m/se),dfs)':'')+'))')+'}else print("Sensibilidad no estimable")';
      return finish({ countryRows:[{label:CNAME(one.c),m:e.m,se:e.se,lo:e.ci[0],hi:e.ci[1],df:e.df,n:e.n,psu:e.nPsuValid,sensitivity:e.sensitivity}], sensitivity:window.Resultado.sensibilidadPublicacion({rows:[{...e,label:CNAME(one.c)}]}), editorialCountry:{estimate:e.m,cat:cat,gap:gap,a:s.ga,b:s.gb,x:gcol?gcol.l:'',level:s.lv,country:CNAME(one.c)}, tree:null, n:e.n, noP:!gap, p:e.p, cap:title + ' · ' + CNAME(one.c), test:'Estimación nacional · diseño muestral', why:'anweight · Taylor · ESS11', verdict:title1, read: 'Estimación entre respuestas válidas; no implica causalidad.', stats:[['Estimación',fmt(e.m)],['IC 95 %',ci1],['n válido',f(e.n,0)]], more:[['EE de diseño',Number.isFinite(e.se)?f(e.se*mul,cat?2:3)+unit1:''],['gl de diseño',Number.isFinite(e.df)?f(e.df,0):''],['Efecto de diseño (deff)',Number.isFinite(e.deff)?f(e.deff,2):''],['n efectivo de diseño (n / deff)',Number.isFinite(e.deff)&&e.deff>0?f(e.n/e.deff,0):'']], three:[['Precisión',ci1],['Muestra','n válido = ' + e.n + ' de ' + IX[one.c].length],['Alcance','Personas de 15+ años en hogares privados del país seleccionado; no se generaliza a otros países.']], svg:!cat&&!gap?chartNationalBox(S.weightedSummary(IX[one.c].map(function(i){return y[i];}),IX[one.c].map(function(i){return w[i];})),e):chartCountries(list,one.c,e,{pct:cat&&!gap,gap:gap,bn:CNAME(one.c)}), ficha:[['Grados de libertad',String(e.df)],['IC 95 %',ci1]], head:{big:fmt(e.m),small:gap?'Brecha ponderada':cat?'Proporción ponderada':'Media ponderada',body:gap?(window.Resultado.elige(e.p,'Hay evidencia de diferencia entre grupos.','Evidencia insuficiente de diferencia entre grupos.','Contraste no estimable: no puede concluirse sobre diferencias entre grupos.')):'Estimación descriptiva, no un contraste de hipótesis.',fine:gap?'Una diferencia no significativa no demuestra equivalencia.':(!cat?'La media no informa por sí sola de la proporción de respuestas positivas. La caja muestra la dispersión individual.':'El porcentaje se refiere a respuestas válidas, no a todas las personas entrevistadas.'),chips:['IC 95 % ' + ci1,'Cobertura: '+f(e.n/IX[one.c].length*100,1)+' %']} },code1);
    }
    var eu = est(eix), ref = list.some(function (q) { return q.c === s.ref; }) ? s.ref : (list.some(function (q) { return q.c === 'ES'; }) ? 'ES' : list[0].c); s.ref = ref;
    var R0 = list.filter(function (q) { return q.c === ref; })[0], K = list.length, wd = S.waldEqual(list.map(function (q) { return q.e.m; }), list.map(function (q) { return q.e.se; }), list.map(function (q) { return q.e.df; }));
    list.forEach(function (q) { if (q.c === ref) return; q.cmp = S.diffIndep(q.e, R0.e); });
    (function () { var oth = list.filter(function (q) { return q.c !== ref; }), adj = S.holmAdjust(oth.map(function (q) { return q.cmp.p; })); oth.forEach(function (q, i) { q.pb = adj[i]; q.sig = q.pb < .05; }); })();
    list.sort(function (a, b) { return b.e.m - a.e.m; });
    var rank = list.map(function (q) { return q.c; }).indexOf(ref) + 1, up = list.filter(function (q) { return q.sig && q.e.m > R0.e.m; }).length, dn = list.filter(function (q) { return q.sig && q.e.m < R0.e.m; }).length;
    var pct = cat && !gap, kk = cat ? 100 : 1, unit = cat ? ' pp' : (cy.unit ? ' ' + cy.unit : ''), fm = function (v) { return window.Resultado.numero(v * kk, Math.abs(v * kk) >= 100 ? 0 : 2) + (pct ? ' %' : (cat ? ' pp' : '')); };
    var yl = cat ? '«' + cy.l + '» = ' + s.lv : cy.l, what = gap ? 'Brecha en ' + yl.toLowerCase() + ': ' + s.ga + ' − ' + s.gb : (cat ? '% ' + yl : yl);
    var deffs = list.map(function (q) { return q.e.deff; }).filter(isFinite).sort(function (a, b) { return a - b; }), dmed = deffs.length ? deffs[Math.floor(deffs.length / 2)] : NaN;
    var thinC = list.filter(function (q) { var nn = q.e.nA !== undefined ? Math.min(q.e.nA, q.e.nB) : q.e.n, pp = q.e.nA !== undefined ? Math.min(q.e.nPsuA, q.e.nPsuB) : q.e.nPsuValid; return nn < 30 || pp < 2; }).map(function (q) { var g = q.e.nA !== undefined; return CNAME(q.c) + ' (n = ' + (g ? Math.min(q.e.nA, q.e.nB) : q.e.n) + ', ' + (g ? Math.min(q.e.nPsuA, q.e.nPsuB) : q.e.nPsuValid) + ' PSU con datos)'; });
    var o = { tree: null, n: list.reduce(function (z, q) { return z + q.e.n; }, 0), p: wd.p, thin: thinC, noInference: !isFinite(wd.p) };
    o.test = gap ? 'Brecha entre grupos por país · diseño muestral' : (cat ? 'Proporción' : 'Media') + ' por país · diseño muestral';
    o.why = 'Ponderación anweight · errores típicos de Taylor (psu, stratum) · ' + K + ' países';
    o.cap = what + ' · ' + K + ' países';
    var spread = list[0].e.m - list[K - 1].e.m;
    if (gap) {
      var sig0 = list.filter(function (q) { return q.e.p < .05; }).length, sig0b = window.Resultado.familia(S.holmAdjust(list.map(function (q) { return q.e.p; }))).significativos;
      o.stats = [['Brecha en ' + bs.toLowerCase(), fm(eu.m)], ['Países con brecha significativa (Holm)', sig0b + ' / ' + K], [wd.kind === 'F' ? 'Wald F (gl ' + wd.df + '; ' + f(wd.ddf, 0) + ')' : 'Wald χ² (gl ' + wd.df + ')', f(wd.kind === 'F' ? wd.F : wd.stat, 1)]];
      o.verdict = vd(wd.p, 'Se rechaza H₀: la brecha varía entre países', 'No se rechaza H₀: compatible con una brecha común');
      o.read = CNAME(ref) + ': brecha de ' + fm(R0.e.m) + ' (IC 95 % ' + fm(R0.e.ci[0]) + ' a ' + fm(R0.e.ci[1]) + '; p ' + (R0.e.p < .001 ? '< 0,001' : '= ' + f(R0.e.p, 3)) + '), posición puntual ' + rank + ' de ' + K + '. En ' + (subset ? 'el conjunto' : 'el conjunto ESS11') + ' la brecha es ' + fm(eu.m) + ' y es distinta de cero en ' + sig0 + ' países (' + sig0b + ' con Holm). <strong>Implicación práctica</strong>: ' + window.Resultado.elige(wd.p, 'la asociación entre «' + gcol.l.toLowerCase() + '» y este rasgo difiere entre países; no extrapole los resultados de ' + CNAME(ref) + ' sin comprobarla allí.', 'no se detecta heterogeneidad; esto no demuestra equivalencia ni justifica trasladar una segmentación.', 'el contraste de heterogeneidad no es estimable; no extrapole sin comprobación.');
      o.three = [['Evidencia', 'Wald de homogeneidad de la brecha entre los ' + K + ' países: ' + (wd.kind === 'F' ? 'Wald F = ' + f(wd.F, 2) + ', gl = ' + wd.df + ' y ' + f(wd.ddf, 0) : 'χ² = ' + f(wd.stat, 2) + ', gl = ' + wd.df) + ', p ' + (wd.p < .001 ? '< 0,001' : '= ' + f(wd.p, 3)) + '. Cada brecha se contrasta con t de diseño (gl = conglomerados − estratos del país).'],
        ['Tamaño', 'Las brechas van de ' + fm(list[K - 1].e.m) + ' (' + CNAME(list[K - 1].c) + ') a ' + fm(list[0].e.m) + ' (' + CNAME(list[0].c) + '). ' + CNAME(ref) + ' difiere de ' + (up + dn) + ' de ' + (K - 1) + ' países (Holm).'],
        ['Relevancia', o.read.split('<strong>Implicación práctica</strong>: ')[1]],
        ['Diseño', 'Las estimaciones ponderan con anweight y sus errores típicos incorporan estratos y conglomerados. Los contrastes clásicos del modo docente suponen muestreo aleatorio simple sin ponderar y, con conglomeración y ponderación desiguales, suelen subestimar la incertidumbre (no siempre); aquí no se aplican.']];
    } else {
      var tv = 0, tw = 0; (eix || y.map(function (_, i) { return i; })).forEach(function (i) { if (y[i] !== null && isFinite(y[i]) && w[i] > 0) { tw += w[i]; tv += w[i] * (y[i] - eu.m) * (y[i] - eu.m); } });
      var bv = 0, bw = 0; list.forEach(function (q) { bw += q.e.sumW; bv += q.e.sumW * (q.e.m - eu.m) * (q.e.m - eu.m); });
      var eta2 = tv > 0 ? (bv / bw) / (tv / tw) : NaN, eff = S.magnitude(eta2, [.01, .06, .14]);
      o.eff = eff;
      o.stats = [[bs + ' (ponderada)', fm(eu.m)], ['η² entre países', f(eta2, 3)], [wd.kind === 'F' ? 'Wald F (gl ' + wd.df + '; ' + f(wd.ddf, 0) + ')' : 'Wald χ² (gl ' + wd.df + ')', f(wd.kind === 'F' ? wd.F : wd.stat, 1)]];
      o.verdict = vd(wd.p, 'Se rechaza H₀: los países difieren', 'No se rechaza H₀: compatible con un mismo valor en todos los países');
      o.read = CNAME(ref) + ': ' + fm(R0.e.m) + ' (IC 95 % ' + fm(R0.e.ci[0]) + ' a ' + fm(R0.e.ci[1]) + '), posición puntual ' + rank + ' de ' + K + '; ' + bs + ': ' + fm(eu.m) + '. ' + CNAME(ref) + ' queda por debajo de ' + up + (up === 1 ? ' país' : ' países') + ' y por encima de ' + dn + ' (Holm); las diferencias entre medias nacionales representan el ' + f(eta2 * 100, 1) + ' % de la varianza (efecto ' + eff + '). <strong>Implicación práctica</strong>: ' + (!isFinite(wd.p) ? 'el contraste global entre países no es estimable; no concluya sobre diferencias.' : wd.p >= .05 ? 'no hay evidencia de diferencias entre países en este rasgo.' : (eff === 'despreciable' || eff === 'pequeño') ? 'se detectan diferencias entre países, pero una pequeña proporción de la variabilidad individual está asociada con el país; no demuestra equivalencia ni valida una estrategia común.' : 'se observan diferencias de magnitud ' + (eff === 'moderado' ? 'moderada' : eff) + ': no extrapole sin comprobación el perfil de ' + CNAME(ref) + '.');
      o.three = [['Evidencia', 'Wald de igualdad entre los ' + K + ' países (muestras independientes): ' + (wd.kind === 'F' ? 'Wald F = ' + f(wd.F, 2) + ', gl = ' + wd.df + ' y ' + f(wd.ddf, 0) : 'χ² = ' + f(wd.stat, 2) + ', gl = ' + wd.df) + ', p ' + (wd.p < .001 ? '< 0,001' : '= ' + f(wd.p, 3)) + '.'],
        ['Tamaño', 'De ' + fm(list[K - 1].e.m) + ' (' + CNAME(list[K - 1].c) + ') a ' + fm(list[0].e.m) + ' (' + CNAME(list[0].c) + '); rango de ' + f(spread * kk, 2) + unit + '. η² entre países = ' + f(eta2, 3) + ' (' + eff + ').'],
        ['Relevancia', o.read.split('<strong>Implicación práctica</strong>: ')[1].replace(/<[^>]+>/g, '')],
        ['Diseño', 'Efecto de diseño mediano ' + f(dmed, 2) + ': la varianza real es ' + f(dmed, 1) + ' veces la de una muestra aleatoria simple del mismo tamaño (n efectiva ≈ n / deff).']];
    }
    o.three[2][1] = o.three[2][1].replace(/<[^>]+>/g, '');
    // titular del centro: cifra del país de referencia (la resaltada en el gráfico), con su nombre y el contraste con el conjunto
    o.head = { big: fm(eu.m), body:wd.p<.05?'Hay evidencia de diferencias entre países.':'Evidencia insuficiente de diferencias entre países.', fine:'El contraste global no identifica qué pares difieren; consulte Holm. No demuestra equivalencia ni causalidad.' + (thinC.length ? ' ⚠ Base escasa (menos de 30 casos o 2 PSU) en ' + thinC.join(', ') + ': trate esas cifras como inestables.' : ''), small: 'Conjunto seleccionado · ' + (gap ? 'brecha' : cat ? 'proporción' : 'media') + ' ponderada', chips: ['IC 95 % del conjunto: '+fm(eu.ci[0])+' a '+fm(eu.ci[1]), 'Referencia: '+CNAME(ref)] };
    // comparaciones por pares entre todos los países (Holm sobre K(K−1)/2 contrastes): alimentan el modal de la matriz
    var MP = K * (K - 1) / 2, pairs = {}, psig = 0;
    for (var ia = 0; ia < K; ia++) for (var ib = ia + 1; ib < K; ib++) { var dd = S.diffIndep(list[ia].e, list[ib].e), pb2 = NaN; pairs[ia + '_' + ib] = { diff: dd.d, p: dd.p, pb: NaN }; }
    (function () { var ks = Object.keys(pairs), adj = S.holmAdjust(ks.map(function (k) { return pairs[k].p; })); ks.forEach(function (k, i) { pairs[k].pb = adj[i]; if (adj[i] < .05) psig++; }); })();
    window.__ctyb = { list: list, pairs: pairs, m: MP, K: K, kk: kk, pct: pct, gap: gap, cat: cat, what: what, psig: psig, bn: bn };
    o.editorialCountry={estimate:eu.m,cat:cat,gap:gap,a:s.ga,b:s.gb,x:gcol?gcol.l:'',level:s.lv,groups:list.map(q=>({label:CNAME(q.c),mean:q.e.m})),pairs:Object.keys(pairs).map(k=>{var ij=k.split('_').map(Number);return {a:CNAME(list[ij[0]].c),b:CNAME(list[ij[1]].c),p:pairs[k].pb};})};
    o.countryRows=list.map(q=>({label:CNAME(q.c),m:q.e.m,se:q.e.se,lo:q.e.ci[0],hi:q.e.ci[1],df:q.e.df,n:q.e.n,psu:q.e.nPsuValid,sensitivity:q.e.sensitivity})).concat([{label:bn,m:eu.m,se:eu.se,lo:eu.ci[0],hi:eu.ci[1],df:eu.df,n:eu.n,psu:eu.nPsuValid,sensitivity:eu.sensitivity}]);
    var scPairs=Object.keys(pairs).map(k=>{var ij=k.split('_').map(Number),a=list[ij[0]].e,b=list[ij[1]].e,se=Math.sqrt(a.se*a.se+b.se*b.se),df=Math.min(a.sensitivity.df,b.sensitivity.df),m=a.m-b.m,ok=df>0&&se>0,q=ok?S.qt(1-.05/(2*MP),df):NaN;return {a:CNAME(list[ij[0]].c),b:CNAME(list[ij[1]].c),m,p:pairs[k].p,pHolm:pairs[k].pb,sensitivity:{m,se,df,lo:m-q*se,hi:m+q*se,p:ok?S.pT2(m/se,df):NaN,noInference:!ok}};});
    S.holmAdjust(scPairs.map(q=>q.sensitivity.p)).forEach((p,i)=>{scPairs[i].sensitivity.pHolm=p;});o.countryPairs=scPairs;var scdf=list.map(q=>q.e.sensitivity.df),scW=scdf.every(v=>v>0)?S.waldEqual(list.map(q=>q.e.m),list.map(q=>q.e.se),scdf):{p:NaN,noInference:true};o.sensitivity=window.Resultado.sensibilidadPublicacion({rows:list.map(q=>({...q.e,label:CNAME(q.c)})).concat([{...eu,label:bn}]),pairs:scPairs,test:wd,conservativeTest:{...scW,df:scW.ddf??null}},'countryComparison');
    if(o.sensitivity.partial){o.verdict=o.sensitivity.globalStable?o.verdict:'Contraste global no robusto bajo sensibilidad';o.head.body=o.verdict;o.read='<strong>Resultados de referencia.</strong> '+o.read;o.three=o.three.map(q=>['Referencia · '+q[0],q[1]]);}
    o.svg = chartCountries(list, ref, eu, { pct: pct, pp: cat && gap, gap: gap, bn: bn });
    var th = '<tr><th>País</th><th>n</th><th>' + (gap ? 'Brecha' : 'Estimación') + '</th><th>IC 95 %</th><th>EE</th>' + (gap ? '<th>p (≠ 0)</th>' : '<th>deff</th>') + '<th>Δ frente a ' + esc(ref) + '</th><th>p Holm.</th></tr>';
    var rows = list.map(function (q) {
      var isR = q.c === ref, st_ = isR ? ' style="font-weight:800;color:' + RED + '"' : '';
      return '<tr' + st_ + '><td>' + esc(CNAME(q.c)) + ' · ' + q.c + '</td><td>' + f(q.e.n, 0) + '</td><td>' + fm(q.e.m) + '</td><td>' + fm(q.e.ci[0]) + ' a ' + fm(q.e.ci[1]) + '</td><td>' + f(q.e.se * kk, 3) + '</td><td>' + (gap ? fp(q.e.p) : f(q.e.deff, 2)) + '</td><td>' + (isR ? 'referencia' : (q.cmp.d > 0 ? '+' : '−') + f(Math.abs(q.cmp.d) * kk, 2)) + '</td><td' + (q.sig ? ' style="color:' + RED + ';font-weight:800"' : '') + '>' + (isR ? '—' : fp(q.pb)) + '</td></tr>';
    }).join('');
    rows += '<tr style="font-weight:800"><td>' + esc(bn) + '</td><td>' + f(eu.n, 0) + '</td><td>' + fm(eu.m) + '</td><td>' + fm(eu.ci[0]) + ' a ' + fm(eu.ci[1]) + '</td><td>' + f(eu.se * kk, 3) + '</td><td>' + (gap ? fp(eu.p) : f(eu.deff, 2)) + '</td><td>—</td><td>—</td></tr>';
    o.post = '<button type="button" class="bbtn" id="cbtn"><span><b>Comparaciones por pares · Holm</b>' + psig + ' de ' + MP + ' pares de países difieren (p<sub>Holm</sub> &lt; 0,05)</span><i aria-hidden="true">Ver matriz ▸</i></button><b class="post-h" style="margin-top:8px">Estimaciones por país</b><div class="datawrap" style="max-height:300px"><table><thead>' + th + '</thead><tbody>' + rows + '</tbody></table></div>' + (skipped.length ? '<p class="hint">Sin datos suficientes: ' + skipped.map(CNAME).join(', ') + '.</p>' : '') + '<p class="hint" style="margin-top:6px">Δ y p: diferencia con ' + esc(CNAME(ref)) + ' (t de dos muestras independientes con errores típicos de diseño y el menor gl de diseño de los dos países; p ajustado por Holm por pasos sobre la familia de ' + (K - 1) + ' comparaciones frente a la referencia).' + (gap ? '' : ' deff = varianza de diseño / varianza de muestreo aleatorio simple (<code>deff = "replace"</code>).') + '</p>';
    // código R equivalente
    var yR = cat ? 'as.numeric(datos$' + rn(cy.k) + ' == ' + rs(s.lv) + ')' : 'datos$' + rn(cy.k);
    var code = 'library(survey)\noptions(survey.lonely.psu = "fail")\n' + rRead() + (subset ? 'datos <- subset(datos, cntry %in% ' + rv(Object.keys(IX).sort()) + ')   # países elegidos\n' : '');
    code += 'datos$y <- ' + yR + (cat ? '   # 1 = «' + s.lv + '», 0 = otra categoría' : '') + '\n';
    if (gap) code += 'datos$g <- factor(datos$' + rn(gcol.k) + ', levels = ' + rv([s.ga, s.gb]) + ')   # brecha = A − B\n';
    code += 'datos$h <- interaction(datos$cntry, datos$stratum, drop=TRUE)\ndes <- svydesign(ids = ~psu, strata = ~h, weights = ~anweight, nest = TRUE, data = datos)\n';
    if (gap) code += 'est <- function(d) {\n  b <- svyby(~y, ~g, subset(d, !is.na(g)), svymean, na.rm = TRUE, covmat = TRUE)\n  k <- svycontrast(b, c(1, -1))\n  c(est = unname(coef(k)), ee = unname(SE(k)), gl = degf(d))\n}\n';
    else code += 'est <- function(d) {\n  e <- svymean(~y, d, na.rm = TRUE, deff = "replace")\n  c(est = unname(coef(e)), ee = unname(SE(e)), deff = unname(deff(e)), gl = degf(d))\n}\n';
    code += 'est(des)                                   # ' + bn + '\ntab <- t(sapply(sort(unique(datos$cntry)), function(p) est(subset(des, cntry == p))))\n';
    code += 'q <- qt(0.975, tab[, "gl"])\n' + (cat && !gap ? 'm <- tab[, "est"]; h <- q * tab[, "ee"] / (m * (1-m))\ntab <- cbind(tab, li = plogis(qlogis(m)-h), ls = plogis(qlogis(m)+h))\n' : 'tab <- cbind(tab, li = tab[, "est"] - q * tab[, "ee"], ls = tab[, "est"] + q * tab[, "ee"])\n');
    if (gap) code += 'tab <- cbind(tab, p = 2 * pt(-abs(tab[, "est"] / tab[, "ee"]), tab[, "gl"]))   # brecha ≠ 0\n';
    code += 'round(tab[order(-tab[, "est"]), ], 4)\n# Wald de igualdad entre países (muestras independientes: estratos disjuntos), F de Welch con gl de diseño por país\nw <- 1 / tab[, "ee"]^2; W <- sum(w); mb <- sum(w * tab[, "est"]) / W\nX2 <- sum(w * (tab[, "est"] - mb)^2); k <- nrow(tab)\nlam <- sum((1 - w / W)^2 / tab[, "gl"])\nFw <- (X2 / (k - 1)) / (1 + 2 * (k - 2) / (k^2 - 1) * lam); gl2 <- (k^2 - 1) / (3 * lam)   # F de Welch; gl del denominador de Welch\nc(F = Fw, gl1 = k - 1, gl2 = gl2, p = pf(Fw, k - 1, gl2, lower.tail = FALSE))\n';
    code += '# ' + CNAME(ref) + ' frente a cada país (t con el menor gl de los dos países, Holm)\nr <- ' + rs(ref) + '; o <- rownames(tab) != r\ndif <- (tab[, "est"] - tab[r, "est"])[o]; ee <- sqrt(tab[o, "ee"]^2 + tab[r, "ee"]^2); gl <- pmin(tab[o, "gl"], tab[r, "gl"])\np <- 2 * pt(-abs(dif / ee), gl)\nrefcmp <- cbind(dif, p, p.holm = p.adjust(p, "holm", n = length(p)))\nround(refcmp, 4)';
    code+='\n# Sensibilidad conservadora por país y conjunto; mismos EE Taylor.\nsupport <- function(ok){a<-datos[which(ok),c("h","psu"),drop=FALSE];nrow(unique(a))-length(unique(a$h))}\nsc_df <- function(ok,gl) min(gl,'+(gap?'sapply(levels(datos$g),function(g) support(ok & datos$g==g))':'support(ok)')+')\ndfs<-sapply(rownames(tab),function(cn)sc_df(!is.na(datos$y)&datos$cntry==cn,tab[cn,"gl"]))\nsc_ci<-function(m,se,df,alpha=.05){if(df<=0||!is.finite(se)||se<=0)return(c(df=df,lo=NA,hi=NA,p=NA));q<-qt(1-alpha/2,df);'+(cat&&!gap?'if(m<=0||m>=1)return(c(df=df,lo=NA,hi=NA,p=NA));h<-q*se/(m*(1-m));c(df=df,lo=plogis(qlogis(m)-h),hi=plogis(qlogis(m)+h),p=NA)':'c(df=df,lo=m-q*se,hi=m+q*se,p=2*pt(-abs(m/se),df))')+'}\nsc_country<-t(sapply(seq_len(k),function(i)sc_ci(as.numeric(tab[i,"est"]),as.numeric(tab[i,"ee"]),as.numeric(dfs[i]))));print(sc_country)\ne<-est(des);print(sc_ci(e["est"][[1]],e["ee"][[1]],sc_df(!is.na(datos$y),e["gl"])))\nif(all(dfs>0)){lam_s<-sum((1-w/W)^2/dfs);F_s<-(X2/(k-1))/(1+2*(k-2)/(k^2-1)*lam_s);gl_s<-(k^2-1)/(3*lam_s);print(c(F=F_s,df=gl_s,p=pf(F_s,k-1,gl_s,lower.tail=FALSE)))}else print("Contraste conjunto no estimable")\npr<-combn(k,2);MP<-ncol(pr);sc_pairs<-t(apply(pr,2,function(i){m<-as.numeric(tab[i[1],"est"]-tab[i[2],"est"]);se<-sqrt(sum(tab[i,"ee"]^2));df<-min(dfs[i]);if(df<=0||se<=0)return(c(df=df,lo=NA,hi=NA,p=NA));q<-qt(1-.05/(2*MP),df);c(df=df,lo=m-q*se,hi=m+q*se,p=2*pt(-abs(m/se),df))}));print(cbind(sc_pairs,p_holm=p.adjust(sc_pairs[,"p"],"holm",n=MP)))';
    return finish(o, code);
  };

  // ------------------------------------------------------------------ tercera variable: control e interacción
  var ZMAX = 6;
  function zSpec(s) {
    var zc = st.ds.byK[s.z]; if (!zc) return null;
    var num = zc.type === 'num' && zc.nuniq > 2 && s.zm !== 'cat';
    return { col: zc, num: num, fac: num ? null : factorOf(zc) };
  }
  function zDefaultMode(zc) { return zc.type === 'num' && zc.nuniq > 6 ? 'num' : 'cat'; }
  function factorialSettings() {
    if (st.mode !== 'manual' || st.tab !== 'anova') return null;
    var s = st.sel, z = zSpec(s);
    return z && !z.num ? { y: s.y, a: s.x, b: s.z, inter: !!s.zi } : null;
  }
  function addFactorialCharts(o, s) {
    var mainH = curH, mainKind = curK;
    try {
      var first = calc.anova({ y: s.y, x: s.a });
      if (!first.error) {
        var scope = 'Primer factor por separado · n = ' + f(first.n, 0);
        var note = 'Incluye las respuestas válidas del resultado y del primer factor, con independencia de si hay respuesta en el segundo factor.';
        if (!first.dsg) note += ' Cifras descriptivas de la muestra sin ponderar.';
        var caution = first.sensitivity;
        if (caution && (caution.blocked || caution.partial)) note += ' ' + caution.notice;
        o.charts2 = [{ kind: curK, title: 'Medias · ' + scope, note: note, svg: first.svg, h: curH }];
        (first.charts2 || []).forEach(function (chart) {
          o.charts2.push(Object.assign({}, chart, {
            title: chart.title + ' · ' + scope,
            note: chart.note + ' ' + note,
            exportTitle: first.cap,
            exportN: first.n,
            exportReliability: reliability(first),
            exportName: 'mediaESS_anova_primer_factor_pares'
          }));
        });
      }
    } catch (e) {
      o.post += '<p class="hint">No se pudo calcular el gráfico del primer factor por separado.</p>';
    } finally {
      curH = mainH; curK = mainKind;
    }
    if (o.sampleProfile && !o.primarySampleProfile) (o.charts2 || (o.charts2 = [])).push(o.sampleProfile);
  }
  function pTxt(p) { return p < .001 ? 'p < 0,001' : 'p = ' + f(p, 3); }
  // clasificación del cambio al introducir la tercera variable
  function classify(o) { // {pB, pA, pI, eB, eA, xl, zl, noInf, why}
    if (o.noInf) return {d:o,k:'ns',h:'Contraste condicionado no estimable',t:o.why};
    if (Number.isFinite(o.pI) && o.pI < .05) return {d:o,k:'mod',h:'Interacción detectable',t:'El contraste de interacción aporta evidencia de heterogeneidad según «'+o.zl+'» ('+pTxt(o.pI)+'). Examine los efectos simples y su incertidumbre; no implica causalidad.'};
    return {d:o,k:'ns',h:'Comparación descriptiva antes y después del ajuste',t:'Contraste inicial ('+pTxt(o.pB)+') y condicionado por «'+o.zl+'» ('+pTxt(o.pA)+'). Cruzar el umbral de significación no demuestra un cambio de efecto. Las métricas pueden no ser comparables; para evaluar un cambio se necesita un contraste directo con incertidumbre. No identifica confusión, mediación ni causalidad.'};
  }
  // Resumen de la tercera variable para titular, texto divulgativo y redacción académica (antes solo figuraba en la barra lateral).
  function ctlInfo(c, tab, yl) {
    var d = c.cl && c.cl.d; if (!d) return null;
    var eff = tab === 'cor' ? '|r|' : tab === 'chi' ? 'V de Cramér' : 'η² parcial', hasI = Number.isFinite(d.pI), sig = d.pA < .05, mod = hasI && d.pI < .05;
    var pr = function (p) { return pTxt(p); }, es = function (v) { return f(v, 3); };
    var tech = 'Control por «' + d.zl + '»' + (c.dsg ? ' con el diseño muestral del ESS' : ' (contraste clásico, sin diseño muestral; exploratorio)') + ' sobre ' + f(c.n, 0) + ' casos con datos en las tres variables: sin controlar, ' + pr(d.pB) + ' (' + eff + ' = ' + es(d.eB) + '); tras controlar, ' + pr(d.pA) + ' (' + eff + ' = ' + es(d.eA) + ')' +
      (hasI ? '; interacción «' + d.xl + '» × «' + d.zl + '»: ' + pr(d.pI) + (mod ? ', con evidencia de que la asociación varía según «' + d.zl + '»' : ', sin evidencia de que la asociación varíe según «' + d.zl + '»') : '') + '.';
    var plain = 'Al tener en cuenta «' + d.zl + '», ' + window.Resultado.elige(d.pA,'se detecta asociación de «' + d.xl + '» con «' + yl + '»','no se detecta una asociación clara de «' + d.xl + '» con «' + yl + '»','no es estimable el contraste ajustado de «'+d.xl+'» con «'+yl+'»') + ' (' + pr(d.pA) + ')' +
      (hasI ? (mod ? '; además, el patrón difiere según «' + d.zl + '» (interacción, ' + pr(d.pI) + (tab === 'chi' ? '; Breslow-Day, en razones de odds' : '') + ')' : '; no hay evidencia de que el patrón difiera según «' + d.zl + '» (interacción, ' + pr(d.pI) + (tab === 'chi' ? '; Breslow-Day, en razones de odds' : '') + ')') : '') + '.' + (c.dsg ? '' : ' Este control es exploratorio, sin diseño muestral.');
    return { z: d.zl, x: d.xl, k: c.cl.k, design: !!c.dsg, raw: c.ctlRaw || null, interaction: hasI, tech: tech, plain: plain, n:c.n, pB:d.pB,pA: d.pA, pI: d.pI,eB:d.eB,eA:d.eA,effectMetric:eff };
  }
  function ctlCard(zl, head, rows, cl, intro) {
    return '<div class="ctlcard"><b class="post-h">Control por «' + esc(zl) + '»</b>' + (intro ? '<p class="hint" style="margin:0 0 5px">' + intro + '</p>' : '') +
      '<table class="res"><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="r"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.c.map(function (c, i) { return '<td class="' + (i ? 'r ' : '') + (r.sig && r.sig[i] ? 's' : '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table><div class="ctlv ' + cl.k + '"><b>' + cl.h + '</b> · ' + cl.t + '</div></div>';
  }
  function control(o, s) {
    var m = o.manual, Z = zSpec(s); if (!m || !Z) return err('No se puede añadir la variable de control a este contraste.');
    var b = m.sel, zc = Z.col, tab = m.tab;
    if (zc.k === b.x || zc.k === b.y) return err('La tercera variable debe ser distinta de X e Y.');
    if (tab === 'chi' && b.gof) return err('La bondad de ajuste no admite tercera variable.');
    if (!Z.num && Z.fac.levels.length > ZMAX + 4 && zc.type === 'cat') return err('«' + zc.l + '» tiene demasiados niveles (' + Z.fac.levels.length + ') para usarla como control.');
    var fn = tab === 't' || tab === 'anova' ? (Z.num ? ctlAncova : ctlTwoWay) : tab === 'cor' ? (Z.num ? ctlPartial : ctlModCor) : tab === 'chi' ? ctlStrata : null;
    if (!fn) return err('Este contraste no admite tercera variable.');
    var r = fn(o, s, b, Z, tab);
    if (r.error || tab === 'chi') return r;
    try { return ctlDesign(r, s, b, Z, tab); } catch (e) { r.dsgFail = e.message; return r; }
  }
  // Tercera variable con el diseño del ESS: svyglm(Y ~ Z + X [+ X:Z]) y F de Wald por término (gl de residuo del modelo).
  function ctlDesign(r, s, b, Z, tab) {
    var cy = st.ds.byK[b.y], cx = st.ds.byK[b.x], zc = Z.col, X, fx = null, XR, xName;
    if (tab === 'cor') { X = { t: 'num', v: cx.v }; xName = rn(cx.k); XR = ''; }
    else { var g = grpSetup(b, tab); fx = g.fx; X = { t: 'cat', v: lab(fx), lv: fx.levels }; xName = tab === 't' ? 'G' : fname(factorOf(cx)); XR = rFactor(factorOf(cx)) + '\n' + (tab === 't' ? 'datos$G <- factor(' + rRef(factorOf(cx)) + ', levels = ' + rv([b.l1, b.l2]) + ')   # solo los dos grupos comparados\n' : ''); }
    var zv = Z.num ? { t: 'num', v: zc.v } : { t: 'cat', v: lab(Z.fac), lv: Z.fac.levels }, zName = Z.num ? rn(zc.k) : fname(factorOf(zc));
    var D = dsg('ctl', { y: cy.v, x: X, z: zv, inter: !!s.zi });
    if (!D) return r; if (!D.ok) { r.dsgFail = D.why; return r; }
    var q = D.r, xl = esc(cx.k), zl = esc(zc.k), gl = function (t) { return t.q + '; ' + f(t.df, 0); };
    var cl = classify({ pB: q.xAlone.p, pA: q.xGivenZ.p, pI: q.inter ? q.inter.p : NaN, eB: q.xAlone.eta2p, eA: q.xGivenZ.eta2p, xl: cx.l, zl: zc.l });
    var rows = [{ c: [xl + ' sola', gl(q.xAlone), f(q.xAlone.F, 2), fp(q.xAlone.p), f(q.xAlone.eta2p, 3)], sig: { 3: q.xAlone.p < .05 } },
      { c: [zl + (Z.num ? ' <i>(covariable)</i>' : ''), gl(q.z), f(q.z.F, 2), fp(q.z.p), f(q.z.eta2p, 3)], sig: { 3: q.z.p < .05 } },
      { c: [xl + ' <i>tras ' + zl + '</i>', gl(q.xGivenZ), f(q.xGivenZ.F, 2), fp(q.xGivenZ.p), f(q.xGivenZ.eta2p, 3)], sig: { 3: q.xGivenZ.p < .05 }, cls: 'key' }];
    if (q.inter) rows.push({ c: [xl + ' × ' + zl, gl(q.inter), f(q.inter.F, 2), fp(q.inter.p), f(q.inter.eta2p, 3)], sig: { 3: q.inter.p < .05 } });
    if (q.rPartial !== undefined) rows.push({ c: ['r parcial ponderada de «' + xl + '» con «' + esc(cy.k) + '»', '', f(q.rPartial, 3), '', ''] });
    r.n = q.n; r.dsg = true; r.cl = cl; r.ctlRaw = { xAlone: q.xAlone, z: q.z, xGivenZ: q.xGivenZ, inter: q.inter || null };
    r.post = ctlCard(zc.l, ['Término', 'gl', 'F', 'p', 'η² parcial'], rows, cl, 'Con el diseño del ESS: Wald F de «' + zl + '» y «' + xl + '» en <code>svyglm</code> (ponderación, estratos y conglomerados). Los gráficos muestran la muestra sin ponderar.');
    r.three = ['Control', 'Con diseño, sin controlar, «' + cx.k + '»: F = ' + f(q.xAlone.F, 2) + ', ' + pTxt(q.xAlone.p) + '. Tras «' + zc.k + '»: F = ' + f(q.xGivenZ.F, 2) + ', ' + pTxt(q.xGivenZ.p) + (q.inter ? '; interacción: ' + pTxt(q.inter.p) : '') + '. ' + cl.t];
    var base = dsgSetup() + 'des <- subset(des, !is.na(' + rn(cy.k) + ') & !is.na(' + xName + ') & !is.na(' + zName + '))   # misma muestra para todos los modelos\n';
    r.code = XR + rFactor(factorOf(zc)) + '\n' + base + 'fit <- svyglm(' + rn(cy.k) + ' ~ ' + zName + ' + ' + xName + ', des)\nregTermTest(fit, ~' + xName + ')   # X tras Z (modelo aditivo, como el panel)\n' + (s.zi ? '# Con X:Z en el modelo, el coeficiente de X sería el efecto de X con Z = 0' + (Z.num ? '' : ' (su categoría de referencia)') + ', no el efecto «tras Z»: la interacción se contrasta en un modelo aparte\nfitI <- svyglm(' + rn(cy.k) + ' ~ ' + zName + ' * ' + xName + ', des)\nregTermTest(fitI, ~' + zName + ':' + xName + ')   # interacción\n' : '') + 'regTermTest(svyglm(' + rn(cy.k) + ' ~ ' + xName + ', des), ~' + xName + ')   # X sola\nregTermTest(svyglm(' + rn(cy.k) + ' ~ ' + zName + ', des), ~' + zName + ')   # Z\n\n# --- Control clásico, sin diseño (solo orientativo) ---\n' + r.code;
    return r;
  }
  function grpSetup(b, tab) { // Y numérica, X factor (en t, restringido a los dos grupos elegidos)
    var cy = st.ds.byK[b.y], cx = st.ds.byK[b.x], fx = factorOf(cx);
    if (tab === 't') { var i1 = fx.levels.indexOf(b.l1), i2 = fx.levels.indexOf(b.l2); fx = { codes: fx.codes.map(function (c) { return c === i1 ? 0 : c === i2 ? 1 : null; }), levels: [b.l1, b.l2] }; }
    return { cy: cy, cx: cx, fx: fx };
  }
  function sampleFactorProfile(y, A, B, grid) {
    var marg = cellGrid(y, A.codes, y.map(function () { return 0; }), A.levels.length, 1)[0];
    var series = B.levels.map(function (l, j) { return { label: l, color: PALETTE[j % PALETTE.length], pts: grid[j] }; });
    series.push({ label: 'Total', color: DARK, dash: true, pts: marg });
    return chartLines(A.levels, series, { note: 'Media e IC 95 % por nivel de Z · línea discontinua: total, sin controlar' });
  }
  function ctlTwoWay(o, s, b, Z, tab) {
    var g = grpSetup(b, tab), cy = g.cy, cx = g.cx, zc = Z.col, fz = Z.fac;
    var idx = dupes([cy.v, g.fx.codes, fz.codes]), y = idx.map(function (i) { return cy.v[i]; });
    var A = compactF(idx.map(function (i) { return g.fx.codes[i]; }), g.fx.levels), B = compactF(idx.map(function (i) { return fz.codes[i]; }), fz.levels);
    if (A.levels.length < 2 || B.levels.length < 2) return err('X y la variable de control necesitan al menos dos niveles con datos.');
    if (B.levels.length > ZMAX) return err('«' + zc.l + '» tiene ' + B.levels.length + ' niveles; el gráfico admite hasta ' + ZMAX + '. Agrúpela o elija otra variable.');
    var cA = S.dummies(A.codes, A.levels.length), cB = S.dummies(B.codes, B.levels.length);
    var mB = S.lmSequential(y, [{ name: cx.k, cols: cA }]);
    var terms = [{ name: zc.k, cols: cB }, { name: cx.k, cols: cA }]; if (s.zi) terms.push({ name: cx.k + ':' + zc.k, cols: S.interaction(cA, cB) });
    var mm = S.lmSequential(y, terms), rz = mm.rows[0], rx = mm.rows[1], ri = s.zi ? mm.rows[2] : null;
    var cl = classify({ pB: mB.rows[0].p, pA: rx.p, pI: ri ? ri.p : NaN, eB: mB.rows[0].eta2p, eA: rx.eta2p, xl: cx.l, zl: zc.l, noInf: mm.noInference || rx.aliased, why: rx.aliased ? '«' + zc.l + '» reproduce la agrupación de «' + cx.l + '»: no puede separarse la contribución de cada una. Elija otra variable de control.' : mm.noInference ? 'Sin varianza residual (' + mm.reason + '): se describen las medias, pero no puede estimarse la incertidumbre del contraste condicionado.' : '' });
    var rows = [{ c: [esc(cx.k) + ' sola', mB.rows[0].df, f(mB.rows[0].F, 2), fp(mB.rows[0].p), f(mB.rows[0].eta2p, 3)], sig: { 3: mB.rows[0].p < .05 } },
      { c: [esc(zc.k), rz.df, f(rz.F, 2), fp(rz.p), f(rz.eta2p, 3)], sig: { 3: rz.p < .05 } },
      { c: [esc(cx.k) + ' <i>tras ' + esc(zc.k) + '</i>', rx.df, f(rx.F, 2), fp(rx.p), f(rx.eta2p, 3)], sig: { 3: rx.p < .05 }, cls: 'key' }];
    if (ri) rows.push({ c: [esc(cx.k) + ' × ' + esc(zc.k), ri.df, f(ri.F, 2), fp(ri.p), f(ri.eta2p, 3)], sig: { 3: ri.p < .05 } });
    var grid = cellGrid(y, A.codes, B.codes, A.levels.length, B.levels.length);
    var r = { n: y.length, cl: cl, svg: sampleFactorProfile(y, A, B, grid), cap: cy.l + ' · ' + cx.l.toLowerCase() + ' × ' + zc.l.toLowerCase() };
    r.post = ctlCard(zc.l, ['Término', 'gl', 'F', 'p', 'η² parcial'], rows, cl, 'Modelo secuencial: «' + esc(zc.k) + '» entra primero y «' + esc(cx.k) + '» se evalúa después.');
    r.three = ['Control', 'Sin controlar, «' + cx.k + '»: F = ' + f(mB.rows[0].F, 2) + ', ' + pTxt(mB.rows[0].p) + '. Tras «' + zc.k + '»: F = ' + f(rx.F, 2) + ', ' + pTxt(rx.p) + (ri ? '; interacción: ' + pTxt(ri.p) : '') + '. ' + cl.t];
    var fa = rFactor(factorOf(cx)), fzc = rFactor(factorOf(zc));
    r.code = (tab === 't' ? '# se mantienen solo los dos grupos comparados\n' : '') + fa + '\n' + fzc + '\n' + 'mod <- aov(' + rn(cy.k) + ' ~ ' + fname(factorOf(zc)) + ' + ' + fname(factorOf(cx)) + (s.zi ? ' + ' + fname(factorOf(zc)) + ':' + fname(factorOf(cx)) : '') + ', data = datos)\nanova(mod)   # ' + cx.k + ' se evalúa tras ' + zc.k + '\nwith(datos, interaction.plot(' + rRef(factorOf(cx)).replace('datos$', '') + ', ' + rRef(factorOf(zc)).replace('datos$', '') + ', ' + rn(cy.k) + '))';
    return r;
  }
  function ctlAncova(o, s, b, Z, tab) {
    var g = grpSetup(b, tab), cy = g.cy, cx = g.cx, zc = Z.col;
    var idx = dupes([cy.v, g.fx.codes, zc.v]), y = idx.map(function (i) { return cy.v[i]; }), zv = idx.map(function (i) { return zc.v[i]; });
    var A = compactF(idx.map(function (i) { return g.fx.codes[i]; }), g.fx.levels);
    if (A.levels.length < 2) return err('X necesita al menos dos niveles con datos.');
    var cA = S.dummies(A.codes, A.levels.length), mB = S.lmSequential(y, [{ name: cx.k, cols: cA }]);
    var terms = [{ name: zc.k, cols: [zv] }, { name: cx.k, cols: cA }]; if (s.zi) terms.push({ name: cx.k + ':' + zc.k, cols: S.interaction(cA, [zv]) });
    var mm = S.lmSequential(y, terms), rz = mm.rows[0], rx = mm.rows[1], ri = s.zi ? mm.rows[2] : null;
    var cl = classify({ pB: mB.rows[0].p, pA: rx.p, pI: ri ? ri.p : NaN, eB: mB.rows[0].eta2p, eA: rx.eta2p, xl: cx.l, zl: zc.l, noInf: mm.noInference || rx.aliased, why: rx.aliased ? '«' + zc.l + '» reproduce la agrupación de «' + cx.l + '»: no puede separarse la contribución de cada una. Elija otra variable de control.' : mm.noInference ? 'Sin varianza residual (' + mm.reason + '): se describen las medias, pero no puede estimarse la incertidumbre del contraste condicionado.' : '' });
    var rows = [{ c: [esc(cx.k) + ' sola', mB.rows[0].df, f(mB.rows[0].F, 2), fp(mB.rows[0].p), f(mB.rows[0].eta2p, 3)], sig: { 3: mB.rows[0].p < .05 } },
      { c: [esc(zc.k) + ' <i>(covariable)</i>', rz.df, f(rz.F, 2), fp(rz.p), f(rz.eta2p, 3)], sig: { 3: rz.p < .05 } },
      { c: [esc(cx.k) + ' <i>ajustada por ' + esc(zc.k) + '</i>', rx.df, f(rx.F, 2), fp(rx.p), f(rx.eta2p, 3)], sig: { 3: rx.p < .05 }, cls: 'key' }];
    if (ri) rows.push({ c: [esc(cx.k) + ' × ' + esc(zc.k) + ' <i>(pendientes)</i>', ri.df, f(ri.F, 2), fp(ri.p), f(ri.eta2p, 3)], sig: { 3: ri.p < .05 } });
    var zlo = Math.min.apply(null, zv), zhi = Math.max.apply(null, zv), groups = [], common = null;
    if (!s.zi) { var dm = S.dummies(A.codes, A.levels.length); common = S.olsFit(y, [zv].concat(dm)); }
    A.levels.forEach(function (l, j) {
      var xs = [], ys = []; A.codes.forEach(function (c, i) { if (c === j) { xs.push(zv[i]); ys.push(y[i]); } });
      var ab = common ? { a: common.beta[0] + (j > 0 ? common.beta[1 + j] : 0), b: common.beta[1] } : (function () { var r = S.corTest(xs, ys); return { a: r.a, b: r.b }; })();
      groups.push({ label: l, color: PALETTE[j % PALETTE.length], xs: xs, ys: ys, a: ab.a, b: ab.b, x0: zlo, x1: zhi });
    });
    var r = { n: y.length, cl: cl, svg: chartSlopes(groups, zc.l, cy.l, 'Una recta por grupo de X · ' + (s.zi ? 'pendientes libres' : 'pendiente común (ANCOVA)')), cap: cy.l + ' · ' + cx.l.toLowerCase() + ' ajustada por ' + zc.l.toLowerCase() };
    r.post = ctlCard(zc.l, ['Término', 'gl', 'F', 'p', 'η² parcial'], rows, cl, 'ANCOVA secuencial: la covariable «' + esc(zc.k) + '» entra primero.');
    r.three = ['Control', 'Sin controlar, «' + cx.k + '»: F = ' + f(mB.rows[0].F, 2) + ', ' + pTxt(mB.rows[0].p) + '. Ajustando por «' + zc.k + '»: F = ' + f(rx.F, 2) + ', ' + pTxt(rx.p) + (ri ? '; interacción: ' + pTxt(ri.p) : '') + '. ' + cl.t];
    r.code = rFactor(factorOf(cx)) + '\nmod <- lm(' + rn(cy.k) + ' ~ ' + rn(zc.k) + ' + ' + fname(factorOf(cx)) + (s.zi ? ' + ' + rn(zc.k) + ':' + fname(factorOf(cx)) : '') + ', data = datos)\nanova(mod)   # ANCOVA secuencial: ' + cx.k + ' se evalúa tras ' + zc.k;
    return r;
  }
  function ctlPartial(o, s, b, Z) {
    var cx = st.ds.byK[b.x], cy = st.ds.byK[b.y], zc = Z.col, idx = dupes([cx.v, cy.v, zc.v]);
    var xs = idx.map(function (i) { return cx.v[i]; }), ys = idx.map(function (i) { return cy.v[i]; }), zv = idx.map(function (i) { return zc.v[i]; });
    if (xs.length < 6) return err('Se necesitan al menos 6 casos completos.');
    var partial = S.partialCor(xs,ys,zv);
    if (![partial.rxz,partial.ryz].every(v=>Number.isFinite(v)&&1-v*v>1e-12)) return err('La variable de control es constante o redundante. Elija otra variable.');
    var pc = partial, biv = S.corTest(xs, ys), mm = null, ri = null;
    if (s.zi) { mm = S.lmSequential(ys, [{ name: 'x', cols: [xs] }, { name: 'z', cols: [zv] }, { name: 'xz', cols: [xs.map(function (v, i) { return v * zv[i]; })] }]); ri = mm.rows[2]; }
    var cl = classify({ pB: biv.p, pA: pc.p, pI: ri ? ri.p : NaN, eB: Math.abs(biv.r), eA: Math.abs(pc.r), xl: cx.l, zl: zc.l });
    var rows = [{ c: ['r de «' + esc(cx.k) + '» e «' + esc(cy.k) + '»', f(biv.r, 3), fp(biv.p)], sig: { 2: biv.p < .05 } },
      { c: ['r parcial, controlando «' + esc(zc.k) + '»', f(pc.r, 3), fp(pc.p)], sig: { 2: pc.p < .05 }, cls: 'key' },
      { c: ['r con «' + esc(zc.k) + '» (X · Y)', f(pc.rxz, 2) + ' · ' + f(pc.ryz, 2), '—'] }];
    if (ri) rows.push({ c: [esc(cx.k) + ' × ' + esc(zc.k) + ' <i>(moderación)</i>', 'F = ' + f(ri.F, 2), fp(ri.p)], sig: { 2: ri.p < .05 } });
    var r = { n: xs.length, cl: cl };
    if (s.zi) { // pendientes simples a −1 DE, media y +1 DE de Z
      var fit = S.olsFit(ys, [xs, zv, xs.map(function (v, i) { return v * zv[i]; })]), mz = S.mean(zv), sz = Math.sqrt(S.variance(zv)), xlo = Math.min.apply(null, xs), xhi = Math.max.apply(null, xs);
      var gr = [[-1, zc.k + ' −1 DE', SLATE], [0, zc.k + ' media', GOLD], [1, zc.k + ' +1 DE', RED]].map(function (q) { var z0 = mz + q[0] * sz; return { label: q[1] + ' (' + tf(z0, 20) + ')', color: q[2], xs: q[0] === 0 ? xs : [], ys: q[0] === 0 ? ys : [], faint: true, a: fit.beta[0] + fit.beta[2] * z0, b: fit.beta[1] + fit.beta[3] * z0, x0: xlo, x1: xhi }; });
      r.svg = chartSlopes(gr, cx.l, cy.l, 'Pendientes simples de Y sobre X con Z en su media y a ±1 desviación típica'); r.cap = cy.l + ' × ' + cx.l + ' · moderada por ' + zc.l.toLowerCase();
    } else { // gráfico de variable añadida
      var rx = S.olsFit(xs, [zv]), ry = S.olsFit(ys, [zv]), ex = [], ey = [];
      xs.forEach(function (v, i) { ex.push(v - (rx.beta[0] + rx.beta[1] * zv[i])); ey.push(ys[i] - (ry.beta[0] + ry.beta[1] * zv[i])); });
      r.svg = chartScatter(ex, ey, S.corTest(ex, ey), cx.l + ' (residuo tras controlar ' + zc.l + ')', cy.l + ' (residuo)'); r.cap = cy.l + ' × ' + cx.l + ' · residuos tras controlar ' + zc.l.toLowerCase();
    }
    r.post = ctlCard(zc.l, ['Medida', 'valor', 'p'], rows, cl, 'La correlación parcial elimina de X e Y la parte lineal asociada a «' + esc(zc.k) + '».');
    r.three = ['Control', 'r = ' + f(biv.r, 3) + ' sin controlar; r parcial = ' + f(pc.r, 3) + ' (' + pTxt(pc.p) + ') al controlar «' + zc.k + '»' + (ri ? '; interacción: ' + pTxt(ri.p) : '') + '. ' + cl.t];
    r.code = 'd <- na.omit(datos[, ' + rv([cx.k, cy.k, zc.k]) + '])\nlibrary(ppcor)\npcor.test(d$' + rn(cx.k) + ', d$' + rn(cy.k) + ', d$' + rn(zc.k) + ')   # correlación parcial' + (s.zi ? '\nsummary(lm(' + rn(cy.k) + ' ~ ' + rn(cx.k) + ' * ' + rn(zc.k) + ', data = d))   # interacción (moderación); con x:z, el coeficiente de x es su pendiente con z = 0 (z sin centrar)' : '');
    return r;
  }
  function ctlModCor(o, s, b, Z) {
    var cx = st.ds.byK[b.x], cy = st.ds.byK[b.y], zc = Z.col, fz = Z.fac, idx = dupes([cx.v, cy.v, fz.codes]);
    var xs = idx.map(function (i) { return cx.v[i]; }), ys = idx.map(function (i) { return cy.v[i]; }), B = compactF(idx.map(function (i) { return fz.codes[i]; }), fz.levels);
    if (B.levels.length < 2) return err('La variable de control necesita al menos dos niveles con datos.');
    if (B.levels.length > ZMAX) return err('«' + zc.l + '» tiene ' + B.levels.length + ' niveles; el gráfico admite hasta ' + ZMAX + '.');
    var cB = S.dummies(B.codes, B.levels.length), biv = S.corTest(xs, ys);
    var terms = [{ name: 'z', cols: cB }, { name: 'x', cols: [xs] }]; if (s.zi) terms.push({ name: 'xz', cols: S.interaction([xs], cB) });
    var mm = S.lmSequential(ys, terms), rx = mm.rows[1], ri = s.zi ? mm.rows[2] : null;
    var cl = classify({ pB: biv.p, pA: rx.p, pI: ri ? ri.p : NaN, eB: Math.abs(biv.r), eA: Math.sqrt(rx.eta2p), xl: cx.l, zl: zc.l });
    var xlo = Math.min.apply(null, xs), xhi = Math.max.apply(null, xs), common = s.zi ? null : S.olsFit(ys, [xs].concat(cB)), gr = [], rows = [], st0 = [];
    rows.push({ c: ['Todos los casos', xs.length, f(biv.r, 3), fp(biv.p)], sig: { 3: biv.p < .05 }, cls: 'tot' });
    B.levels.forEach(function (l, j) {
      var gx = [], gy = []; B.codes.forEach(function (c, i) { if (c === j) { gx.push(xs[i]); gy.push(ys[i]); } });
      var cr = gx.length > 3 ? S.corTest(gx, gy) : null, ab = common ? { a: common.beta[0] + (j > 0 ? common.beta[1 + j] : 0), b: common.beta[1] } : (cr ? { a: cr.a, b: cr.b } : { a: NaN, b: NaN });
      rows.push({ c: [esc(l), gx.length, cr ? f(cr.r, 3) : '—', cr ? fp(cr.p) : '—'], sig: { 3: cr && cr.p < .05 } });
      if (isFinite(ab.a)) gr.push({ label: l, color: PALETTE[j % PALETTE.length], xs: gx, ys: gy, a: ab.a, b: ab.b, x0: xlo, x1: xhi });
    });
    if (ri) rows.push({ c: ['Interacción ' + esc(cx.k) + ' × ' + esc(zc.k) + ' <i>(F = ' + f(ri.F, 2) + ')</i>', '', '', fp(ri.p)], sig: { 3: ri.p < .05 } });
    var r = { n: xs.length, cl: cl, svg: chartSlopes(gr, cx.l, cy.l, 'Recta de Y sobre X en cada nivel de Z · ' + (s.zi ? 'pendientes libres' : 'pendiente común')), cap: cy.l + ' × ' + cx.l + ' · por ' + zc.l.toLowerCase() };
    r.post = ctlCard(zc.l, ['Grupo', 'n', 'r', 'p'], rows, cl, 'Correlación dentro de cada nivel de «' + esc(zc.k) + '»; la interacción contrasta si las pendientes difieren.');
    r.three = ['Control', 'r global = ' + f(biv.r, 3) + '; dentro de grupos, «' + cx.k + '» tras «' + zc.k + '»: F = ' + f(rx.F, 2) + ', ' + pTxt(rx.p) + (ri ? '; interacción: ' + pTxt(ri.p) : '') + '. ' + cl.t];
    r.code = rFactor(factorOf(zc)) + '\nmod <- lm(' + rn(cy.k) + ' ~ ' + fname(factorOf(zc)) + ' + ' + rn(cx.k) + (s.zi ? ' + ' + rn(cx.k) + ':' + fname(factorOf(zc)) : '') + ', data = datos)\nanova(mod)\nby(datos, ' + rRef(factorOf(zc)) + ', function(d) cor.test(d$' + rn(cx.k) + ', d$' + rn(cy.k) + '))';
    return r;
  }
  function ctlStrata(o, s, b, Z) {
    var cx = st.ds.byK[b.x], cy = st.ds.byK[b.y], zc = Z.col, fx = factorOf(cx), fy = factorOf(cy), fz = Z.fac || factorOf(zc);
    var idx = dupes([fx.codes, fy.codes, fz.codes]);
    var A = compactF(idx.map(function (i) { return fx.codes[i]; }), fx.levels), C = compactF(idx.map(function (i) { return fy.codes[i]; }), fy.levels), B = compactF(idx.map(function (i) { return fz.codes[i]; }), fz.levels);
    if (A.levels.length < 2 || C.levels.length < 2 || B.levels.length < 2) return err('X, Y y la variable de control necesitan al menos dos niveles con datos.');
    if (B.levels.length > ZMAX) return err('«' + zc.l + '» tiene ' + B.levels.length + ' niveles; el gráfico admite hasta ' + ZMAX + '. Agrúpela o elija otra variable.');
    var nA = A.levels.length, nC = C.levels.length, tabs = B.levels.map(function () { return A.levels.map(function () { return C.levels.map(function () { return 0; }); }); }), pooled = A.levels.map(function () { return C.levels.map(function () { return 0; }); });
    A.codes.forEach(function (a, i) { tabs[B.codes[i]][a][C.codes[i]]++; pooled[a][C.codes[i]]++; });
    var cb = S.chisqTest(pooled, nA === 2 && nC === 2 ? s.yates !== false : false), cmh = S.cmhTest(tabs, true), eB = cb.V;
    var vs = tabs.map(function (t) { var c = S.chisqTest(t, false); return c; }), vm = S.mean(vs.map(function (c) { return c.V; }));
    var bi = 0, bj = 0; cb.stdres.forEach(function (r, a) { r.forEach(function (z, c) { if (z > cb.stdres[bi][bj]) { bi = a; bj = c; } }); });
    var hasBD = cmh.bd && isFinite(cmh.bd.p), pI = s.zi && hasBD ? cmh.bd.p : NaN;
    var cl = classify({ pB: cb.p, pA: cmh.p, pI: pI, eB: eB, eA: vm, xl: cx.l, zl: zc.l });
    var rows = [{ c: ['Sin controlar', cb.N, f(cb.V, 3), f(cb.stat, 2), fp(cb.p)], sig: { 4: cb.p < .05 }, cls: 'tot' }];
    B.levels.forEach(function (l, j) { var c = vs[j]; rows.push({ c: [esc(l), c.N, f(c.V, 3), f(c.stat, 2), fp(c.p)], sig: { 4: c.p < .05 } }); });
    rows.push({ c: ['CMH · asociación ajustada por «' + esc(zc.k) + '»', cb.N, '', f(cmh.stat, 2), fp(cmh.p)], sig: { 4: cmh.p < .05 }, cls: 'key' });
    if (s.zi && hasBD) rows.push({ c: ['Homogeneidad de odds (Breslow-Day)', '', '', f(cmh.bd.stat, 2), fp(cmh.bd.p)], sig: { 4: cmh.bd.p < .05 } });
    var yl = C.levels[bj], series = B.levels.map(function (l, j) {
      return { label: l, color: PALETTE[j % PALETTE.length], pts: A.levels.map(function (_, a) { var n = S.sum(tabs[j][a]), k = tabs[j][a][bj]; if (!n) return null; var w = S.wilson(k, n); return { n: n, m: k / n, lo: w[0], hi: w[1] }; }) };
    }).concat([{ label: 'Total', color: DARK, dash: true, pts: A.levels.map(function (_, a) { var n = S.sum(pooled[a]), k = pooled[a][bj]; return n ? { n: n, m: k / n } : null; }) }]);
    var r = { n: cb.N, cl: cl, svg: chartLines(A.levels, series, { pct: true, note: '% en «' + (yl.length > 22 ? yl.slice(0, 21) + '…' : yl) + '» por nivel de Z · IC 95 % de Wilson · discontinua: total' }), cap: cy.l + ' (' + yl + ') · ' + cx.l.toLowerCase() + ' × ' + zc.l.toLowerCase() };
    var extra = cmh.or ? ' Odds ratio común (Mantel-Haenszel): ' + f(cmh.or, 2) + ' (IC 95 % ' + f(cmh.orCI[0], 2) + '–' + f(cmh.orCI[1], 2) + ').' : (nA === 2 && nC === 2 ? '' : ' Prueba CMH generalizada (gl = ' + cmh.df + ').');
    r.post = ctlCard(zc.l, ['Estrato', 'n', 'V', 'χ²', 'p'], rows, cl, 'χ² dentro de cada nivel de «' + esc(zc.k) + '» y prueba de Cochran-Mantel-Haenszel (CMH).' + extra);
    r.three = ['Control', 'Sin controlar: χ² = ' + f(cb.stat, 2) + ', ' + pTxt(cb.p) + '. Estratificando por «' + zc.k + '» (CMH): χ² = ' + f(cmh.stat, 2) + ', gl = ' + cmh.df + ', ' + pTxt(cmh.p) + (s.zi && hasBD ? '; Breslow-Day: ' + pTxt(cmh.bd.p) : '') + '.' + extra + ' ' + cl.t];
    r.code = rFactor(fx) + '\n' + rFactor(fy) + '\n' + rFactor(factorOf(zc)) + '\ntab3 <- table(' + rRef(fx) + ', ' + rRef(fy) + ', ' + rRef(factorOf(zc)) + ')\nmantelhaen.test(tab3)   # Cochran-Mantel-Haenszel' + (nA === 2 && nC === 2 ? '\nlibrary(DescTools)\nBreslowDayTest(tab3, OR = NA, correct = FALSE)   # ¿es común el odds ratio?' : '') + '\napply(tab3, 3, function(t) chisq.test(t)$p.value)   # un χ² por estrato';
    return r;
  }

  // ------------------------------------------------------------------ salida
  var TREE = [['¿Qué contraste?', 'Y escala', 'Y categ.'], ['X 2 grupos', 't', 'chi'], ['X ≥ 3 grupos', 'anova', 'chi'], ['X numérica', 'r', 'anovaX']];
  var TNAME = { t: 'prueba t', chi: 'χ²', anova: 'ANOVA + Holm', r: 'r de Pearson', anovaX: 'ANOVA' };
  function renderTree(kind, row) {
    var h = '';
    TREE.forEach(function (r, i) { r.forEach(function (c, j) {
      if (i === 0 || j === 0) h += '<b' + (i === 0 ? ' class="hd"' : '') + '>' + esc(c) + '</b>';
      else { var on = (kind === c) && (c !== 'chi' || row === i); h += '<span class="' + (on ? 'on' : '') + '">' + TNAME[c] + '</span>'; }
    }); });
    $('tree').innerHTML = h;
  }
  function err(m) { return { error: m }; }
  function emptyTitle(m) { return /4 países/.test(m) ? 'Faltan países para agrupar' : /varias rondas/.test(m) ? 'Archivo con varias rondas' : /al menos dos variables|menos de 2 variables/.test(m) ? 'Faltan variables' : /casos/.test(m) ? 'Muy pocos casos' : 'La combinación elegida no admite gráfico'; }
  function finish(o, code) { o.code = code; return o; }
  function distributionPost() {
    var c = st.ds.byK[st.sel.y], w = st.ds.byK.anweight;
    if (!c || !w) return '';
    var d = S.weightedDistribution(c.v, w.v), rows = d.levels.slice();
    if (c.type === 'num') rows.sort(function (a,b) { return a.value-b.value; });
    var intro = '<p class="hint"><b>Cobertura de la variable:</b> ' + f(d.n,0) + ' respuestas válidas de ' + f(st.ds.n,0) + ' (' + f(d.n/st.ds.n*100,1) + ' %). ' + (function () { var mi = missingInfo([st.sel.y]); return mi && mi.notes.length ? 'Excluidas: ' + esc(mi.notes[0].replace(/^«[^»]*»: /, '')) + '.' : 'El resto se excluye; puede incluir no respuesta y no aplicabilidad.'; })() + ' n efectivo por dispersión de pesos (Kish): ' + f(d.kish,0) + ' (no incluye conglomeración). </p>';
    if (st.sel.gx || rows.length > 30) return intro;
    return intro + '<details><summary>Distribución ponderada completa (respuestas válidas)</summary><div class="datawrap"><table><thead><tr><th>Respuesta</th><th>n</th><th>% ponderado</th></tr></thead><tbody>' + rows.map(function(r) { return '<tr><td>' + esc(String(r.value)) + '</td><td>' + r.n + '</td><td>' + f(r.prop*100,1) + ' %</td></tr>'; }).join('') + '</tbody></table></div><p class="hint">Distribución descriptiva, sin intervalos simultáneos.</p></details>';
  }
  // D5: variables que entran en el análisis activo (las mismas que nombra la ficha técnica).
  function analysisKeys() {
    var s = st.sel || {}, m = st.mode, k = m === 'manual' ? st.tab : m, ks, factorial = factorialSettings();
    if (m === 'cty') ks = [s.y, s.gx];
    else if (m === 'reg') ks = [s.y].concat(s.xs || []);
    else if (m === 'clu') ks = (s.vars || []).slice();
    else if (k === 'bin') ks = [s.v];
    else if (factorial) ks = [factorial.y, factorial.a, factorial.b];
    else if (k === 'two') ks = [s.y, s.a, s.b];
    else if (k === 't') ks = [s.y, s.x];
    else if (k === 'chi' && s.gof) ks = [s.x];
    else ks = [s.x, s.y, s.z];
    return ks.filter(function (x, i, a) { return x && a.indexOf(x) === i && st.ds && st.ds.byK[x]; });
  }
  // D5: vacíos por motivo en las filas de los países seleccionados; null si el conjunto no trae motivos.
  function missingInfo(keys) {
    if (!st.motivos || !window.Perdidos || !st.ds) return null;
    var P = window.Perdidos, notes = [], data = [];
    (keys || analysisKeys()).forEach(function (k) { var c = st.ds.byK[k]; if (!c || !c.why) return; var d = P.desglose(c); if (!d || !d.vacios) return;
      notes.push(P.texto(c.l, d, function (x) { return f(x, 0); })); data.push(P.json(k, c.l, d)); });
    return { notes: notes, data: data, scope: 'filas de ' + ctyLabel() };
  }
  // Estado de fiabilidad de tres niveles, independiente de la significación estadística:
  // 'ok' = estimable; 'warn' = interpretar con cautela (con motivos); 'no' = no estimable.
  function reliability(o) {
    var s = st.sel || {}, ks = [s.y, s.x, s.v, s.z, s.a, s.b, s.gx].concat(s.xs || [], s.ys || [], s.vars || []), seen = {}, ord = [], uni = [];
    ks.forEach(function (k) { var c = k && st.ds && st.ds.byK[k]; if (!c || seen[k]) return; seen[k] = 1;
      if (c.type === 'num' && c.measure === 'ordinal' && !(st.mode === 'auto' && s.mode === 'cat' && k === s.y)) ord.push(c.l);   // A01: en categorías no hay aproximación métrica que advertir
      if (c.universe) uni.push({ nombre: c.l, universo: c.universe.replace(/\s*\(.*$/, '') });
    });
    var m = o.margenes, noInf = o.noInfDomains || 0, avisos = (o.margenesAvisos || []).concat(o.domainAvisos || [],o.sensitivity&&(o.sensitivity.blocked||o.sensitivity.partial)?[o.sensitivity.notice]:[]);
    if (m && m.estado === 'ok' && m.fiabilidad) noInf += (m.fiabilidad.margenesNoEstimables || 0) + (m.fiabilidad.contrastesNoEstimables || 0);
    return window.Resultado.fiabilidad({ thin: o.thin, n: o.n, exploratory: o.exploratory, noInference: o.noInference, noInf: noInf, noP: o.noP, p: o.p, ordinales: ord, universos: uni, avisos: avisos });
  }
  function descriptivePost(o) {
    var s=st.sel, keys=st.mode==='reg'?[s.y].concat(s.xs||[],s.fe?['cntry']:[]):st.mode==='clu'?(s.vars||[]):st.mode==='cty'?[s.y,s.gx]:[s.x,s.y,s.z,s.v,s.a,s.b];
    if (o.manual?.tab === 'two') keys = analysisKeys();
    var weighted=st.mode==='cty'||(st.mode==='reg'&&s.design&&s.model!=='ord'&&hasDesign())||(st.mode==='clu'&&s.unit==='cty'&&hasDesign())||(st.mode!=='reg'&&st.mode!=='clu'&&!!(o&&o.dsg)&&hasDesign());
    var w=weighted?st.ds.byK.anweight.v:Array(st.ds.n).fill(1), seen=new Set(), blocks=[], usedMetric=false,usedOrdinal=false;
    keys.forEach(function(k){var c=st.ds.byK[k];if(!c||seen.has(k)||c.hidden)return;seen.add(k);
      if(!['quantitative','scale','ordinal','nominal'].includes(c.measure))return;
      var d=S.weightedDistribution(c.v,w), metric=c.measure==='quantitative'||c.measure==='scale', num=metric?S.weightedSummary(c.v,w):null, ord=c.measure==='ordinal'?S.ordinalSummary(d.levels,c.dicLevels):null, rows=[],note='';
      usedMetric=usedMetric||metric;usedOrdinal=usedOrdinal||c.measure==='ordinal';
      if(metric){note=c.measure==='scale'?(c.metricNote||'Índice compuesto: resumen métrico aproximado.'):'Variable cuantitativa'+(c.unit?' ('+c.unit+')':'')+'.';
        if(num){if(num.n===1||num.min===num.max)rows=[['Valor observado',f(num.min,2)]];else rows=[['Media',f(num.mean,2)],['Mediana',f(num.med,2)],['Desviación típica',f(num.sd,2)],['MAD · desviación absoluta mediana',f(num.mad,2)],['Q1 / Q3',f(num.q1,2)+' / '+f(num.q3,2)],['RIC · rango intercuartílico',f(num.iqr,2)],['Mín. / máx.',f(num.min,2)+' / '+f(num.max,2)]];if(num.n>1&&num.mad===0&&num.min!==num.max)note+=' MAD = 0 puede reflejar concentración o empates, no ausencia de variabilidad.';}
      }else{note=c.measure==='ordinal'?'Categorías ordenadas: no se presupone igualdad de distancias.':'Categorías sin distancias numéricas interpretables.';
        if(ord){rows.push(['Mediana (categoría)',String(ord.med)],['Q1 / Q3 (categorías)',String(ord.q1)+' / '+String(ord.q3)]);}
        var levels=ord?ord.levels:d.levels.slice().sort(function(a,b){return b.prop-a.prop;});
        if(levels.length>30){levels=levels.slice().sort((a,b)=>b.prop-a.prop).slice(0,30);note+=' Se muestran las 30 categorías más frecuentes de '+d.levels.length+'.';}
        rows=rows.concat(levels.map(function(r){return [String(r.value),f(r.n,0)+' · '+f(100*r.prop,1)+' %'];}));
      }
      blocks.push('<div class="descriptive-variable"><b>'+esc(c.l)+' <small>('+esc(k)+')</small></b><p class="hint">'+f(d.n,0)+' válidos · '+f(st.ds.n-d.n,0)+' sin valor válido o peso. '+(c.why?(function(){var md=window.Perdidos.desglose(c);return md&&md.vacios?esc(window.Perdidos.texto(c.l,md,function(x){return f(x,0);}).replace(/^«[^»]*»: /,'Vacíos: '))+'. ':'';})():'')+esc(note)+'</p>'+(rows.length?'<dl>'+rows.map(function(r){return '<dt>'+esc(r[0])+'</dt><dd>'+esc(r[1])+'</dd>';}).join('')+'</dl>':'<p class="hint">Sin respuestas válidas.</p>')+'</div>');
    });
    // H08: cobertura por país; la ponderación no corrige la no respuesta a la propia pregunta
    var cov=[], cc0=st.ds.byK.cntry;
    if(cc0&&st.ctys.length>1)[...seen].forEach(function(k){var c=st.ds.byK[k];if(!c||c.hidden||!c.v||k==='cntry')return;var tot={},val={};cc0.v.forEach(function(g,i){if(g===null)return;tot[g]=(tot[g]||0)+1;if(c.v[i]!==null)val[g]=(val[g]||0)+1;});
      var low=Object.keys(tot).filter(function(g){return (val[g]||0)/tot[g]<.8;}).map(function(g){return CNAME(g)+' '+f(100*(val[g]||0)/tot[g],0)+' %';});
      if(low.length)cov.push('«'+c.l+'»: '+low.join(', '));});
    var covTxt=cov.length?'<p class="hint"><b>Cobertura por país (respuestas válidas &lt; 80 %)</b>: '+esc(cov.join(' · ')).replace(/&amp;lt;/g,'&lt;')+'. La ponderación no corrige la no respuesta a la propia pregunta: interprete esos países con cautela.</p>':'';
    var ck=[...seen].map(function(k){return st.ds.byK[k];}).filter(function(c){return c&&c.v;}), cc=0;
    for(var ci=0;ci<st.ds.n;ci++){var okc=ck.length>0;for(var cj=0;cj<ck.length&&okc;cj++)if(ck[cj].v[ci]===null)okc=false;if(okc&&(!weighted||st.ds.byK.anweight.v[ci]>0))cc++;}
    return blocks.length?'<details class="three-wrap descriptives"><summary>Estadísticos descriptivos</summary><p class="hint">Base: selección de países; cada variable usa sus respuestas válidas por separado, de modo que su n puede superar al de los '+f(cc,0)+' casos completos en todas las variables mostradas, que es la base de los contrastes y modelos que exigen datos en todas ellas. '+(weighted?'Ponderación anweight; n sin ponderar.':'Sin ponderar.')+(usedMetric?' La DE describe dispersión, no incertidumbre de la media. MAD = mediana de |valor − mediana|, sin factor de normalización; RIC = Q3 − Q1.':'')+(usedMetric||usedOrdinal?' Medianas y cuartiles por distribución empírica.':'')+' Porcentajes sobre respuestas válidas.'+(usedOrdinal?' Las medias de códigos ordinales que aparezcan en modelos requieren asumir una escala aproximadamente métrica.':'')+'</p>'+covTxt+blocks.join('')+'</details>':'';
  }

  // Índice del estadístico que la tarjeta negra presenta como cifra principal (−1 si usa o.head).
  function plainTxt(h) { return String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim(); }
  function bigIdx(o) {
    var S_ = o.stats || [];
    if (o.head) return S_.length ? 0 : -1;
    for (var pi = 0, PR = [/^proporci/i, /Δ medias/i, /^r$/, /V de Cram/i, /η²/, /pseudo|R²/i]; pi < PR.length; pi++) {
      for (var j = 0; j < S_.length; j++) if (PR[pi].test(plainTxt(S_[j][0]))) return j;
    }
    return S_.length ? 0 : -1;
  }
  // Cifras de la barra lateral: estadísticos no usados como cifra principal ni como chip de la tarjeta
  // (n, p, IC), magnitud cualitativa, gl de diseño y chips secundarios de o.head (cobertura, referencia…).
  // Resumen visible de Holm: cuántos pares difieren y los de mayor diferencia, con el botón a la matriz.
  function pairsSummary(btn) {
    var rows = [], m = 0, sig = 0, pct = false, kk = 1;
    if (/id="bbtn"/.test(btn) && window.__bonf) {
      var d = window.__bonf; m = d.an.m || d.an.pairs.length;
      d.an.pairs.forEach(function (q) { if (q.pb < .05) { sig++; var hi = q.diff >= 0 ? q.j : q.i, lo = hi === q.j ? q.i : q.j; rows.push({ a: d.labs[hi], b: d.labs[lo], d: Math.abs(q.diff), p: q.pb }); } });
    } else if (/id="cbtn"/.test(btn) && window.__ctyb) {
      var c = window.__ctyb; m = c.m; sig = c.psig; pct = c.pct; kk = c.kk;
      Object.keys(c.pairs).forEach(function (k) { var q = c.pairs[k], ij = k.split('_').map(Number); if (q.pb < .05) { var A0 = c.list[ij[0]], B0 = c.list[ij[1]], hi = q.diff >= 0 ? A0 : B0, lo = hi === A0 ? B0 : A0; rows.push({ a: CNAME(hi.c), b: CNAME(lo.c), d: Math.abs(q.diff) * kk, p: q.pb }); } });
    }
    rows.sort(function (x, y) { return y.d - x.d; });
    var top = rows.slice(0, 6), unit = pct ? ' pp' : '';
    // E02: con pares no estimables no se escribe «0 de m»; se separan previstos, estimables y significativos.
    var cnt = /id="bbtn"/.test(btn) && window.__bonf ? window.__bonf.count : null;
    if (cnt && !cnt.estimables) return '<p class="pairs-big">' + cnt.label + '.</p><p class="hint">Se muestran las medias y sus diferencias descriptivas; no hay valores p ni intervalos inferenciales.</p>' + btn.replace(/<span>[\s\S]*?<\/span>/, '<span><b>Matriz completa</b>Δ descriptivas de los ' + m + ' pares</span>');
    var h = cnt && cnt.estimables < cnt.previstos ? '<p class="pairs-big"><b>' + sig + '</b> de ' + cnt.estimables + ' pares estimables difieren de forma significativa <span>(p<sub>Holm</sub> &lt; 0,05; ' + cnt.noEstimables + ' de ' + m + ' no estimables)</span></p>' : '<p class="pairs-big"><b>' + sig + '</b> de ' + m + ' pares difieren de forma significativa <span>(p<sub>Holm</sub> &lt; 0,05)</span></p>';
    if (top.length) h += '<table class="res pairs-top"><thead><tr><th>Mayor − menor</th><th class="r">Δ</th><th class="r">p<sub>Holm</sub></th></tr></thead><tbody>' + top.map(function (r) { return '<tr><td>' + esc(r.a) + ' − ' + esc(r.b) + '</td><td class="r">' + f(r.d, 2) + unit + '</td><td class="r s">' + fp(r.p) + '</td></tr>'; }).join('') + '</tbody></table>' + (rows.length > top.length ? '<p class="hint">Se muestran los ' + top.length + ' pares significativos con mayor diferencia; la matriz contiene los ' + m + '.</p>' : '');
    else h += '<p class="hint">Ningún par supera la corrección de Holm: el contraste global no permite señalar qué grupos difieren.</p>';
    // El botón ya no repite el recuento: solo abre la matriz completa.
    return h + btn.replace(/<span>[\s\S]*?<\/span>/, '<span><b>Matriz completa</b>Δ y p<sub>Holm</sub> de los ' + m + ' pares</span>');
  }
  function complementCells(o) {
    var out = [], seen = {};
    function add(l, v) { l = plainTxt(l); v = plainTxt(v); if (!l || !v || v === '—' || seen[l.toLowerCase()]) return; seen[l.toLowerCase()] = 1; out.push([l, v]); }
    (o.stats || []).forEach(function (q, j) { if (j === o.bigIdx) return; var l = plainTxt(q[0]); if (/^n( válido)?$/i.test(l) || /^IC 95/i.test(l) || (/^pares sig/i.test(l) && /id="[bc]btn"/.test(o.post || ''))) return; add(l, q[1]); });
    if (o.dsg && Number.isFinite(o.dsg.df) && !out.concat([(o.stats || [])[o.bigIdx] || ['', '']]).some(function (q) { return /\bgl\b|\(\d+;\s*\d+\)/.test(plainTxt(q[0])); })) add('gl de diseño', f(o.dsg.df, 0));
    (o.more || []).forEach(function (q) { add(q[0], q[1]); });
    if (typeof o.eff === 'string' && !o.noP) add('Magnitud del efecto', o.eff.charAt(0).toUpperCase() + o.eff.slice(1));
    if (o.head && o.head.chips) o.head.chips.forEach(function (t) { t = plainTxt(t); if (/^IC 95/i.test(t)) return; var i = t.indexOf(':'); if (i > 0) add(t.slice(0, i), t.slice(i + 1)); });
    return out;
  }

  function renderAll() {
    if (!st.ds) return;
    renderControls();
    curH = H; curK = null;
    var o, factorial; try {
      if (st.full.byK.essround && st.full.byK.essround.nuniq > 1) o = err('Archivo con varias rondas: utilice Inferencia avanzada → Evolución. Las pruebas de esta zona no mezclan rondas.');
      else {
        factorial = factorialSettings();
        o = factorial ? calc.two(factorial) : calc[key()](st.sel);
        if (o.sampleProfile && (factorial || st.sel).inter) {
          o.primarySampleProfile = o.sampleProfile;
          o.svg = o.sampleProfile.svg;
          curK = o.sampleProfile.kind;
          curH = o.sampleProfile.h;
        }
        if (factorial && !o.error) addFactorialCharts(o, factorial);
      }
    } catch (e) { o = err('No se pudo calcular con esta combinación de variables (' + e.message + ').'); }
    $('msg').innerHTML = '';
    if (o.error) {
      window.__mediaESS = null;
      $('msg').innerHTML = '<div class="err">' + esc(o.error) + '</div>';
      document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.remove('on'); b.disabled = st.mode === 'auto'; });
      ['svg', 'test', 'why', 'stat', 'verdict', 'read', 'three', 'post', 'pairs', 'design', 'descr', 'rcode', 'cap', 'nn'].forEach(function (id) { $(id).innerHTML = ''; }); $('rcode').textContent = '—'; EXT.reset.forEach(function (fn) { fn(); });
      // El hueco de la visualización explica por qué no hay gráfico, en lugar de quedar vacío.
      $('svg').style.display = 'none'; $('cap').textContent = 'Sin gráfico para esta configuración';
      $('chartEmpty').innerHTML = '<span class="overline">No se puede dibujar el gráfico</span><b>' + esc(emptyTitle(o.error)) + '</b><p>' + esc(o.error) + '</p>'; $('chartEmpty').hidden = false; return;
    }
    if (o.editorialClassic && ['anova','cor'].includes(o.editorialClassic.kind) &&
        !Number.isFinite(o.editorialClassic.kind==='cor'?o.editorialClassic.r:o.editorialClassic.eta2)) {
      var reason='No se puede calcular la magnitud. Revise si alguna variable es constante en los '+o.n+' casos válidos.';
      o.noInference=true; o.noP=true; o.read=reason; o.verdict=reason;
      o.three=[['Tamaño',reason]]; o.leadKey='Tamaño'; o.post='';
    }
    // Conservar el contraste de origen antes de restringir la inferencia poblacional.
    // Un p clásico no es un p ajustado por diseño; solo sirve como evidencia condicional.
    o.editorialInference={p:!o.noP&&Number.isFinite(o.p)?o.p:null,n:o.n,controlled:false,design:!!o.dsg||!!(st.mode==='reg'&&o.editorial&&o.editorial.design)};
    if (st.mode !== 'auto') o.manual = factorial ? { tab: 'two', sel: factorial } : { tab: st.tab, sel: st.sel };
    if (st.mode === 'cty') o.post = (o.post || '') + distributionPost();
    if (!factorial && st.sel.z && ROLES[key()] && key() !== 'bin' && key() !== 'two') {
      var baseH = curH, baseK = curK; o.chartKind = o.chartKind || baseK; var c; try { c = control(o, st.sel); } catch (e) { c = err('No se pudo añadir la tercera variable (' + e.message + ').'); }
      if (c.error) $('msg').innerHTML = '<div class="err">' + esc(c.error) + '</div>';
      else { o.editorialInference.controlled=true; o.ctl = ctlInfo(c, o.manual.tab, (st.ds.byK[o.manual.sel.y] || {}).l || 'la variable resultado');
        if (o.ctl && Number.isFinite(c.n) && Number.isFinite(o.n) && c.n !== o.n) { var cmpTxt = ' El contraste inicial usa ' + f(o.n, 0) + ' casos y el control, ' + f(c.n, 0) + ' (los que tienen valor en la tercera variable)' + (c.dsg ? '; el «sin controlar» y el «tras controlar» se comparan sobre esos mismos casos, de modo que el cambio no se debe a la composición de la muestra.' : '; cambia la composición de la muestra, así que el cambio puede deberse en parte a ella.'); o.ctl.tech += cmpTxt; o.ctl.plain += cmpTxt; }
        o.editorialInference.control = o.ctl; if (o.dsg && !c.dsg) o.post = (o.post || '') + '<p class="design-ref"><b class="ref-label">Contraste clásico sin diseño (solo referencia)</b> Control por la tercera variable: se calcula sin diseño muestral; es exploratorio. Los resultados de arriba, con diseño, corresponden al contraste inicial.</p>'; o.charts2 = (o.charts2 || []).concat([{ kind: curK, title: 'Control por «' + st.ds.byK[st.sel.z].l + '» · ' + c.cap + ' · n = ' + f(c.n, 0), svg: c.svg, h: curH }]); curH = baseH; curK = baseK; o.post = (o.post || '') + c.post; o.three = o.three.concat([c.three]); o.code += '\n\n# --- Control por «' + st.ds.byK[st.sel.z].k + '» ---\n' + c.code; }
    }
    var exec = st.mode === 'auto' ? (o.manual && o.manual.tab) : (st.mode === 'cty' || st.mode === 'clu' || st.mode === 'reg') ? null : st.tab;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === exec); b.disabled = st.mode !== 'manual'; });
    document.querySelectorAll('#modeseg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === st.mode); if (b.getAttribute('data-m') === 'cty') b.disabled = !hasDesign(); });
    $('tabs').style.display = (st.mode === 'clu' || st.mode === 'reg') ? 'none' : '';
    $('modehint').textContent = EXT.hint && EXT.hint[st.mode] ? EXT.hint[st.mode] : st.mode === 'auto' ? 'El asistente elige el contraste según el tipo de las dos variables; la pestaña en rojo es el análisis que se está ejecutando.' : st.mode === 'cty' ? 'Compara los países elegidos (solo la selección) con la ponderación y el diseño muestral del ESS (anweight, psu, stratum); las pruebas del modo manual no se usan en este modo.' : 'Usted fija la prueba; la pestaña en rojo es la que se ejecuta. Puede añadir un segundo factor desde ANOVA.';
    if (st.mode !== 'cty' && !(st.mode === 'reg' && st.sel.design) && !(st.mode === 'clu' && st.sel.unit === 'cty') && !o.dsg && st.full && st.full.byK.cntry && st.ctys.length > 1) $('msg').innerHTML += '<div class="err">Muestra conjunta de ' + factorOf(st.ds.byK.cntry).levels.length + ' países (' + esc(ctyLabel()) + ') sin ponderar: cada país pesa por su tamaño muestral y no por su población, y el contraste ignora el diseño. Úselo para explorar; para comparar países use «Países · con diseño muestral».</div>';
    o.exploratory = !!(st.meta.ess && !o.dsg && (st.mode === 'auto' || st.mode === 'manual' || st.mode === 'clu' || (st.mode === 'reg' && (!st.sel.design || st.sel.model === 'ord'))));
    if (o.exploratory) {
      $('msg').innerHTML += '<div class="err"><b>Exploratorio · no exportable como evidencia poblacional.</b> El método no garantiza inferencia válida sobre ESS. ' + (o.dsgFail ? 'No se pudo aplicar el diseño muestral: ' + esc(o.dsgFail) + ' ' : '') + 'Use Países · diseño muestral, Inferencia avanzada o un modelo ponderado con diseño.</div>';
      o.verdict = 'Resultado exploratorio: ' + o.verdict;
      o.noP = true;
    }
    $('svg').style.display = ''; $('chartEmpty').hidden = true; $('chartEmpty').innerHTML = '';
    o.chartKind = o.chartKind || curK;     $('svg').setAttribute('viewBox', '0 0 ' + W + ' ' + Math.round(curH)); $('svg').innerHTML = o.svg; $('cap').textContent = o.cap.length > 96 ? o.cap.slice(0, 95) + '…' : o.cap; $('nn').textContent = 'n = ' + f(o.primarySampleProfile?.n ?? o.n, 0);
    // Jerarquía de resultados. La tarjeta negra (portada.js) muestra el titular, la cifra principal, la
    // frase de magnitud («Tamaño»), n, p e IC; aquí solo se presentan las cifras que la complementan,
    // el contraste aplicado con su decisión formal y, plegada, la lectura que no figura en otra zona.
    o.reliab = reliability(o); o.missing = missingInfo();
    if(o.sensitivity&&o.sensitivity.rows.length){o.post=(o.post||'')+'<h3>Sensibilidad a los grados de libertad de soporte</h3><p class="hint">'+esc(o.sensitivity.notice)+' Misma varianza Taylor; gl mínimos de soporte.</p><div class="datawrap"><table><thead><tr><th>Estimando / contraste</th><th>gl conservadores</th><th>IC / límites</th><th>p referencia</th><th>p conservador</th><th>Estado</th></tr></thead><tbody>'+o.sensitivity.rows.map(e=>{var prop=o.editorialCountry&&o.editorialCountry.cat||o.dsg&&o.dsg.kind==='bin',mul=prop?100:1,unit=prop?(o.editorialCountry&&(o.editorialCountry.gap||e.multiple)?' pp':' %'):'',tag=e.multiple?' (Holm)':'';return '<tr><td>'+esc(e.label)+'</td><td>'+f(e.df,0)+'</td><td>'+(Number.isFinite(e.lower)&&Number.isFinite(e.upper)?f(e.lower*mul,3)+' a '+f(e.upper*mul,3)+unit:'—')+'</td><td>'+(Number.isFinite(e.referenceP)?fp(e.referenceP)+tag:'—')+'</td><td>'+(Number.isFinite(e.p)?fp(e.p)+tag:'—')+'</td><td>'+esc(({robusto:'Robusto',fragil:'Frágil',noEstimable:'No estimable',noConcluyente:'No concluyente',descriptivo:'Descriptivo'})[e.status]||'—')+'</td></tr>';}).join('')+'</tbody></table></div>';if(o.sensitivity.blocked){o.verdict='Resultado de referencia no concluyente bajo la sensibilidad conservadora';if(o.head)o.head.body=o.verdict;}}
    // Los valores agregados provienen del resultado ya calculado; no se recalculan a partir del titular o del gráfico.
    o.resultadoComun = window.Resultado.resumen({metodo:o.test,n:o.n,nSeleccion:st.ds.n,unidad:st.mode==='clu'&&st.sel.unit==='cty'?'países':'filas',p:o.p,descriptivo:!!o.noP,exploratorio:o.exploratory,fiabilidad:o.reliab,diseno:(o.dsg||st.mode==='cty'||o.editorialInference.design)?{peso:'anweight',estrato:'stratum',psu:'psu',gl:o.dsg&&o.dsg.df||o.margenes&&o.margenes.base&&o.margenes.base.diseno.gl||null,metodo:'Taylor',solitarias:'fail'}:null,filas:window.Resultado.filasConsola(o),pares:o.countryPairs||o.dsg&&o.dsg.pairs});
    o.resultadoComun.sensitivity=o.sensitivity||null;
    if (o.dsg?.kind === 'anova2') o.resultadoComun.wald = o.raw;
    // Los resultados secundarios siguen disponibles, pero el lector debe distinguir
    // sus contrastes de referencia de la decisión de publicación.
    if(o.sensitivity&&o.sensitivity.blocked){
      o.verdict='No concluyente bajo la sensibilidad conservadora';
      o.three=[['Decisión de publicación',o.sensitivity.notice]].concat(o.three.map(q=>['Referencia · '+q[0],q[1]]));
      o.read='<p><b>Solo referencia, no confirmatoria.</b> '+esc(o.sensitivity.notice)+'</p>'+(o.read||'');
      o.post='<p class="hint"><b>Contrastes de referencia, no confirmatorios.</b> '+esc(o.sensitivity.notice)+'</p>'+(o.post||'');
    }
    if(o.sensitivity&&o.sensitivity.partial)o.post='<p class="hint"><b>Resultados de referencia.</b> '+esc(o.sensitivity.notice)+'</p>'+(o.post||'');
    if(o.sensitivity&&o.sensitivity.rows.length)o.code+=o.dsg&&o.dsg.kind==='groups'?'\n# Los pares de referencia y su sensibilidad conservadora están en pares y sc; consulte también la advertencia global en la consola y en el JSON.':o.rSensitivity?'\n# Se incluye la sensibilidad conservadora para el contraste indicado. Consulte también la ficha JSON.':'\n# La salida anterior reproduce los contrastes de referencia; la sensibilidad conservadora se presenta por separado en la consola y en el JSON.';
    if(!st.meta.ess&&st.mode==='cty'){
      o.three=o.three.map(q=>q[0].endsWith('Alcance')?['Alcance','Archivo importado: población y procedencia por verificar. No extrapolar.']:q);
      o.read='<p><b>Archivo importado:</b> población y diseño declarado por verificar; no extrapolar.</p>'+(o.read||'');
      o.why='Archivo importado · diseño declarado, no acreditado';
      o.code=o.code.replace('# ESS11: selección nacional, estimación de diseño','# Archivo importado: estimación condicionada al diseño declarado');
    }
    o.resultadoComun.publicationStatus=o.exploratory||o.sensitivity&&o.sensitivity.blocked?'noConfirmatorio':o.sensitivity&&o.sensitivity.partial?'parcialPorSensibilidad':o.sensitivity&&o.sensitivity.rows.length?'sinBloqueoPorSensibilidad':'noEvaluadoPorSensibilidad';
    if(o.margenes)o.resultadoComun.predictiveMargins=o.margenes;
    if(o.clusterAggregates)o.resultadoComun.cluster=o.clusterAggregates;
    if(o.ctl)o.resultadoComun.control={variable:o.ctl.z,n:o.ctl.n,design:o.ctl.design,metric:o.ctl.effectMetric,before:{p:o.ctl.pB,effect:o.ctl.eB,decision:window.Resultado.decision(o.ctl.pB)},after:{p:o.ctl.pA,effect:o.ctl.eA,decision:window.Resultado.decision(o.ctl.pA)},interaction:{tested:o.ctl.interaction,p:o.ctl.pI,decision:o.ctl.interaction?window.Resultado.decision(o.ctl.pI):'noTest'}};
    o.bigIdx = bigIdx(o); o.leadKey = st.mode !== 'reg' && o.three.some(function (q) { return q[0] === 'Tamaño'; }) ? 'Tamaño' : null;
    $('test').textContent = o.test; $('why').textContent = o.why;
    var cells = complementCells(o);
    $('stat').innerHTML = cells.map(function (q) { return '<div><span>' + esc(q[0]) + '</span><b>' + esc(String(q[1])) + '</b></div>'; }).join('');
    // Una estimación descriptiva no tiene decisión de contraste: su «veredicto» repetiría la cifra de la tarjeta.
    var v = $('verdict'); v.hidden = !!(o.noP && o.head); v.innerHTML = '<b>Decisión</b> ' + esc(o.verdict); v.classList.toggle('ns', o.weak !== undefined ? !!o.weak : o.p >= .05);
    var steps = o.three.filter(function (q) { return q[0] !== o.leadKey; });
    $('read').innerHTML = st.mode === 'auto' || st.mode === 'manual' ? '' : (o.read || '');
    $('three').innerHTML = steps.map(function (q) { return '<div><b>' + esc(q[0]) + '</b>' + esc(q[1]) + '</div>'; }).join('');
    $('threeWrap').style.display = steps.length || $('read').innerHTML ? '' : 'none';
    // Columna derecha jerarquizada: 01 contraste y decisión; 02 comparaciones por pares (si las hay);
    // 03 cifras del contraste; 04 inferencia con diseño; 05 tablas de detalle; después, plegados.
    var post = o.post || '', pairsBtn = '', mb = post.match(/<button type="button" class="bbtn" id="[bc]btn">[\s\S]*?<\/button>/);
    if (mb) { pairsBtn = mb[0]; post = post.replace(mb[0], ''); }
    $('pairs').innerHTML = pairsBtn ? (o.sensitivity&&(o.sensitivity.blocked||o.sensitivity.partial)?'<p class="hint"><b>Comparaciones de referencia.</b> '+esc(o.sensitivity.notice)+'</p>':'')+pairsSummary(pairsBtn) : '';
    $('secPairs').hidden = !pairsBtn;
    $('design').innerHTML = o.designNote || ''; $('secDesign').hidden = !o.designNote;
    $('post').innerHTML = post; $('secPost').hidden = !post.replace(/<[^>]+>/g, '').trim();
    $('descr').innerHTML = descriptivePost(o);
    $('secStats').hidden = !cells.length;
    var num = 0; ['secTest', 'secPairs', 'secStats', 'secDesign', 'secPost'].forEach(function (id) { var e = $(id); if (!e.hidden) e.querySelector('.rsec-h em').textContent = String(++num).padStart(2, '0'); });
    $('rcode').textContent = o.code;
    renderTree(o.tree, o.treeRow);
    var bb = $('bbtn'); if (bb) bb.addEventListener('click', function () { openModal('Laboratorio ESS · ANOVA · comparaciones post hoc', 'Comparaciones por pares (Holm)', buildBonf()); });
    var cb = $('cbtn'); if (cb) cb.addEventListener('click', function () { openModal('Laboratorio ESS · países · comparaciones por pares', 'Pares de países (Holm)', buildCtyBonf(), false, 'wide'); });
    var zb = $('zbtn'); if (zb) zb.addEventListener('click', function () { openModal('Laboratorio ESS · χ² · lectura de las celdas', 'Residuo tipificado', buildZres()); });
    window.__mediaESS = { tab: key(), result: o };
    EXT.after.forEach(function (fn) { fn(o); });
  }

  // ------------------------------------------------------------------ modal de Holm (réplica de la slide 132)
  var MB = $('bmodal'), MBody = $('bm-body');
  function buildBonf() {
    var d = window.__bonf; if (!d) return '';
    var an = d.an, labs = d.labs, g = d.st, k = labs.length, P = {};
    an.pairs.forEach(function (q) { P[q.i + '_' + q.j] = q; });
    var pc = d.count || pairsCount(an.pairs.map(function (q) { return q.pb; }), an.m, d.reason);
    var h = '<p class="eb-sum"><strong>' + esc(d.yl) + '</strong> según <strong>' + esc(d.xl.toLowerCase()) + '</strong>: ' + (!pc.estimables ? pc.label.replace(/<[^>]+>/g, '') + '. Cada celda muestra <strong>Δ = media de la fila − media de la columna</strong>, descriptiva, sin valor p.' : (pc.estimables < pc.previstos ? pc.significativos + ' de ' + pc.estimables + ' pares estimables difieren de forma significativa (' + pc.noEstimables + ' de ' + pc.previstos + ' no estimables)' : pc.significativos + ' de ' + pc.previstos + ' pares de grupos difieren de forma significativa') + '. Cada celda muestra <strong>Δ = media de la fila − media de la columna</strong> y, debajo, el valor p ajustado mediante Holm.') + '</p>';
    h += '<table><thead><tr><th></th>';
    for (var c = 0; c < k - 1; c++) h += '<th>' + esc(labs[c]) + '<small>x̄ = ' + f(g[c].m, 2) + ' · n = ' + g[c].n + '</small></th>';
    h += '</tr></thead><tbody>';
    for (var r = 1; r < k; r++) {
      h += '<tr><th>' + esc(labs[r]) + '<small>x̄ = ' + f(g[r].m, 2) + ' · n = ' + g[r].n + '</small></th>';
      for (c = 0; c < k - 1; c++) {
        if (c >= r) { h += '<td class="na"></td>'; continue; }
        var q = P[c + '_' + r], okp = window.Resultado.pValido(q.pb), cls = !okp ? 'na' : q.pb < .001 ? 's3' : q.pb < .01 ? 's2' : q.pb < .05 ? 's1' : 'ns';
        h += '<td class="' + cls + '">' + (q.diff > 0 ? '+' : q.diff < 0 ? '−' : '') + f(Math.abs(q.diff), 2) + '<small>' + (okp ? 'p<sub>Holm</sub> ' + fp(q.pb) : 'no estimable') + '</small></td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table>';
    h += '<div class="eb-leg"><span><i style="background:rgba(200,16,46,.20)"></i>p &lt; 0,001</span><span><i style="background:rgba(200,16,46,.13)"></i>p &lt; 0,01</span><span><i style="background:rgba(200,16,46,.07)"></i>p &lt; 0,05</span><span><i style="background:#fff"></i>no significativa</span></div>';
    h += '<p class="eb-note">Δ positivo: la fila puntúa más que la columna.' + (d.scale ? ' Escala de Schwartz 1–6.' : '') + ' La corrección de Holm ordena los p de menor a mayor y multiplica el k-ésimo por (m − k + 1), con m = ' + an.m + ' comparaciones y monotonía; es menos conservador que Bonferroni y mantiene el error de tipo I global en α = 0,05. Esc o clic fuera para cerrar.</p>';
    return h;
  }
  function buildCtyBonf() {
    var d = window.__ctyb; if (!d) return '';
    var L = d.list.slice().reverse(), K = d.K, big = K > 12, kk = d.kk, fmv = function (v) { return f(Math.abs(v) * kk, Math.abs(v * kk) >= 100 ? 0 : 2); };
    var h = '<p class="eb-sum"><strong>' + esc(d.what) + '</strong>: ' + d.psig + ' de ' + d.m + ' pares de países difieren de forma significativa. Cada celda muestra <strong>Δ = estimación de la fila − estimación de la columna</strong>' + (d.pct ? ' (puntos porcentuales)' : '') + ' y, debajo, el valor p ajustado por Holm (p<sub>Holm</sub>; el detalle del procedimiento figura al pie). Los países están ordenados de menor a mayor estimación, de modo que la mayoría de las diferencias son positivas; las celdas en tonos de rojo marcan dónde están las diferencias significativas.</p>';
    h += '<div class="eb-scroll"><table class="' + (big ? 'cmp' : '') + '"><thead><tr><th></th>';
    for (var c = 0; c < K - 1; c++) h += '<th title="' + esc(CNAME(L[c].c)) + '">' + (big ? esc(L[c].c) : esc(CNAME(L[c].c))) + '<small>' + (big ? '' : 'x̄ = ') + fmv(L[c].e.m) + '</small></th>';
    h += '</tr></thead><tbody>';
    for (var r = 1; r < K; r++) {
      h += '<tr><th title="' + esc(CNAME(L[r].c)) + '">' + (big ? esc(L[r].c) + ' <small>' + fmv(L[r].e.m) + '</small>' : esc(CNAME(L[r].c)) + '<small>x̄ = ' + fmv(L[r].e.m) + ' · n = ' + f(L[r].e.n, 0) + '</small>') + '</th>';
      for (c = 0; c < K - 1; c++) {
        if (c >= r) { h += '<td class="na"></td>'; continue; }
        var q = d.pairs[(K - 1 - r) + '_' + (K - 1 - c)], dif = q.diff, cls = !window.Resultado.pValido(q.pb) ? 'na' : q.pb < .001 ? 's3' : q.pb < .01 ? 's2' : q.pb < .05 ? 's1' : 'ns', ttl = CNAME(L[r].c) + ' − ' + CNAME(L[c].c) + ': Δ = ' + (dif > 0 ? '+' : dif < 0 ? '−' : '') + fmv(dif) + ' · p Holm. ' + fp(q.pb);
        h += '<td class="' + cls + '" title="' + esc(ttl) + '">' + (dif > 0 ? '+' : dif < 0 ? '−' : '') + fmv(dif) + (big ? '' : '<small>p<sub>Holm</sub> ' + fp(q.pb) + '</small>') + '</td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table></div>';
    h += '<div class="eb-leg"><span><i style="background:rgba(200,16,46,.20)"></i>p &lt; 0,001</span><span><i style="background:rgba(200,16,46,.13)"></i>p &lt; 0,01</span><span><i style="background:rgba(200,16,46,.07)"></i>p &lt; 0,05</span><span><i style="background:#fff"></i>no significativa</span></div>';
    h += '<p class="eb-note">Δ = fila − columna: positivo si el país de la fila tiene una estimación mayor que el de la columna. Contraste t de dos muestras independientes con errores típicos de diseño y el menor número de grados de libertad de los dos países, criterio conservador (las muestras nacionales no comparten estratos). Holm ordena los p de menor a mayor y multiplica el k-ésimo por (m − k + 1), con m = ' + d.m + ' comparaciones y monotonía; es menos conservador que Bonferroni y mantiene el error de tipo I global en α = 0,05' + (big ? '; con ' + K + ' países la familia es muy grande y el ajuste, exigente. Pase el cursor sobre una celda para ver el detalle' : '') + '. Esc o clic fuera para cerrar.</p>';
    return h;
  }
  var lastFocus = null;
  function openModal(eye, title, html, small, cls) { MB.classList.toggle('sm', !!small); MB.classList.toggle('wide', cls === 'wide'); MB.scrollTop = 0; $('bm-e').textContent = eye; $('bm-t').textContent = title; MBody.innerHTML = html; lastFocus = document.activeElement; MB.classList.add('open'); MB.setAttribute('aria-hidden', 'false'); MB.querySelector('.eb-box').scrollTop=0; MB.querySelector('.eb-x').focus(); }
  function closeBonf() { MB.classList.remove('open'); MB.setAttribute('aria-hidden', 'true'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function openCredits() {
    openModal('mediaESS · créditos', 'Créditos', '<p><strong>Desarrollo técnico:</strong> Manuel J. Sánchez Franco (con asistencia de la inteligencia artificial generativa en labores de programación).</p>' +
      '<p><strong>Datos:</strong> European Social Survey European Research Infrastructure (ESS ERIC) (2026), <em>ESS11 integrated file, edition 4.2</em> [Data set], Sikt, doi:10.21338/ess11e04_2; 30 países y 50.116 personas, variables recodificadas según el codebook, con pesos y diseño muestral («Adapted from ESS11 e04.2»). Datos CC BY-NC-SA 4.0; documentación CC BY-SA 4.0. El ESS ERIC y Sikt no son responsables del análisis ni de su interpretación.</p>' +
      '<p><strong>Método:</strong> descriptivos, contrastes clásicos, estimaciones e inferencia para encuestas complejas, regresión y segmentación, evolución entre rondas y valores de Schwartz (PVQ-21). Motor propio contrastado en pruebas específicas con R, SciPy, statsmodels y scikit-learn. Los métodos sin diseño son exploratorios para ESS; consulte la documentación y los límites.</p>' +
      '<p><strong>Licencias:</strong> código bajo MIT; datos bajo las condiciones de su fuente. Todos los cálculos se ejecutan en su navegador; ningún dato sale de su equipo.</p>', true);
  }
  $('credits').addEventListener('click', openCredits);
  // modal «residuo tipificado»
  function buildZres() {
    var d = window.__zres; if (!d) return '';
    var h = '<p class="eb-sum">Un <strong>residuo tipificado</strong> mide cuántas desviaciones típicas se aleja una celda de la tabla de lo que cabría esperar si las variables fueran independientes. Sirve para saber <strong>en qué celdas</strong> se concentra una asociación que el χ² solo declara «en conjunto».</p>';
    var ex, k, thr;
    if (d.kind === 'chi') {
      var c = d.c, bi = 0, bj = 0; c.stdres.forEach(function (r, a) { r.forEach(function (z, b) { if (Math.abs(z) > Math.abs(c.stdres[bi][bj])) { bi = a; bj = b; } }); });
      var O = d.tb[bi][bj], E = c.E[bi][bj], rs = c.rs[bi], cs = c.cs[bj], N = c.N, zs = (O - E) / Math.sqrt(E); k = c.cells; thr = S.qnorm(1 - .025 / k);
      h += '<div class="zf">z<sub>ij</sub> = (O<sub>ij</sub> − E<sub>ij</sub>) / √[ E<sub>ij</sub> · (1 − total fila<sub>i</sub> / N) · (1 − total columna<sub>j</sub> / N) ],&nbsp; con E<sub>ij</sub> = total fila<sub>i</sub> × total columna<sub>j</sub> / N</div>';
      h += '<table class="zex"><thead><tr><th>Celda con mayor |z|</th><th>O</th><th>E</th><th>Fila</th><th>Columna</th><th>N</th><th>(O − E)/√E</th><th>z tipificado</th></tr></thead><tbody><tr><td>' + esc(d.rl[bi]) + ' · ' + esc(d.cl[bj]) + '</td><td>' + O + '</td><td>' + f(E, 1) + '</td><td>' + rs + '</td><td>' + cs + '</td><td>' + N + '</td><td>' + f(zs, 2) + '</td><td><strong>' + f(c.stdres[bi][bj], 2) + '</strong></td></tr></tbody></table>';
    } else {
      k = d.k; thr = S.qnorm(1 - .025 / k);
      h += '<div class="zf">z<sub>i</sub> = (O<sub>i</sub> − E<sub>i</sub>) / √[ E<sub>i</sub> · (1 − p<sub>i</sub>) ],&nbsp; con E<sub>i</sub> = N · p<sub>i</sub> (aquí, categorías equiprobables)</div>';
      h += '<table class="zex"><thead><tr><th>Categoría</th><th>O</th><th>E</th><th>z tipificado</th></tr></thead><tbody>' + d.lv.map(function (l, i) { return '<tr><td>' + esc(l) + '</td><td>' + d.O[i] + '</td><td>' + f(d.E[i], 1) + '</td><td>' + f(d.z[i], 2) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    h += '<div class="zcols"><div><h4>Cómo se lee</h4><p>Bajo independencia, z sigue aproximadamente una <strong>distribución normal estándar</strong>. Por eso |z| &gt; 1,96 señala una celda que se desvía más de lo que permite el azar al 5 %.</p><p><strong>▲</strong> (z positivo): hay más casos de los esperados. <strong>▼</strong> (z negativo): hay menos. El signo indica la dirección; el valor, la intensidad.</p><p>Se «tipifica» (corrige) dividiendo por la varianza que realmente tiene el residuo, que es menor que E porque los totales de fila y columna están fijados; el residuo simple (O − E)/√E <em>subestima</em> la desviación y no sigue una N(0, 1).</p></div>';
    h += '<div><h4>Qué no dice</h4><p><strong>Comparaciones múltiples.</strong> Con ' + k + ' celdas se espera que alrededor del 5 % supere 1,96 por azar. Un umbral común (Bonferroni) es |z| &gt; ' + f(thr, 2) + '.</p><p><strong>Tamaño.</strong> Un z grande puede deberse a una muestra grande; la magnitud de la asociación la da la V de Cramér, no z.</p><p><strong>Validez.</strong> Exige frecuencias esperadas razonables (E ≥ 5 aprox.).</p><p><strong>No es un error estándar.</strong> El error estándar mide la precisión de un estimador (la variabilidad de una media o una proporción entre muestras); el residuo tipificado mide la discrepancia de una celda respecto del modelo de independencia.</p></div></div>';
    h += '<p class="eb-note">En R: <code>chisq.test(tabla)$stdres</code> (residuos tipificados) frente a <code>$residuals</code> (residuos de Pearson, sin corregir). Esc o clic fuera para cerrar.</p>';
    return h;
  }
  MB.addEventListener('click', function (e) { if (e.target === MB || e.target.closest('.eb-x')) closeBonf(); });
  document.addEventListener('keydown', function (e) { if (!MB.classList.contains('open'))return; if(e.key==='Escape'){e.preventDefault();closeBonf();}else if(e.key==='Tab'){var a=Array.from(MB.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(function(x){return x.getClientRects().length;});if(!a.length)return;var first=a[0],last=a[a.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}} });

  window.__ess = { setK: function (k) { curK = k; }, openModal: openModal, st: st, calc: calc, EXT: EXT, S: S, f: f, fp: fp, esc: esc, rs: rs, rn: rn, rv: rv, CNAME: CNAME, txt: txt, ticks: ticks, tf: tf, W: W, setH: function (h) { curH = h; }, rRead: rRead, factorOf: factorOf, levelsOf: levelsOf, mselHTML: mselHTML, mselSync: mselSync, MS: MS, renderAll: renderAll, setCountries: setCountries,
    setCountries: setCountries, ctyAll: ctyAll, ctyIsAll: ctyIsAll, ctyOne: ctyOne, ctyLabel: ctyLabel, hasDesign: hasDesign, missingInfo: missingInfo, analysisKeys: analysisKeys, finish: finish, err: err, head: head, setDefaults: setDefaults, openModal: openModal, GROUPS: GROUPS, overlap: overlap, PARENT: PARENT, PALETTE: PALETTE, RED: RED, GOLD: GOLD, SLATE: SLATE, DARK: DARK, ctyIndex: ctyIndex, levelSelect: levelSelect, chk: chk, ctyYCols: ctyYCols, ctyGCols: ctyGCols, planning: planning };
  // arranque
  init();
})();
