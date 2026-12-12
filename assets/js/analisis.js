/* mediaESS · módulos de clusterización y regresión (usa window.__ess de consola.js y window.ML de ml.js) */
(function () {
  'use strict';
  var A = window.__ess, ML = window.ML, S = A.S, st = A.st, f = A.f, fp = A.fp, esc = A.esc, EXT = A.EXT, calc = A.calc, rn = A.rn, rs = A.rs, rv = A.rv, CNAME = A.CNAME;
  var CL = [A.RED, A.SLATE, A.GOLD, A.DARK, '#7A8B99', '#8B0B1F', '#2F6B4F', '#B8860B', '#5B7083', '#A05A2C'], NOISE = '#B9B4AA';
  var $ = function (id) { return document.getElementById(id); };
  function sh(k, n) { return k.length > n ? k.slice(0, n - 1) + '…' : k; }
  function hasObs() { return st.ds && st.ds.hasObs; }
  function pTxt(p) { return p < .001 ? 'p < 0,001' : 'p = ' + f(p, 3); }
  function plain(h) { return String(h).replace(/<\/?(?:strong|b|i|em|br|sub|sup|code|span|a|small|p|div|button|table|thead|tbody|tr|td|th|ol|ul|li)(?:\s[^>]*)?\/?>/gi, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
  function weightCols() { var F = st.full; return F && F.byK.anweight ? F.byK.anweight.v : null; }
  function colOf(k) { return st.ds.byK[k]; }
  function groupPresets(list) { // atajos por bloque temático del diccionario
    var g = {}, order = []; list.forEach(function (c) { var n = c.g || 'Variables'; if (!g[n]) { g[n] = []; order.push(n); } g[n].push(c.k); });
    return order.map(function (n) { return [n.replace(/ \(Schwartz\)/, '').replace(/^Estilo de vida y bienestar$/, 'Bienestar'), g[n]]; });
  }
  function msVars(id, list, sel, setFn, ban) { return A.mselHTML(id, { items: list.map(function (c) { return { k: c.k, l: c.l, sub: c.g ? c.g.replace(/ \(Schwartz\)/, '') : '' }; }), get: function () { return sel; }, set: setFn, presets: groupPresets(list), ban: ban, summary: function () { return sel.length ? sel.length + ' de ' + list.length + ' · ' + sel.slice(0, 3).join(', ') + (sel.length > 3 ? '…' : '') : 'Ninguna seleccionada'; } }); }

  // =================================================================== CLUSTERIZACIÓN
  var CLU_DEF = ['v_ape', 'v_pro', 'v_con', 'v_tra', 'ppltrst', 'rlgdgr', 'imwbcnt', 'stflife'];
  function cluList() { return st.ds.cols.filter(function (c) { return !c.hidden && c.type === 'num' && c.nuniq > 2 && c.k !== 'cntry' && !(hasObs() && c.obs); }); }
  function cluBan(sel) { // un índice y sus ítems miden lo mismo: doble recuento
    return function (k) {
      if (sel.indexOf(k) >= 0) return '';
      if (A.PARENT[k] && sel.indexOf(A.PARENT[k]) >= 0) return 'ya incluido en ' + A.PARENT[k];
      for (var i = 0; i < sel.length; i++) if (A.PARENT[sel[i]] === k) return 'sus ítems ya están incluidos';
      return '';
    };
  }
  EXT.defaults.clu = function () {
    var L = cluList().map(function (c) { return c.k; }), v = CLU_DEF.filter(function (k) { return L.indexOf(k) >= 0; });
    if (v.length < 2) v = L.slice(0, Math.min(6, L.length));
    return { unit: 'pers', algo: 'kmeans', k: 3, auto: true, vars: v, na: 'listwise', maxNA: 40, mcs: 3, mcsP: 60, capH: 2000 };
  };
  EXT.controls.clu = function (s) {
    var L = cluList(), cty = !!(st.full && st.full.byK.cntry), h = '';
    if (cty) h += '<div class="ctl"><span><em>01</em>Unidad de análisis</span><div class="seg" role="group"><button type="button" data-x="unit" data-v="cty" class="' + (s.unit === 'cty' ? 'on' : '') + '">Países</button><button type="button" data-x="unit" data-v="pers" class="' + (s.unit === 'pers' ? 'on' : '') + '">Personas</button></div></div>';
    var isC = s.unit === 'cty';
    h += '<div class="ctl"><span><em>02</em>Algoritmo</span><select data-k="algo"><option value="kmeans"' + (s.algo === 'kmeans' ? ' selected' : '') + '>k-means (k-means++, 25 reinicios)</option><option value="ward"' + (s.algo === 'ward' ? ' selected' : '') + '>Jerárquico de Ward' + (isC ? '' : ' (submuestra de 500)') + '</option><option value="hdbscan"' + (s.algo === 'hdbscan' ? ' selected' : '') + '>HDBSCAN (densidad, sin fijar k)</option></select></div>';
    if (s.algo === 'hdbscan') h += '<div class="ctl"><span><em>03</em>Tamaño mínimo del grupo</span><input type="number" data-k="' + (isC ? 'mcs' : 'mcsP') + '" min="2" max="500" step="1" value="' + (isC ? s.mcs : s.mcsP) + '"></div><p class="hint">HDBSCAN decide cuántos grupos hay y deja como <b>ruido</b> a los casos que no pertenecen a ninguno.</p>';
    var offH = (s.algo === 'hdbscan' && !isC) ? 1 : 0;
    if (offH) h += '<div class="ctl"><span><em>04</em>Personas que se agrupan (máx.)</span><input type="number" data-k="capH" min="200" max="12000" step="100" value="' + (s.capH || 2000) + '"></div><p class="hint">HDBSCAN compara cada persona con todas las demás, así que su coste crece con el cuadrado de N. Si el ámbito tiene más personas que este tope, se agrupa una <b>submuestra aleatoria reproducible</b> (semilla fija). Con 2 000 es casi instantáneo y con 12 000 tarda unos segundos. Súbalo para no submuestrear.</p>';
    else {
      h += '<div class="ctl"><span><em>03</em>Número de grupos k</span><input type="number" data-k="k" min="2" max="10" step="1" value="' + s.k + '"' + (s.auto ? ' disabled' : '') + '></div>' + A.chk('auto', 'Elegir k por la silueta media (2–8)', s.auto) + (s.auto ? '<p class="hint">Con esta casilla marcada, <b>k lo decide el algoritmo</b> (el valor con mayor silueta entre 2 y 8) y el número de arriba no se usa. Desmárquela para fijar k.</p>' : '');
    }
    h += '<div class="ctl"><span><em>' + (4 + offH) + '</em>Variables para agrupar</span>' + msVars('clu-vars', L, s.vars, function (keys) { st.sel.vars = keys; A.renderAll(); }, cluBan(s.vars)) + '</div>';
    h += '<p class="hint">Solo variables <b>numéricas</b> (la distancia euclídea no está definida para categorías)' + (hasObs() ? ' y <b>no observables</b>: sexo, edad o estudios se usan después para <i>perfilar</i> los grupos, no para formarlos' : '') + '. Un índice de Schwartz y sus ítems no pueden entrar juntos (doble recuento).</p>';
    if (!isC) {
      h += '<div class="ctl"><span><em>' + (5 + offH) + '</em>Valores perdidos (NA)</span><select data-k="na"><option value="listwise"' + (s.na === 'listwise' ? ' selected' : '') + '>Eliminar casos con algún NA</option><option value="mean"' + (s.na === 'mean' ? ' selected' : '') + '>Imputar la media de la variable</option><option value="median"' + (s.na === 'median' ? ' selected' : '') + '>Imputar la mediana de la variable</option></select></div>';
      h += '<div class="ctl"><span>Descartar variables con más de (% NA)</span><input type="number" data-k="maxNA" min="5" max="100" step="5" value="' + s.maxNA + '"></div>';
    } else h += '<p class="hint"><b>NA:</b> cada país se resume con la media ponderada (<code>anweight</code>) de cada variable, ignorando los NA individuales. Un país solo se excluye si no tiene ningún dato válido en alguna variable.</p>';
    h += '<p class="hint">Todas las variables se <b>tipifican</b> (media 0, desviación 1) antes de agrupar. Se agrupan los países elegidos en el desplegable superior (si hay menos de 4, los 30).</p>';
    return h;
  };
  EXT.change.clu = function (k, v, s) {
    if (k === 'na' || k === 'algo') s[k] = v; else if (k === 'auto') s.auto = v; else s[k] = v;
    if (k === 'k') s.k = Math.max(2, Math.min(10, Math.round(v) || 3));
    if ((k === 'mcs' || k === 'mcsP') && !(v >= 2)) s[k] = 3;
    if (k === 'capH') s.capH = Math.max(200, Math.min(12000, Math.round(v) || 2000));
  };
  function compareCountries(cs) {
    st.mode = 'cty'; st.saved = st.saved || {}; A.setCountries(cs); A.setDefaults(); A.renderAll();
    var nav = document.getElementById('mtabs'); if (nav) nav.scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast('Comparando ' + cs.length + ' países en «Países · diseño muestral»: elija la variable y la brecha en el panel de configuración.');
  }
  // Aviso modal: no cambia el ámbito ni borra el resultado; ofrece la comparación, que sí admite pocos países.
  function tooSmall(cs) {
    var names = cs.map(CNAME).join(', '), n = cs.length, cur = st.ctys.length;
    A.openModal('Laboratorio ESS · clusterización', 'Grupo demasiado pequeño para agrupar',
      '<p class="eb-sum"><b>' + (n === 1 ? 'Este grupo tiene un solo país' : 'Este grupo tiene ' + n + ' países') + '</b> (' + esc(names) + '). Agrupar países exige al menos 4: si fuera el nuevo ámbito, la clusterización no podría calcularse y se perdería el resultado que está viendo.</p>' +
      '<p class="eb-sum"><b>No se ha cambiado nada.</b> El ámbito sigue siendo de ' + cur + ' países y el análisis permanece tal como estaba, de modo que puede elegir otro grupo sin volver a ejecutarlo.</p>' +
      '<p class="eb-sum">Sí puede <b>comparar ' + (n === 1 ? 'este país' : 'estos ' + n + ' países') + '</b> en «Países · diseño muestral», que admite cualquier número de países con ponderación y diseño muestral.</p>' +
      '<div class="row" style="margin-top:12px;gap:8px"><button type="button" class="btn red" id="ts-cmp">Comparar en «Países · diseño muestral»</button><button type="button" class="btn" id="ts-ok">Seguir con la clusterización</button></div>', true);
    var shut = function () { var x = document.querySelector('#bmodal .eb-x'); if (x) x.click(); };
    document.getElementById('ts-ok').addEventListener('click', shut);
    document.getElementById('ts-cmp').addEventListener('click', function () { shut(); compareCountries(cs); });
  }
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 6000);
  }
  EXT.click.clu = function (b) {
    var x = b.getAttribute('data-x'); if (!x) return false;
    if (x === 'unit') { st.sel.unit = b.getAttribute('data-v'); A.renderAll(); return true; }
    // Cada botón lleva a donde se ve su efecto y lo anuncia: el ámbito (barra superior) o la pestaña de comparación.
    if (x === 'selc') {
      var cs = b.getAttribute('data-g').split(',');
      // Agrupar países exige al menos 4: un grupo menor no puede ser el nuevo ámbito sin borrar el análisis en curso.
      if (st.sel.unit === 'cty' && cs.length < 4) { tooSmall(cs); return true; }
      A.setCountries(cs); var tb = document.querySelector('.toolbar'), box = document.getElementById('ctybox'); if (tb) tb.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (box) { box.classList.remove('flash-hint'); void box.offsetWidth; box.classList.add('flash-hint'); } toast('Ámbito: ' + cs.length + ' países (' + cs.map(CNAME).join(', ') + '). La clusterización se recalcula solo con ellos.'); return true;
    }
    if (x === 'cmp') { compareCountries(b.getAttribute('data-g').split(',')); return true; }
    if (x === 'perfil') { openPerfil(); return true; }
    return false;
  };

  // Los botones de «Países de cada grupo» están en el panel de resultados, fuera de #controls (único contenedor con manejador de clics).
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#post button[data-x]'); if (b && st.mode === 'clu') EXT.click.clu(b);
  });

  function wmeanByCountry(codes, vars) { // media ponderada por país: filas = países con datos en todas las variables
    var F = st.full, w = weightCols(), IX = A.ctyIndex(), M = [], keep = [], lost = [];
    codes.forEach(function (c) {
      var row = [], ok = true, why = '';
      vars.forEach(function (k) {
        var v = F.byK[k].v, sw = 0, s = 0, n = 0; IX[c].forEach(function (i) { var x = v[i]; if (x !== null && x !== undefined) { var wi = w ? w[i] : 1; if (wi > 0) { sw += wi; s += wi * x; n++; } } });
        if (!n) { ok = false; why = k; } else row.push(s / sw);
      });
      if (ok) { M.push(row); keep.push(c); } else lost.push({ c: c, k: why });
    });
    return { M: M, codes: keep, lost: lost };
  }
  function chartCluster(pts, lab, ax, load, o) {
    var Wd = 600, Hd = 380, L = 44, R = 14, T = 14, B = 44, pw = Wd - L - R, ph = Hd - T - B, xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var xlo = Math.min.apply(null, xs), xhi = Math.max.apply(null, xs), ylo = Math.min.apply(null, ys), yhi = Math.max.apply(null, ys), px = (xhi - xlo) * .08 || 1, py = (yhi - ylo) * .08 || 1; xlo -= px; xhi += px; ylo -= py; yhi += py;
    var X0 = function (v) { return L + (v - xlo) / (xhi - xlo) * pw; }, Y0 = function (v) { return T + ph - (v - ylo) / (yhi - ylo) * ph; }, s = '';
    A.ticks(ylo, yhi, 5).forEach(function (v) { s += '<line x1="' + L + '" y1="' + Y0(v).toFixed(1) + '" x2="' + (Wd - R) + '" y2="' + Y0(v).toFixed(1) + '" stroke="#1a1a1a" stroke-opacity="' + (v === 0 ? .35 : .07) + '"/>' + A.txt(L - 5, Y0(v) + 3.5, A.tf(v, yhi - ylo), { a: 'end', s: 9.5, op: .55 }); });
    A.ticks(xlo, xhi, 7).forEach(function (v) { s += '<line x1="' + X0(v).toFixed(1) + '" y1="' + T + '" x2="' + X0(v).toFixed(1) + '" y2="' + (T + ph) + '" stroke="#1a1a1a" stroke-opacity="' + (v === 0 ? .35 : .07) + '"/>' + A.txt(X0(v), T + ph + 14, A.tf(v, xhi - xlo), { a: 'middle', s: 9.5, op: .55 }); });
    if (load) { var mx = 0; load.forEach(function (q) { mx = Math.max(mx, Math.hypot(q.x, q.y)); }); var sc = Math.min(xhi - xlo, yhi - ylo) * .34 / (mx || 1);
      load.forEach(function (q) { var x2 = X0(q.x * sc), y2 = Y0(q.y * sc); s += '<line x1="' + X0(0).toFixed(1) + '" y1="' + Y0(0).toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + A.DARK + '" stroke-opacity=".28" stroke-width="1.2"/>' + A.txt(x2 + (q.x >= 0 ? 3 : -3), y2 + (q.y >= 0 ? -3 : 9), sh(q.k, 14), { a: q.x >= 0 ? 'start' : 'end', s: 8.5, op: .5, w: 700 }); }); }
    pts.forEach(function (p) {
      var c = p.c < 0 ? NOISE : CL[p.c % CL.length];
      if (o.labels) s += '<circle cx="' + X0(p.x).toFixed(1) + '" cy="' + Y0(p.y).toFixed(1) + '" r="5.2" fill="' + c + '" fill-opacity=".92" stroke="#fff" stroke-width="1"/>' + A.txt(X0(p.x) + 7, Y0(p.y) + 3.4, p.label, { s: 9.5, w: 800, c: p.c < 0 ? '#777' : A.DARK });
      else s += '<circle cx="' + X0(p.x).toFixed(1) + '" cy="' + Y0(p.y).toFixed(1) + '" r="2.6" fill="' + c + '" fill-opacity=".5"/>';
    });
    (o.centers || []).forEach(function (q) { s += '<circle cx="' + X0(q.x).toFixed(1) + '" cy="' + Y0(q.y).toFixed(1) + '" r="7" fill="' + CL[q.c % CL.length] + '" stroke="#fff" stroke-width="2"/>' + A.txt(X0(q.x), Y0(q.y) + 3.4, String(q.c + 1), { a: 'middle', s: 9, w: 800, c: '#fff' }); });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (Wd - R) + '" y2="' + (T + ph) + '" stroke="' + A.DARK + '" stroke-width="1.5"/>';
    var lx = L; for (var c = 0; c < lab.length; c++) { var col = lab[c].k < 0 ? NOISE : CL[lab[c].k % CL.length]; s += '<rect x="' + lx + '" y="' + (Hd - 15) + '" width="9" height="9" fill="' + col + '"/>' + A.txt(lx + 13, Hd - 7, lab[c].t, { s: 9.5, w: 700 }); lx += 26 + lab[c].t.length * 5.4; }
    return s + A.txt(Wd - R, Hd - 7, ax[0] + ' · ' + ax[1], { a: 'end', s: 9, op: .6, w: 700 });
  }
  function zcell(z) { var a = Math.min(.55, Math.abs(z) / 2.2 * .55); return ' style="background:' + (z >= 0 ? 'rgba(200,16,46,' + a.toFixed(2) + ')' : 'rgba(63,74,90,' + a.toFixed(2) + ')') + '"'; }
  function naReport(rep, per, dropped, unit) {
    var h = '<div class="ctlcard"><b class="post-h">Limpieza de valores perdidos (NA)</b><p class="hint" style="margin:0 0 5px">';
    if (unit === 'cty') h += 'Cada país se resume con la media ponderada de cada variable <b>ignorando los NA individuales</b>; no se elimina ninguna persona. Solo se excluye un país si una variable falta por completo en él.';
    else h += 'k-means, Ward y HDBSCAN <b>no admiten NA</b>. Método aplicado: <b>' + (rep.method === 'listwise' ? 'eliminar los casos con algún NA' : rep.method === 'mean' ? 'imputar la media de cada variable' : 'imputar la mediana de cada variable') + '</b>' + (rep.maxNA < 1 ? ', tras descartar las variables con más de ' + Math.round(rep.maxNA * 100) + ' % de NA' : '') + '. ';
    if (unit !== 'cty') h += 'Se parte de <b>' + f(rep.n0, 0) + '</b> personas y quedan <b>' + f(rep.n, 0) + '</b> (' + f(rep.n / rep.n0 * 100, 1) + ' %)' + (rep.imputed ? '; se imputaron ' + f(rep.imputed, 0) + ' valores' : '') + '.';
    h += '</p>';
    if (unit !== 'cty') {
      var worst = per.slice().sort(function (a, b) { return b.pct - a.pct; }).slice(0, 6);
      h += '<table class="res"><thead><tr><th>Variable</th><th class="r">NA</th><th class="r">% NA</th><th>Estado</th></tr></thead><tbody>' + worst.map(function (q) { var d = dropped.filter(function (x) { return x.k === q.k; })[0]; return '<tr><td>' + esc(q.k) + '</td><td class="r">' + f(q.na, 0) + '</td><td class="r">' + f(q.pct * 100, 1) + '</td><td>' + (d ? '<b style="color:var(--accent)">descartada</b>' : 'incluida') + '</td></tr>'; }).join('') + '</tbody></table>';
      if (rep.n / rep.n0 < .7) h += '<div class="ctlv sup"><b>Atención</b> · se conserva menos del 70 % de los casos. La no aplicabilidad o no respuesta puede sesgar la agrupación; revise la cobertura y la selección de variables. No impute ausencias estructurales automáticamente.</div>';
      else h += '<div class="ctlv ok"><b>Cobertura</b> · se conserva el ' + f(rep.n / rep.n0 * 100, 0) + ' % de los casos. Revise las causas de los perdidos y la sensibilidad de los grupos a la limpieza; la imputación simple puede distorsionar la estructura.</div>';
    } else if (dropped.length) h += '<div class="ctlv sup"><b>Países excluidos</b> · ' + dropped.map(function (d) { return esc(CNAME(d.c) + ' (sin datos en ' + d.k + ')'); }).join('; ') + '.</div>';
    return h + '</div>';
  }
  function vclusters(Z, o) { // (re)agrupa según el algoritmo; devuelve etiquetas y metadatos
    var lab, k, sweep = null, extra = '';
    if (o.algo === 'hdbscan') { var hd = ML.hdbscan(Z, { minClusterSize: o.mcs, minSamples: o.mcs }); lab = hd.labels; k = hd.k; if (!k) return { error: 'HDBSCAN no encontró ningún grupo con al menos ' + o.mcs + ' casos: reduzca el tamaño mínimo o pruebe con k-means.' }; return { lab: lab, k: k, noise: hd.noise }; }
    var kmax = Math.min(8, Math.floor(Z.length / 2)); k = o.k;
    if (o.auto || o.algo === 'ward') { /* el barrido informa en ambos */ }
    if (o.auto) {
      sweep = ML.sweepK(Z, kmax, { sample: 4000, nstart: 5, seed: 11 });
      if (!sweep.rows.length) return { error: 'Hay muy pocos casos para buscar k.' };
      var bi = 0; sweep.rows.forEach(function (r, i) { if (r.sil > sweep.rows[bi].sil) bi = i; }); k = sweep.rows[bi].k;
    }
    k = Math.min(k, Z.length - 1);
    if (o.algo === 'kmeans') { var km = ML.kmeans(Z, k, { nstart: 25, seed: 1, maxIter: 100 }); return { lab: km.labels, k: k, sweep: sweep, km: km }; }
    var tree = ML.ward(Z); return { lab: ML.cutree(tree, k), k: k, sweep: sweep };
  }
  function sweepHTML(sw, k) {
    if (!sw) return '';
    return '<div class="ctlcard"><b class="post-h">Elección de k (' + f(sw.n, 0) + ' casos)</b><table class="res"><thead><tr><th>k</th><th class="r">Inercia</th><th class="r">Silueta</th><th class="r">Calinski-H.</th><th class="r">Davies-B.</th></tr></thead><tbody>' + sw.rows.map(function (r) { return '<tr' + (r.k === k ? ' class="key"' : '') + '><td>' + r.k + '</td><td class="r">' + f(r.wss, 0) + '</td><td class="r">' + f(r.sil, 3) + '</td><td class="r">' + f(r.ch, 1) + '</td><td class="r">' + f(r.db, 3) + '</td></tr>'; }).join('') + '</tbody></table><p class="hint" style="margin-top:4px">Se elige el k con mayor silueta media. Una inercia que baja sin «codo» y siluetas bajas indican que no hay grupos naturales.</p></div>';
  }
  function profileHTML(vars, labs, groups, cen, cenZ, obsRows, members, unit) {
    var h = '<div class="ctlcard"><b class="post-h">Perfil de cada grupo (media en unidades originales · color = distancia a la media global en DE)</b><div class="datawrap" style="max-height:340px"><table><thead><tr><th>Grupo</th><th>n</th>' + vars.map(function (k) { return '<th title="' + esc(labs[k] || k) + '">' + esc(sh(k, 9)) + '</th>'; }).join('') + '</tr></thead><tbody>';
    groups.forEach(function (g, i) { h += '<tr><td><b style="color:' + (g.k < 0 ? '#777' : CL[g.k % CL.length]) + '">' + (g.k < 0 ? 'Ruido' : 'Grupo ' + (g.k + 1)) + '</b></td><td>' + f(g.n, 0) + '</td>' + vars.map(function (k, j) { return '<td' + zcell(cenZ[i][j]) + '>' + f(cen[i][j], Math.abs(cen[i][j]) >= 100 ? 0 : 2) + '</td>'; }).join('') + '</tr>'; });
    h += '</tbody></table></div></div>';
    if (obsRows && obsRows.length) { h += '<div class="ctlcard"><b class="post-h">Perfil sociodemográfico (variables observables, no usadas para formar los grupos)</b>' + (cluProf ? '<button type="button" class="btn pc-open" data-x="perfil" aria-haspopup="dialog">Ver perfil, gráficos y contrastes de los grupos</button>' : '') + '<div class="datawrap" style="max-height:220px"><table><thead><tr><th>Grupo</th>' + obsRows[0].cells.map(function (c) { return '<th>' + esc(c.t) + '</th>'; }).join('') + '</tr></thead><tbody>' + obsRows.map(function (r) { return '<tr><td><b style="color:' + (r.k < 0 ? '#777' : CL[r.k % CL.length]) + '">' + (r.k < 0 ? 'Ruido' : 'Grupo ' + (r.k + 1)) + '</b></td>' + r.cells.map(function (c) { return '<td>' + c.v + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>'; }
    if (unit === 'cty') h += '<div class="ctlcard"><b class="post-h">Países de cada grupo · qué hacer con ellos</b><p class="hint" style="margin:2px 0 6px"><b>Usar como ámbito</b> acota la consola a esos países y le lleva al selector de ámbito. <b>Comparar</b> le lleva a «Países · diseño muestral» con ellos ya seleccionados.</p>' + members.map(function (m) { return '<div style="margin:0 0 6px"><b style="color:' + (m.k < 0 ? '#777' : CL[m.k % CL.length]) + '">' + (m.k < 0 ? 'Ruido' : 'Grupo ' + (m.k + 1)) + '</b> · ' + m.codes.map(function (c) { return esc(CNAME(c)); }).join(', ') + '<div class="chips" style="margin-top:3px"><button type="button" data-x="selc" data-g="' + m.codes.join(',') + '">Usar estos ' + m.codes.length + ' como ámbito</button><button type="button" data-x="cmp" data-g="' + m.codes.join(',') + '">Comparar estos países (diseño muestral)</button></div></div>'; }).join('') + '</div>';
    return h;
  }
  function describe(vars, labs, cenZ, groups, unit, members) {
    return groups.filter(function (g) { return g.k >= 0; }).map(function (g) {
      var i = groups.indexOf(g), z = cenZ[i].map(function (v, j) { return { v: v, k: vars[j] }; }).sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }).slice(0, 2);
      var who = unit === 'cty' ? ' (' + members.filter(function (m) { return m.k === g.k; })[0].codes.slice(0, 5).join(', ') + (g.n > 5 ? '…' : '') + ')' : '';
      return 'Grupo ' + (g.k + 1) + ' · ' + f(g.n, 0) + (unit === 'cty' ? ' países' : ' personas') + who + ': ' + z.map(function (q) { return (q.v > 0 ? 'alto' : 'bajo') + ' en «' + (labs[q.k] || q.k) + '» (' + (q.v > 0 ? '+' : '−') + f(Math.abs(q.v), 1) + ' DE)'; }).join(' y ') + '.';
    });
  }
  function strength(sil) { return sil > .70 ? 'fuerte' : sil > .50 ? 'razonable' : sil > .25 ? 'débil, posiblemente artificial' : 'sin estructura sustancial'; }

  // ------------------------------------------------------------------ perfil de los grupos (modal)
  // Se calcula al abrir el modal (o al exportar la ficha JSON) y se guarda con el resultado: no ralentiza el recálculo.
  var cluProf = null;
  function perfilRes() {
    var P = cluProf; if (!P) return null;
    if (!P.res) P.res = window.PerfilClusters.analyze(P.ctx);
    return P.res;
  }
  // Comparaciones por pares de una variable categórica: se calculan al pedirlas (cada par recorre el diseño completo).
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#bm-body [data-pc-pairs]'); if (!b || !cluProf) return;
    var k = b.getAttribute('data-pc-pairs'), P = cluProf, box = b.parentNode; b.disabled = true; b.textContent = 'Calculando los pares…';
    setTimeout(function () {
      try {
        var res = perfilRes(), i = res.vars.map(function (r) { return r.k; }).indexOf(k), r = window.PerfilClusters.computePairs(P.ctx, res, i);
        box.innerHTML = window.PerfilClusters.pairsHTML(r, P.ctx.order) || '<p class="pc-pairs-na">No se pudieron calcular los pares.</p>';
      } catch (err) { box.innerHTML = '<p class="pc-pairs-na">No se pudieron calcular los pares: ' + esc(err.message) + '</p>'; }
    }, 30);
  });
  function openPerfil() {
    if (!cluProf || !window.PerfilClusters) return;
    var res;
    try { res = perfilRes(); } catch (e) { A.openModal('Laboratorio ESS · clusterización', 'Perfil no disponible', '<p class="eb-sum">' + esc(e.message) + '</p>', true); return; }
    A.openModal('Laboratorio ESS · clusterización', 'Perfil de los grupos', window.PerfilClusters.modalHTML(res, cluProf.prof), false, 'wide');
    var P = cluProf, bj = document.getElementById('pc-json');
    if (bj) bj.addEventListener('click', function () {
      // Solo agregados (perfiles, contrastes y Holm): ninguna asignación individual ni índice de entrevistado.
      var blob = new Blob([JSON.stringify({ analysis: 'Perfil de los grupos de una clusterización por personas', scope: A.ctyLabel(), cluster: P.agg }, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = 'mediaESS_perfil_grupos_' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    });
  }
  function perfilSetup(o, lab, rowsFit, ids, cenZall, groups, vars, labs, extra) {
    var B = st.ds.byK, n = st.ds.n, g = new Array(n).fill(null), order = ids.filter(function (id) { return id >= 0; }).map(function (id) { return 'Grupo ' + (id + 1); });
    lab.forEach(function (l, j) { if (l >= 0) g[rowsFit[j]] = 'Grupo ' + (l + 1); });
    var design = st.meta.ess && A.hasDesign() && B.anweight && B.stratum && B.psu && B.cntry ? { w: B.anweight.v, h: B.stratum.v, p: B.psu.v, c: B.cntry.v } : null;
    var obs = st.ds.cols.filter(function (c) { return c.obs && !c.hidden && c.k !== 'cntry' && (c.type === 'cat' || c.type === 'num'); });
    var ext = obs.map(function (c) { var base = c.k.replace(/_t$/, ''); return { k: c.k, l: c.l, type: c.type === 'cat' ? 'cat' : 'num', v: c.v, levels: c.type === 'cat' ? A.levelsOf(c) : null, unit: c.unit, chartOnly: c.type === 'cat' && base !== c.k && !!B[base] && B[base].obs && B[base].type === 'num', r: rn(c.k) }; });
    if (!ext.some(function (e) { return !e.chartOnly; })) { cluProf = null; return ''; }
    ext.forEach(function (e) { if (e.type === 'cat' && !e.chartOnly) e.merge = window.PerfilClusters.mergePlan(g, order, e.v, e.levels); });
    var keep = ids.map(function (id, i) { return id >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    cluProf = { ctx: { g: g, order: order, design: design, ext: ext }, res: null,
      prof: { vars: vars, labs: labs, cenZ: keep.map(function (i) { return cenZall[i]; }), groups: order, n: keep.map(function (i) { return groups[i].n; }), sil: extra.sil, algo: extra.algo, method: extra.method, sample: extra.sample, noise: extra.noise, imputed: extra.imputed } };
    var P = cluProf; P.agg = o.clusterAggregates;
    Object.defineProperty(o.clusterAggregates, 'external', { enumerable: true, configurable: true, get: function () { try { var R0 = P.res || (P.res = window.PerfilClusters.analyze(P.ctx)); window.PerfilClusters.ensurePairs(P.ctx, R0); return window.PerfilClusters.aggregates(R0, vars); } catch (e) { return { error: e.message }; } } });
    return window.PerfilClusters.rCode({ design: !!design, ext: ext, clVec: extra.clVec, noise: extra.noise > 0 || extra.hdb });
  }

  calc.clu = function (s) {
    cluProf = null;
    var vars = s.vars.filter(function (k) { return colOf(k); }), dropped = [];
    if (vars.length < 2) return A.err('Elija al menos dos variables numéricas para agrupar (desplegable «Variables que forman los grupos»).');
    vars = vars.filter(function (k) { if (A.PARENT[k] && vars.indexOf(A.PARENT[k]) >= 0) { dropped.push({ k: k, pct: 0, why: 'ya incluido en el índice ' + A.PARENT[k] }); return false; } return true; });
    var labs = {}; vars.forEach(function (k) { labs[k] = colOf(k).l; });
    var isC = s.unit === 'cty' && st.full.byK.cntry, o = { tree: null }, R, Z, M, lab, keep = null, codes = null, rep, per = [], X, idxRows = null, lostC = [];
    var algoName = s.algo === 'kmeans' ? 'k-means' : s.algo === 'ward' ? 'jerárquico de Ward' : 'HDBSCAN';
    var cleanTxt = '';
    if (isC) {
      var pool = st.ctys, W = wmeanByCountry(pool, vars);
      if (W.codes.length < 4) return A.err(pool.length < 4 ? 'Agrupar países exige al menos 4 países en el ámbito y ahora hay ' + pool.length + ' (' + pool.map(CNAME).join(', ') + '). Marque más países en «Ámbito» o cambie la unidad de análisis a «Personas».' : 'Con las variables elegidas quedan menos de 4 países con datos; elija otras variables o más países.');
      X = W.M; codes = W.codes; lostC = W.lost; var zs = ML.zscore(X); Z = zs.Z;
      rep = { n0: pool.length, n: codes.length, method: 'listwise', maxNA: 1 };
    } else {
      var cols = vars.map(function (k) { return { k: k, v: colOf(k).v }; });
      R = ML.prepare(cols, { na: s.na, maxNA: s.maxNA / 100 });
      per = R.per; dropped = dropped.concat(R.dropped); vars = R.vars; rep = R.report;
      if (vars.length < 2) return A.err('Tras descartar variables con demasiados NA quedan menos de 2 variables. Suba el umbral de NA o elija otras.');
      if (R.X.length < 40) return A.err('Tras la limpieza de NA quedan solo ' + R.X.length + ' casos: son pocos para agrupar. Pruebe a imputar (media o mediana) o a quitar la variable con más NA.');
      X = R.X; idxRows = R.idx; Z = ML.zscore(X).Z; vars.forEach(function (k) { labs[k] = colOf(k).l; });
    }
    var mu = vars.map(function (_, j) { var a = 0; Z.forEach(function (z, i) { a += X[i][j]; }); return a / X.length; });
    // submuestras para algoritmos cuadráticos en personas
    var Zfit = Z, Xfit = X, sample = null, idxFit = null;
    if (!isC && (s.algo === 'ward' || s.algo === 'hdbscan')) { var cap = s.algo === 'ward' ? 500 : Math.max(100, Math.round(s.capH) || 2000); if (Z.length > cap) { sample = ML.sampleIdx(Z.length, cap, 5); Zfit = sample.map(function (i) { return Z[i]; }); Xfit = sample.map(function (i) { return X[i]; }); idxFit = sample.map(function (i) { return idxRows[i]; }); } }
    var C = vclusters(Zfit, { algo: s.algo, k: s.k, auto: s.auto, mcs: isC ? s.mcs : s.mcsP });
    if (C.error) return A.err(C.error);
    lab = C.lab; var K = C.k, n = Zfit.length, ids = []; for (var q = 0; q < K; q++) ids.push(q); if (lab.some(function (l) { return l < 0; })) ids.push(-1);
    // métricas internas (sin ruido)
    var inl = [], i; lab.forEach(function (l, j) { if (l >= 0) inl.push(j); });
    var Zin = inl.map(function (j) { return Zfit[j]; }), Lin = inl.map(function (j) { return lab[j]; }), sil = ML.silhouette(Zin, Lin, { max: 1500 }), ch = K > 1 ? ML.calinskiHarabasz(Zin, Lin, K) : NaN, db = K > 1 ? ML.daviesBouldin(Zin, Lin, K) : NaN;
    var gm = new Array(vars.length).fill(0); Zin.forEach(function (z) { z.forEach(function (x, j) { gm[j] += x / Zin.length; }); }); var tss = 0, wss = 0; var cenZall = [];
    ids.forEach(function (id) { var mem = []; lab.forEach(function (l, j) { if (l === id) mem.push(j); }); var c = vars.map(function (_, j) { var a = 0; mem.forEach(function (m) { a += Zfit[m][j]; }); return a / mem.length; }); cenZall.push(c); if (id >= 0) mem.forEach(function (m) { Zfit[m].forEach(function (x, j) { wss += (x - c[j]) * (x - c[j]); }); }); });
    Zin.forEach(function (z) { z.forEach(function (x, j) { tss += (x - gm[j]) * (x - gm[j]); }); }); var r2 = tss > 0 ? 1 - wss / tss : NaN;
    var groups = ids.map(function (id) { var mem = lab.filter(function (l) { return l === id; }).length; return { k: id, n: mem }; });
    var cen = ids.map(function (id, gi) { var mem = []; lab.forEach(function (l, j) { if (l === id) mem.push(j); }); return vars.map(function (_, j) { var a = 0; mem.forEach(function (m) { a += Xfit[m][j]; }); return a / mem.length; }); });
    var members = isC ? ids.map(function (id) { return { k: id, codes: codes.filter(function (_, j) { return lab[j] === id; }) }; }) : null;
    // perfil sociodemográfico (personas)
    var obsRows = null;
    if (!isC && hasObs()) {
      var rowsFit = idxFit || idxRows, defs = [];
      [['sexo', 'Mujer', '% mujeres'], ['edad', null, 'edad media'], ['estudios', 'Superiores', '% estudios superiores'], ['ingresos', 'Altos', '% ingresos altos'], ['habitat', 'Gran ciudad', '% gran ciudad']].forEach(function (d) { if (colOf(d[0])) defs.push(d); });
      obsRows = ids.map(function (id) { var cells = defs.map(function (d) { var col = colOf(d[0]), a = 0, nn = 0; lab.forEach(function (l, j) { if (l !== id) return; var v = col.v[rowsFit[j]]; if (v === null) return; nn++; a += d[1] === null ? v : (v === d[1] ? 1 : 0); }); return { t: d[2], v: nn ? (d[1] === null ? f(a / nn, 1) : f(a / nn * 100, 0) + ' %') : '—' }; }); return { k: id, cells: cells }; });
    }
    // gráfico: PCA
    var pc = ML.pca(Zfit, 2), ex = pc.explained, rows = [];
    var step = Math.max(1, Math.floor(n / 1500)); for (i = 0; i < n; i += step) rows.push({ x: pc.scores[i][0], y: pc.scores[i][1], c: lab[i], label: isC ? codes[i] : '' });
    var cents = isC ? [] : ids.filter(function (id) { return id >= 0; }).map(function (id) { var a = 0, b = 0, m = 0; lab.forEach(function (l, j) { if (l === id) { a += pc.scores[j][0]; b += pc.scores[j][1]; m++; } }); return { x: a / m, y: b / m, c: id }; });
    var load = vars.map(function (k, j) { return { k: k, x: pc.loadings[0][j] * Math.sqrt(pc.eigen[0]), y: pc.loadings[1][j] * Math.sqrt(pc.eigen[1]) }; });
    A.setH(380); A.setK('cluster');
    o.svg = chartCluster(rows, groups.map(function (g) { return { k: g.k, t: (g.k < 0 ? 'Ruido' : 'Grupo ' + (g.k + 1)) + ' (' + g.n + ')' }; }), ['CP1 ' + f(ex[0] * 100, 0) + ' %', 'CP2 ' + f(ex[1] * 100, 0) + ' %'], load, { labels: isC, centers: cents });
    o.cap = (isC ? 'Países' : 'Personas') + ' agrupados por ' + vars.length + ' variables · ' + algoName + ' · k = ' + K; o.n = n;
    o.test = 'Clusterización · ' + algoName; o.why = (isC ? 'Unidad: países (medias ponderadas)' : 'Unidad: personas') + ' · variables tipificadas · ' + vars.length + ' variables';
    o.stats = [['Grupos', K + (C.noise ? ' + ' + C.noise + ' ruido' : '')], ['Silueta media', f(sil.mean, 3)], ['Varianza entre grupos', f(r2 * 100, 0) + ' %']];
    // Solo agregados: no se exportan asignaciones individuales ni índices de entrevistados.
    o.clusterAggregates={algorithm:s.algo,unit:isC?'países':'personas',variables:vars.slice(),k:K,n:n,noise:groups.filter(g=>g.k<0).reduce((a,g)=>a+g.n,0),silhouette:sil.mean,calinskiHarabasz:ch,daviesBouldin:db,betweenShare:r2,groups:groups.map((g,i)=>({label:g.k<0?'Ruido':'Grupo '+(g.k+1),n:g.n,means:vars.map((v,j)=>({variable:v,value:cen[i][j],standardized:cenZall[i][j]}))}))};
    var perfilR = (!isC && hasObs() && window.PerfilClusters) ? perfilSetup(o, lab, idxFit || idxRows, ids, cenZall, groups, vars, labs, { sil: sil.mean, algo: algoName, method: s.algo === 'kmeans' ? 'k-means' : s.algo === 'ward' ? 'El método de Ward' : 'HDBSCAN', sample: sample ? n : 0, noise: groups.filter(function (g) { return g.k < 0; }).reduce(function (a, g) { return a + g.n; }, 0), hdb: s.algo === 'hdbscan', imputed: rep.method !== 'listwise', clVec: s.algo === 'kmeans' ? 'km$cluster' : s.algo === 'ward' ? 'grupo' : 'hd$cluster' }) : '';
    o.noP = true; o.weak = !(sil.mean > .50);
    o.verdict = 'Estructura de grupos ' + strength(sil.mean) + ' (silueta ' + f(sil.mean, 2) + ')';
    var desc = describe(vars, labs, cenZall, groups, isC ? 'cty' : 'pers', members);
    o.read = desc.join(' ') + (isC ? ' <strong>Para el periodista</strong>: los grupos describen cercanía en las variables elegidas, no «bloques» culturales cerrados; compruebe los países frontera (silueta baja).' : ' <strong>Implicación práctica</strong>: perfile cada grupo con las variables observables de la tabla antes de convertirlo en segmento.');
    o.three = [['Evidencia', 'Silueta media = ' + f(sil.mean, 3) + ' (' + strength(sil.mean) + '); Calinski-Harabasz = ' + f(ch, 1) + '; Davies-Bouldin = ' + f(db, 3) + ' (menor es mejor)' + (sample ? '; calculado sobre una submuestra de ' + f(n, 0) + ' personas' : '') + '.'],
      ['Tamaño', 'Los grupos concentran el ' + f(r2 * 100, 0) + ' % de la variación total (suma de cuadrados entre grupos / total). ' + groups.filter(function (g) { return g.k >= 0; }).map(function (g) { return 'Grupo ' + (g.k + 1) + ': ' + f(g.n, 0); }).join(' · ') + '.'],
      ['Relevancia', (sil.mean <= .25?'No hay estructura sustancial.':sil.mean <= .50?'La estructura es débil y puede ser artificial.':'La separación interna es '+strength(sil.mean)+'.')+' No demuestra segmentos reales ni validez externa.'+(s.auto&&s.algo!=='hdbscan'?' k se eligió maximizando la silueta que se informa; puede ser optimista.':'')],
      ['Limpieza de NA', isC ? 'Medias ponderadas por país ignorando los NA individuales; ' + (lostC.length ? lostC.length + ' países sin datos en alguna variable quedan fuera.' : 'ningún país excluido.') : 'N inicial ' + f(rep.n0, 0) + ' → ' + f(rep.n, 0) + ' (' + f(rep.n / rep.n0 * 100, 1) + ' %); método: ' + (rep.method === 'listwise' ? 'eliminación por lista' : rep.method === 'mean' ? 'imputación por la media' : 'imputación por la mediana') + (dropped.length ? '; variables fuera: ' + dropped.map(function (d) { return d.k; }).join(', ') : '') + '.']];
    o.post = profileHTML(vars, labs, groups, cen, cenZall, obsRows, members, isC ? 'cty' : 'pers') + naReport(rep, per, dropped, isC ? 'cty' : 'pers') + sweepHTML(C.sweep, K) +
      (dropped.filter(function (d) { return d.pct === 0 && /índice/.test(d.why); }).length ? '<div class="ctlv sup"><b>Doble recuento evitado</b> · ' + dropped.filter(function (d) { return /índice/.test(d.why); }).map(function (d) { return esc(d.k + ' (' + d.why + ')'); }).join('; ') + '.</div>' : '');
    if(!isC&&rep.method!=='listwise'){var rr=idxFit||idxRows;var impBy=groups.map(g=>{var nImp=0;lab.forEach((v,i)=>{if(v===g.k&&vars.some(k=>{var x=colOf(k).v[rr[i]];return x==null||!Number.isFinite(x);}))nImp++;});return (g.k<0?'Ruido':'Grupo '+(g.k+1))+': '+nImp+'/'+g.n+' ('+f(nImp/g.n*100,1)+' %)';});o.post+='<div class="ctlv sup"><b>Imputación simple y grupos</b> · Puede reducir dispersión y crear grupos artificiales. Casos con alguna variable imputada entre las variables finales: '+esc(impBy.join('; '))+'. Compare con eliminación por lista y otras especificaciones.</div>';}
    o.ficha = [['Algoritmo', algoName + (s.algo === 'kmeans' ? ' (k-means++, 25 reinicios, semilla 1)' : '') + (s.algo === 'hdbscan' ? ' (tamaño mínimo ' + (isC ? s.mcs : s.mcsP) + ')' : '') + ' · k = ' + K + (s.auto && s.algo !== 'hdbscan' ? ' elegido por silueta' : '')],
      ['Ponderación y diseño', isC ? 'Medias por país ponderadas con anweight; los grupos se forman sobre las medias nacionales' : 'Sin ponderar: agrupa personas de la muestra'],
      ['Variables (' + vars.length + ')', vars.join(', ') + ' · tipificadas (z)'],
      ['Valores perdidos', plain(o.three[3][1])], ['Validez interna', 'Silueta ' + f(sil.mean, 2) + ' · CH ' + f(ch, 0) + ' · DB ' + f(db, 2)]];
    o.key = [o.verdict].concat(desc.slice(0, 3));
    o.vars = vars;
    // código R
    var code = A.head();
    if (isC) {
      code += 'datos <- subset(datos, cntry %in% ' + rv(codes) + ')\nvars <- ' + rv(vars) + '\nm <- sapply(split(datos, datos$cntry), function(d) sapply(vars, function(v) weighted.mean(d[[v]], d$anweight, na.rm = TRUE)))\nX <- scale(t(m))   # países × variables tipificadas\n';
    } else {
      code += 'vars <- ' + rv(vars) + '\n' + (rep.method === 'listwise' ? 'd <- na.omit(datos[, vars])   # eliminación por lista\n' : 'd <- datos[, vars]\nfor (v in vars) d[[v]][is.na(d[[v]])] <- ' + (rep.method === 'mean' ? 'mean' : 'median') + '(d[[v]], na.rm = TRUE)   # imputación\n') + 'X <- scale(d)\n' + (sample ? 'set.seed(5); X <- X[sample(nrow(X), ' + n + '), ]   # submuestra (algoritmo cuadrático)\n' : '');
    }
    if (s.algo === 'kmeans') code += 'set.seed(1)\nkm <- kmeans(X, centers = ' + K + ', nstart = 25)\ntable(km$cluster)\nlibrary(cluster); mean(silhouette(km$cluster, dist(X))[, 3])   # silueta media\naggregate(' + (isC ? 'as.data.frame(t(m))' : 'd') + ', list(grupo = km$cluster), mean)   # perfil de cada grupo';
    else if (s.algo === 'ward') code += 'hc <- hclust(dist(X), method = "ward.D2")\ngrupo <- cutree(hc, k = ' + K + ')\ntable(grupo)\nplot(hc)   # dendrograma';
    else code += 'library(dbscan)\nhd <- hdbscan(X, minPts = ' + (isC ? s.mcs : s.mcsP) + ')\ntable(hd$cluster)   # 0 = ruido\n# nota: dbscan::hdbscan y scikit-learn pueden diferir en empates del árbol';
    code += '\nprcomp(X)$sdev^2 / sum(prcomp(X)$sdev^2)   # varianza explicada por componente';
    code += perfilR;
    return A.finish(o, code);
  };

  // =================================================================== REGRESIÓN
  var MODELS = [['lm', 'Lineal (MCO)'], ['logit', 'Logística binaria'], ['pois', 'Poisson de conteos (cuasi-Poisson)'], ['ord', 'Ordinal (odds proporcionales)']];
  function isInt(col) { return col.v.every(function (x) { return x === null || Math.abs(x - Math.round(x)) < 1e-9; }); }
  function regY() { return st.ds.cols.filter(function (c) { return !c.hidden && c.k !== 'cntry' && !(hasObs() && c.obs) && c.nuniq >= 2 && (c.type === 'cat' ? c.nuniq <= 30 : true); }); }
  function modelOk(col, m) { // motivo de incompatibilidad o ''
    if (!col) return 'sin variable';
    var numeric = col.type === 'num' && col.nuniq > 2, bin = col.nuniq === 2 || col.type === 'cat';
    if (m === 'lm') return numeric ? '' : 'Y debe ser numérica';
    if (m === 'logit') return bin ? '' : 'Y numérica: use lineal u ordinal (o una categoría)';
    if (m === 'pois') return numeric && col.measure==='quantitative' && !col.unit && isInt(col) && Math.min.apply(null, col.v.filter(function (x) { return x !== null; })) >= 0 ? '' : 'Y debe ser un conteo (entero ≥ 0, no código ordinal)';
    if (m === 'ord') return numeric && isInt(col) && col.nuniq <= 11 ? '' : 'Y debe ser entera con ≤ 11 niveles (p. ej. 0–10)';
    return '';
  }
  function bestModel(col) { return !modelOk(col, 'lm') ? 'lm' : 'logit'; }
  function regBan(s) { return function (k) { if (k === s.y) return 'es la variable Y'; var w = A.overlap(k, s.y); return w && k !== s.y ? w : ''; }; }
  EXT.defaults.reg = function () {
    var Y = regY().map(function (c) { return c.k; }), y = Y.indexOf('imwbcnt') >= 0 ? 'imwbcnt' : Y[0], xs = ['sexo', 'edad', 'estudios', 'ingresos'].filter(function (k) { return colOf(k) && !colOf(k).hidden && k !== y; });
    if (!xs.length) xs = st.ds.cols.filter(function (c) { return !c.hidden && c.k !== y && c.k !== 'cntry' && c.nuniq >= 2; }).slice(0, 3).map(function (c) { return c.k; });
    return { y: y, model: bestModel(colOf(y)), lv: '', xs: xs, refs: {}, std: true, fe: false, design: A.hasDesign(), view: 'effect', focal: '*', form: 'lin', knots: '', mod: '', prof: {} };
  };
  EXT.controls.reg = function (s) {
    var Y = regY(), cy = colOf(s.y), P = st.ds.cols.filter(function (c) { return !c.hidden && c.nuniq >= 2 && c.k !== 'cntry' && (c.type === 'cat' ? c.nuniq <= 30 : true); }), h = '';
    h += '<div class="ctl"><span><em>01</em>Variable resultado (Y)</span><select data-k="y">' + (function () { var g = [], gh = ''; Y.forEach(function (c) { var n = c.g || 'Variables'; if (g.indexOf(n) < 0) g.push(n); }); g.forEach(function (n) { gh += '<optgroup label="' + esc(n) + '">' + Y.filter(function (c) { return (c.g || 'Variables') === n; }).map(function (c) { return '<option value="' + esc(c.k) + '"' + (c.k === s.y ? ' selected' : '') + '>' + esc(c.l) + '</option>'; }).join('') + '</optgroup>'; }); return gh; })() + '</select></div>';
    h += '<div class="ctl"><span><em>02</em>Tipo de modelo</span><select data-k="model">' + MODELS.map(function (m) { var w = modelOk(cy, m[0]); return '<option value="' + m[0] + '"' + (m[0] === s.model ? ' selected' : '') + (w && m[0] !== s.model ? ' disabled' : '') + '>' + esc(m[1] + (w ? ' — ' + w : '')) + '</option>'; }).join('') + '</select></div>';
    if (s.model === 'logit' && cy) { var lvs = A.factorOf(cy).levels; h += A.levelSelect('lv', 'Nivel «éxito» (Y = 1)', '', lvs, s.lv || lvs[lvs.length - 1]); }
    h += '<div class="ctl"><span><em>03</em>Predictores</span>' + msVars('reg-xs', P.filter(function (c) { return c.k !== s.y; }), s.xs, function (keys) { st.sel.xs = keys; A.renderAll(); }, regBan(s)) + '</div>';
    h += '<p class="hint">Las variables categóricas entran como indicadoras (k − 1 columnas, frente a la categoría de referencia que elija abajo). Una variable observable no puede ser la resultado; la resultado y las que miden lo mismo quedan desactivadas entre los predictores.</p>';
    var catX = (s.xs || []).map(colOf).filter(function (c) { return c && c.type === 'cat' && c.k !== s.y; });
    if (catX.length) {
      h += '<b class="post-h" style="margin-top:2px">Categoría de referencia</b>';
      catX.forEach(function (c) { var lv = A.factorOf(c).levels, cur = s.refs && s.refs[c.k] && lv.indexOf(s.refs[c.k]) >= 0 ? s.refs[c.k] : lv[0]; h += A.levelSelect('ref:' + c.k, c.l, '', lv, cur); });
      h += '<p class="hint">Cada coeficiente de una categórica compara su nivel con la referencia; el contraste conjunto de la variable no depende de la referencia elegida.</p>';
    }
    var xsOk = (s.xs || []).map(colOf).filter(function (c) { return c && c.k !== s.y; });
    if (xsOk.length) {
      var selH = function (key, label, opts, cur) { return '<div class="ctl"><span>' + label + '</span><select data-k="' + key + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></div>'; };
      var all = s.focal === '*', fk = all ? '*' : s.focal && xsOk.some(function (c) { return c.k === s.focal; }) ? s.focal : (xsOk.filter(function (c) { return c.type === 'num'; })[0] || xsOk[0]).k, fc = all ? null : colOf(fk), fm = fc && fc.type === 'num' ? (s.form || 'lin') : 'lin';
      h += '<b class="post-h" style="margin-top:2px">Gráfico y forma de la relación</b>';
      h += selH('focal', 'Predictor focal (eje X)', [['*', '— ninguno: todos los predictores —']].concat(xsOk.map(function (c) { return [c.k, c.l]; })), fk);
      if (all) h += '<p class="hint">Sin predictor focal, la tarjeta resume cada predictor (efecto, IC 95 % y p) y el gráfico es el diagrama de coeficientes con todos ellos' + (s.std ? ', en unidades de DE para que sean comparables' : '; sin tipificar, los coeficientes están en unidades distintas y no son comparables entre sí') + '.</p>';
      if (fc && fc.type === 'num') {
        h += selH('form', 'Forma de la relación', [['lin', 'Lineal'], ['poly2', 'Polinomio de grado 2 (cuadrática)'], ['poly3', 'Polinomio de grado 3 (cúbica)'], ['lspline', 'Recta segmentada (spline lineal)'], ['rcs', 'Spline cúbico restringido (flexible)']], fm);
        if (fm === 'lspline') h += selH('knots', 'Puntos de corte', [['1', '1 (mediana)'], ['2', '2 (terciles)'], ['3', '3 (cuartiles)']], ['1', '2', '3'].indexOf(String(s.knots)) >= 0 ? s.knots : '1');
        if (fm === 'rcs') h += selH('knots', 'Nudos del spline', [['3', '3 (poco flexible)'], ['4', '4 (recomendado)'], ['5', '5 (muy flexible)']], ['3', '4', '5'].indexOf(String(s.knots)) >= 0 ? s.knots : '4');
      }
      if (!all) h += selH('mod', 'Interacción con (moderador)', [['', '— sin interacción —']].concat(xsOk.filter(function (c) { return c.k !== fk && (c.type === 'num' || c.nuniq <= 6); }).map(function (c) { return [c.k, c.l]; })), s.mod && s.mod !== fk && xsOk.some(function (c) { return c.k === s.mod; }) ? s.mod : '');
      var mgOn = !all && s.design && A.hasDesign() && s.model !== 'ord';
      if (!all) h += '<p class="hint">' + (mgOn ? 'Con diseño muestral, el gráfico muestra <b>márgenes predictivos</b>: para cada valor del predictor focal, la predicción media sobre la muestra con el resto de covariables en sus valores observados (o en el perfil fijado abajo); la banda es el IC 95 % de diseño. ' : 'Las curvas se predicen con el resto de predictores en su media y la banda es el IC 95 % por el método delta. Marque «Con diseño muestral» para obtener márgenes predictivos con errores de diseño. ') + 'El contraste de no linealidad compara la curva con una recta (Wald sobre los términos curvos); el de interacción contrasta si el efecto del predictor focal difiere entre los grupos del moderador. Con interacción se dibuja una curva por grupo (−1 DE, media y +1 DE si el moderador es numérico).</p>';
      if (mgOn) {
        var pr0 = s.prof || {}, others = xsOk.filter(function (c) { return c.k !== fk && c.k !== s.mod; });
        h += '<b class="post-h" style="margin-top:2px">Perfil de los márgenes predictivos</b>';
        others.forEach(function (c) {
          if (c.type === 'cat') { var lv = A.factorOf(c).levels; h += selH('prof:' + c.k, c.l, [['', '— composición observada —']].concat(lv.map(function (l) { return [l, l]; })), pr0[c.k] || ''); }
          else h += '<div class="ctl"><span>' + esc(c.l) + '</span><input type="number" step="any" data-k="prof:' + esc(c.k) + '" placeholder="composición observada" value="' + esc(pr0[c.k] === undefined ? '' : pr0[c.k]) + '"></div>';
        });
        if (s.fe && st.ds.byK.cntry) { var lvc = A.factorOf(st.ds.byK.cntry).levels; h += selH('prof:cntry', 'País (efectos fijos)', [['', '— composición observada —']].concat(lvc.map(function (l) { return [l, CNAME(l)]; })), pr0.cntry || ''); }
        h += '<p class="hint">Por defecto cada covariable conserva su valor observado en cada persona (composición de la población). Fijar un valor define un perfil, por ejemplo «mujer de 30 años con estudios superiores»; si se fijan todas, el margen es la predicción condicional de ese perfil. Un valor fuera del rango observado es una extrapolación.</p>';
      }
    }
    h += A.chk('std', 'Tipificar los predictores numéricos (coeficiente por +1 DE)', s.std);
    if (st.full && st.full.byK.cntry && st.ds.byK.cntry && A.factorOf(st.ds.byK.cntry).levels.length > 1) h += A.chk('fe', 'Efectos fijos de país (una indicadora por país)', s.fe);
    if (A.hasDesign()) h += A.chk('design', 'Con diseño muestral (<code>anweight</code>, <code>psu</code>, <code>stratum</code>)' + (s.model === 'ord' ? ' — no disponible en el modelo ordinal' : ''), s.design && s.model !== 'ord');
    return h;
  };
  EXT.change.reg = function (k, v, s) {
    if (k.indexOf('ref:') === 0) { s.refs = s.refs || {}; s.refs[k.slice(4)] = v; return; }
    if (k.indexOf('prof:') === 0) { s.prof = s.prof || {}; if (v === '' || v === null || v === undefined || (typeof v === 'number' && !isFinite(v))) delete s.prof[k.slice(5)]; else s.prof[k.slice(5)] = String(v); return; }
    s[k] = v;
    if (k === 'y') { s.xs = s.xs.filter(function (x) { return x !== v && !A.overlap(x, v); }); s.lv = ''; if (modelOk(colOf(v), s.model)) s.model = bestModel(colOf(v)); }
    if (k === 'model' && v === 'ord') s.design = false;
    if (k === 'form') s.knots = '';
    if (k === 'focal' && (s.mod === v || v === '*')) s.mod = '';
  };

  function niceTicksLog(lo, hi) { var out = [], c = [.05, .1, .2, .25, .33, .5, .67, 1, 1.5, 2, 3, 4, 5, 8, 10, 20]; c.forEach(function (v) { if (v >= lo && v <= hi) out.push(v); }); if (out.length < 3) { out = [lo, 1, hi]; } return out; }
  function chartForest(terms, expo, xlabel) {
    var Wd = 600, L = 190, R = 22, T = 26, B = 40, rowH = 21, hh = T + rowH * terms.length + B, pw = Wd - L - R, lo = Infinity, hi = -Infinity;
    terms.forEach(function (t) { var a = expo ? Math.log(t.lo) : t.lo, b = expo ? Math.log(t.hi) : t.hi; if (isFinite(a)) lo = Math.min(lo, a); if (isFinite(b)) hi = Math.max(hi, b); });
    var ref = 0; lo = Math.min(lo, ref); hi = Math.max(hi, ref); var pad = (hi - lo) * .06 || .5; lo -= pad; hi += pad;
    var X0 = function (v) { return L + (v - lo) / (hi - lo) * pw; }, s = '', yEnd = T + rowH * terms.length;
    var tk = expo ? niceTicksLog(Math.exp(lo), Math.exp(hi)).map(function (v) { return { v: Math.log(v), t: String(v).replace('.', ',') }; }) : A.ticks(lo, hi, 6).map(function (v) { return { v: v, t: A.tf(v, hi - lo) }; });
    tk.forEach(function (q) { var x = X0(q.v); s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + yEnd + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + A.txt(x, yEnd + 14, q.t, { a: 'middle', s: 9.5, op: .6 }); });
    var x0 = X0(ref); s += '<line x1="' + x0.toFixed(1) + '" y1="' + (T - 6) + '" x2="' + x0.toFixed(1) + '" y2="' + yEnd + '" stroke="' + A.DARK + '" stroke-width="1.6"/>' + A.txt(x0, T - 10, expo ? 'sin efecto = 1' : 'sin efecto = 0', { a: 'middle', s: 9, op: .65, w: 700 });
    terms.forEach(function (t, i) {
      var y = T + rowH * (i + .5), sig = t.p < .05, c = sig ? (t.est > (expo ? 1 : 0) ? A.RED : A.SLATE) : '#9AA3AD', e = expo ? Math.log(t.est) : t.est, a = expo ? Math.log(t.lo) : t.lo, b = expo ? Math.log(t.hi) : t.hi;
      if (i % 2 === 0) s += '<rect x="0" y="' + (y - rowH / 2).toFixed(1) + '" width="' + Wd + '" height="' + rowH + '" fill="#F5F0E8" fill-opacity=".55"/>';
      s += A.txt(L - 10, y + 3.6, sh(t.name, 31), { a: 'end', s: 10.5, w: sig ? 800 : 600, c: A.DARK });
      s += '<line x1="' + X0(Math.max(lo, a)).toFixed(1) + '" y1="' + y.toFixed(1) + '" x2="' + X0(Math.min(hi, b)).toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round" stroke-opacity=".7"/><circle cx="' + X0(e).toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.6" fill="' + (sig ? c : '#fff') + '" stroke="' + c + '" stroke-width="1.6"/>';
    });
    return { svg: s + A.txt(8, hh - 8, xlabel, { s: 9.5, op: .65, w: 700 }), h: hh };
  }
  // gráfico de efectos: curva ajustada (o medias marginales) con banda IC 95 %, puntos observados y una línea por grupo del moderador
  function chartEffect(E) {
    var wrapN = function (t, n) { var out = [], cur = ''; String(t).split(' ').forEach(function (w) { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); if (cur) out.push(cur); return out; }, nl = [];
    (E.notes || []).filter(Boolean).forEach(function (t) { nl = nl.concat(wrapN(t, 104)); });
    var Wd = A.W, Hh = 372 + 12 * nl.length, G = E.groups, multi = G.length > 1, L = 60, R = multi ? 156 : 20, T = 40, B = 48 + 12 * nl.length, pw = Wd - L - R, ph = Hh - T - B, pal = A.PALETTE, cat = !E.num, s = '', lo = Infinity, hi = -Infinity, curves = [];
    G.forEach(function (g) {
      var arr = [];
      if (!cat) { var NQ = E.nq || 70; for (var q = 0; q <= NQ; q++) { var x = E.xr[0] + (E.xr[1] - E.xr[0]) * q / NQ, pr = E.pred(x, g.v); arr.push({ x: x, m: pr.m, lo: pr.lo, hi: pr.hi }); } }
      else E.levels.forEach(function (l, li) { var pr = E.pred(l.code, g.v); arr.push({ x: li, m: pr.m, lo: pr.lo, hi: pr.hi }); });
      // solo valores finitos: un punto o un IC no estimables no deforman la escala ni se dibujan
      curves.push(arr); arr.forEach(function (c) { [c.lo, c.m, c.hi].forEach(function (v) { if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    });
    (E.pts || []).forEach(function (q) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); });
    (E.bins || []).forEach(function (q) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); });
    if (!(hi >= lo)) { lo = 0; hi = 1; }
    var pad = (hi - lo) * .07 || 1; lo -= pad; hi += pad; if (E.pct) { lo = Math.max(0, lo); hi = Math.min(1, hi); }
    var xlo = cat ? -.5 : E.xr[0] - (E.xr[1] - E.xr[0]) * .02, xhi = cat ? E.levels.length - .5 : E.xr[1] + (E.xr[1] - E.xr[0]) * .02;
    var X0 = function (v) { return L + (v - xlo) / (xhi - xlo) * pw; }, Y0 = function (v) { return T + ph - (v - lo) / (hi - lo) * ph; }, fy = function (v) { return E.pct ? f(v * 100, 0) + ' %' : A.tf(v, hi - lo); };
    A.ticks(lo, hi, 5).forEach(function (v) { var y = Y0(v); s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (Wd - R) + '" y2="' + y.toFixed(1) + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + A.txt(L - 6, y + 3.5, fy(v), { a: 'end', s: 10, op: .6 }); });
    if (!cat) A.ticks(xlo, xhi, 7).forEach(function (v) { var x = X0(v); s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + (T + ph) + '" stroke="#1a1a1a" stroke-opacity=".05"/>' + A.txt(x, T + ph + 15, A.tf(v, xhi - xlo), { a: 'middle', s: 10, op: .6 }); });
    else E.levels.forEach(function (l, li) { s += A.txt(X0(li), T + ph + 15, sh(l.label, E.levels.length > 5 ? 11 : 16), { a: 'middle', s: 10.5, w: 700 }); });
    var colOfG = function (gi) { return multi ? pal[gi % pal.length] : A.RED; };
    // puntos observados (nube) y medias por tramos
    var step = Math.max(1, Math.floor((E.pts || []).length / 900));
    (E.pts || []).forEach(function (q, i) { if (i % step) return; s += '<circle cx="' + X0(q.x).toFixed(1) + '" cy="' + Y0(q.y).toFixed(1) + '" r="2.4" fill="' + (E.ptsByGroup && multi ? colOfG(q.g) : '#7A8B99') + '" fill-opacity="' + (E.ptsByGroup && multi ? .22 : .2) + '"/>'; });
    // bandas y curvas
    curves.forEach(function (arr, gi) {
      var c = colOfG(gi);
      if (!cat) {
        // tramos contiguos con valores finitos: la banda se interrumpe donde el IC no es estimable y la curva donde no lo es el margen
        var runs = function (ok) { var out = [], cur = []; arr.forEach(function (q) { if (ok(q)) cur.push(q); else { if (cur.length) out.push(cur); cur = []; } }); if (cur.length) out.push(cur); return out; };
        runs(function (q) { return Number.isFinite(q.lo) && Number.isFinite(q.hi) && Number.isFinite(q.m); }).forEach(function (seg) { if (seg.length < 2) return; var up = seg.map(function (q) { return X0(q.x).toFixed(1) + ',' + Y0(Math.min(hi, q.hi)).toFixed(1); }), dn = seg.slice().reverse().map(function (q) { return X0(q.x).toFixed(1) + ',' + Y0(Math.max(lo, q.lo)).toFixed(1); });
          s += '<polygon points="' + up.concat(dn).join(' ') + '" fill="' + c + '" fill-opacity="' + (multi ? .13 : .16) + '"/>'; });
        runs(function (q) { return Number.isFinite(q.m); }).forEach(function (seg) { if (seg.length < 2) return; s += '<polyline points="' + seg.map(function (q) { return X0(q.x).toFixed(1) + ',' + Y0(q.m).toFixed(1); }).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>'; });
      } else {
        var dodge = multi ? (gi - (G.length - 1) / 2) * Math.min(12, pw / E.levels.length / (G.length + 1)) : 0;
        if (multi && arr.every(function (q) { return Number.isFinite(q.m); })) s += '<polyline points="' + arr.map(function (q) { return (X0(q.x) + dodge).toFixed(1) + ',' + Y0(q.m).toFixed(1); }).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-opacity=".7"/>';
        // sin IC estimable: solo la estimación puntual, hueca (data-noic); sin estimación: nada
        arr.forEach(function (q) { if (!Number.isFinite(q.m)) return; var x = (X0(q.x) + dodge).toFixed(1), ic = Number.isFinite(q.lo) && Number.isFinite(q.hi); s += (ic ? '<line x1="' + x + '" y1="' + Y0(Math.min(hi, q.hi)).toFixed(1) + '" x2="' + x + '" y2="' + Y0(Math.max(lo, q.lo)).toFixed(1) + '" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>' : '') + '<circle cx="' + x + '" cy="' + Y0(q.m).toFixed(1) + '" r="4.6" fill="' + (ic ? c : '#fff') + '" stroke="' + (ic ? '#fff' : c) + '" stroke-width="' + (ic ? 1.2 : 2) + '"' + (ic ? '' : ' data-noic="1"') + '/>'; });
      }
    });
    (E.bins || []).forEach(function (q) { s += '<circle cx="' + X0(q.x).toFixed(1) + '" cy="' + Y0(q.y).toFixed(1) + '" r="4.4" fill="#fff" stroke="' + (multi ? colOfG(q.g) : A.DARK) + '" stroke-width="1.6"/>'; });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (Wd - R) + '" y2="' + (T + ph) + '" stroke="' + A.DARK + '" stroke-width="1.5"/>';
    if (multi) { s += A.txt(Wd - R + 14, T + 4, sh(E.modLabel, 24), { s: 10.5, w: 800, c: A.DARK }); G.forEach(function (g, gi) { var y = T + 24 + gi * 20; s += '<rect x="' + (Wd - R + 14) + '" y="' + (y - 8) + '" width="14" height="4" rx="2" fill="' + colOfG(gi) + '"/>' + A.txt(Wd - R + 34, y - 3, sh(g.label, 18), { s: 10.5, w: 600, c: A.DARK }); }); }
    s += A.txt(L, T - 18, E.ylabel, { s: 10.5, w: 800, c: A.DARK });
    s += A.txt(L + pw / 2, T + ph + 33, E.xlabel, { a: 'middle', s: 10.5, op: .75, w: 700 });
    nl.forEach(function (t, i) { s += A.txt(L, T + ph + 47 + i * 12, t, { s: 9.5, op: .65, w: 700 }); });
    return { svg: s, h: Hh, curves: curves };
  }
  function termLabel(c, lv) { return lv ? c.k + ': ' + lv : c.k; }

  // ---- gráficos pequeños de diagnóstico (viewBox 600 × h): nube, línea suavizada por tramos, puntos por tramos y referencia
  function chartDiag(o) {
    var Wd = A.W, Hh = o.h || 300, L = 58, R = 18, T = 32, B = 46, pw = Wd - L - R, ph = Hh - T - B, pts = o.pts || [], big = o.big || [], line = o.line || [], lo = [Infinity, Infinity], hi = [-Infinity, -Infinity], s = '';
    pts.concat(big, line).forEach(function (q) { lo[0] = Math.min(lo[0], q.x); hi[0] = Math.max(hi[0], q.x); lo[1] = Math.min(lo[1], q.y); hi[1] = Math.max(hi[1], q.y); });
    if (o.ref === 'diag') { var a = Math.min(lo[0], lo[1]), b = Math.max(hi[0], hi[1]); lo = [a, a]; hi = [b, b]; }
    if (o.ref === 'zero') { lo[1] = Math.min(lo[1], 0); hi[1] = Math.max(hi[1], 0); }
    [0, 1].forEach(function (d) { var pd = (hi[d] - lo[d]) * .05 || 1; lo[d] -= pd; hi[d] += pd; });
    var X0 = function (v) { return L + (v - lo[0]) / (hi[0] - lo[0]) * pw; }, Y0 = function (v) { return T + ph - (v - lo[1]) / (hi[1] - lo[1]) * ph; }, fx = o.fx || function (v) { return A.tf(v, hi[0] - lo[0]); }, fy = o.fy || function (v) { return A.tf(v, hi[1] - lo[1]); };
    A.ticks(lo[1], hi[1], 5).forEach(function (v) { var y = Y0(v); s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (Wd - R) + '" y2="' + y.toFixed(1) + '" stroke="#1a1a1a" stroke-opacity=".08"/>' + A.txt(L - 6, y + 3.5, fy(v), { a: 'end', s: 10, op: .6 }); });
    A.ticks(lo[0], hi[0], 6).forEach(function (v) { var x = X0(v); s += '<line x1="' + x.toFixed(1) + '" y1="' + T + '" x2="' + x.toFixed(1) + '" y2="' + (T + ph) + '" stroke="#1a1a1a" stroke-opacity=".05"/>' + A.txt(x, T + ph + 15, fx(v), { a: 'middle', s: 10, op: .6 }); });
    if (o.ref === 'zero') s += '<line x1="' + L + '" y1="' + Y0(0).toFixed(1) + '" x2="' + (Wd - R) + '" y2="' + Y0(0).toFixed(1) + '" stroke="' + A.DARK + '" stroke-width="1.4"/>';
    if (o.ref === 'diag') s += '<line x1="' + X0(lo[0]).toFixed(1) + '" y1="' + Y0(lo[1]).toFixed(1) + '" x2="' + X0(hi[0]).toFixed(1) + '" y2="' + Y0(hi[1]).toFixed(1) + '" stroke="' + A.DARK + '" stroke-width="1.4" stroke-dasharray="5 4"/>';
    pts.forEach(function (q) { s += '<circle cx="' + X0(q.x).toFixed(1) + '" cy="' + Y0(q.y).toFixed(1) + '" r="2.2" fill="#7A8B99" fill-opacity=".25"/>'; });
    if (line.length > 1) s += '<polyline points="' + line.map(function (q) { return X0(q.x).toFixed(1) + ',' + Y0(q.y).toFixed(1); }).join(' ') + '" fill="none" stroke="' + A.RED + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    big.forEach(function (q) { s += '<circle cx="' + X0(q.x).toFixed(1) + '" cy="' + Y0(q.y).toFixed(1) + '" r="4.6" fill="#fff" stroke="' + A.RED + '" stroke-width="2"/>'; });
    s += '<line x1="' + L + '" y1="' + (T + ph) + '" x2="' + (Wd - R) + '" y2="' + (T + ph) + '" stroke="' + A.DARK + '" stroke-width="1.5"/>';
    s += A.txt(L, T - 14, o.ylab, { s: 10.5, w: 800, c: A.DARK }) + A.txt(L + pw / 2, Hh - 10, o.xlab, { a: 'middle', s: 10.5, op: .75, w: 700 });
    return { svg: s, h: Hh };
  }
  // tramos por cuantiles de x: media (ponderada si hay pesos) de x e y en cada uno
  function binMeans(x, y, w, nb) {
    var ord = x.map(function (_, i) { return i; }).sort(function (u, v) { return x[u] - x[v]; }), out = [], per = ord.length / nb;
    for (var b = 0; b < nb; b++) { var seg = ord.slice(Math.round(b * per), Math.round((b + 1) * per)); if (seg.length < 5) continue; var sw = 0, sx = 0, sy = 0; seg.forEach(function (i) { var wi = w ? w[i] : 1; sw += wi; sx += wi * x[i]; sy += wi * y[i]; }); out.push({ x: sx / sw, y: sy / sw }); }
    return out;
  }
  function thin(arr, max) { var st0 = Math.max(1, Math.ceil(arr.length / max)); return arr.filter(function (_, i) { return i % st0 === 0; }); }

  calc.reg = function (s) {
    var cy = colOf(s.y); if (!cy) return A.err('Elija la variable resultado.');
    var bad = modelOk(cy, s.model); if (bad) return A.err('El modelo elegido no es compatible con la variable resultado: ' + bad + '.');
    var xs = s.xs.filter(function (k) { return colOf(k) && k !== s.y && !A.overlap(k, s.y); });
    if (!xs.length && !s.fe) return A.err('Elija al menos un predictor (desplegable «Predictores»).');
    var n0 = st.ds.n, useFE = s.fe && st.ds.byK.cntry && A.factorOf(st.ds.byK.cntry).levels.length > 1, design = !!(s.design && A.hasDesign() && s.model !== 'ord');
    var Wt = design ? st.ds.byK.anweight.v : null, Ps = design ? st.ds.byK.psu.v : null, Sh = design ? A.S.countryStrata(st.ds.byK.stratum.v,st.ds.byK.cntry.v) : null;
    // casos completos
    var need = [cy.v].concat(xs.map(function (k) { return colOf(k).v; })); if (useFE) need.push(st.ds.byK.cntry.v);
    var idx = []; for (var i = 0; i < n0; i++) { var ok = true; for (var j = 0; j < need.length; j++) if (need[j][i] === null || need[j][i] === undefined) { ok = false; break; } if (ok && design && !(Wt[i] > 0)) ok = false; if (ok) idx.push(i); }
    if (idx.length < 30) return A.err('Solo hay ' + idx.length + ' casos completos para estas variables: demasiado pocos para ajustar el modelo.');
    // respuesta
    var y, K = 0, ylv = null, lvName = '';
    if (s.model === 'logit') { var fa = A.factorOf(cy), lv = s.lv && fa.levels.indexOf(s.lv) >= 0 ? s.lv : fa.levels[fa.levels.length - 1], li = fa.levels.indexOf(lv); s.lv = lv; lvName = lv; y = idx.map(function (i) { return fa.codes[i] === li ? 1 : 0; }); var pos = y.reduce(function (a, b) { return a + b; }, 0); if (pos < 10 || idx.length - pos < 10) return A.err('Con «' + lv + '» como éxito hay ' + pos + ' éxitos y ' + (idx.length - pos) + ' fracasos: se necesitan al menos 10 de cada clase.'); }
    else if (s.model === 'ord') { var vals = {}; idx.forEach(function (i) { vals[cy.v[i]] = 1; }); ylv = Object.keys(vals).map(Number).sort(function (a, b) { return a - b; }); K = ylv.length; if (K < 3) return A.err('La variable ordinal necesita al menos 3 niveles con datos.'); var mp = {}; ylv.forEach(function (v, q) { mp[v] = q; }); y = idx.map(function (i) { return mp[cy.v[i]]; }); }
    else y = idx.map(function (i) { return cy.v[i]; });
    // matriz de diseño
    var names = [], cols = [], xinfo = [], refs = [], groups = [], roles = []; s.refs = s.refs || {};
    // forma funcional del predictor focal y moderador de la interacción (ambos opcionales)
    var allMode = s.focal === '*', focal = allMode ? null : s.focal && xs.indexOf(s.focal) >= 0 ? s.focal : (xs.filter(function (k) { return colOf(k).type === 'num'; })[0] || xs[0] || null); s.focal = allMode ? '*' : focal || '';
    var form = s.form || 'lin', modK = !allMode && s.mod && s.mod !== focal && xs.indexOf(s.mod) >= 0 ? s.mod : null; if (!modK) s.mod = '';
    // Nº de variables distintas del focal y del moderador que entran en el modelo (efectos fijos de país incluidos): con 0 no hay «resto» sobre el que ajustar
    var nCtl = (allMode ? xs.length - 1 : xs.filter(function (k) { return k !== focal && k !== modK; }).length) + (useFE ? 1 : 0), onlyFE = nCtl === 1 && useFE, plTxt = xs.length === 1 ? '1 predictor' : xs.length + ' predictores',
      RM = nCtl ? 'con el resto de predictores en su media' : 'sin otros predictores en el modelo', RO = nCtl ? 'con el resto de covariables en sus valores observados' : 'sin otras covariables en el modelo', ROy = nCtl ? ' y el resto de covariables en sus valores observados' : ' y sin otras covariables en el modelo';
    var wIdx = design ? idx.map(function (i) { return Wt[i]; }) : null;
    var F = { k: null, c: null, num: false, fb: null, fnames: [], pos: [], levels: null, present: null, ref: null, label: '' }, M = { k: null, c: null, num: false, mb: null, mnames: [], pos: [], levels: null, present: null, ref: null, m: 0, sd: 1 };
    function colMean(vals) { var a = 0, ws = 0; vals.forEach(function (v, q) { var w = wIdx ? wIdx[q] : 1; a += w * v; ws += w; }); return a / ws; }
    function catBlock(c, k) { // indicadoras con la referencia elegida; devuelve {levels, present, ref, cols:[por columna: función de nivel]}
      var fa2 = A.factorOf(c), cnt = fa2.levels.map(function () { return 0; }); idx.forEach(function (i) { if (fa2.codes[i] !== null) cnt[fa2.codes[i]]++; });
      var present = fa2.levels.map(function (_, q) { return q; }).filter(function (q) { return cnt[q] > 0; }); if (present.length < 2) return null;
      var ri = fa2.levels.indexOf(s.refs[k]); if (!(ri >= 0 && cnt[ri] > 0)) ri = present[0]; s.refs[k] = fa2.levels[ri];
      return { fa: fa2, levels: fa2.levels, present: present, ri: ri, others: present.filter(function (q) { return q !== ri; }) };
    }
    var fail = null, ENC = {};   // ENC[k]: columnas del modelo de cada variable y su codificación desde el valor bruto (márgenes predictivos)
    xs.forEach(function (k) {
      var c = colOf(k), isF = k === focal, isM = k === modK, g0 = cols.length;
      if (c.type === 'num') {
        var v = idx.map(function (i) { return c.v[i]; }), m = S.mean(v), sd = Math.sqrt(S.variance(v)); if (!(sd > 0)) return;
        // I3/I5 (11-dic-2026): con interacción, focal y moderador numéricos se centran en la media de la base de estimación, ponderada
        // con diseño (la misma de los escenarios «Media» de los márgenes); así el coeficiente de cada uno es su efecto en la media del otro
        if (modK && (isF || isM) && design) { m = colMean(v); sd = Math.sqrt(colMean(v.map(function (x) { return (x - m) * (x - m); }))); }
        if (isF) {
          var kn = null, fb, fn;
          if (form === 'poly2' || form === 'poly3') { var dg = form === 'poly2' ? 2 : 3; fb = function (x) { var z = (x - m) / sd, o = []; for (var d = 1; d <= dg; d++) o.push(Math.pow(z, d)); return o; }; fn = [c.k + ' (z)'].concat(dg >= 2 ? [c.k + ' (z²)'] : [], dg >= 3 ? [c.k + ' (z³)'] : []); }
          else if (form === 'lspline') { var nk = Math.max(1, Math.min(3, Math.round(s.knots) || 1)), sv = v.slice().sort(function (a, b) { return a - b; }); kn = []; for (var q = 1; q <= nk; q++) kn.push(ML.quantile7(sv, q / (nk + 1))); kn = kn.filter(function (t, q) { return q === 0 || t > kn[q - 1]; }); fb = function (x) { return [(x - m) / sd].concat(kn.map(function (t) { return Math.max(x - t, 0) / sd; })); }; fn = [c.k + ' (z)'].concat(kn.map(function (t) { return c.k + ' (tramo > ' + f(t, 1) + ')'; })); }
          else if (form === 'rcs') { var nr = Math.max(3, Math.min(5, Math.round(s.knots) || 4)); kn = ML.rcsKnots(v, nr); if (!kn || kn.some(function (t, q) { return q > 0 && !(t > kn[q - 1]); })) { fail = '«' + c.l + '» tiene demasiados valores repetidos para colocar ' + nr + ' nudos: use menos nudos o la forma polinómica.'; return; } fb = function (x) { return ML.rcsBasis(x, kn); }; fn = [c.k].concat(kn.slice(0, nr - 2).map(function (_, q) { return c.k + ' (curvatura ' + (q + 1) + ')'; })); }
          else { fb = function (x) { return [s.std ? (x - m) / sd : modK ? x - m : x]; }; fn = [s.std ? c.k + ' (+1 DE)' : modK ? c.k + ' (centrada en ' + f(m, 1) + ')' : c.k]; form = 'lin'; }
          F = { k: k, c: c, num: true, fb: fb, fnames: fn, knots: kn, m: m, sd: sd, label: c.l, pos: [] };
          var Bm = idx.map(function (i) { return fb(c.v[i]); }); fn.forEach(function (nm, q) { cols.push(Bm.map(function (r) { return r[q]; })); names.push(nm); xinfo.push({ k: k, kind: q === 0 && form === 'lin' ? 'num' : 'basis', sd: sd, m: m }); roles.push({ t: 'focal', ix: q }); F.pos.push(cols.length - 1); });
          ENC[k] = { pos: F.pos.slice(), f: fb, num: true, min: v.reduce(function (a, b) { return Math.min(a, b); }, Infinity), max: v.reduce(function (a, b) { return Math.max(a, b); }, -Infinity) };
        } else if (isM) {
          M = { k: k, c: c, num: true, mb: function (x) { return [(x - m) / sd]; }, mnames: [c.k + ' (+1 DE)'], m: m, sd: sd, label: c.l, pos: [] };
          M.scenarioM = design ? colMean(v) : m;
          M.scenarioSd = design ? Math.sqrt(colMean(v.map(function (x) { return Math.pow(x-M.scenarioM,2); }))) : sd;
          cols.push(v.map(function (x) { return (x - m) / sd; })); names.push(c.k + ' (+1 DE)'); xinfo.push({ k: k, kind: 'num', sd: sd, m: m }); roles.push({ t: 'mod', ix: 0 }); M.pos.push(cols.length - 1);
          ENC[k] = { pos: M.pos.slice(), f: M.mb, num: true, min: v.reduce(function (a, b) { return Math.min(a, b); }, Infinity), max: v.reduce(function (a, b) { return Math.max(a, b); }, -Infinity) };
        } else { cols.push(s.std ? v.map(function (x) { return (x - m) / sd; }) : v); names.push(s.std ? c.k + ' (+1 DE)' : c.k); xinfo.push({ k: k, kind: 'num', sd: sd, m: m }); roles.push({ t: 'base' }); ENC[k] = { pos: [cols.length - 1], f: function (x) { return [s.std ? (x - m) / sd : x]; }, num: true, min: v.reduce(function (a, b) { return Math.min(a, b); }, Infinity), max: v.reduce(function (a, b) { return Math.max(a, b); }, -Infinity) }; }
        groups.push({ k: k, name: c.l, idx: cols.slice(g0).map(function (_, q) { return g0 + q; }), tag: isF ? 'focal' : isM ? 'mod' : '' });
      } else {
        var cb = catBlock(c, k); if (!cb) return; refs.push(c.k + ' = «' + cb.levels[cb.ri] + '»');
        var fbk = function (lv) { return cb.others.map(function (q) { return lv === q ? 1 : 0; }); };
        cb.others.forEach(function (q, qi) { cols.push(idx.map(function (i) { return cb.fa.codes[i] === q ? 1 : 0; })); names.push(c.k + ': ' + cb.levels[q]); xinfo.push({ k: k, kind: 'dummy', lv: cb.levels[q] }); roles.push({ t: isF ? 'focal' : isM ? 'mod' : 'base', ix: qi }); (isF ? F.pos : isM ? M.pos : []).push(cols.length - 1); });
        ENC[k] = { pos: cols.slice(g0).map(function (_, q) { return g0 + q; }), f: fbk, cat: true, levels: cb.levels, present: cb.present };
        if (isF) F = { k: k, c: c, num: false, fb: fbk, fnames: cb.others.map(function (q) { return c.k + ': ' + cb.levels[q]; }), levels: cb.levels, present: cb.present, ref: cb.ri, pos: F.pos, label: c.l };
        if (isM) M = { k: k, c: c, num: false, mb: fbk, mnames: cb.others.map(function (q) { return c.k + ': ' + cb.levels[q]; }), levels: cb.levels, present: cb.present, ref: cb.ri, pos: M.pos, label: c.l };
        groups.push({ k: k, name: c.l, idx: cols.slice(g0).map(function (_, q) { return g0 + q; }), ref: cb.levels[cb.ri], tag: isF ? 'focal' : isM ? 'mod' : '' });
      }
    });
    if (fail) return A.err(fail);
    if (!F.num) form = 'lin';
    // interacción focal × moderador: producto de cada columna de la base focal por cada columna del moderador
    var intPos = [];
    if (modK && F.k && M.k && F.pos.length && M.pos.length) {
      if (M.num === false && M.present.length > 6) return A.err('El moderador «' + M.label + '» tiene ' + M.present.length + ' categorías: elija uno con 6 o menos para dibujar una línea por grupo.');
      F.pos.forEach(function (pf, qf) { M.pos.forEach(function (pm, qm) { cols.push(cols[pf].map(function (x, r) { return x * cols[pm][r]; })); names.push(names[pf] + ' × ' + names[pm]); xinfo.push({ k: F.k, kind: 'int' }); roles.push({ t: 'int', fi: qf, mi: qm }); intPos.push(cols.length - 1); }); });
    } else modK = null;
    // contraste por bloques: con interacción se informan la interacción y los efectos conjuntos (principal + interacción) de cada variable implicada
    if (modK) {
      groups.forEach(function (g) { if (g.tag === 'focal' || g.tag === 'mod') { g.idx = g.idx.concat(intPos); g.name += ' (principal + interacción)'; } });
      groups.push({ k: '_int', name: 'Interacción ' + F.label + ' × ' + M.label, idx: intPos, tag: 'int' });
    }
    if (F.k && form !== 'lin' && F.num && F.pos.length > 1) { var nlIdx = F.pos.slice(1); if (modK) intPos.forEach(function (ci, t) { if (Math.floor(t / M.pos.length) >= 1) nlIdx.push(ci); }); groups.push({ k: '_nl', name: F.label + ' · no linealidad' + (modK ? ' (en todos los grupos)' : ''), idx: nlIdx, tag: 'nl' }); }
    // país como efectos fijos (entra al modelo; en las predicciones se promedia sobre la muestra)
    if (useFE) { var fc = A.factorOf(st.ds.byK.cntry), cntc = fc.levels.map(function () { return 0; }); idx.forEach(function (i) { cntc[fc.codes[i]]++; }); var pr = fc.levels.map(function (_, q) { return q; }).filter(function (q) { return cntc[q] > 0; }); var g1 = cols.length; pr.slice(1).forEach(function (q) { cols.push(idx.map(function (i) { return fc.codes[i] === q ? 1 : 0; })); names.push('país: ' + fc.levels[q]); }); var gfe = []; for (var gz = g1; gz < cols.length; gz++) gfe.push(gz); ENC.cntry = { pos: gfe, f: function (code) { return pr.slice(1).map(function (q) { return code === q ? 1 : 0; }); }, cat: true, levels: fc.levels, present: pr }; if (gfe.length) groups.push({ k: 'cntry', name: 'País (efectos fijos)', idx: gfe }); refs.push('país = «' + fc.levels[pr[0]] + '»'); }
    if (!cols.length) return A.err('Los predictores elegidos no varían en estos casos.');
    var p = cols.length, Xm = idx.map(function (_, r) { var row = []; for (var q = 0; q < p; q++) row.push(cols[q][r]); return row; });
    var res, o = { tree: null }, fam = s.model === 'lm' ? 'gaussian' : s.model === 'logit' ? 'binomial' : 'poisson', terms = [], expo = s.model !== 'lm' && s.model !== 'ord' ? true : s.model === 'ord';
    if (s.model === 'ord') {
      res = ML.polr(y, Xm, K); if (res.error) return A.err(res.error);
      terms = res.coef.map(function (c, q) { return { name: names[q], est: Math.exp(c.b), lo: Math.exp(c.lo), hi: Math.exp(c.hi), b: c.b, se: c.se, p: c.p }; });
    } else {
      var X1 = Xm.map(function (r) { return [1].concat(r); });
      res = ML.glm(y, X1, { family: fam, quasi: s.model === 'pois', w: design ? idx.map(function (i) { return Wt[i]; }) : null, strata: design ? idx.map(function (i) { return Sh[i]; }) : null, psu: design ? idx.map(function (i) { return Ps[i]; }) : null, fullStrata: Sh, fullPsu: Ps });
      if (res.error) return A.err(res.error);
      if (s.model === 'logit' && res.coef.some(function (c) { return !isFinite(c.se) || !res.converged; })) return A.err('El modelo logístico no converge de forma fiable. Revise la separación de clases y los predictores redundantes.');
      terms = res.coef.slice(1).map(function (c, q) { return { name: names[q], b: c.b, se: c.se, p: c.p, est: expo ? Math.exp(c.b) : c.b, lo: expo ? Math.exp(c.lo) : c.lo, hi: expo ? Math.exp(c.hi) : c.hi, vif: res.vif ? res.vif[q] : NaN }; });
    }
    if (!res.converged || res.coef.some(function (c) { return !isFinite(c.b) || !isFinite(c.se) || !(c.se > 0); })) return A.err('El modelo no converge o su incertidumbre no es estimable. Simplifique el modelo.');
    terms.forEach(function (t, q) { t.info = xinfo[q]; });
    o.coefs = terms.map(function (t) { return { name: t.name, b: t.b, se: t.se, p: t.p, lo: t.lo, hi: t.hi }; });   // tabla de coeficientes tal como se calcula (la usa la verificación con R)
    // contraste conjunto por variable (Wald sobre el bloque de columnas de cada predictor): no depende de la categoría de referencia
    var bAll = res.coef.map(function (c) { return c.b; }), joint = groups.map(function (g) {
      var w = s.model === 'ord' ? ML.wald(bAll, res.V, g.idx, Infinity) : ML.wald(bAll, res.V, g.idx.map(function (i) { return i + 1; }), res.df);
      return { name: g.name, k: g.k, tag: g.tag, w: w };
    });
    // ---- gráfico de efectos: predicciones marginales (resto de predictores en su media) con IC 95 % por el método delta
    var view = F.k ? 'effect' : 'forest', E = null, effSent = [], formTxt = 'lineal', testTxt = '';
    function tst(w) { return w.error ? 'no estimable' : (w.kind === 'F' ? 'F(' + w.q + '; ' + f(w.df, 0) + ') = ' + f(w.stat, 2) : 'χ²(' + w.q + ') = ' + f(w.stat, 1)) + ', ' + pTxt(w.p); }
    var jNL = joint.filter(function (j) { return j.tag === 'nl'; })[0], jInt = joint.filter(function (j) { return j.tag === 'int'; })[0];
    if (F.k) {
      formTxt = !F.num ? 'categórica (medias marginales)' : form === 'poly2' ? 'polinomio de grado 2' : form === 'poly3' ? 'polinomio de grado 3' : form === 'lspline' ? 'recta segmentada (' + F.knots.length + (F.knots.length === 1 ? ' punto de corte: ' : ' puntos de corte: ') + F.knots.map(function (t) { return f(t, 1); }).join(' · ') + ')' : form === 'rcs' ? 'spline cúbico restringido (' + F.knots.length + ' nudos: percentiles de Harrell)' : 'lineal';
      if (jNL) testTxt += 'no linealidad: ' + tst(jNL.w);
      if (jInt) testTxt += (testTxt ? ' · ' : '') + 'interacción: ' + tst(jInt.w);
    }
    var editorialContrasts=[];
    if (view === 'effect') {
      var cr = isFinite(res.df) ? S.qt(.975, res.df) : 1.959963984540054, bm = cols.map(function (c) { return colMean(c); }), isOrd = s.model === 'ord';
      var bet = isOrd ? res.coef.map(function (c) { return c.b; }) : bAll, ordPar = isOrd ? res.thresholds.map(function (c) { return c.b; }).concat(bet) : null, Lg = function (x) { return 1 / (1 + Math.exp(-x)); };
      var rowAt = function (xv, mv) {
        var r = bm.slice(), fv = F.fb(xv), t = 0; F.pos.forEach(function (pp, qf) { r[pp] = fv[qf]; });
        if (modK) { var mvv = M.mb(mv); M.pos.forEach(function (pp, qm) { r[pp] = mvv[qm]; }); F.pos.forEach(function (pf) { M.pos.forEach(function (pm) { r[intPos[t++]] = r[pf] * r[pm]; }); }); }
        return r;
      };
      var ordE = function (par, r) { var eta = 0, j, prev = 0, e = 0; for (j = 0; j < r.length; j++) eta += r[j] * par[K - 1 + j]; for (j = 0; j < K; j++) { var cum = j < K - 1 ? Lg(par[j] - eta) : 1; e += ylv[j] * (cum - prev); prev = cum; } return e; };
      var pred = function (xv, mv) {
        var r = rowAt(xv, mv);
        if (isOrd) { var m0 = ordE(ordPar, r), g = ordPar.map(function (b0, q) { var h = 1e-5 * Math.max(1, Math.abs(b0)), pp = ordPar.slice(), pm = ordPar.slice(); pp[q] += h; pm[q] -= h; return (ordE(pp, r) - ordE(pm, r)) / (2 * h); }), vv = 0; g.forEach(function (gi, a) { g.forEach(function (gj, b) { vv += gi * res.Vfull[a][b] * gj; }); }); var se0 = Math.sqrt(Math.max(0, vv)); return { m: m0, lo: Math.max(ylv[0], m0 - cr * se0), hi: Math.min(ylv[K - 1], m0 + cr * se0) }; }
        var l = ML.predictRow(bet, res.V, [1].concat(r)), a = l.eta - cr * l.se, b = l.eta + cr * l.se;
        return s.model === 'lm' ? { m: l.eta, lo: a, hi: b } : s.model === 'logit' ? { m: Lg(l.eta), lo: Lg(a), hi: Lg(b) } : { m: Math.exp(l.eta), lo: Math.exp(a), hi: Math.exp(b) };
      };
      var contrast = function (r1, r2) { var d = r2.map(function (v, q) { return v - r1[q]; }), dd = isOrd ? d : [0].concat(d), eta = 0, vv = 0; dd.forEach(function (di, a) { eta += di * bet[a]; dd.forEach(function (dj, b) { vv += di * res.V[a][b] * dj; }); }); var se0 = Math.sqrt(Math.max(0, vv)); return { eta: eta, lo: eta - cr * se0, hi: eta + cr * se0 }; };
      var grp = !modK ? [{ v: null, label: '' }] : M.num ? [-1, 0, 1].map(function (z) { var mv=M.scenarioM+z*M.scenarioSd; return { v: mv, label: (z === 0 ? 'Media' : z < 0 ? '−1 DE' : '+1 DE') + ' (' + f(mv, 1) + ')' }; }) : M.present.map(function (q) { return { v: q, label: M.levels[q] }; });
      var yraw = s.model === 'logit' ? y : idx.map(function (i) { return cy.v[i]; }), wv = function (q) { return wIdx ? wIdx[q] : 1; };
      E = { num: F.num, groups: grp, modLabel: modK ? M.label : '', pred: pred, pct: s.model === 'logit', ptsByGroup: false, pts: [], bins: [], levels: F.num ? null : F.present.map(function (q) { return { code: q, label: F.levels[q] }; }), xlabel: F.label, notes: [] };
      E.ylabel = s.model === 'lm' ? 'Valor previsto de «' + cy.l + '»' : s.model === 'logit' ? 'Probabilidad prevista de «' + lvName + '»' : s.model === 'pois' ? 'Recuento esperado de «' + cy.l + '»' : 'Valor esperado de «' + cy.l + '» (puntuación media)';
      // ---- márgenes predictivos con diseño (Graubard y Korn, 1999; survey::svypredmeans): predicción media con el
      // focal (y el moderador) fijados y el resto de covariables en sus valores observados, o en el perfil elegido
      // MGfail: motivo por el que no se calculan los márgenes cuando corresponderían (con diseño y modelo lm/logit/pois). No se
      // sustituyen por la predicción con covariables en su media: son estimandos distintos (P0-3).
      var MG = null, MGfail = null, RS = window.Resultado;
      if (design && s.model !== 'ord') (function () {
        var Lg2 = function (x) { return 1 / (1 + Math.exp(-x)); }, prof = s.prof || {}, over0 = {}, profTxt = [], avisos = [];
        var vOf = function (k) { var c = k === 'cntry' ? st.ds.byK.cntry : colOf(k); return ENC[k].cat ? (function () { var fa = A.factorOf(c); return idx.map(function (i) { return fa.codes[i]; }); })() : idx.map(function (i) { return c.v[i]; }); };
        Object.keys(prof).forEach(function (k) {
          var v = prof[k], e = ENC[k]; if (v === '' || v === null || v === undefined || !e || k === F.k || k === modK) return;
          var lab = k === 'cntry' ? 'País' : colOf(k).l;
          if (e.cat) { var q = e.levels.indexOf(v); if (q < 0 || e.present.indexOf(q) < 0) return; over0[k] = q; profTxt.push({ k: k, label: lab, val: k === 'cntry' ? CNAME(v) : v, raw: v, cat: true, unit: '' }); }
          else { var x = parseFloat(String(v).replace(',', '.')); if (!isFinite(x)) return; over0[k] = x; profTxt.push({ k: k, label: lab, val: f(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2), raw: x, cat: false, unit: (colOf(k) || {}).unit || '' }); if (x < e.min || x > e.max) avisos.push({ tipo: 'extrapolacion', variable: k, texto: '«' + lab + '» = ' + f(x, Math.abs(x - Math.round(x)) < 1e-9 ? 0 : 2) + ' queda fuera del rango observado en la base de estimación (' + f(e.min, 1) + ' a ' + f(e.max, 1) + '): es una extrapolación del modelo' }); }
        });
        // fila del escenario: copia de la fila observada con las columnas fijadas (valores constantes, calculados una vez) y la interacción recalculada
        var intPairs = []; if (modK) { var t0 = 0; F.pos.forEach(function (pf) { M.pos.forEach(function (pm) { intPairs.push([intPos[t0++] + 1, pf + 1, pm + 1]); }); }); }
        var mkRow = function (over) {
          var setP = [], setV = []; Object.keys(over).forEach(function (k) { var e = ENC[k], vals = e.f(over[k]); e.pos.forEach(function (pp, q) { setP.push(pp + 1); setV.push(vals[q]); }); });
          // como especificación constante (vía rápida de ML.margins): columnas fijadas e interacciones, con sus valores
          var cols = setP.slice(), vals = setV.slice(); intPairs.forEach(function (ip) { var a1 = setP.indexOf(ip[1]), b1 = setP.indexOf(ip[2]); cols.push(ip[0]); vals.push(setV[a1] * setV[b1]); });
          var fn = function (row, i, out) { var r = out || new Array(row.length), j; for (j = 0; j < row.length; j++) r[j] = row[j]; for (j = 0; j < setP.length; j++) r[setP[j]] = setV[j]; for (j = 0; j < intPairs.length; j++) r[intPairs[j][0]] = r[intPairs[j][1]] * r[intPairs[j][2]]; return r; };
          fn.spec = { cols: cols, vals: vals }; return fn;
        };
        var specOf = function (fns) { return fns.map(function (g) { return g.spec; }); };
        // P1-1: P10, P50 y P90 del focal numérico son cuantiles PONDERADOS (anweight) de la base de estimación, con la misma
        // convención que los terciles (S.wquantile, inversa de la CDF ponderada). Los cortes se tratan como fijos en los IC.
        // Empates: «P10 = P50»; sin escenarios duplicados. Si P10 = P90 no existe el contraste extremo y no hay márgenes.
        var fxs = F.num ? idx.map(function (i) { return F.c.v[i]; }) : null, sortedF = F.num ? fxs.slice().sort(function (a, b) { return a - b; }) : null, fvals, flabs = null;
        if (F.num) { var fq = S.wquantile(fxs, wIdx, [.1, .5, .9]); fvals = []; flabs = []; ['P10', 'P50', 'P90'].forEach(function (nm, q) { if (fvals.length && fvals[fvals.length - 1] === fq[q]) flabs[flabs.length - 1].push(nm); else { fvals.push(fq[q]); flabs.push([nm]); } }); }
        else fvals = F.present.slice();
        if (fvals.length < 2) { MGfail = 'los percentiles 10 y 90 ponderados de «' + F.label + '» coinciden en la base de estimación (' + f(fvals[0], 2) + '): no existe el contraste P90 − P10'; return; }
        var fref = F.num ? 0 : fvals.indexOf(F.ref), fLab = function (fi) { return F.num ? flabs[fi].join(' = ') + ' (' + f(fvals[fi], 1) + ')' : F.levels[fvals[fi]]; };
        var common = { family: fam, beta: bAll, Ainv: res.Ainv, V: res.V, X: X1, y: y, w: wIdx, strata: idx.map(function (i) { return Sh[i]; }), psu: idx.map(function (i) { return Ps[i]; }), fullStrata: Sh, fullPsu: Ps };
        var scen = [], who = [];
        grp.forEach(function (g, gi) { fvals.forEach(function (fv, fi) { var ov = Object.assign({}, over0); ov[F.k] = fv; if (modK) ov[modK] = g.v; scen.push(mkRow(ov)); who.push({ g: gi, f: fi }); }); });
        var mg = ML.margins(Object.assign({ scen: scen, spec: specOf(scen) }, common)); if (mg.error) { MGfail = mg.error; return; }
        var dM = res.dinfo.nPsu - res.dinfo.nStrata; if (!(dM >= 1)) { MGfail = 'el diseño no deja grados de libertad (PSU − estratos < 1)'; return; }
        // IC solo con EE > 0 y margen en el interior de su espacio: sin intervalos de anchura cero ficticios
        var tq = S.qt(.975, dM), ciM = function (m0, se0) {
          if (!(se0 > 0) || !Number.isFinite(m0) || (s.model === 'logit' && !(m0 > 0 && m0 < 1)) || (s.model === 'pois' && !(m0 > 0))) return [NaN, NaN];
          if (s.model === 'logit') { var l = Math.log(m0 / (1 - m0)), sl = se0 / (m0 * (1 - m0)); return [Lg2(l - tq * sl), Lg2(l + tq * sl)]; }
          if (s.model === 'pois') { var sl2 = se0 / m0; return [m0 * Math.exp(-tq * sl2), m0 * Math.exp(tq * sl2)]; }
          return [m0 - tq * se0, m0 + tq * se0];
        };
        // EE con estado explícito (ML.marginContrast): varianza materialmente negativa → no estimable; nunca t = est / 0
        var rows = who.map(function (w0, k) { var e1 = who.map(function (_, q) { return q === k ? 1 : 0; }), a1 = ML.marginContrast(mg, e1), b1 = ML.marginContrast(mg, e1, mg.Vfull), ci = ciM(mg.m[k], a1.se); return { g: w0.g, f: w0.f, gLabel: grp[w0.g].label, label: fLab(w0.f), m: mg.m[k], se: a1.se, seEstado: a1.seEstado, seFull: b1.se, lo: ci[0], hi: ci[1] }; });
        var con = [];
        grp.forEach(function (g, gi) { fvals.forEach(function (fv, fi) { if (fi === fref || (F.num && fi !== fvals.length - 1)) return; var L = who.map(function (w0) { return w0.g === gi ? (w0.f === fi ? 1 : w0.f === fref ? -1 : 0) : 0; }), c = ML.marginContrast(mg, L), cF = ML.marginContrast(mg, L, mg.Vfull), okS = c.se > 0, t = okS ? c.est / c.se : NaN; con.push({ g: gi, f: fi, gLabel: g.label, label: fLab(fi), refLabel: fLab(fref), est: c.est, se: c.se, seEstado: c.seEstado, seFull: cF.se, t: t, p: okS ? S.pT2(t, dM) : NaN, lo: okS ? c.est - tq * c.se : NaN, hi: okS ? c.est + tq * c.se : NaN }); }); });
        // Holm sobre la familia planificada (m incluye los no estimables); la decisión de cada contraste la fija el motor una sola vez
        S.holmAdjust(con.map(function (c) { return c.p; })).forEach(function (a, q) { con[q].pHolm = a; });
        con.forEach(function (c) { c.dec = RS.contraste({ estimacion: c.est, inferior: c.lo, superior: c.hi, p: c.p, pAjustado: c.pHolm, ajuste: con.length > 1 ? 'Holm' : 'ninguno', m: con.length }); c.decision = c.dec.decision; });
        // I4 (11-dic-2026): diferencia entre grupos del moderador del mismo contraste del focal (diferencia de diferencias) en la escala de
        // la respuesta, con la covarianza conjunta de los márgenes. En logit y Poisson no equivale al término de interacción del modelo,
        // que está en escala de log-odds o log-tasa; en la regresión lineal coincide con él. Familia propia, ajustada por Holm.
        var did = [];
        if (modK && grp.length > 1) con.forEach(function (c) { if (c.g === 0) return; var c0 = con.filter(function (q) { return q.g === 0 && q.f === c.f; })[0]; if (!c0) return;
          var L = who.map(function (w0) { var a = w0.f === c.f ? 1 : w0.f === fref ? -1 : 0; return w0.g === c.g ? a : w0.g === 0 ? -a : 0; }), d0 = ML.marginContrast(mg, L), okD = d0.se > 0, tD = okD ? d0.est / d0.se : NaN;
          did.push({ g: c.g, f: c.f, gLabel: grp[c.g].label, refGroup: grp[0].label, label: fLab(c.f), refLabel: fLab(fref), est: d0.est, se: d0.se, seEstado: d0.seEstado, p: okD ? S.pT2(tD, dM) : NaN, lo: okD ? d0.est - tq * d0.se : NaN, hi: okD ? d0.est + tq * d0.se : NaN }); });
        S.holmAdjust(did.map(function (d) { return d.p; })).forEach(function (a, q) { did[q].pHolm = a; });
        did.forEach(function (d) { d.dec = RS.contraste({ estimacion: d.est, inferior: d.lo, superior: d.hi, p: d.p, pAjustado: d.pHolm, ajuste: did.length > 1 ? 'Holm' : 'ninguno', m: did.length }); d.decision = d.dec.decision; });
        var relDiff = 0; rows.concat(con).forEach(function (r) { if (r.se > 0 && r.seFull > 0) relDiff = Math.max(relDiff, Math.abs(r.seFull / r.se - 1)); });
        // P0-2: soporte del perfil y de los valores del focal en la base de estimación. Diagnóstico deliberadamente simple: recuentos
        // sin ponderar y rangos, globales y por grupo del focal o moderador categóricos (ventana ± 0,5 DE en las numéricas).
        var MINS = RS.MIN_N, sets = [{ label: '', mem: idx.map(function (_, q) { return q; }) }];
        var addSets = function (k, X0, lab) { if (!X0 || X0.num || !k) return; var cv = vOf(k); X0.present.forEach(function (lv) { sets.push({ label: '«' + lab + '» = «' + X0.levels[lv] + '»', mem: cv.map(function (v, q) { return v === lv ? q : -1; }).filter(function (q) { return q >= 0; }) }); }); };
        if (!F.num) addSets(F.k, F, F.label); if (modK) addSets(modK, M, M.label);
        var cond = []; profTxt.forEach(function (pq) { var cv = vOf(pq.k), x = over0[pq.k]; if (pq.cat) cond.push({ pq: pq, cv: cv, ok: function (q) { return cv[q] === x; } });
          else { var vv = cv.filter(function (v) { return v !== null; }), mu = vv.reduce(function (a, b) { return a + b; }, 0) / vv.length, sd0 = Math.sqrt(vv.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / Math.max(1, vv.length - 1)), h = .5 * sd0; cond.push({ pq: pq, cv: cv, h: h, ok: function (q) { return Math.abs(cv[q] - x) <= h; } }); } });
        // un aviso por variable y tipo, con los grupos afectados agrupados (sin repetir lo que ya dice la extrapolación global)
        var acc = {}, add = function (tipo, k, head, grpTxt, n) { var id = tipo + '|' + head; (acc[id] = acc[id] || { tipo: tipo, variable: k, head: head, g: [] }).g.push({ t: grpTxt, n: n }); };
        var globalOut = function (k) { return avisos.some(function (a) { return a.tipo === 'extrapolacion' && a.variable === k; }); };
        cond.forEach(function (c0) { var pq = c0.pq, x = over0[pq.k]; if (globalOut(pq.k)) return;
          sets.forEach(function (S0) {
            if (!pq.cat) { var mn = Infinity, mx = -Infinity; S0.mem.forEach(function (q) { var v = c0.cv[q]; if (v < mn) mn = v; if (v > mx) mx = v; }); if (x < mn || x > mx) { add('extrapolacion', pq.k, '«' + pq.label + '» = ' + pq.val + ' queda fuera del rango observado', S0.label + ' (' + f(mn, 1) + ' a ' + f(mx, 1) + ')', null); return; } }
            var nS = S0.mem.filter(c0.ok).length;
            if (nS === 0) add('extrapolacion', pq.k, 'ningún caso de la base con «' + pq.label + '» = «' + pq.val + '»', S0.label, 0);
            else if (nS < MINS) add('soporteLimitado', pq.k, 'soporte limitado para «' + pq.label + '» = ' + (pq.cat ? '«' + pq.val + '»' : pq.val) + (pq.cat ? '' : ' (casos a ± 0,5 DE)'), S0.label, nS);
          }); });
        if (cond.length > 1 && !cond.some(function (c0) { return globalOut(c0.pq.k); })) sets.forEach(function (S0) { var nS = S0.mem.filter(function (q) { return cond.every(function (c0) { return c0.ok(q); }); }).length; if (nS < MINS) add(nS ? 'soporteLimitado' : 'extrapolacion', null, (nS ? 'soporte limitado para la combinación del perfil' : 'ningún caso de la base con la combinación del perfil') + ' (' + profTxt.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') + ')', S0.label, nS); });
        if (F.num && modK && !M.num) { var mv0 = vOf(modK), hF = .5 * F.sd; M.present.forEach(function (lv) { var mem = [], gT = '«' + M.label + '» = «' + M.levels[lv] + '»'; mv0.forEach(function (v, q) { if (v === lv) mem.push(q); }); var mn = Infinity, mx = -Infinity; mem.forEach(function (q) { mn = Math.min(mn, fxs[q]); mx = Math.max(mx, fxs[q]); });
          fvals.forEach(function (fv, fi) { var hd = '«' + F.label + '» = ' + f(fv, 1) + ' (' + flabs[fi].join(' = ') + ')'; if (fv < mn || fv > mx) add('extrapolacion', F.k, hd + ' queda fuera del rango observado', gT, null); else { var nS = mem.filter(function (q) { return Math.abs(fxs[q] - fv) <= hF; }).length; if (nS < MINS) add('soporteLimitado', F.k, 'soporte limitado para ' + hd + ' (casos a ± 0,5 DE)', gT, nS); } }); }); }
        if (modK && M.num) {
          var mv = vOf(modK), me = ENC[modK];
          grp.forEach(function (g) {
            var hd = '«' + M.label + '» = ' + g.label;
            if (g.v < me.min || g.v > me.max) add('extrapolacion', modK, hd + ' queda fuera del rango observado', ' (' + f(me.min, 1) + ' a ' + f(me.max, 1) + ')', null);
            else sets.forEach(function (S0) {
              var ns0 = S0.mem.filter(function (q) { return Math.abs(mv[q] - g.v) <= .5 * M.scenarioSd && cond.every(function (z) { return z.ok(q); }); }).length;
              if (ns0 < MINS) add('soporteLimitado', modK, 'soporte limitado para ' + hd + ' (casos a ± 0,5 DE y perfil fijado)', S0.label, ns0);
            });
            if(F.num && g.v>=me.min && g.v<=me.max)fvals.forEach(function (fv, fi) { var ns=idx.filter(function (_,q) { return Math.abs(fxs[q]-fv)<=.5*F.sd&&Math.abs(mv[q]-g.v)<=.5*M.scenarioSd&&cond.every(function(z){return z.ok(q);}); }).length; if(ns<MINS)add('soporteLimitado',modK,'soporte conjunto limitado para '+hd+' y '+F.label+' = '+fLab(fi)+' (ventanas ± 0,5 DE, perfil fijado)','',ns); });
          });
        }
        Object.keys(acc).forEach(function (id) { var a = acc[id], glob = a.g.filter(function (g) { return !g.t || /^ \(/.test(g.t); }), grp = a.g.filter(function (g) { return g.t && !/^ \(/.test(g.t); });
          var det = function (g) { return g.n === null ? '' : ': ' + g.n + ' casos'; };
          avisos.push({ tipo: a.tipo, variable: a.variable, grupos: grp.map(function (g) { return g.t; }), texto: a.head + (glob.length ? (glob[0].t || '') + det(glob[0]) : '') + (grp.length ? (glob.length ? '; también' : '') + ' en ' + (grp.length > 1 ? 'los grupos ' : 'el grupo ') + grp.map(function (g) { return g.t + det(g); }).join(', ') : '') + (a.tipo === 'extrapolacion' ? ': extrapolación del modelo' : '') }); });
        MG = { rows: rows, con: con, did: did, df: dM, fvals: fvals, flabs: flabs, fref: fref, over0: over0, prof: profTxt, avisos: avisos, warn: avisos.map(function (a) { return a.texto; }), relDiff: relDiff, mkRow: mkRow, common: common, ciM: ciM, n: idx.length };
        // curva o puntos del gráfico principal: los mismos márgenes (varianza diagonal en la curva)
        var cache = {}, key = function (xv, mv) { return String(xv) + '|' + String(mv); };
        if (!F.num) rows.forEach(function (r) { cache[key(fvals[r.f], grp[r.g].v)] = { m: r.m, lo: r.lo, hi: r.hi }; });
        else {
          var NQ = 40, xr0 = sortedF[0], xr1 = sortedF[sortedF.length - 1], sc2 = [], ks2 = [];
          grp.forEach(function (g) { for (var q = 0; q <= NQ; q++) { var xq = xr0 + (xr1 - xr0) * q / NQ, ov = Object.assign({}, over0); ov[F.k] = xq; if (modK) ov[modK] = g.v; sc2.push(mkRow(ov)); ks2.push(key(xq, g.v)); } });
          var cv = ML.margins(Object.assign({ scen: sc2, spec: specOf(sc2), diag: true }, common));
          // un fallo de la curva no se repara con otro estimando: los puntos quedan no estimables y no se dibujan
          ks2.forEach(function (kk, q) { if (cv.error) { cache[kk] = { m: NaN, lo: NaN, hi: NaN }; return; } var ci = ciM(cv.m[q], cv.se[q]); cache[kk] = { m: cv.m[q], lo: ci[0], hi: ci[1] }; }); E.nq = NQ;
          MG.curvaNoEst = ks2.filter(function (kk) { var c0 = cache[kk]; return !Number.isFinite(c0.m) || !Number.isFinite(c0.lo) || !Number.isFinite(c0.hi); }).length;
        }
        E.pred = function (xv, mv) { var c = cache[key(xv, mv)]; if (c) return c; var ov = Object.assign({}, over0); ov[F.k] = xv; if (modK) ov[modK] = mv; var one0 = mkRow(ov), one = ML.margins(Object.assign({ scen: [one0], spec: [one0.spec], diag: true }, common)); if (one.error) return { m: NaN, lo: NaN, hi: NaN }; var ci = ciM(one.m[0], one.se[0]); return { m: one.m[0], lo: ci[0], hi: ci[1] }; };
        MG.pred = E.pred;
      })();
      if (F.num) {
        var fx0 = idx.map(function (i) { return F.c.v[i]; }), srt = fx0.slice().sort(function (a, b) { return a - b; }); E.xr = [srt[0], srt[srt.length - 1]];
        var gOf = function (q) { if (!modK) return 0; if (M.num) return -1; var code = M.c ? A.factorOf(M.c).codes[idx[q]] : null; for (var z = 0; z < grp.length; z++) if (grp[z].v === code) return z; return -1; };
        var gi = idx.map(function (_, q) { return gOf(q); });
        if (!modK || !M.num) {
          if (s.model === 'lm' || s.model === 'pois') {
            E.ptsByGroup = true;
            var gap = function (arr) { var u = {}; arr.forEach(function (v) { u[v] = 1; }); var k = Object.keys(u).map(Number).sort(function (a, b) { return a - b; }); if (k.length > 14) return 0; var g0 = Infinity; for (var z = 1; z < k.length; z++) g0 = Math.min(g0, k[z] - k[z - 1]); return isFinite(g0) ? g0 : 0; }, gy = gap(yraw), gx = gap(fx0), sd0 = 12345, rnd = function () { sd0 = (sd0 * 1103515245 + 12345) % 2147483648; return sd0 / 2147483648 - .5; };
            yraw.forEach(function (yy, q) { if (gi[q] >= 0) E.pts.push({ x: fx0[q] + gx * .6 * rnd(), y: yy + gy * .6 * rnd(), g: gi[q] }); });
            if (gy || gx) E.jit = true;
          }
          else grp.forEach(function (g, z) { var ii = []; gi.forEach(function (gg, q) { if (gg === z) ii.push(q); }); ii.sort(function (a, b) { return fx0[a] - fx0[b]; }); var nb = Math.max(4, Math.min(10, Math.floor(ii.length / 40))), per = ii.length / nb; for (var bq = 0; bq < nb; bq++) { var seg = ii.slice(Math.round(bq * per), Math.round((bq + 1) * per)); if (seg.length < 8) continue; var sw = 0, sx = 0, sy = 0; seg.forEach(function (q) { var w = wv(q); sw += w; sx += w * fx0[q]; sy += w * yraw[q]; }); E.bins.push({ x: sx / sw, y: sy / sw, g: z }); } });
        }
        var x1090 = wIdx ? S.wquantile(fx0, wIdx, [.1, .9]) : [ML.quantile7(srt, .1), ML.quantile7(srt, .9)], x10 = x1090[0], x90 = x1090[1];
        if (x90 > x10) {
          var pre = 'Entre el percentil 10 (' + f(x10, 1) + ') y el 90 (' + f(x90, 1) + ') de «' + F.label + '»: ', items = [];
          grp.forEach(function (g) {
            var c = contrast(rowAt(x10, g.v), rowAt(x90, g.v)), p1 = pred(x10, g.v), p2 = pred(x90, g.v), gl = g.label ? 'en «' + g.label + '», ' : '', ci = function (u, v) { return 'IC 95 % ' + f(u, 2) + ' a ' + f(v, 2); };
            editorialContrasts.push({from:x10,to:x90,group:g.label,eta:c.eta,lo:c.lo,hi:c.hi});
            if (s.model === 'lm') items.push(gl + (g.label ? '' : '«' + cy.l + '» ') + 'presenta una diferencia prevista de ' + f(c.eta, 2) + ' (' + ci(c.lo, c.hi) + ')'+(c.lo<=0&&c.hi>=0?' · compatible con ausencia de diferencia':''));
            else if (s.model === 'logit') items.push(gl + 'la probabilidad prevista pasa de ' + f(p1.m * 100, 1) + ' % a ' + f(p2.m * 100, 1) + ' % (OR = ' + f(Math.exp(c.eta), 2) + '; ' + ci(Math.exp(c.lo), Math.exp(c.hi)) + ')');
            else if (s.model === 'pois') items.push(gl + 'el recuento esperado pasa de ' + f(p1.m, 2) + ' a ' + f(p2.m, 2) + ' (IRR = ' + f(Math.exp(c.eta), 2) + '; ' + ci(Math.exp(c.lo), Math.exp(c.hi)) + ')');
            else items.push(gl + 'el valor esperado pasa de ' + f(p1.m, 2) + ' a ' + f(p2.m, 2) + ' (OR acumulada = ' + f(Math.exp(c.eta), 2) + '; ' + ci(Math.exp(c.lo), Math.exp(c.hi)) + ')');
          });
          effSent.push(pre + (s.model === 'lm' && grp.length > 1 ? '«' + cy.l + '» ' : '') + items.join('; '));
        }
      }
      E.notes = ['Forma: ' + formTxt, testTxt ? testTxt.charAt(0).toUpperCase() + testTxt.slice(1) : '', (nCtl ? 'Resto de predictores en su media' : 'Sin otros predictores en el modelo') + ' · banda = IC 95 % (Wald, método delta)' + (E.pts.length ? ' · puntos = casos observados' + (E.jit ? ' (con ligero desplazamiento aleatorio para no solaparse)' : '') : E.bins.length ? ' · círculos = medias observadas por tramos' : '') + (design ? ' · con diseño muestral' : '')];
      if (MG) {
        // redacción: diferencia → evidencia → relevancia, sin lenguaje causal
        var pct = s.model === 'logit', fmM = function (v) { return pct ? f(v * 100, 1) + ' %' : f(v, 2); }, fmD = function (v) { return pct ? f(Math.abs(v) * 100, 1) + (Math.abs(v * 100) >= 0.95 && Math.abs(v * 100) < 1.05 ? ' punto porcentual' : ' puntos porcentuales') : f(Math.abs(v), 2) + (cy.unit ? ' ' + cy.unit : ' puntos'); }, fmC = function (v) { return (pct ? f(v * 100, 1) : f(v, 2)).replace(/^-/, '−'); };
        var ctrlK = xs.filter(function (k) { return k !== F.k && k !== modK && MG.over0[k] === undefined; }).map(function (k) { return '«' + colOf(k).l + '»'; }).concat(useFE && MG.over0.cntry === undefined ? ['el país'] : []);
        var yList = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a.join(''); };
        // P0-2: un perfil que fija todas las covariables es una predicción condicional de ese perfil, no un margen poblacional
        MG.tipo = ctrlK.length ? 'margen_estandarizado' : 'prediccion_condicional';
        var profL = yList(MG.prof.map(function (q) { return '«' + q.label + '» = «' + q.val + '»'; }));
        var ctx = MG.prof.length ? 'Para el perfil ' + profL + (ctrlK.length ? ', manteniendo la distribución observada de ' + yList(ctrlK) + ' entre los casos completos del modelo' : ' (predicción condicional de ese perfil, no un efecto marginal poblacional)') : ctrlK.length ? 'Con la distribución observada de ' + yList(ctrlK) + ' entre los casos completos del modelo' : 'Sin otras covariables';
        var what = s.model === 'logit' ? 'la probabilidad prevista de «' + cy.l + '» = «' + lvName + '»' : s.model === 'pois' ? 'el recuento esperado de «' + cy.l + '»' : 'el valor previsto de «' + cy.l + '»';
        var best = MG.con.slice().sort(function (a, b) { return Math.abs(b.est) - Math.abs(a.est); })[0], rB = MG.rows.filter(function (r) { return r.g === best.g && r.f === best.f; })[0], rR = MG.rows.filter(function (r) { return r.g === best.g && r.f === MG.fref; })[0];
        var who2 = function (lab) { return F.num ? '«' + F.label + '» en ' + lab.replace('P10', 'el percentil 10').replace('P50', 'la mediana').replace('P90', 'el percentil 90') : '«' + F.label + '» = «' + lab + '»'; };
        var dB = best.dec, kC = MG.con.length, holmTxt = kC > 1 ? (Number.isFinite(best.pHolm) ? 'p de Holm ' + (best.pHolm < .001 ? '< 0,001' : '= ' + f(best.pHolm, 3)) : 'p de Holm no estimable') + ', ' + kC + ' comparaciones' : pTxt(best.p);
        var ciB = Number.isFinite(best.lo) && Number.isFinite(best.hi) ? 'IC 95 %' + (kC > 1 ? ' individual ' : ' ') + fmC(best.lo) + ' a ' + fmC(best.hi) : 'IC 95 % no estimable';
        MG.sentence = (best.gLabel ? 'Con «' + M.label + '» ' + (M.num ? 'en ' + best.gLabel : '= «' + best.gLabel + '»') + ', ' + ctx.charAt(0).toLowerCase() + ctx.slice(1) : ctx) + ', ' + what + ' es ' + fmM(rB.m) + ' con ' + who2(best.label) + ' frente a ' + fmM(rR.m) + ' con ' + who2(best.refLabel) + ': ' + fmD(best.est) + (best.est >= 0 ? ' más' : ' menos') + ' (' + ciB + '; ' + holmTxt + '). ' +
          (dB.decision === 'sig' ? 'Es una diferencia ajustada por composición, no un efecto causal.' : dB.motivo === 'noConcluyenteTrasAjuste' ? 'Tras el ajuste por ' + kC + ' comparaciones, la diferencia no es concluyente; no demuestra que sea nula.' : dB.motivo === 'ajusteNoEstimable' ? 'No se puede evaluar la significación tras el ajuste por comparaciones múltiples; no se afirma diferencia ni igualdad.' : dB.decision === 'noEst' ? 'El contraste no es estimable: no se afirma diferencia ni igualdad.' : 'Con estos datos, la diferencia no se distingue de cero; eso no demuestra que sea nula.') +
          (MG.warn.length ? ' Cautela: ' + MG.warn.join('; ') + '.' : '');
        effSent = [MG.sentence.replace(/\.$/, '')];
        if (MG.did.length) {
          var dTop = MG.did.slice().sort(function (a, b) { return Math.abs(b.est) - Math.abs(a.est); })[0], dH = MG.did.length > 1 ? (Number.isFinite(dTop.pHolm) ? 'p de Holm ' + (dTop.pHolm < .001 ? '< 0,001' : '= ' + f(dTop.pHolm, 3)) + ', ' + MG.did.length + ' comparaciones' : 'p de Holm no estimable') : Number.isFinite(dTop.p) ? pTxt(dTop.p) : 'p no estimable';
          MG.didSentence = 'la diferencia entre grupos de «' + M.label + '» en el contraste de «' + F.label + '» (' + (F.num ? dTop.label.replace(/ \(.*$/, '') + ' − ' + dTop.refLabel.replace(/ \(.*$/, '') : '«' + dTop.label + '» frente a «' + dTop.refLabel + '»') + '): ' + (M.num ? 'con «' + M.label + '» en ' + dTop.gLabel.charAt(0).toLowerCase() + dTop.gLabel.slice(1) : 'en «' + dTop.gLabel + '»') + ' la diferencia es ' + fmD(dTop.est) + (dTop.est >= 0 ? ' mayor' : ' menor') + ' que ' + (M.num ? 'en ' + dTop.refGroup.charAt(0).toLowerCase() + dTop.refGroup.slice(1) : 'en «' + dTop.refGroup + '»') + ' (' + fmC(MG.con.filter(function (q) { return q.g === dTop.g && q.f === dTop.f; })[0].est) + ' frente a ' + fmC(MG.con.filter(function (q) { return q.g === 0 && q.f === dTop.f; })[0].est) + (pct ? ' puntos porcentuales' : '') + '; ' + (Number.isFinite(dTop.lo) ? 'IC 95 % ' + fmC(dTop.lo) + ' a ' + fmC(dTop.hi) : 'IC no estimable') + '; ' + dH + ')' + (s.model === 'lm' ? '' : '. El contraste de interacción del modelo está en escala de ' + (s.model === 'logit' ? 'log-odds (razón de odds)' : 'log-tasa (razón de tasas)') + ' y no equivale a esta diferencia en ' + (s.model === 'logit' ? 'puntos porcentuales' : 'recuentos') + ': ambos pueden discrepar');
          effSent = [MG.sentence + ' ' + MG.didSentence.charAt(0).toUpperCase() + MG.didSentence.slice(1)];
        }
        if (!F.num) formTxt = 'categórica';
        // «Cómo contarlo» lee los mismos contrastes que la tarjeta: diferencias de márgenes en la escala de la respuesta
        // (puntos porcentuales en la logística; nunca exp()) y la misma decisión inferencial (p de Holm sobre la familia)
        editorialContrasts = MG.con.map(function (c) { return { from: MG.fvals[MG.fref], to: MG.fvals[c.f], fromLabel: F.num ? null : F.levels[MG.fvals[MG.fref]], toLabel: F.num ? null : F.levels[MG.fvals[c.f]], group: c.gLabel, eta: c.est, lo: c.lo, hi: c.hi, p: c.p, pHolm: c.pHolm, k: MG.con.length, scale: 'respuesta', decision: c.decision, motivo: c.dec.motivo, dec: c.dec }; });
        // Objeto común de los márgenes (texto, tarjeta, gráfico y JSON leen este mismo objeto). No estimable → null, con estado.
        var nz = function (v) { return Number.isFinite(v) ? v : null; }, uD = s.model === 'logit' ? 'proporcion' : s.model === 'pois' ? 'recuento' : (cy.unit || 'unidades de la respuesta');
        MG.resultado = { version: 1, metodo: 'margenes_predictivos', estado: 'ok', modelo: s.model, tipo: MG.tipo,
          descripcionTipo: MG.tipo === 'margen_estandarizado' ? 'Margen estandarizado: predicción media sobre los casos completos del modelo, con el focal' + (MG.prof.length ? ' y el perfil' : '') + ' fijados y ' + (nCtl ? 'el resto de covariables en su distribución observada' : 'ninguna otra covariable en el modelo') + '' : 'Predicción condicional de un perfil: todas las covariables fijadas; no es un efecto marginal poblacional',
          respuesta: { variable: cy.k, etiqueta: cy.l, categoriaPositiva: s.model === 'logit' ? lvName : null, escalaMargen: s.model === 'logit' ? 'probabilidad prevista (proporción)' : s.model === 'pois' ? 'recuento esperado' : 'valor previsto', unidadDiferencias: s.model === 'logit' ? 'diferencia de probabilidad (proporción; × 100 = puntos porcentuales)' : s.model === 'pois' ? 'diferencia de recuentos esperados' : 'diferencia en ' + uD },
          base: { dataset: st.meta && st.meta.id || null, paises: (st.ctys || []).slice(), nSeleccion: n0, nAnalitico: idx.length, peso: 'anweight', diseno: { psu: 'psu', estrato: 'stratum', gl: MG.df }, universo: 'casos completos del modelo en la selección de países (personas elegibles con respuesta válida en todas las variables del modelo); no toda la población residente' },
          perfil: { fijadas: MG.prof.map(function (q) { return { variable: q.k, etiqueta: q.label, valor: q.cat ? q.raw : q.raw, texto: q.val, unidad: q.unit || null }; }), distribucionObservada: ctrlK.map(function (t) { return t.replace(/[«»]/g, ''); }), distribucionReferencia: 'casos completos del modelo, ponderados con anweight',
            focal: { variable: F.k, etiqueta: F.label, valores: MG.fvals.map(function (v, fi) { return { valor: F.num ? v : F.levels[v], etiqueta: MG.rows.filter(function (r) { return r.f === fi; })[0].label }; }), referencia: MG.con[0].refLabel },
            moderador: modK ? { variable: modK, etiqueta: M.label, niveles: grp.map(function (g) { return { etiqueta: g.label, valor: M.num ? g.v : M.levels[g.v] }; }), convencion:M.num?'media y DE ponderadas con anweight en casos completos; DE = raíz de Σw(x−media)²/Σw; escenarios tratados como fijos':null } : null,
            percentiles: F.num ? { convencion: 'cuantil ponderado: inversa de la función de distribución empírica ponderada, Q(p) = mín{x : F_w(x) ≥ p}; coincide con survey::svyquantile(qrule = \"math\") salvo cuando p < F_w del valor mínimo', base: 'casos completos del modelo con anweight', cortesFijos: 'los IC tratan los percentiles como valores fijos; no incorporan su incertidumbre' } : null },
          estimandos: MG.rows.map(function (r, q) { return { id: 'm' + (q + 1), grupo: r.gLabel || null, focal: r.label, tipo: s.model === 'logit' ? 'probabilidad' : s.model === 'pois' ? 'recuento_esperado' : 'valor_previsto', estimacion: nz(r.m), ee: nz(r.se), estadoEE: r.seEstado, ic: { nivel: .95, tipo: kC > 1 ? 'individual' : 'puntual', inferior: nz(r.lo), superior: nz(r.hi) } }; }),
          contrastes: MG.con.map(function (c, q) { return { id: 'c' + (q + 1), tipo: s.model === 'logit' ? 'diferencia_probabilidad' : s.model === 'pois' ? 'diferencia_recuento' : 'diferencia_valor_previsto', grupo: c.gLabel || null, comparacion: c.label + ' − ' + c.refLabel, nulo: 0, estimacion: nz(c.est), ee: nz(c.se), estadoEE: c.seEstado, gl: MG.df, ic: { nivel: .95, tipo: 'individual', inferior: nz(c.lo), superior: nz(c.hi) }, p: nz(c.p), pAjustado: nz(c.pHolm), decision: c.decision, motivo: c.dec.motivo, lectura: RS.etiqueta(c.dec), familiaId: 'f1' }; }),
          familias: [{ id: 'f1', metodo: kC > 1 ? 'Holm' : 'ninguno', mPlanificados: kC, estimables: MG.con.filter(function (c) { return RS.pValido(c.pHolm); }).length }].concat(MG.did.length ? [{ id: 'f2', metodo: MG.did.length > 1 ? 'Holm' : 'ninguno', mPlanificados: MG.did.length, estimables: MG.did.filter(function (d) { return RS.pValido(d.pHolm); }).length }] : []),
          diferenciaEntreGrupos: MG.did.length ? { descripcion: 'Diferencia de diferencias: el contraste del focal en cada grupo del moderador menos el mismo contraste en el grupo de referencia, en la escala de la respuesta', escala: s.model === 'logit' ? 'proporción (× 100 = puntos porcentuales)' : s.model === 'pois' ? 'recuento esperado' : uD, relacionConInteraccion: s.model === 'lm' ? 'en la regresión lineal con forma lineal es proporcional al coeficiente de interacción correspondiente y tiene su mismo estadístico t, pero no sustituye al contraste conjunto de la interacción cuando esta tiene varios términos' : 'no equivale al contraste de interacción del modelo, que está en escala de ' + (s.model === 'logit' ? 'log-odds' : 'log-tasa') + '; ambos pueden discrepar en magnitud y significación', contrasteInteraccionModelo: jInt && !jInt.w.error ? { estadistico: jInt.w.kind, valor: nz(jInt.w.stat), gl: [jInt.w.q, Number.isFinite(jInt.w.df) ? jInt.w.df : null], p: nz(jInt.w.p) } : null,
            contrastes: MG.did.map(function (d, q) { return { id: 'd' + (q + 1), grupo: d.gLabel, grupoReferencia: d.refGroup, comparacion: '(' + d.label + ' − ' + d.refLabel + ') en «' + d.gLabel + '» − ídem en «' + d.refGroup + '»', nulo: 0, estimacion: nz(d.est), ee: nz(d.se), estadoEE: d.seEstado, gl: MG.df, ic: { nivel: .95, tipo: 'individual', inferior: nz(d.lo), superior: nz(d.hi) }, p: nz(d.p), pAjustado: nz(d.pHolm), decision: d.decision, motivo: d.dec.motivo, lectura: RS.etiqueta(d.dec), familiaId: 'f2' }; }) } : null,
          avisos: MG.avisos.slice(), diagnosticoSoporte: 'Recuentos sin ponderar y rangos de la base de estimación, globales y por grupo del focal o del moderador categóricos (ventana ± 0,5 DE en las numéricas; alerta por debajo de ' + RS.MIN_N + ' casos). No evalúa la densidad conjunta de todas las covariables.',
          fiabilidad: (function () { var ne = MG.rows.filter(function (r) { return r.seEstado !== 'ok' || !Number.isFinite(r.lo) || !Number.isFinite(r.hi); }).length, nc = MG.con.filter(function (c) { return c.decision === 'noEst'; }).length, fi = RS.fiabilidad({ noInf: ne + nc, avisos: MG.warn }); return { estado: fi.state, motivos: fi.why, margenesNoEstimables: ne, contrastesNoEstimables: nc }; })() };
        E.ylabel = s.model === 'logit' ? 'Probabilidad media prevista de «' + cy.l + '» = «' + lvName + '»' : s.model === 'pois' ? 'Recuento medio esperado de «' + cy.l + '»' : 'Valor medio previsto de «' + cy.l + '»';
        E.notes = ['Forma: ' + formTxt, testTxt ? testTxt.charAt(0).toUpperCase() + testTxt.slice(1) : '', (MG.tipo === 'prediccion_condicional' && MG.prof.length ? 'Predicción condicional del perfil fijado (' + MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') + '), no un margen poblacional' : 'Márgenes predictivos: predicción media sobre los casos completos del modelo ' + (MG.prof.length ? 'con el perfil fijado (' + MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') + ')' + ROy : RO)) + ' · banda = IC 95 % de diseño (gl = ' + f(MG.df, 0) + ')' + (MG.curvaNoEst ? ' · ' + MG.curvaNoEst + ' puntos de la curva no estimables (sin dibujar)' : '') + (!F.num && MG.rows.some(function (r) { return !Number.isFinite(r.lo); }) ? ' · punto hueco = estimación sin IC estimable' : '') + (MG.warn.length ? ' · Cautela: ' + MG.warn.join('; ') : '') + (E.pts.length ? ' · puntos = casos observados' + (E.jit ? ' (con ligero desplazamiento aleatorio)' : '') : E.bins.length ? ' · círculos = medias observadas por tramos' : '')];
      }
    }
    if (E && MGfail) {
      E.notes.push('No se han calculado márgenes predictivos (' + MGfail + '): la curva es la predicción ' + RM + ', otro estimando');
      effSent.unshift('No se han calculado márgenes predictivos (' + MGfail + '); las cifras siguientes son predicciones ' + RM + '');
    }
    // contraste global
    var gp, gtxt, dfn = p, slopes = res.coef.length > p ? res.coef.slice(1) : res.coef;
    if (s.model === 'ord') { var lr = 2 * (res.loglik - res.null_loglik); gp = S.pChi(lr, p); gtxt = 'razón de verosimilitudes χ²(' + p + ') = ' + f(lr, 1); }
    else {
      var Vs = []; for (var a = 0; a < p; a++) { Vs.push([]); for (var b = 0; b < p; b++) Vs[a].push(res.V[a + 1][b + 1]); } var Vi = ML.inv(Vs), W = 0;
      if (Vi) { for (a = 0; a < p; a++) for (b = 0; b < p; b++) W += res.coef[a + 1].b * Vi[a][b] * res.coef[b + 1].b; }
      if (isFinite(res.df)) { var Fv = W / p; gp = S.pF(Fv, p, res.df); gtxt = 'F de Wald(' + p + '; ' + f(res.df, 0) + ') = ' + f(Fv, 2); } else { gp = S.pChi(W, p); gtxt = 'χ² de Wald(' + p + ') = ' + f(W, 1); }
    }
    var nU = idx.length, kind = { lm: 'Regresión lineal (MCO)', logit: 'Regresión logística binaria', pois: 'Regresión de Poisson (cuasi-Poisson)', ord: 'Regresión ordinal (odds proporcionales)' }[s.model] + (design ? ' · con diseño muestral' : '');
    var forestTerms = terms.filter(function (t, q) { var r = roles[q]; return /^país: /.test(t.name) ? false : !r || r.t === 'base' || (!F.k) || (r.t === 'focal' && form === 'lin' && !modK); });
    var forestC = chartForest(forestTerms, expo, expo ? (s.model === 'logit' ? 'Razón de odds (OR) e IC 95 % · escala logarítmica' : s.model === 'ord' ? 'OR acumulada e IC 95 % · escala logarítmica' : 'Razón de tasas (IRR) e IC 95 % · escala logarítmica') : 'Coeficiente e IC 95 % (unidades de Y' + (s.std ? ' por +1 DE de cada predictor numérico' : '') + ')');
    var chart = E ? chartEffect(E) : forestC;
    // gráficos clave adicionales (pantalla principal) y diagnósticos (modal «Más gráficos»)
    o.charts2 = E ? [{ kind: 'forest', title: 'Coeficientes del modelo (IC 95 %)' + (useFE ? ' · sin los efectos fijos de país' : ''), svg: forestC.svg, h: forestC.h }] : [];
    o.extra = [];
    if (s.model !== 'ord') {
      var fit0 = X1.map(function (r) { var eta = 0; for (var jj = 0; jj < r.length; jj++) eta += r[jj] * bAll[jj]; return s.model === 'lm' ? eta : s.model === 'logit' ? 1 / (1 + Math.exp(-eta)) : Math.exp(eta); }), wv0 = wIdx || null, dn = design ? 'Con diseño muestral, los puntos se muestran sin ponderar y las medias por tramos, ponderadas.' : '';
      if (s.model === 'lm') {
        var sdr = res.sigma > 0 ? res.sigma : 1, rs0 = y.map(function (v, q) { return (v - fit0[q]) / sdr; }), tail = rs0.slice().sort(function (a, b) { return a - b; }), nq = tail.length, qq = [], zz = Math.max(1, Math.ceil(nq / 700));
        for (var qi = 0; qi < nq; qi += zz) qq.push({ x: S.qnorm((qi + .5) / nq), y: tail[qi] });
        var c1 = chartDiag({ pts: thin(fit0.map(function (v, q) { return { x: v, y: rs0[q] }; }), 900), line: binMeans(fit0, rs0, wv0, 10), ref: 'zero', xlab: 'Valor ajustado de «' + cy.l + '»', ylab: 'Residuo tipificado', h: 300 }),
          c2 = chartDiag({ pts: qq, ref: 'diag', xlab: 'Cuantil teórico de la normal', ylab: 'Cuantil del residuo tipificado', h: 300 });
        o.extra.push({ title: 'Residuos frente a valores ajustados', note: 'Una nube sin patrón y de dispersión constante apoya la linealidad y la homocedasticidad; la línea roja (media por tramos) debe ser plana. Una curva indica no linealidad; un abanico, heterocedasticidad. ' + dn, svg: c1.svg, h: c1.h });
        o.extra.push({ title: 'Normalidad de los residuos (gráfico Q-Q)', note: 'Los puntos deben seguir la diagonal. Con muestras grandes, las desviaciones moderadas en las colas afectan poco a la inferencia sobre los coeficientes; sí limitan las predicciones individuales.', svg: c2.svg, h: c2.h });
      }
      var cal = binMeans(fit0, y, wv0, 10), pctC = s.model === 'logit', c3 = chartDiag({ big: cal, ref: 'diag', xlab: (s.model === 'logit' ? 'Probabilidad prevista' : s.model === 'pois' ? 'Recuento esperado' : 'Valor previsto') + ' (media por décimos)', ylab: (s.model === 'logit' ? 'Proporción observada' : s.model === 'pois' ? 'Recuento observado' : 'Valor observado') + ' (media por décimos)', h: 300, fx: pctC ? function (v) { return f(v * 100, 0) + ' %'; } : null, fy: pctC ? function (v) { return f(v * 100, 0) + ' %'; } : null });
      o.extra.push({ title: s.model === 'logit' ? 'Calibración del modelo' : 'Observado frente a previsto', note: 'Cada círculo es un décimo de los casos ordenados por su valor previsto; deben quedar sobre la diagonal discontinua. ' + (s.model === 'logit' ? 'Es una comprobación sobre la muestra de ajuste, no una validación externa. ' : '') + dn, svg: c3.svg, h: c3.h });
    }
    if (E) o.eff = { focal: F.k, form: form, knots: F.knots || null, groups: grp, curves: chart.curves, levels: E.levels, n: idx.length, joint: joint.map(function (j) { return { name: j.name, k: j.k, tag: j.tag, w: j.w }; }) };
    A.setH(chart.h); A.setK(E ? (MG ? 'margins' : 'effect') : 'forest'); o.svg = chart.svg; o.n = nU; o.cap = cy.l + ' · ' + kind.split(' (')[0].toLowerCase() + ' · ' + plTxt;
    o.test = kind; o.why = 'Y «' + cy.l + '» · ' + plTxt + ' · ' + f(nU, 0) + ' casos completos de ' + f(n0, 0);
    o.p = gp;
    if (s.model === 'lm') o.stats = [['R² ajustado', f(res.r2adj, 3)], ['σ residual', f(res.sigma, 2)], ['R²', f(res.r2, 3)]];
    else if (s.model === 'logit') o.stats = [['AUC aparente (entrenamiento)', f(res.auc, 3)], ['Pseudo-R² (McFadden)', f(res.mcfadden, 3)], ['Éxito (Y = 1)', f(res.prevalence * 100, 1) + ' %']];
    else if (s.model === 'pois') o.stats = [['Pseudo-R² (deviance)', f(res.mcfadden, 3)], ['Dispersión φ', f(res.pearsonDisp, 2)], ['n', f(nU, 0)]];
    else o.stats = [['Pseudo-R² (McFadden)', f(res.mcfadden, 3)], ['Niveles de Y', String(K)], ['AIC', f(res.aic, 0)]];
    o.verdict = gp < .05 ? 'Modelo significativo en conjunto (' + pTxt(gp) + ')' : 'El modelo no mejora al modelo nulo (' + pTxt(gp) + ')';
    // lectura
    var okT = function (q) { var r = roles[q]; return !r || r.t === 'base' || (!modK && (r.t === 'mod' || (r.t === 'focal' && form === 'lin'))); }, top = terms.map(function (t, q) { t.q = q; return t; }).filter(function (t) { return t.info && okT(t.q); }).sort(function (u, v) { return Math.abs(v.b / v.se) - Math.abs(u.b / u.se); }).slice(0, 3);
    function sent(t) {
      var unit = t.info && t.info.kind === 'num' ? (s.std ? 'cada +1 DE (' + (t.info.sd < .1 ? t.info.sd.toPrecision(3).replace('.', ',') : f(t.info.sd, 1)) + ' unid.) de «' + t.info.k + '»' : 'cada unidad más de «' + t.info.k + '»') : '«' + t.name + '» frente a la categoría de referencia';
      if (!t.info) return '';
      if (s.model === 'lm') return unit + ': ' + (t.b >= 0 ? '+' : '−') + f(Math.abs(t.b), 2) + ' en «' + cy.l + '» (IC 95 % ' + f(t.lo, 2) + ' a ' + f(t.hi, 2) + '; ' + pTxt(t.p) + ')';
      return unit + ': ' + (s.model === 'pois' ? 'tasa ×' : 'odds ×') + f(t.est, 2) + ' (' + (t.est >= 1 ? '+' : '−') + f(Math.abs(t.est - 1) * 100, 0) + ' %; IC 95 % ' + f(t.lo, 2) + ' a ' + f(t.hi, 2) + '; ' + pTxt(t.p) + ')';
    }
    var sentences = top.filter(function (t) { return t.p < .05; }).map(sent).filter(Boolean);
    var lead = E ? 'El gráfico muestra ' + (MG ? 'los márgenes predictivos de «' + cy.l + '» según «' + F.label + '» (' + formTxt + '): la predicción media sobre la muestra, ' + RO + '' + (MG.prof.length ? ' salvo el perfil fijado' : '') + '. ' : 'el valor previsto de «' + cy.l + '» según «' + F.label + '» (' + formTxt + ') ' + RM + '. ') + (testTxt ? 'Contrastes — ' + testTxt + '. ' : '') + (effSent.length ? effSent.join('; ') + '. ' : '') : '';
    o.read = lead + (sentences.length ? 'Otros coeficientes con mayor evidencia estadística: ' + sentences.join('; ') + '.' : 'No se destacan más coeficientes; consulte la tabla completa.') + ' <strong>Para el periodista</strong>: ' + (nCtl ? 'son asociaciones condicionadas al resto de predictores' : 'es una asociación simple, sin otros predictores en el modelo') + ', no un efecto causal.';
    var vifBad = terms.filter(function (t) { var r = roles[t.q === undefined ? terms.indexOf(t) : t.q]; return t.vif > 5 && (!r || r.t === 'base' || (r.t !== 'int' && form === 'lin' && !modK)); }), warns = [];
    if (vifBad.length) warns.push('colinealidad elevada (VIF > 5) en ' + vifBad.map(function (t) { return t.name; }).join(', ') + ': los coeficientes individuales son inestables');
    if (s.model === 'pois' && res.pearsonDisp > 1.5) warns.push('sobredispersión (φ = ' + f(res.pearsonDisp, 1) + '): se usan errores cuasi-Poisson, más amplios que los de Poisson');
    if (st.ctys.length !== 1 && !useFE && st.ds.byK.cntry) warns.push('muestra conjunta de varios países sin efectos fijos: las diferencias entre países pueden confundirse con los predictores' + (design ? ' (el diseño muestral corrige los errores típicos, no este sesgo de composición)' : ''));
    if (!design && A.hasDesign()) warns.push('sin ponderar: el modelo describe la muestra y no la población; marque «Con diseño muestral» para estimar con anweight, psu y stratum');
    if (s.model === 'logit') warns.push('AUC, exactitud y prevalencia se calculan sobre la muestra de ajuste (ponderada si procede); no validan predicción fuera de muestra');
    if (s.model === 'ord') warns.push('supuesto de odds proporcionales no verificado; uso exploratorio');
    var sizeTxt = s.model === 'lm' ? 'R² = ' + f(res.r2, 3) + ' (ajustado ' + f(res.r2adj, 3) + '): ' + (xs.length === 1 && !useFE ? 'el predictor se asocia con el ' : xs.length === 1 ? 'el predictor y el país se asocian con el ' : 'los predictores se asocian con el ') + f(res.r2 * 100, 1) + ' % de la varianza de «' + cy.l + '».' : s.model === 'logit' ? 'AUC aparente (entrenamiento) = ' + f(res.auc, 3) + ' (0,5 = azar; 1 = discriminación perfecta); pseudo-R² de McFadden = ' + f(res.mcfadden, 3) + '; acierto con corte 0,5 = ' + f(res.accuracy * 100, 1) + ' % frente a ' + f(Math.max(res.prevalence, 1 - res.prevalence) * 100, 1) + ' % de la clase mayoritaria.' : 'Pseudo-R² = ' + f(res.mcfadden, 3) + '.';
    o.three = [['Evidencia', 'Contraste global: ' + gtxt + ', ' + pTxt(gp) + '. ' + f(nU, 0) + ' casos completos de ' + f(n0, 0) + (design ? '; errores típicos de diseño (gl = ' + f(res.df, 0) + ')' : '') + '.'], ['Tamaño', sizeTxt], ['Relevancia', warns.length ? 'Cautelas: ' + warns.join('; ') + '.' : 'Asociación no implica causalidad; revise la colinealidad y la cobertura de los datos antes de generalizar.']];
    var vifOk = function (q) { var r = roles[q]; return !r || r.t === 'base' || (r.t !== 'int' && form === 'lin' && !modK); };
    var rows = terms.map(function (t, q) { t.vifShow = vifOk(q); return '<tr><td>' + esc(t.name) + '</td><td class="r">' + f(t.est, 3) + '</td><td class="r">' + f(t.lo, 2) + ' a ' + f(t.hi, 2) + '</td><td class="r ' + (t.p < .05 ? 's' : '') + '">' + fp(t.p) + '</td>' + (s.model === 'lm' || s.model === 'logit' || s.model === 'pois' ? '<td class="r' + (t.vif > 5 && t.vifShow ? ' s' : '') + '">' + (isFinite(t.vif) && t.vifShow ? f(t.vif, 1) : '—') + '</td>' : '') + '</tr>'; }).join('');
    // I3 (11-dic-2026): con interacción, los coeficientes de focal y moderador son efectos condicionales (en la media o la referencia del otro)
    var ixNote = '';
    if (modK) {
      var wTxt = design ? ' ponderada' : '', mAt = M.num ? '«' + M.label + '» en su media' + wTxt + ' (' + f(M.m, 1) + ')' : '«' + M.label + '» = «' + M.levels[M.ref] + '» (referencia)';
      var fAt = !F.num ? '«' + F.label + '» = «' + F.levels[F.ref] + '» (referencia)' : form === 'lin' ? '«' + F.label + '» en su media' + wTxt + ' (' + f(F.m, 1) + ')' : null;
      var scl = s.model === 'logit' ? ', en escala de log-odds (razón de odds en la tabla)' : s.model === 'ord' ? ', en escala de log-odds acumuladas' : s.model === 'pois' ? ', en escala de log-tasa (razón de tasas en la tabla)' : '';
      ixNote = 'Con interacción, los coeficientes de «' + F.label + '» y «' + M.label + '» no son efectos generales. ' + (!F.num || form === 'lin' ? 'Los de «' + F.label + '» miden su efecto con ' + mAt : 'Los términos de la base de «' + F.label + '» describen su curva con ' + mAt) + '; ' + (fAt ? 'los de «' + M.label + '», su efecto con ' + fAt : 'los de «' + M.label + '», su efecto en el origen de la base de «' + F.label + '», sin lectura directa') + '. El término de interacción es el cambio del efecto de «' + F.label + '» ' + (M.num ? 'por cada +1 DE de «' + M.label + '»' : 'en cada categoría de «' + M.label + '» frente a la referencia') + scl + '. El efecto de «' + F.label + '» en cada grupo se lee en ' + (MG ? 'los márgenes predictivos' : 'los contrastes por grupo') + ', no en estos coeficientes.';
      o.interaccion = { focal: F.label, moderador: M.label, coeficientesCondicionales: ixNote, centroFocal: F.num && form === 'lin' ? F.m : null, centroModerador: M.num ? M.m : null, centrado: design ? 'media ponderada con anweight de la base de estimación' : 'media de la base de estimación', referenciaFocal: F.num ? null : F.levels[F.ref], referenciaModerador: M.num ? null : M.levels[M.ref], escalaInteraccion: s.model === 'logit' || s.model === 'ord' ? 'log-odds' : s.model === 'pois' ? 'log-tasa' : 'respuesta', diferenciaEntreGrupos: MG && MG.resultado ? MG.resultado.diferenciaEntreGrupos || null : null };
    }
    o.post = '<div class="ctlcard"><b class="post-h">Coeficientes' + (expo ? (s.model === 'pois' ? ' (razón de tasas, exp β)' : ' (razón de odds, exp β)') : '') + '</b><div class="datawrap" style="max-height:340px"><table class="res"><thead><tr><th>Término</th><th class="r">' + (expo ? (s.model === 'pois' ? 'IRR' : 'OR') : 'β') + '</th><th class="r">IC 95 %</th><th class="r">p</th>' + (s.model !== 'ord' ? '<th class="r">VIF</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<b class="post-h" style="margin-top:8px">Contraste conjunto por variable (Wald)</b><table class="res"><thead><tr><th>Variable</th><th class="r">gl</th><th class="r">' + (joint.length && joint[0].w.kind === 'F' ? 'F' : 'χ²') + '</th><th class="r">p</th></tr></thead><tbody>' + joint.map(function (j) { return j.w.error ? '<tr><td>' + esc(j.name) + '</td><td class="r" colspan="3">no estimable</td></tr>' : '<tr><td>' + esc(j.name) + '</td><td class="r">' + (j.w.kind === 'F' ? j.w.q + '; ' + f(j.w.df, 0) : j.w.q) + '</td><td class="r">' + f(j.w.stat, 2) + '</td><td class="r ' + (j.w.p < .05 ? 's' : '') + '">' + fp(j.w.p) + '</td></tr>'; }).join('') + '</tbody></table>' +
      (ixNote ? '<p class="hint" style="margin-top:5px"><b>Coeficientes con interacción</b> · ' + esc(ixNote) + '</p>' : '') + '<p class="hint" style="margin-top:5px">Referencias de las categóricas: ' + esc(refs.join(' · ') || '—') + '. ' + (s.model === 'ord' ? 'Umbrales (logit): ' + res.thresholds.map(function (t) { return f(t.b, 2); }).join(' | ') + '.' : '') + (res.aic !== undefined ? ' AIC = ' + f(res.aic, 1) + '.' : '') + '</p>' + (warns.length ? '<div class="ctlv sup"><b>Cautelas</b> · ' + esc(warns.join('; ')) + '.</div>' : '') + '</div>';
    if (MG) {
      var pc2 = s.model === 'logit', fM2 = function (v) { return pc2 ? f(v * 100, 1) + ' %' : f(v, 2); }, fC2 = function (v) { return (pc2 ? f(v * 100, 1) : f(v, 2)).replace(/^-/, '−'); }, fD2 = function (v) { return (v >= 0 ? '+' : '−') + fC2(Math.abs(v)); };
      var mRows = '';
      grp.forEach(function (g, gi) {
        if (g.label) mRows += '<tr><td colspan="3"><b>' + esc((M.label ? M.label + ': ' : '') + g.label) + '</b></td></tr>';
        MG.rows.filter(function (r) { return r.g === gi; }).forEach(function (r) {
          var c = MG.con.filter(function (q) { return q.g === gi && q.f === r.f; })[0];
          var ciT = function (a, b) { return Number.isFinite(a) && Number.isFinite(b) ? fC2(a) + ' a ' + fC2(b) : 'IC no estimable'; };
          mRows += '<tr><td>' + esc(r.label) + '</td><td class="r">' + fM2(r.m) + '<br><small>' + ciT(r.lo, r.hi) + '</small></td>' + (c ? '<td class="r' + (c.decision === 'sig' ? ' s' : '') + '">' + fD2(c.est) + '<br><small>' + ciT(c.lo, c.hi) + '<br>p<sub>H</sub> ' + fp(c.pHolm) + (c.decision === 'noEst' || c.dec.motivo === 'noConcluyenteTrasAjuste' ? '<br>' + esc(RS.etiqueta(c.dec)) : '') + '</small></td>' : '<td class="r"><small>' + (r.f === MG.fref ? 'referencia' : '—') + '</small></td>') + '</tr>';
        });
      });
      o.post = '<div class="ctlcard"><b class="post-h">Márgenes predictivos con diseño muestral</b><div class="datawrap" style="max-height:340px"><table class="res"><thead><tr><th>' + esc(sh(F.label, 22)) + '</th><th class="r">Margen</th><th class="r">Δ</th></tr></thead><tbody>' + mRows + '</tbody></table></div>' +
        '<p class="hint" style="margin-top:5px">Cada margen es la predicción media ponderada con «' + esc(F.label) + '» fijado en ese valor' + (modK ? ' (y el moderador en su grupo)' : '') + ROy + '' + (MG.prof.length ? ', salvo el perfil: ' + esc(MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ')) : '') + '. ' + (MG.tipo === 'prediccion_condicional' && MG.prof.length ? 'Con todas las covariables fijadas, cada cifra es la predicción condicional de ese perfil, no un efecto marginal poblacional. ' : '') + 'Debajo de cada cifra, su IC 95 %' + (MG.con.length > 1 ? ' individual' : '') + '. Δ: diferencia con la referencia (' + esc(MG.con[0].refLabel) + ')' + (F.num ? ' del percentil 90 (percentiles ponderados de la base de estimación)' : '') + (pc2 ? ' en puntos porcentuales' : '') + '; con un focal categórico es el efecto marginal medio de esa categoría. p<sub>H</sub>: p ajustado por Holm sobre ' + MG.con.length + (MG.con.length === 1 ? ' comparación' : ' comparaciones') + '. Errores de diseño como <code>svypredmeans</code>; gl = ' + f(MG.df, 0) + '.</p>' + (MG.did.length ? '<table class="res" style="margin-top:6px"><thead><tr><th>Diferencia entre grupos de «' + esc(sh(M.label, 18)) + '»</th><th class="r">Δ − Δ<sub>ref</sub></th></tr></thead><tbody>' + MG.did.map(function (d) { return '<tr><td>' + esc(d.gLabel) + ' − ' + esc(d.refGroup) + (F.num ? '' : ' · ' + esc(d.label)) + '</td><td class="r' + (d.decision === 'sig' ? ' s' : '') + '" data-familia="f2">' + fD2(d.est) + '<br><small>' + (Number.isFinite(d.lo) ? fC2(d.lo) + ' a ' + fC2(d.hi) : 'IC no estimable') + '<br>' + (MG.did.length > 1 ? 'p<sub>H</sub> ' + fp(d.pHolm) : 'p ' + fp(d.p)) + '</small></td></tr>'; }).join('') + '</tbody></table><p class="hint" style="margin-top:5px">Diferencia de diferencias: el Δ del grupo menos el Δ de «' + esc(MG.did[0].refGroup) + '»' + (pc2 ? ', en puntos porcentuales' : '') + ', con la covarianza conjunta de los márgenes. IC 95 % individuales; ' + (MG.did.length > 1 ? 'p ajustado por Holm sobre ' + MG.did.length + ' comparaciones (familia propia, distinta de la de los Δ)' : 'p sin ajuste (una sola comparación)') + '. ' + (s.model === 'lm' ? 'En la regresión lineal con forma lineal es proporcional al coeficiente de interacción y tiene su mismo t; no sustituye al contraste conjunto de la interacción si esta tiene varios términos.' : 'No equivale al contraste de interacción del modelo, que está en escala de ' + (s.model === 'logit' ? 'log-odds' : 'log-tasa') + ': ambos pueden discrepar.') + '</p>' : '') + (MG.warn.length ? '<div class="ctlv sup"><b>Cautela</b> · ' + esc(MG.warn.join('; ')) + '. Diagnóstico de soporte por recuentos y rangos por grupo: no evalúa la densidad conjunta de todas las covariables.</div>' : '') + '</div>' + o.post;
      o.raw = { margins: { model: s.model, df: MG.df, n: MG.n, focal: F.k, fvals: MG.fvals, fref: MG.fref, groups: grp.map(function (g) { return g.v; }), prof: MG.over0,
        rows: MG.rows.map(function (r) { return { g: r.g, f: r.f, m: r.m, se: r.se, seFull: r.seFull, lo: r.lo, hi: r.hi }; }),
        con: MG.con.map(function (c) { return { g: c.g, f: c.f, est: c.est, se: c.se, seFull: c.seFull, p: c.p, pHolm: c.pHolm, lo: c.lo, hi: c.hi, decision: c.decision, motivo: c.dec.motivo }; }),
        did: MG.did.map(function (d) { return { g: d.g, f: d.f, est: d.est, se: d.se, p: d.p, pHolm: d.pHolm, lo: d.lo, hi: d.hi, decision: d.decision }; }) } };
    }
    o.ficha = [['Modelo', kind + (s.model === 'logit' ? ' · éxito: «' + lvName + '»' : '')], ['Variable Y', cy.l + ' (' + cy.k + ')'], ['Predictores', xs.concat(useFE ? ['país (efectos fijos)'] : []).join(', ') + (s.std ? ' · numéricos tipificados' : '')],
      ['Ponderación y diseño', design ? 'anweight · EE de linealización (psu, stratum)' : 'Sin ponderar · EE del modelo' + (s.model === 'pois' ? ' (cuasi-Poisson)' : '')], ['Categorías de referencia', refs.join(' · ')]];
    if (E) o.ficha.push(['Gráfico', (MG ? 'Márgenes predictivos' : 'Valores previstos') + ' según «' + F.label + '» · forma ' + formTxt + (modK ? ' · interacción con «' + M.label + '»' : '') + (MG ? (MG.tipo === 'prediccion_condicional' && MG.prof.length ? ' · predicción condicional del perfil ' + MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') + ' (todas las covariables fijadas; no es un margen poblacional)' : ' · predicción media sobre los casos completos del modelo (Graubard y Korn, 1999)' + (MG.prof.length ? ' con el perfil ' + MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') : '')) + ' · IC 95 % de diseño' : ' · ' + (nCtl ? 'resto de predictores en su media' : 'sin otros predictores en el modelo') + ' · IC 95 % (método delta)' + (MGfail ? ' · no se han calculado márgenes predictivos: ' + MGfail : ''))]);
    if (MG) o.ficha.push(['Márgenes predictivos', 'EE de diseño como survey::svypredmeans: método delta sobre la matriz de covarianzas de diseño de β más la variabilidad de diseño de la media de las predicciones; gl = PSU − estratos = ' + f(MG.df, 0) + '; IC del margen en escala ' + (s.model === 'logit' ? 'logit' : s.model === 'pois' ? 'logarítmica' : 'lineal') + ' y de las diferencias, simétrico; Holm sobre ' + MG.con.length + (MG.con.length === 1 ? ' comparación' : ' comparaciones') + ' con la referencia. Sensibilidad: la linealización conjunta, que añade la covarianza entre ambas fuentes, altera los EE como máximo un ' + f(MG.relDiff * 100, 1) + ' %.' + (F.num ? ' Percentiles 10, 50 y 90 del focal ponderados con anweight en la base de estimación (inversa de la CDF ponderada); los IC los tratan como fijos.' : '') + (MG.warn.length ? ' Cautela: ' + MG.warn.join('; ') + ' (diagnóstico por recuentos y rangos por grupo).' : '')]);
    if (testTxt) o.ficha.push(['Contrastes de forma', testTxt]);
    if (ixNote) o.ficha.push(['Coeficientes con interacción', ixNote]);
    if (MG && MG.did && MG.did.length) o.ficha.push(['Diferencia entre grupos', 'Diferencia de diferencias de los márgenes (Δ del grupo − Δ de «' + MG.did[0].refGroup + '»), escala de la respuesta' + (s.model === 'logit' ? ' (puntos porcentuales)' : '') + '; IC 95 % individuales; ' + (MG.did.length > 1 ? 'p ajustado por Holm sobre ' + MG.did.length + ' comparaciones (familia propia; un contraste no estimable sigue contando)' : 'p sin ajuste') + (s.model === 'lm' ? '' : '; no equivale al contraste de interacción del modelo, en escala de ' + (s.model === 'logit' ? 'log-odds' : 'log-tasa'))]);
    o.ficha.push(['Contraste por variable', 'Wald conjunto ' + (isFinite(res.df) && s.model !== 'ord' ? 'F (gl del ' + (design ? 'diseño' : 'modelo') + ')' : 'χ²') + '; no depende de la referencia'], ['Valores perdidos', 'Casos completos: ' + f(nU, 0) + ' de ' + f(n0, 0) + ' (' + f(nU / n0 * 100, 1) + ' %)'], ['Ajuste', plain(o.stats.map(function (q) { return q[0] + ' ' + q[1]; }).join(' · '))]);
    o.key = [o.verdict, sizeTxt].concat(E && testTxt ? [testTxt.charAt(0).toUpperCase() + testTxt.slice(1)] : [], E && effSent.length ? [effSent.join('; ')] : [], E ? [] : sentences.slice(0, 2));
    o.editorial={nPred:xs.length,fe:!!useFE,design:design,model:s.model,focal:F.label||'',form:form,moderator:modK?M.label:'',moderatorNum:!!(modK&&M.num),predictors:xs.map(k=>colOf(k).l).concat(useFE?['País (efectos fijos)']:[]),controls:xs.filter(k=>k!==F.k&&k!==modK).map(k=>colOf(k).l).concat(useFE?['País (efectos fijos)']:[]),contrasts:editorialContrasts,margins:MG?{estado:'ok',df:MG.df,k:MG.con.length,unit:cy.unit||'',tipo:MG.tipo,perfil:MG.prof.map(q=>({label:q.label,val:q.val})),observadas:MG.resultado.perfil.distribucionObservada,avisos:MG.avisos.map(a=>({tipo:a.tipo,texto:a.texto})),categoriaPositiva:s.model==='logit'?lvName:null,n:MG.n}:MGfail?{estado:'noCalculado',motivo:MGfail}:null,focalTest:joint.find(j=>j.k===F.k)?.w||null};
    // Objeto común de los márgenes para la exportación (JSON) y avisos para el estado de fiabilidad
    o.margenes = MG ? MG.resultado : MGfail ? { version: 1, metodo: 'margenes_predictivos', estado: 'noCalculado', motivo: MGfail } : null;
    o.margenesAvisos = MG ? MG.warn.slice() : MGfail ? ['no se han calculado márgenes predictivos (' + MGfail + ')'] : [];
    // Sin predictor focal: un resumen conciso por predictor (efecto, IC y p) para la tarjeta y los textos
    var allItems = [];
    if (!F.k) {
      var byK = {}; terms.forEach(function (t) { if (t.info && t.info.k) (byK[t.info.k] = byK[t.info.k] || []).push(t); });
      groups.forEach(function (g) {
        if (!byK[g.k]) return;
        var ts = byK[g.k], c0 = colOf(g.k), multi = ts.length > 1, jw = joint.filter(function (j) { return j.k === g.k; })[0],
          t = ts.slice().sort(function (a, b) { return Math.abs(b.b / b.se) - Math.abs(a.b / a.se); })[0], pv = multi && jw && !jw.w.error ? jw.w.p : t.p;
        allItems.push({ k: g.k, label: c0.l, name: c0.l + (c0.type === 'num' ? (s.std ? ' (+1 DE)' : ' (por unidad)') : (multi ? ' · mayor contraste: «' : ': «') + t.info.lv + '» frente a «' + g.ref + '»'),
          est: expo ? '×' + f(t.est, 2) : (t.b >= 0 ? '+' : '−') + f(Math.abs(t.b), 2), ci: (f(t.lo, 2) + ' a ' + f(t.hi, 2)).replace(/-/g, '−'), p: pTxt(pv) + (multi ? ' (conjunto)' : ''), sig: pv < .05, dir: t.b >= 0 ? 1 : -1, multi: multi, t: Math.abs(t.b / t.se) });
      });
      allItems.sort(function (a, b) { return b.t - a.t; });
      if (!s.std && allItems.some(function (it) { return colOf(it.k).type === 'num'; })) o.read += ' Los coeficientes de predictores numéricos están en unidades distintas: tipifique para compararlos.';
    }
    o.head={big:s.model==='lm'?f(res.r2adj*100,1)+' %':o.stats[0][1],small:s.model==='lm'?'R² ajustado · ajuste descriptivo del modelo':o.stats[0][0],body:gp<.05?(xs.length===1&&!useFE?'El modelo presenta evidencia global de asociación con el predictor.':'El modelo presenta evidencia global; eso no implica que todos los predictores sean relevantes.'):'Evidencia global insuficiente.',fine:(effSent.length?effSent.join('; ')+'. ':'')+(nCtl?'Asociaciones ajustadas, no causales':'Asociación simple, sin otros predictores en el modelo, no causal')+'; el ajuste no acredita capacidad predictiva fuera de la muestra.',chips:['Casos completos: '+f(nU/n0*100,1)+' %']};
    if (allItems.length) {
      var nSig = allItems.filter(function (it) { return it.sig; }).length;
      o.head.body = allItems.length === 1
        ? 'El predictor «' + allItems[0].label + '» ' + (nSig ? 'muestra' : 'no muestra') + ' una asociación estadísticamente clara con «' + cy.l + '»' + (useFE ? ' tras ajustar por país (efectos fijos)' : ' (sin otros predictores en el modelo)') + ' (p ' + (nSig ? '<' : '≥') + ' 0,05).'
        : nSig + ' de ' + allItems.length + ' predictores muestran una asociación estadísticamente clara con «' + cy.l + '» tras ajustar por los demás' + (useFE ? ' y por país (efectos fijos)' : '') + ' (p < 0,05, sin corregir por multiplicidad).';
      o.head.items = allItems.slice(0, 8); o.head.more = Math.max(0, allItems.length - 8);
      o.editorial.items = allItems.map(function (it) { return { label: it.label, name: it.name, est: it.est, ci: it.ci, p: it.p, sig: it.sig, dir: it.dir }; });
    }
    o.vars = [s.y].concat(xs);
    // código R
    var fx = [], fxLin = [], fxNoInt = [], pre = '', rnum = function (t) { return String(+t.toFixed(6)); };
    var termFor = function (k, mode) { // mode: 'lin' fuerza el término focal lineal
      var c = colOf(k);
      if (c.type === 'num') {
        if (F.k === k && F.num && form !== 'lin' && mode !== 'lin') { var xv = rn(k); return form === 'poly2' ? 'poly(' + xv + ', 2)' : form === 'poly3' ? 'poly(' + xv + ', 3)' : form === 'rcs' ? 'rcs(' + xv + ', c(' + F.knots.map(rnum).join(', ') + '))' : '(' + xv + ' + ' + F.knots.map(function (t) { return 'pmax(' + xv + ' - ' + rnum(t) + ', 0)'; }).join(' + ') + ')'; }
        var xi=xinfo.find(t=>t&&t.k===k&&Number.isFinite(t.m)&&Number.isFinite(t.sd)&&t.sd>0);return (s.std || k === modK)&&xi ? 'I((' + rn(k) + ' - ('+String(xi.m)+')) / '+String(xi.sd)+')' : modK && k === F.k && xi ? 'I(' + rn(k) + ' - (' + String(xi.m) + '))' : rn(k);
      }
      var fa3 = A.factorOf(c), rf = s.refs && s.refs[k], lvR = rf && fa3.levels.indexOf(rf) >= 0 ? [rf].concat(fa3.levels.filter(function (l) { return l !== rf; })) : fa3.levels; if (mode !== 'lin' && mode !== 'noint') pre += 'datos$' + rn(k) + ' <- factor(datos$' + rn(k) + ', levels = ' + rv(lvR) + ')   # referencia: «' + lvR[0] + '»\n'; return rn(k);
    };
    var jtF = {}, tmF = null, mtM = null;   // jtF[k]: términos de R del contraste conjunto de cada variable (con moderador, principal + interacción, como el panel)
    xs.forEach(function (k) {
      if (modK && k === M.k) { termFor(k); return; }
      var tm = termFor(k), tl = termFor(k, 'lin'), mt = modK && k === F.k ? termFor(M.k, 'noint') : null;
      fx.push(mt ? '(' + tm + ') * ' + mt : tm); fxLin.push(mt ? '(' + tl + ') * ' + mt : tl); fxNoInt.push(mt ? tm + ' + ' + mt : tm);
      jtF[k] = tm; if (mt) { tmF = tm; mtM = mt; }
    });
    if (modK) { var ixT = '(' + tmF + '):' + mtM; jtF[F.k] = '(' + tmF + ') + ' + ixT; jtF[M.k] = mtM + ' + ' + ixT; }
    var jtList = xs.filter(function (k) { return jtF[k]; }).map(function (k) { return jtF[k]; }).concat(useFE ? ['factor(cntry)'] : []);
    if (useFE) { fx.push('factor(cntry)'); fxLin.push('factor(cntry)'); fxNoInt.push('factor(cntry)'); }
    var yv = rn(s.y), fml;
    var code = A.head() + pre + (form === 'rcs' && F.k ? 'library(rms)   # rcs(): spline cúbico restringido (nudos explícitos, los mismos del panel)\n' : '') + (form === 'poly2' || form === 'poly3' ? '# poly() usa una base ortogonal: mismo ajuste que el panel, coeficientes distintos\n' : '');
    if (s.model === 'logit') { code += 'datos$y1 <- as.numeric(datos$' + yv + ' == ' + rs(lvName) + ')\n'; yv = 'y1'; }
    fml = yv + ' ~ ' + fx.join(' + ');
    if (s.model === 'ord') code += 'library(MASS)\ndatos$y_ord <- factor(datos$' + yv + ', ordered = TRUE)   # respuesta ordinal como columna (la necesita effects para el gráfico)\nmod <- polr(y_ord ~ ' + fx.join(' + ') + ', data = datos, Hess = TRUE, method = "logistic")\nsummary(mod)\nexp(cbind(OR = coef(mod), confint.default(mod)))   # razones de odds acumuladas (IC de Wald)';
    else if (design) code += 'library(survey)\noptions(survey.lonely.psu = "fail")\ndes <- svydesign(ids = ~psu, strata = ~interaction(cntry, stratum, drop=TRUE), weights = ~anweight, nest = TRUE, data = datos)\n' + ((form === 'poly2' || form === 'poly3') && F.k ? '# poly() no admite NA: se seleccionan los casos completos dentro del diseño (conserva estratos y PSU, como svyglm)\ndes <- des[complete.cases(des$variables[, ' + rv([yv].concat(xs, useFE ? ['cntry'] : [])) + ']), ]\n' : '') + 'mod <- svyglm(' + fml + ', design = des, family = ' + { lm: 'gaussian()', logit: 'quasibinomial()', pois: 'quasipoisson()' }[s.model] + ')\nsummary(mod)\nconfint(mod)' + (expo ? '\nexp(cbind(coef(mod), confint(mod)))' : '');
    else if (s.model === 'lm') code += 'mod <- lm(' + fml + ', data = datos)\nsummary(mod)\nconfint(mod)\nlibrary(car); vif(mod)   # colinealidad';
    else if (s.model === 'logit') code += 'mod <- glm(' + fml + ', data = datos, family = binomial)\nsummary(mod)\nexp(cbind(OR = coef(mod), confint.default(mod)))\nlibrary(pROC); auc(roc(datos$' + yv + '[complete.cases(datos[, c(' + rv([s.y].concat(xs)) + ')])], fitted(mod)))';
    else code += 'mod <- glm(' + fml + ', data = datos, family = quasipoisson)\nsummary(mod)   # φ = dispersión estimada\nexp(cbind(IRR = coef(mod), confint.default(mod)))';
    var terml = rv(modK ? jtList : fx), jtNote = modK ? '; con interacción, el de «' + F.label + '» y el de «' + M.label + '» incluyen el término de interacción (principal + interacción), como el panel' : '';
    if (s.model === 'ord') code += '\n\n# Contraste conjunto por variable (Wald)\nlibrary(car)\nAnova(mod, type = "II", test.statistic = "Wald")' + (modK ? '   # tipo II: con interacción, el efecto principal se contrasta sin el término de interacción (hipótesis distinta del bloque «principal + interacción» del panel)' : '');
    else if (design) code += '\n\n# Contraste conjunto por variable: F de Wald con los gl del diseño' + jtNote + '\nfor (t in ' + terml + ') print(regTermTest(mod, as.formula(paste("~", t))))';
    else if (modK) code += '\n\n# Contraste conjunto por variable (Wald' + (s.model === 'lm' ? ', F con los gl residuales' : ', χ²') + ')' + jtNote + '\nlibrary(survey)   # regTermTest() admite también lm y glm\nfor (t in ' + terml + ') print(regTermTest(mod, as.formula(paste("~", t))' + (s.model === 'logit' ? ', df = Inf' : '') + '))';
    else code += '\n\n# Contraste conjunto por variable (tipo II)\nlibrary(car)\nAnova(mod, type = "II", test.statistic = "' + (s.model === 'logit' ? 'Wald' : 'F') + '")';
    var callFor = function (name, rhs) {
      var fm = yv + ' ~ ' + rhs;
      if (s.model === 'ord') return name + ' <- polr(y_ord ~ ' + rhs + ', data = datos, Hess = TRUE, method = "logistic")';
      if (design) return name + ' <- svyglm(' + fm + ', design = des, family = ' + { lm: 'gaussian()', logit: 'quasibinomial()', pois: 'quasipoisson()' }[s.model] + ')';
      if (s.model === 'lm') return name + ' <- lm(' + fm + ', data = datos)';
      return name + ' <- glm(' + fm + ', data = datos, family = ' + (s.model === 'logit' ? 'binomial' : 'quasipoisson') + ')';
    }, anTest = design ? ', method = "Wald"' : s.model === 'logit' ? ', test = "Chisq"' : s.model === 'pois' ? ', test = "F"' : '';
    if (F.k && ((form !== 'lin' && F.num) || modK)) {
      code += '\n\n# Contrastes de forma e interacción ' + (design ? '(F de Wald con los gl del diseño, como el panel; el método Rao-Scott por defecto puede fallar en la aproximación de punto de silla)' : '(razón de verosimilitudes; el panel usa Wald: resultados muy próximos)') + '\n';
      if (form !== 'lin' && F.num) code += callFor('mod_lin', fxLin.join(' + ')) + '\nanova(mod_lin, mod' + anTest + ')   # no linealidad\n';
      if (modK) code += callFor('mod_noint', fxNoInt.join(' + ')) + '\nanova(mod_noint, mod' + anTest + ')   # interacción\n# el bloque «principal + interacción» del panel es un Wald conjunto de todos los coeficientes de esa variable\n';
    }
    if (E && MG) {
      var famR = { lm: 'gaussian()', logit: 'quasibinomial()', pois: 'quasipoisson()' }[s.model], num17 = function (x) { return String(+x.toPrecision(17)); };
      var rVal = function (k, v) { var e = ENC[k]; return e && e.cat ? rs(e.levels[v]) : num17(v); };
      var fija = function (ov) { return 'fija(' + Object.keys(ov).map(function (k) { return rn(k === 'cntry' ? 'cntry' : k) + ' = ' + rVal(k, ov[k]); }).join(', ') + ')'; };
      var escR = [];
      grp.forEach(function (g, gi) { MG.fvals.forEach(function (fv, fi) { var ov = Object.assign({}, MG.over0); ov[F.k] = fv; if (modK) ov[modK] = g.v; var r0 = MG.rows.filter(function (r) { return r.g === gi && r.f === fi; })[0]; escR.push('  ' + rs(r0.label + (g.label ? ' | ' + g.label : '')) + ' = ' + fija(ov)); }); });
      var nS = escR.length, cR = MG.con.map(function (c) { var v = new Array(nS).fill(0); v[c.g * MG.fvals.length + c.f] = 1; v[c.g * MG.fvals.length + MG.fref] = -1; return '  ' + rs(c.label + ' − ' + c.refLabel + (c.gLabel ? ' | ' + c.gLabel : '')) + ' = c(' + v.join(', ') + ')'; });
      var icR = s.model === 'logit' ? 'l <- qlogis(mg$m); sl <- ee / (mg$m * (1 - mg$m))\nmargen <- data.frame(margen = mg$m, EE = ee, EE_conjunta = sqrt(diag(mg$Vfull)), inf = plogis(l - tq * sl), sup = plogis(l + tq * sl))   # IC en escala logit'
        : s.model === 'pois' ? 'margen <- data.frame(margen = mg$m, EE = ee, EE_conjunta = sqrt(diag(mg$Vfull)), inf = mg$m * exp(-tq * ee / mg$m), sup = mg$m * exp(tq * ee / mg$m))   # IC en escala logarítmica'
        : 'margen <- data.frame(margen = mg$m, EE = ee, EE_conjunta = sqrt(diag(mg$Vfull)), inf = mg$m - tq * ee, sup = mg$m + tq * ee)';
      code += '\n\n# ---- Márgenes predictivos con diseño (Graubard y Korn, 1999), como en el gráfico y la tabla del panel ----\n' +
        '# Predicción media ponderada con «' + F.label + '» fijado en cada valor' + (modK ? ' (y «' + M.label + '» en cada grupo)' : '') + ROy + '' + (MG.prof.length ? ', salvo el perfil ' + MG.prof.map(function (q) { return q.label + ' = ' + q.val; }).join(', ') : '') + '.\n' +
        '# EE como survey::svypredmeans: método delta sobre vcov(mod) + varianza de diseño de la media de las predicciones.\n' +
        '# Vfull: linealización conjunta, que añade la covarianza entre ambas fuentes (análisis de sensibilidad).\n' +
        'margenes <- function(mod, escenarios) {\n' +
        '  des <- mod$survey.design; w <- weights(des, "sampling"); W <- sum(w); d0 <- model.frame(des)\n' +
        '  tt <- delete.response(terms(mod$model)); b <- coef(mod); K <- length(escenarios)\n' +
        '  fits <- matrix(NA_real_, nrow(d0), K, dimnames = list(NULL, names(escenarios))); D <- matrix(NA_real_, length(b), K)\n' +
        '  for (k in seq_len(K)) {\n' +
        '    mm <- model.matrix(tt, model.frame(tt, escenarios[[k]](d0), xlev = mod$xlevels))\n' +
        '    eta <- drop(mm %*% b); fits[, k] <- mod$family$linkinv(eta)\n' +
        '    D[, k] <- colSums(w * mod$family$mu.eta(eta) * mm) / W\n' +
        '  }\n' +
        '  m <- colSums(w * fits) / W; Zb <- sweep(fits, 2, m) * w / W\n' +
        '  rv <- function(z) svyrecvar(z, des$cluster, des$strata, des$fpc, postStrata = des$postStrata)\n' +
        '  IFb <- (model.matrix(mod) * resid(mod, "working") * mod$weights) %*% summary.glm(mod)$cov.unscaled\n' +
        '  list(m = m, V = t(D) %*% vcov(mod) %*% D + rv(Zb), Vfull = rv(Zb + IFb %*% D), gl = degf(des))\n' +
        '}\n' +
        'fija <- function(...) { v <- list(...); function(d) { for (k in names(v)) if (is.factor(d[[k]])) d[[k]][] <- v[[k]] else d[[k]] <- v[[k]]; d } }\n' +
        'esc <- list(\n' + escR.join(',\n') + '\n)\n' +
        'mg <- margenes(mod, esc)\n' +
        'tq <- qt(0.975, mg$gl); ee <- sqrt(diag(mg$V))\n' + icR + '\nprint(margen)\n' +
        'C <- rbind(\n' + cR.join(',\n') + '\n)\n' +
        'dif <- drop(C %*% mg$m); ee_d <- sqrt(diag(C %*% mg$V %*% t(C))); p <- 2 * pt(-abs(dif / ee_d), mg$gl)\n' +
        'p[!(is.finite(ee_d) & ee_d > 0)] <- NA   # EE nulo o no finito: no estimable (como el panel); sigue contando en la familia de Holm\n' +
        'contrastes <- data.frame(dif, EE = ee_d, EE_conjunta = sqrt(diag(C %*% mg$Vfull %*% t(C))), inf = dif - tq * ee_d, sup = dif + tq * ee_d, p, p_holm = p.adjust(p, "holm", n = length(p)))\n' +
        'print(contrastes)' + (s.model === 'logit' ? '   # × 100 = puntos porcentuales' : '') +
        (MG.did.length ? '\n# Diferencia entre grupos del moderador (diferencia de diferencias), escala de la respuesta; familia propia con Holm\n' + (s.model === 'lm' ? '# en la regresión lineal con forma lineal es proporcional al coeficiente de interacción (mismo t); no sustituye al contraste conjunto\n' : '# no equivale al contraste de interacción del modelo (escala de ' + (s.model === 'logit' ? 'log-odds' : 'log-tasa') + ')\n') +
          'C2 <- rbind(\n' + MG.did.map(function (d) { var v = new Array(nS).fill(0), nf = MG.fvals.length; v[d.g * nf + d.f] += 1; v[d.g * nf + MG.fref] -= 1; v[d.f] -= 1; v[MG.fref] += 1; return '  ' + rs('(' + d.label + ' − ' + d.refLabel + ') | ' + d.gLabel + ' − ' + d.refGroup) + ' = c(' + v.join(', ') + ')'; }).join(',\n') + '\n)\n' +
          'dd <- drop(C2 %*% mg$m); ee_dd <- sqrt(diag(C2 %*% mg$V %*% t(C2))); p_dd <- 2 * pt(-abs(dd / ee_dd), mg$gl)\n' +
          'p_dd[!(is.finite(ee_dd) & ee_dd > 0)] <- NA   # no estimable, como el panel; n = familia planificada en p.adjust\n' +
          'dif_dif <- data.frame(dd, EE = ee_dd, inf = dd - tq * ee_dd, sup = dd + tq * ee_dd, p = p_dd, p_holm = p.adjust(p_dd, "holm", n = length(p_dd)))\nprint(dif_dif)' + (s.model === 'logit' ? '   # × 100 = puntos porcentuales' : '') : '');
      if (!F.num && !modK && !MG.prof.length) {
        var rest = xs.filter(function (k) { return k !== F.k; }).map(function (k) { return termFor(k, 'noint'); }).concat(useFE ? ['factor(cntry)'] : []);
        code += '\n# Comprobación independiente con survey::svypredmeans: modelo sin «' + F.label + '» (la función lo añade como factor) sobre la misma muestra\n' +
          'mod_sin <- svyglm(' + yv + ' ~ ' + (rest.length ? rest.join(' + ') : '1') + ', design = mod$survey.design, family = ' + famR + ')\n' +
          'pm <- svypredmeans(mod_sin, ~' + rn(F.k) + ')\nprint(pm)   # mismas cifras y EE que «margen» y «EE»\nsvycontrast(pm, ' + 'list(' + MG.con.map(function (c) { return rs(c.label + ' − ' + c.refLabel) + ' = c(' + rs(c.label) + ' = 1, ' + rs(c.refLabel) + ' = -1)'; }).join(', ') + '))';
      }
    } else if (E) code += '\n# Gráfico de efectos: valores previstos ' + RM + '\n' + (design ? 'library(ggeffects)   # con svyglm, los factores se fijan en su referencia\nplot(ggpredict(mod, terms = c("' + rn(F.k) + ' [all]"' + (modK ? ', "' + rn(M.k) + '"' : '') + ')))' : 'library(effects)\nplot(' + (modK ? 'Effect(c("' + rn(F.k) + '", "' + rn(M.k) + '"), mod)' : 'predictorEffect("' + rn(F.k) + '", mod)') + ')');
    code += '\n# R excluye por defecto los casos con NA en cualquiera de las variables del modelo (eliminación por lista)';
    return A.finish(o, code);
  };

  EXT.hint = {
    clu: 'Agrupa países (con medias ponderadas) o personas por su parecido en las variables elegidas: k-means, Ward o HDBSCAN, con la limpieza de NA explicada paso a paso.',
    reg: 'Modelos multivariantes: lineal, logística, Poisson y ordinal, con predictores numéricos y categóricos, efectos fijos de país y errores típicos de diseño muestral.'
  };
  // la cobertura de los NA que declara el panel «Ficha técnica»
  window.__essAnalisis = { calc: calc };
})();
