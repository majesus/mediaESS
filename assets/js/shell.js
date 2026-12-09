/* mediaESS · armazón de una sola pantalla de trabajo: pestañas numeradas, restablecer, guía de interpretación y descargas de cabecera */
(function () {
  'use strict';
  var A = window.__ess, st = A.st, EXT = A.EXT, esc = A.esc, $ = function (id) { return document.getElementById(id); };
  var TABS = [
    { n: '01', l: 'Asistente', m: 'auto' }, { n: '02', l: 'Chi-cuadrado', m: 'manual', t: 'chi' }, { n: '03', l: 'Binomial', m: 'manual', t: 'bin' },
    { n: '04', l: 'Prueba t', m: 'manual', t: 't' }, { n: '05', l: 'ANOVA', m: 'manual', t: 'anova' }, { n: '06', l: 'Dos factores', m: 'manual', t: 'two' },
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
      '<p class="eb-sum"><b>Cómo leer un resultado.</b> Cada análisis responde a tres preguntas, en este orden: <b>¿cuánto?</b> (la cifra y su magnitud), <b>¿con qué seguridad?</b> (intervalo de confianza y valor p) y <b>¿importa?</b> (tamaño del efecto y contexto). Una diferencia puede ser estadísticamente detectable y, sin embargo, demasiado pequeña para ser noticia.</p>' +
      '<p class="eb-sum"><b>Ponderación y diseño muestral.</b> Con los datos del ESS, las pestañas 02 a 07, la regresión (09, salvo el modelo ordinal), Inferencia avanzada (10) y Schwartz (11) ponderan con <code>anweight</code> y calculan los errores típicos por linealización de Taylor con estratos y conglomerados (<code>stratum</code>, <code>psu</code>): es la inferencia que se publica y describe a la población de 15 o más años de los países seleccionados. El contraste clásico sin ponderar se conserva solo como referencia docente. La clusterización por personas no pondera: describe la muestra, no la población. Con archivos importados sin columnas de diseño, el análisis describe la muestra.</p>' +
      '<p class="eb-sum"><b>Comparaciones múltiples.</b> Cuando se comparan muchos pares (países, grupos de edad), alguno saldría «significativo» por azar. Por eso los valores p de las familias de pares se ajustan por Holm, y un par se declara <b>concluyente</b> si su p de Holm es inferior a 0,05; los intervalos simultáneos, cuando se muestran, usan Bonferroni, que es más conservador, y solo describen la magnitud. Los tonos de rojo de las matrices señalan los pares concluyentes tras el ajuste.</p>' +
      '<p class="eb-sum"><b>Asociación no es causalidad.</b> Son actitudes declaradas en 2023-24 por personas de 15 o más años residentes en hogares privados; las cifras no se extienden a otros grupos ni años. Una regresión «ajustada» compara personas parecidas en las variables incluidas, pero no elimina la influencia de las omitidas.</p>' +
      '<p class="eb-sum"><b>Clusterización y regresión.</b> Los agrupamientos dependen de las variables y del algoritmo; compruebe la silueta y la estabilidad, y no presente el tamaño de un grupo de personas como un porcentaje de la población. En regresión, un coeficiente describe una asociación condicionada, no un efecto causal.</p>' +
      '<h4 class="eb-h">Glosario para la redacción</h4><dl class="eb-gloss">' +
      [['Intervalo de confianza (IC 95 %)', 'Rango de valores compatibles con los datos. Es la forma correcta de expresar el «margen de error»: «entre el 31 % y el 35 %», no «el 33 % exacto».'],
       ['Valor p', 'Probabilidad de obtener una diferencia al menos tan grande si en la población no hubiera ninguna. No es la probabilidad de que la hipótesis sea cierta. Por debajo de 0,05 se habla de evidencia estadística.'],
       ['Estadísticamente significativo / concluyente', 'Los datos permiten afirmar que la diferencia no es cero. No significa «grande» ni «importante». En las familias de comparaciones, concluyente = p de Holm < 0,05.'],
       ['No concluyente', 'Los datos no permiten afirmar una diferencia, pero tampoco demuestran igualdad. No escriba «no hay diferencias»; escriba «los datos no permiten afirmar diferencias».'],
       ['Tamaño del efecto', 'Mide cuánto difieren los grupos con independencia del número de entrevistas (d de Cohen, η², r, V de Cramér). Las etiquetas «despreciable», «pequeño», «moderado» y «grande» siguen convenciones habituales (Cohen) y son orientativas, no normas.'],
       ['Puntos porcentuales (pp)', 'Diferencia entre dos porcentajes: del 20 % al 25 % hay 5 pp, que es un aumento relativo del 25 %. No los confunda.'],
       ['Ponderación (anweight)', 'Peso de cada entrevista para que la muestra represente la población de cada país y el tamaño relativo de los países.'],
       ['Diseño muestral', 'Las entrevistas se agrupan en áreas (conglomerados) y estratos; ignorarlo produce márgenes de error demasiado estrechos. Los grados de libertad (gl) de diseño resumen cuánta información independiente aporta la muestra.'],
       ['Base escasa', 'Menos de 30 entrevistas o de 2 conglomerados en un grupo: la cifra es inestable y no debe titularse.'],
       ['Holm y Bonferroni', 'Correcciones por comparaciones múltiples. Holm decide qué pares son concluyentes; Bonferroni construye los intervalos simultáneos.'],
       ['Sensibilidad conservadora', 'Repite el contraste con menos grados de libertad. Si la conclusión cambia, la consola lo advierte y el resultado no debe presentarse como firme.']]
        .map(function (g) { return '<dt>' + g[0] + '</dt><dd>' + g[1] + '</dd>'; }).join('') + '</dl>' +
      '<p class="eb-sum"><b>Antes de publicar.</b> Cite la fuente (ESS ERIC, ronda 11, DOI 10.21338/ess11-2023), indique los países y la base (n), use el intervalo en lugar de una cifra aislada, evite el lenguaje causal («provoca», «hace que») y compruebe la redacción de la pregunta original.</p>');
  });
})();
