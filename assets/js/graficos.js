/* Gráficos clave adicionales bajo el principal (uno debajo de otro) y gráficos de apoyo en un modal.
   Contrato: el resultado puede traer `o.charts2` (clave) y `o.extra` (apoyo), ambos listas de
   {title, note?, svg, h} con el sistema de coordenadas 600 × h de los gráficos de la consola. */
(function () {
  'use strict';
  var A = window.__ess, EXT = A.EXT, esc = A.esc, $ = function (id) { return document.getElementById(id); }, cur = null;
  function fig(c, modal) {
    return '<figure class="subchart' + (modal ? ' in-modal' : '') + '"><figcaption><b>' + esc(c.title) + '</b></figcaption><svg viewBox="0 0 ' + A.W + ' ' + Math.round(c.h) + '" role="img" aria-label="' + esc(c.title) + '">' + c.svg + '</svg>' + (c.note ? '<p class="hint">' + esc(c.note) + '</p>' : '') + '</figure>';
  }
  function render(o) {
    cur = o && o.extra && o.extra.length ? o.extra : null;
    $('chartsKey').innerHTML = o && o.charts2 && o.charts2.length ? o.charts2.map(function (c) { return fig(c); }).join('') : '';
    var m = $('chartsMore');
    if (cur) { m.hidden = false; m.innerHTML = '<button type="button" class="btn" id="chartsMoreBtn" aria-haspopup="dialog">Más gráficos · ' + cur.length + ' de apoyo ↗</button><span class="hint">' + esc(cur.map(function (c) { return c.title.toLowerCase(); }).join(' · ')) + '</span>'; }
    else { m.hidden = true; m.innerHTML = ''; }
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('#chartsMoreBtn') || !cur) return;
    A.openModal('Laboratorio ESS · gráficos de apoyo', 'Gráficos de apoyo y diagnósticos', '<div class="subcharts">' + cur.map(function (c) { return fig(c, true); }).join('') + '</div>', false, 'wide');
  });
  EXT.after.push(render); EXT.reset.push(function () { render(null); });
})();
