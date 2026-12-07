/* Contrato único de estado inferencial (D3). Funciones puras, sin DOM, usadas por la consola principal y por el módulo avanzado.
 * Una decisión inferencial tiene tres estados: 'sig' (p < α), 'ns' (p ≥ α) y 'noEst' (p no finito: no estimable ≠ no significativo).
 * La fiabilidad tiene tres estados: 'ok', 'warn' (interpretar con cautela) y 'no' (no estimable). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Resultado = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ALPHA = 0.05, MIN_N = 30, MIN_PSU = 2;
  function decision(p, alpha) { return !Number.isFinite(p) ? 'noEst' : p < (alpha || ALPHA) ? 'sig' : 'ns'; }
  /** Elige el texto según la decisión; un p no estimable nunca cae en la rama «no significativo». */
  function elige(p, sig, ns, noEst, alpha) { var d = decision(p, alpha); return d === 'sig' ? sig : d === 'ns' ? ns : (noEst === undefined ? 'El contraste no es estimable: no puede concluirse ni que haya ni que no haya diferencias.' : noEst); }
  /** Recuento de una familia de contrastes con p ajustado: m planificados, estimables, significativos y no estimables. */
  function familia(adjP, metodo) {
    var m = adjP.length, est = adjP.filter(Number.isFinite), sig = est.filter(function (p) { return p < ALPHA; }).length;
    return { metodo: metodo || 'Holm', m: m, estimables: est.length, significativos: sig, noEstimables: m - est.length };
  }
  /** entrada: { thin: [etiquetas]|número, noInf: número, noInference: bool, p, noP, n, exploratory, ordinales: [etiquetas], universos: [etiquetas] } */
  function fiabilidad(i) {
    var why = [], thin = Array.isArray(i.thin) ? i.thin : [], thinN = Array.isArray(i.thin) ? i.thin.length : (i.thin || 0);
    (i.ordinales || []).forEach(function (l) { why.push('«' + l + '» es una escala ordinal de pocas categorías tratada como aproximadamente métrica'); });
    (i.universos || []).forEach(function (l) { why.push('«' + l.nombre + '» solo describe a ' + String(l.universo).replace(/^solo\s+/i, '')); });
    if (thinN) why.push('base escasa (menos de ' + MIN_N + ' casos o ' + MIN_PSU + ' PSU)' + (thin.length ? ' en ' + thin.join(', ') : ' en ' + thinN + ' fila(s)'));
    if (i.noInf) why.push('sin inferencia en ' + i.noInf + ' fila(s) (error típico no estimable)');
    if (Number.isFinite(i.n) && i.n < MIN_N) why.push('solo ' + Math.round(i.n) + ' casos');
    if (i.exploratory) why.push('resultado exploratorio sin inferencia poblacional');
    if (i.noInference || (!i.noP && i.p !== undefined && !Number.isFinite(i.p))) return { state: 'no', label: 'No estimable', why: ['no hay condiciones suficientes para calcular la incertidumbre'] };
    return why.length ? { state: 'warn', label: 'Interpretar con cautela', why: why } : { state: 'ok', label: 'Estimable', why: [] };
  }
  return { ALPHA: ALPHA, MIN_N: MIN_N, MIN_PSU: MIN_PSU, decision: decision, elige: elige, familia: familia, fiabilidad: fiabilidad };
});
