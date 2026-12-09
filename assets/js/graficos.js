/* Gráficos clave adicionales bajo el principal (uno debajo de otro) y gráficos de apoyo en un modal.
   Contrato: el resultado puede traer `o.charts2` (clave) y `o.extra` (apoyo), ambos listas de
   {title, note?, svg, h} con el sistema de coordenadas 600 × h de los gráficos de la consola. */
(function () {
  'use strict';
  var A = window.__ess, EXT = A.EXT, esc = A.esc, $ = function (id) { return document.getElementById(id); }, cur = null, curO = null;

  // Descriptores por tipo de gráfico: qué es, qué muestra, cómo leerlo y qué cautelas exige.
  var KIND = {
    pairIntervals: ['Diferencias por pares con intervalos simultáneos', 'Cada fila es la diferencia A − B. Punto rojo: estimación; segmento: IC simultáneo de Bonferroni. Línea discontinua: cero.', 'Compare la magnitud y la dirección de las diferencias. Un par se declara concluyente si su p ajustado por Holm es inferior a 0,05 (columna de la tabla); el segmento indica el rango de diferencias compatibles con los datos para toda la familia a la vez.', 'Holm ajusta los valores p y Bonferroni los intervalos; como Bonferroni es más conservador, un par puede ser concluyente por Holm aunque su segmento roce el cero. La decisión es la de Holm. No demostrar diferencia no demuestra equivalencia. Consulte la sensibilidad y la fiabilidad.'],
    means: ['Gráfico de medias con intervalos de confianza (IC 95 %)', 'Cada fila es un grupo: el punto es su media (ponderada con anweight cuando hay diseño) y el segmento, su IC 95 %. La línea discontinua marca la media global; en rojo, el grupo de media más alta y, en pizarra, el de media más baja.', 'Compare la posición de los puntos y la longitud de los segmentos: intervalos que no se solapan sugieren diferencia, y un segmento corto indica una media más precisa (grupo más numeroso o menos disperso).', 'Los IC individuales no equivalen a un contraste entre grupos: la decisión se apoya en el ANOVA y en las comparaciones por pares con corrección de Holm. Que dos IC se solapen no implica ausencia de diferencia. El eje se ajusta al rango de las medias y no parte de cero: no interprete las distancias como proporciones.'],
    stack: ['Barras apiladas al 100 %', 'Cada barra reparte el 100 % de una fila (grupo) entre las categorías de la otra variable; el ancho de cada segmento es su porcentaje dentro de la fila, y la barra «Total» es la distribución global. Con el diseño muestral del ESS los porcentajes están ponderados con anweight y n es el recuento sin ponderar; sin diseño, las marcas ▲ y ▼ señalan celdas con residuo tipificado superior a |1,96|: más o menos casos de los esperados si no hubiera asociación.', 'Compare cada segmento con el de la barra «Total»: diferencias sistemáticas indican asociación, y las marcas señalan qué celdas la sostienen.', 'No muestra incertidumbre muestral: la asociación se valora con χ² (o Rao–Scott con diseño) y su intensidad, con la V de Cramér. Con muchas celdas, alguna marca puede aparecer por azar.'],
    binom: ['Distribución binomial bajo la hipótesis nula', 'Cada barra es la probabilidad de obtener ese número de éxitos si la proporción verdadera fuera p₀. En rojo, los resultados al menos tan extremos como el observado (línea negra); su probabilidad conjunta es el valor p.', 'Cuanto más lejos del centro de la distribución cae el valor observado, menor es el valor p.', 'El valor p mide la compatibilidad de los datos con p₀, no la probabilidad de que la hipótesis sea cierta; el IC de Clopper–Pearson informa de la precisión de la proporción.'],
    propRef: ['Proporción con intervalo de confianza frente a una referencia', 'El punto es el porcentaje estimado en la población (ponderado con anweight) y el segmento, su IC 95 % con el diseño muestral del ESS (escala logit). La línea discontinua marca la referencia p₀ con la que se compara.', 'Si el segmento queda entero a un lado de la línea, los datos son incompatibles con la referencia; si la cruza, no permiten distinguir la proporción de p₀. La distancia entre el punto y la línea es la diferencia en puntos porcentuales.', 'El valor p es el de la t de Wald en la misma escala logit que el intervalo, con gl de diseño: p < 0,05 si y solo si el segmento no toca la línea. Un IC que incluye p₀ no demuestra que la proporción sea igual a p₀.'],
    scatter: ['Diagrama de dispersión con recta de regresión', 'Cada punto es un caso (se dibujan como máximo unos 900, con transparencia); X va en el eje horizontal e Y en el vertical. La línea discontinua es la recta de mínimos cuadrados.', 'La pendiente indica el cambio medio de Y por unidad de X, y la dispersión alrededor de la recta, la intensidad de la relación (r).', 'Una correlación lineal no capta relaciones curvas ni implica causalidad; los valores atípicos influyen mucho y, con variables de pocos valores, los puntos se solapan.'],
    lines: ['Gráfico de líneas por grupo con IC 95 % (perfil de interacción)', 'Cada línea une las medias de Y a lo largo de las categorías de X para un nivel del otro factor o de la tercera variable; las barras son IC 95 % (de diseño cuando procede). Si aparece, la línea discontinua es el total sin controlar.', 'Líneas paralelas indican efectos aditivos; líneas que se cruzan o divergen sugieren interacción, es decir, que el efecto de X depende del otro factor.', 'El aspecto de las líneas no sustituye al contraste de interacción. Los IC por celda no están corregidos por multiplicidad y las celdas con pocos casos tienen IC muy amplios.'],
    slopes: ['Rectas de regresión por grupo (covariable)', 'Cada color es un grupo; los puntos son una muestra de casos y la recta, el ajuste de Y sobre la covariable. Con interacción, cada grupo tiene su propia pendiente; sin ella, las rectas son paralelas (ANCOVA).', 'Rectas paralelas: la diferencia entre grupos es la misma para cualquier valor de la covariable. Pendientes distintas: el efecto del grupo depende de la covariable.', 'Las pendientes distintas solo se confirman con el contraste de interacción; fuera del rango observado de la covariable, la extrapolación no es fiable.'],
    countries: ['Gráfico de puntos ordenado con IC 95 % por país', 'Cada fila es un país: el punto es la estimación ponderada (media, proporción o brecha) y el segmento, su IC 95 % de diseño. La línea dorada es el conjunto de referencia; en rojo, el país de referencia; el punto relleno indica que difiere de él tras Holm.', 'Compare cada segmento con la línea dorada y con el país de referencia; la longitud del segmento refleja la precisión de cada estimación.', 'Cada país es una muestra independiente con su propio diseño. Una diferencia significativa respecto de la referencia no equivale a diferencias entre otros pares de países, que exigen su propio contraste. La estimación conjunta no es una media de países con igual peso.'],
    national: ['Diagrama de caja con la estimación y su IC 95 %', 'Arriba, la distribución ponderada de las respuestas: caja entre cuartiles (Q1–Q3) con la mediana, bigotes hasta 1,5 veces el rango intercuartílico y puntos para los valores extremos. Abajo, la media estimada y su IC 95 % de diseño.', 'La caja describe cómo varían las respuestas entre personas; el IC describe la precisión de la media poblacional. Son cosas distintas, y el IC es mucho más estrecho.', 'En escalas con pocos valores la distribución es discreta, y una media no informa de su forma.'],
    cluster: ['Proyección bidimensional de la agrupación', 'Cada punto es un caso (o un país) proyectado en las dos primeras componentes principales; el color indica su grupo, los círculos numerados son los centros y las flechas, cuando aparecen, la carga de cada variable. El gris señala casos sin grupo (ruido).', 'Grupos separados y compactos en la proyección sugieren una estructura clara; las flechas indican qué variables definen cada eje.', 'La proyección pierde información de las demás dimensiones: dos grupos que se solapan aquí pueden separarse en el espacio completo y viceversa. La agrupación es exploratoria y no demuestra que esos grupos existan en la población.'],
    forest: ['Diagrama de bosque (forest plot) de coeficientes', 'Cada fila es un término del modelo: el punto es su estimación (β, u OR/IRR en escala logarítmica) y el segmento, su IC 95 %. La línea vertical marca «sin asociación» (0, o 1 en las razones). En rojo, coeficiente positivo con p < 0,05; en pizarra, negativo con p < 0,05; en gris, sin evidencia clara (p sin ajustar por multiplicidad).', 'Un IC que cruza la línea de «sin asociación» no permite descartar una asociación nula; la distancia a la línea y la anchura del segmento indican magnitud y precisión. Con predictores tipificados, los coeficientes numéricos son comparables entre sí.', 'Los coeficientes de las categóricas se miden frente a su categoría de referencia. Los IC no están corregidos por multiplicidad, y las asociaciones están condicionadas al resto de predictores: no son causales.'],
    margins: ['Gráfico de márgenes predictivos (predicción media con IC 95 % de diseño)', 'Para cada valor del predictor focal, la curva o el punto es la predicción media del modelo sobre toda la muestra, con ese valor fijado para todas las personas y el resto de covariables en sus valores observados (o en el perfil elegido); la banda o el segmento es el IC 95 % con errores de diseño muestral. Los puntos grises son casos observados y los círculos, medias observadas por tramos; con interacción hay una curva por grupo del moderador.', 'La distancia vertical entre dos valores del eje horizontal es la diferencia ajustada por composición (en una logística, en puntos porcentuales). Antes de afirmarla, compruebe su IC y su p de Holm en la tabla «Márgenes predictivos».', 'Describe asociaciones ajustadas, no efectos causales: fijar un valor es una estandarización estadística, no una intervención. Fuera del rango observado, la curva es una extrapolación del modelo. En una logística, el margen no equivale a la probabilidad de la «persona media».'],
    effect: ['Gráfico de efectos (valores previstos con banda de IC 95 %)', 'La curva es el valor previsto de Y según el predictor focal, con el resto de predictores en su media; la banda es el IC 95 % por el método delta. Los puntos grises son casos observados y los círculos, medias observadas por tramos; con interacción hay una curva por grupo del moderador.', 'La forma de la curva muestra si la relación es lineal o curva, y una banda estrecha indica precisión. Con moderador, curvas distintas indican interacción.', 'Es una predicción condicionada a que el resto de predictores esté en su media; la banda no es un intervalo de predicción individual y, fuera del rango observado, no es fiable.']
  };
  // Con un solo predictor (sin efectos fijos) no hay «resto» de predictores ni de covariables: se ajusta la redacción genérica.
  function soloPred(t) {
    var e = curO && curO.editorial;
    if (!(e && e.nPred === 1 && !e.fe)) return t;
    return String(t).replace('las asociaciones están condicionadas al resto de predictores: no son causales', 'la asociación es simple (sin otros predictores en el modelo) y no es causal')
      .replace('y el resto de covariables en sus valores observados (o en el perfil elegido)', 'sin otras covariables en el modelo')
      .replace('con el resto de predictores en su media', 'sin otros predictores en el modelo')
      .replace('condicionada a que el resto de predictores esté en su media', 'condicionada a la ausencia de otros predictores en el modelo');
  }
  function info(kind) {
    var k = KIND[kind]; if (!k) return '';
    return '<div class="zoom-info"><p class="zoom-type"><span>Tipo de gráfico</span><b>' + esc(k[0]) + '</b></p>' +
      [['Qué muestra', k[1]], ['Cómo leerlo', k[2]], ['Cautelas', k[3]]].map(function (r) { return '<section><h4>' + r[0] + '</h4><p>' + esc(soloPred(r[1])) + '</p></section>'; }).join('') + '</div>';
  }
  function zoom(kind, svgHTML, vb, caption) {
    var k = KIND[kind];
    A.openModal('Laboratorio ESS · lectura del gráfico', 'Gráfico ampliado', '<figure class="zoom-fig"><svg viewBox="' + vb + '" role="img" aria-label="' + esc(k ? k[0] : 'Gráfico') + '">' + svgHTML + '</svg>' + (caption ? '<figcaption>' + esc(caption) + '</figcaption>' : '') + '</figure>' + info(kind), false, 'wide');
  }
  function fig(c, modal) {
    return '<figure class="subchart' + (modal ? ' in-modal' : '') + '"' + (c.kind ? ' data-kind="' + c.kind + '"' : '') + '><figcaption><b>' + esc(c.title) + '</b></figcaption><svg viewBox="0 0 ' + A.W + ' ' + Math.round(c.h) + '" role="img" aria-label="' + esc(c.title) + '">' + c.svg + '</svg>' + (c.note ? '<p class="hint">' + esc(c.note) + '</p>' : '') + '</figure>';
  }
  function render(o) {
    cur = o && o.extra && o.extra.length ? o.extra : null; curO = o || null;
    $('chartsKey').innerHTML = o && o.charts2 && o.charts2.length ? o.charts2.map(function (c) { return fig(c); }).join('') : '';
    (o && o.charts2 || []).forEach(function (c, i) {
      if (!c.exportable || o.exploratory || !window.__essFigura) return;
      var el = $('chartsKey').children[i], base = window.__essFigura.current();
      if (!base || !el) return;
      var box = document.createElement('div');
      box.className = 'row';
      box.innerHTML = '<button type="button" class="link">SVG ↓</button><button type="button" class="link">PNG ↓</button><span class="hint" aria-live="polite"></span>';
      el.append(box);
      var figData = Object.assign({}, base, {
        title: c.exportTitle || base.title,
        kicker: c.title,
        plotNote: null,
        viewBox: '0 0 ' + A.W + ' ' + Math.round(c.h),
        o: Object.assign({}, base.o, { svg: c.svg, reliab: c.exportReliability || base.o.reliab }),
        results: [c.note].concat(o.sensitivity && o.sensitivity.blocked ? [o.sensitivity.notice] : [])
      });
      if (Number.isFinite(c.exportN)) figData.chips = base.chips.map(function (chip) {
        if (chip[0] === 'Muestra') return ['Muestra', 'n = ' + A.f(c.exportN, 0)];
        return chip[0] === 'Contrastes' ? ['Estimación', chip[1]] : chip;
      });
      ['svg', 'png'].forEach(function (format, j) {
        box.children[j].addEventListener('click', function () {
          window.__essFigura.exportFigure(figData, format, c.exportName || 'mediaESS_anova_pares', function (t) {
            box.lastElementChild.textContent = t;
          });
        });
      });
    });
    var zh = $('zoomHint'); if (zh) zh.hidden = !(o && o.svg && KIND[o.chartKind]);
    [].forEach.call(document.querySelectorAll('#svg, #chartsKey .subchart svg'), function (e) {
      var fg = e.closest('.subchart'), ok = e.id === 'svg' ? !!(o && KIND[o.chartKind]) : !!(fg && KIND[fg.getAttribute('data-kind')]);
      e.classList.toggle('zoomable', ok);
      if (ok) { e.setAttribute('tabindex', '0'); e.setAttribute('title', 'Pulse para ampliar y ver qué tipo de gráfico es'); } else { e.removeAttribute('tabindex'); e.removeAttribute('title'); }
    });
    var m = $('chartsMore');
    if (cur) { m.hidden = false; m.innerHTML = '<button type="button" class="btn" id="chartsMoreBtn" aria-haspopup="dialog">Más gráficos · ' + cur.length + ' de apoyo ↗</button><span class="hint">' + esc(cur.map(function (c) { return c.title.toLowerCase(); }).join(' · ')) + '</span>'; }
    else { m.hidden = true; m.innerHTML = ''; }
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#chartsMoreBtn') || !cur) return;
    A.openModal('Laboratorio ESS · gráficos de apoyo', 'Gráficos de apoyo y diagnósticos', '<div class="subcharts">' + cur.map(function (c) { return fig(c, true); }).join('') + '</div>', false, 'wide');
  });
  function openZoom(e) {
    var t = e.target.closest ? e.target.closest('svg.zoomable') : null; if (!t) return false;
    if (t.id === 'svg') { if (curO && KIND[curO.chartKind]) zoom(curO.chartKind, t.innerHTML, t.getAttribute('viewBox'), (curO.cap || '') + (curO.n ? ' · n = ' + A.f(curO.n, 0) : '')); }
    else { var fg = t.closest('.subchart'); zoom(fg.getAttribute('data-kind'), t.innerHTML, t.getAttribute('viewBox'), fg.querySelector('figcaption').textContent); }
    return true;
  }
  document.addEventListener('click', function (e) { openZoom(e); });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('zoomable')) { e.preventDefault(); openZoom(e); } });
  EXT.after.push(render); EXT.reset.push(function () { render(null); });
})();
