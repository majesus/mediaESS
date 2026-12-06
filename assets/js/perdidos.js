/* Motivo de los valores perdidos (D5). Funciones puras, sin DOM.
 * data/ess11_europa_motivos.csv conserva, para cada celda vacía de ess11_europa.csv, el código del archivo oficial
 * ESS11 e04.2 reducido a una letra. Distingue a quien quedó fuera del universo de la pregunta (no aplicable) de
 * quien no respondió (no sabe, rechazo, sin respuesta). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Perdidos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ETQ = { n: 'no aplicable', s: 'no sabe', r: 'rechazo', x: 'sin respuesta', o: 'sin categoría armonizable', m: 'ítems insuficientes por varios motivos' };
  var NORESP = ['s', 'r', 'x'];
  /** Adjunta c.why (letra o null por fila) a las columnas de ds. rows: filas del CSV de motivos, cabecera incluida.
   *  Exige el mismo número de filas, las mismas parejas cntry–idno y que haya motivo exactamente donde falta el valor. */
  function adjuntar(rows, ds) {
    var head = rows[0].map(function (h) { return h.trim(); }), n = rows.length - 1;
    if (head[0] !== 'cntry' || head[1] !== 'idno') return { ok: false, error: 'cabecera inesperada' };
    if (n !== ds.n) return { ok: false, error: 'filas distintas (' + n + ' y ' + ds.n + ')' };
    var cc = ds.byK.cntry, id = ds.byK.idno;
    if (!cc || !id) return { ok: false, error: 'faltan cntry o idno en los datos' };
    for (var i = 0; i < n; i++) if (rows[i + 1][0] !== String(cc.v[i]) || Number(rows[i + 1][1]) !== Number(id.v[i])) return { ok: false, error: 'la fila ' + (i + 2) + ' no corresponde a la misma persona' };
    var why = {};
    for (var j = 2; j < head.length; j++) {
      var c = ds.byK[head[j]]; if (!c) continue;
      var w = new Array(n);
      for (i = 0; i < n; i++) {
        var l = (rows[i + 1][j] || '').trim() || null;
        if (l !== null && !ETQ[l]) return { ok: false, error: 'motivo desconocido «' + l + '» en ' + head[j] };
        if ((l === null) !== (c.v[i] !== null)) return { ok: false, error: head[j] + ': el motivo no coincide con el valor vacío en la fila ' + (i + 2) };
        w[i] = l;
      }
      why[head[j]] = w;
    }
    Object.keys(why).forEach(function (k) { ds.byK[k].why = why[k]; });
    return { ok: true, variables: Object.keys(why).length };
  }
  /** Recuento de vacíos por motivo en una columna (todas sus filas). Sin motivos registrados devuelve null. */
  function desglose(col) {
    if (!col || !col.why) return null;
    var d = { vacios: 0, n: 0, s: 0, r: 0, x: 0, o: 0, m: 0 };
    for (var i = 0; i < col.why.length; i++) { var l = col.why[i]; if (l) { d[l]++; d.vacios++; } }
    d.noRespuesta = d.s + d.r + d.x;
    return d;
  }
  function plural(k, v) { return k === 'n' ? 'no aplicable' : ETQ[k]; }
  /** «Ideología»: 7.489 sin dato · 5.426 no sabe, 2.031 rechazo, 32 sin respuesta. fmt formatea enteros. */
  function texto(nombre, d, fmt) {
    fmt = fmt || function (x) { return String(x); };
    if (!d || !d.vacios) return '«' + nombre + '»: sin valores perdidos';
    var parts = [];
    if (d.n) parts.push(fmt(d.n) + ' fuera del universo de la pregunta (no aplicable)');
    if (d.noRespuesta) parts.push(fmt(d.noRespuesta) + ' sin respuesta válida (' + NORESP.filter(function (k) { return d[k]; }).map(function (k) { return fmt(d[k]) + ' ' + plural(k); }).join(', ') + ')');
    ['o', 'm'].forEach(function (k) { if (d[k]) parts.push(fmt(d[k]) + ' ' + ETQ[k]); });
    return '«' + nombre + '»: ' + parts.join('; ');
  }
  /** Versión estructurada para las exportaciones JSON. */
  function json(k, nombre, d) {
    if (!d) return { variable: k, etiqueta: nombre, motivos: null };
    return { variable: k, etiqueta: nombre, vacios: d.vacios, noAplicable: d.n, noSabe: d.s, rechazo: d.r, sinRespuesta: d.x, sinCategoria: d.o, mixto: d.m };
  }
  return { ETQ: ETQ, adjuntar: adjuntar, desglose: desglose, texto: texto, json: json };
});
