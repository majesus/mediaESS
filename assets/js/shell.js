/* mediaESS · armazón de una sola pantalla de trabajo: pestañas numeradas, restablecer, guía de interpretación y descargas de cabecera */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, EXT = A.EXT, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  var TABS = [
    { n: '01', l: 'Asistente', m: 'auto' }, { n: '02', l: 'Chi-cuadrado', m: 'manual', t: 'chi' }, { n: '03', l: 'Binomial', m: 'manual', t: 'bin' },
    { n: '04', l: 't de Student', m: 'manual', t: 't' }, { n: '05', l: 'ANOVA', m: 'manual', t: 'anova' }, { n: '06', l: 'Dos factores', m: 'manual', t: 'two' },
    { n: '07', l: 'Correlación', m: 'manual', t: 'cor' }, { n: '08', l: 'Países · diseño muestral', m: 'cty' }, { n: '09', l: 'Clusterización', m: 'clu' }, { n: '10', l: 'Regresión', m: 'reg' }, { n: '11', l: 'Inferencia avanzada', special: 'survey2' }, { n: '12', l: 'Valores culturales · Schwartz', special: 'schwartz' }
  ];
  var nav = $('mtabs'), special = null;
  nav.innerHTML = TABS.map(function (t, i) {
    if (t.t === 'two') return ''; // Conservar los identificadores de las otras secciones.
    var number = String(i < 5 ? i + 1 : i).padStart(2, '0');
    return '<button type="button" data-i="' + i + '"><em>' + number + '</em>' + esc(t.l) + '</button>';
  }).join('');
  function sync() {
    var cur = st.mode === 'auto' ? 0 : st.mode === 'manual' ? 1 + ['chi', 'bin', 't', 'anova', 'two', 'cor'].indexOf(st.tab) : st.mode === 'cty' ? 7 : st.mode === 'clu' ? 8 : 9;
    var cty = document.querySelector('#modeseg [data-m=cty]');
    if (special) cur = TABS.findIndex(function (t) { return t.special === special; });
    nav.querySelectorAll('button').forEach(function (b) { var i = Number(b.dataset.i); b.classList.toggle('on', i === cur || (cur === 5 && i === 4)); b.setAttribute('aria-pressed', String(b.classList.contains('on'))); b.disabled = i === 7 && !!(cty && cty.disabled); });
    document.querySelector('main.layout').hidden = !!special;
    document.querySelector('.toolbar').hidden = special === 'schwartz';
    $('variable-types').hidden = special === 'schwartz' || st.meta.id !== 'up';
    $('survey2').hidden = special !== 'survey2'; $('schwartz').hidden = special !== 'schwartz';
  }
  nav.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return; var t = TABS[+b.getAttribute('data-i')];
    if (t.special) { special = t.special; sync(); return; }
    special = null;
    if (window.__essCards) window.__essCards.reset();
    if (t.m !== 'manual') { if (st.mode !== t.m) document.querySelector('#modeseg [data-m=' + t.m + ']').click(); }
    else {
      if (st.mode !== 'manual') document.querySelector('#modeseg [data-m=manual]').click();
      if (st.tab !== t.t) { var tb = document.querySelector('#tabs [data-t=' + t.t + ']'); if (tb) tb.click(); }
    }
    sync(); if (window.__essCards) window.__essCards.enter();
  });
  EXT.after.push(sync); EXT.reset.push(sync); sync();

  $('reset').addEventListener('click', function () { if (window.__essCards) window.__essCards.reset(); A.setDefaults(); A.renderAll(); });
  $('svgx').addEventListener('click', function () { $('dlsvg').click(); });
  $('pngx').addEventListener('click', function () { $('dlpng').click(); });
  $('showMethod').addEventListener('click', function () {
    A.openModal('Laboratorio ESS · guía de lectura', 'Cómo interpretar los resultados',
      '<p class="eb-sum"><b>Tamaño del efecto y valor p.</b> El valor p mide la compatibilidad de los datos con la hipótesis nula; con muestras grandes, diferencias minúsculas resultan significativas. Lea siempre el tamaño del efecto (diferencia de medias, η², r, V de Cramér) junto con el intervalo de confianza.</p>' +
      '<p class="eb-sum"><b>Ponderación y diseño muestral.</b> En «Países · diseño muestral» las estimaciones usan el peso <code>anweight</code> y los errores típicos se calculan por linealización de Taylor con estratos y conglomerados (<code>stratum</code>, <code>psu</code>). Sin diseño, el análisis describe la muestra y no generaliza a la población.</p>' +
      '<p class="eb-sum"><b>Comparaciones múltiples.</b> Las matrices de pares aplican el ajuste de Holm sobre la familia completa de comparaciones (los intervalos simultáneos, cuando se muestran, usan Bonferroni); los tonos de rojo señalan los pares significativos tras el ajuste y su intensidad aumenta con la significación.</p>' +
      '<p class="eb-sum"><b>Asociación no es causalidad.</b> Son actitudes declaradas en 2023-24 por personas de 15 o más años residentes en hogares privados; las cifras no se extienden a otros grupos ni años.</p>' +
      '<p class="eb-sum"><b>Clusterización y regresión.</b> Los agrupamientos dependen de las variables y del algoritmo; compruebe la silueta y la estabilidad. En regresión, un coeficiente describe una asociación condicionada, no un efecto causal.</p>');
  });
})();
