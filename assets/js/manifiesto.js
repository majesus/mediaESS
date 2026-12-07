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
  /** Política única de validez del diseño (la consola la usa también en designIssue): que existan las cuatro columnas no
   * acredita un diseño utilizable. Exige peso numérico, positivo y finito en todas las filas; país, estrato y PSU en todas
   * las filas; ≥ 2 PSU por estrato (dentro de cada país) y al menos 1 grado de libertad de diseño. Devuelve '' si es válido. */
  function validarDiseno(ds) {
    if (!ds || !ds.byK) return 'sin datos';
    var faltan = DISENIO.filter(function (k) { return !ds.byK[k]; });
    if (faltan.length) return 'faltan las columnas ' + faltan.join(', ');
    var w = ds.byK.anweight;
    if (w.type !== 'num') return 'anweight no es numérico';
    var malos = 0; w.v.forEach(function (x) { if (!(typeof x === 'number' && Number.isFinite(x) && x > 0)) malos++; });
    if (malos) return 'hay ' + malos + (malos === 1 ? ' fila' : ' filas') + ' sin peso positivo y finito en anweight';
    var vacio = function (x) { return x === null || x === undefined || x === ''; };
    if (['cntry', 'psu', 'stratum'].some(function (k) { return ds.byK[k].v.some(vacio); })) return 'hay filas sin país, estrato o PSU';
    var P = {}; ds.byK.cntry.v.forEach(function (c, i) { var h = c + '\u0001' + ds.byK.stratum.v[i]; (P[h] = P[h] || {})[ds.byK.psu.v[i]] = 1; });
    var hs = Object.keys(P), lone = hs.filter(function (h) { return Object.keys(P[h]).length < 2; }).length;
    if (lone) return 'hay ' + lone + ' estratos con una única PSU';
    var gl = hs.reduce(function (a, h) { return a + Object.keys(P[h]).length - 1; }, 0);
    if (gl < 1) return 'sin grados de libertad de diseño';
    return '';
  }
  /** e: { ds, nombre, bytes, sha256, declaradas, valoresPerdidos, problemaDiseno, fecha }
   * El manifiesto valida el diseño por sí mismo: un problemaDiseno ausente no basta para declararlo completo. */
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
    var faltan = DISENIO.filter(function (k) { return !ds.byK[k]; }), problema = faltan.length ? '' : (validarDiseno(ds) || e.problemaDiseno || '');
    if (faltan.length) avisos.push('Sin diseño muestral completo: faltan ' + faltan.join(', ') + '. No se calcula inferencia con diseño.');
    else if (problema) avisos.push('Diseño muestral no válido: ' + problema + '. No se calcula inferencia con diseño.');
    return {
      formato: 'mediaESS-manifiesto-1',
      generado: e.fecha || null,
      archivo: { nombre: e.nombre, bytes: e.bytes === undefined ? null : e.bytes, sha256: e.sha256 || null, filas: ds.n, columnas: ds.cols.length, separador: ds.delim || null, decimalComa: !!ds.decComma },
      valoresPerdidos: e.valoresPerdidos || [],
      diseno: { columnas: DISENIO.reduce(function (a, k) { a[k] = !!ds.byK[k]; return a; }, {}), columnasPresentes: !faltan.length, valido: !faltan.length && !problema, completo: !faltan.length && !problema, problema: faltan.length ? ('faltan ' + faltan.join(', ')) : problema },
      variables: vars,
      avisos: avisos
    };
  }
  return { construir: construir, validarDiseno: validarDiseno, FORMATO: 'mediaESS-manifiesto-1' };
});
