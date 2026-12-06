/* Manifiesto de una encuesta importada (D9): documento JSON que fija qué se cargó, cómo se interpretó cada columna y qué quedó excluido.
 * Función pura (sin DOM): la consola le entrega el conjunto ya construido y, opcionalmente, la huella SHA-256 del archivo. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Manifiesto = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DISENIO = ['cntry', 'anweight', 'psu', 'stratum'];
  function resumenNum(v) {
    var x = v.filter(function (a) { return typeof a === 'number' && Number.isFinite(a); });
    if (!x.length) return {};
    var mn = x[0], mx = x[0]; x.forEach(function (a) { if (a < mn) mn = a; if (a > mx) mx = a; });
    return { min: mn, max: mx };
  }
  /** e: { ds, nombre, bytes, sha256, declaradas, valoresPerdidos, problemaDiseno, fecha } */
  function construir(e) {
    var ds = e.ds, decl = e.declaradas || {}, avisos = [];
    var vars = ds.cols.map(function (c) {
      var validos = c.v.filter(function (x) { return x !== null; }).length;
      var excluida = c.measure === 'id' || c.measure === 'design' || c.measure === 'unknown';
      var o = { nombre: c.k, etiqueta: c.l, medida: c.measure, tipo: c.type, rol: c.role || null, candidataNumerica: !!c.numericCandidate,
        excluidaDelAnalisis: excluida, declaradaPorUsuario: decl[c.k] || null, validos: validos, perdidos: ds.n - validos, distintos: c.nuniq };
      if (c.type === 'num') { var r = resumenNum(c.v); if (r.min !== undefined) { o.min = r.min; o.max = r.max; } }
      if (c.universe) o.universo = c.universe;
      return o;
    });
    var sinDeclarar = vars.filter(function (v) { return v.medida === 'unknown'; }).map(function (v) { return v.nombre; });
    if (sinDeclarar.length) avisos.push('Columnas numéricas sin declarar (excluidas del análisis): ' + sinDeclarar.join(', ') + '.');
    var faltan = DISENIO.filter(function (k) { return !ds.byK[k]; });
    if (faltan.length) avisos.push('Sin diseño muestral completo: faltan ' + faltan.join(', ') + '. No se calcula inferencia con diseño.');
    else if (e.problemaDiseno) avisos.push('Diseño muestral no válido: ' + e.problemaDiseno + '.');
    return {
      formato: 'mediaESS-manifiesto-1',
      generado: e.fecha || null,
      archivo: { nombre: e.nombre, bytes: e.bytes === undefined ? null : e.bytes, sha256: e.sha256 || null, filas: ds.n, columnas: ds.cols.length, separador: ds.delim || null, decimalComa: !!ds.decComma },
      valoresPerdidos: e.valoresPerdidos || [],
      diseno: { columnas: DISENIO.reduce(function (a, k) { a[k] = !!ds.byK[k]; return a; }, {}), completo: !faltan.length, problema: faltan.length ? ('faltan ' + faltan.join(', ')) : (e.problemaDiseno || '') },
      variables: vars,
      avisos: avisos
    };
  }
  return { construir: construir, FORMATO: 'mediaESS-manifiesto-1' };
});
