/* Contrato único de estado inferencial (D3). Funciones puras, sin DOM, usadas por la consola principal y por el módulo avanzado.
 * Una decisión inferencial tiene cuatro estados: 'sig' (p < α), 'ns' (p ≥ α), 'noEst' (no hay un p válido: no estimable ≠ no
 * significativo) y 'noTest' (descripción sin contraste deliberado: no es un error estadístico).
 * Un p solo permite decidir si es finito y está en [0, 1], y α si está en (0, 1); cualquier otro valor da 'noEst'.
 * La fiabilidad tiene tres estados: 'ok', 'warn' (interpretar con cautela) y 'no' (no estimable). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Resultado = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ALPHA = 0.05, MIN_N = 30, MIN_PSU = 2;
  // Tolerancia relativa para truncar a cero una varianza negativa por redondeo: |v| ≤ TOL_VAR · escala, donde la escala es la
  // suma de los valores absolutos de los términos que forman la varianza (cota del error de redondeo acumulado, con holgura).
  var TOL_VAR = 1e-9;
  function pValido(p) { return typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 1; }
  function alfaValido(a) { return typeof a === 'number' && Number.isFinite(a) && a > 0 && a < 1; }
  function decision(p, alpha) { var a = alpha === undefined || alpha === null ? ALPHA : alpha; return !alfaValido(a) || !pValido(p) ? 'noEst' : p < a ? 'sig' : 'ns'; }
  /** Elige el texto según la decisión; un p no estimable nunca cae en la rama «no significativo». */
  function elige(p, sig, ns, noEst, alpha) { var d = decision(p, alpha); return d === 'sig' ? sig : d === 'ns' ? ns : (noEst === undefined ? 'El contraste no es estimable: no puede concluirse ni que haya ni que no haya diferencias.' : noEst); }
  /** Recuento de una familia de contrastes con p ajustado: m planificados (incluidos los no estimables), estimables, significativos y no estimables. */
  function familia(adjP, metodo) {
    var m = adjP.length, est = adjP.filter(pValido), sig = est.filter(function (p) { return p < ALPHA; }).length;
    return { metodo: metodo || 'Holm', m: m, estimables: est.length, significativos: sig, noEstimables: m - est.length };
  }
  /** Error típico a partir de una varianza calculada. {se, estado}: 'ok' (v > 0); 'nula' (v = 0 o −TOL_VAR · escala ≤ v < 0:
   * indistinguible de 0 por redondeo, se trunca a 0 y no admite t ni IC); 'negativa' (materialmente negativa) y 'noEst' (no
   * finita): se = NaN. Sin escala, solo v = 0 exacto es 'nula'. */
  function seDesdeVarianza(v, escala) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return { se: NaN, estado: 'noEst' };
    var e = typeof escala === 'number' && Number.isFinite(escala) && escala > 0 ? escala : 0;
    if (v === 0 || (v < 0 && -v <= TOL_VAR * e)) return { se: 0, estado: 'nula' };
    return v > 0 ? { se: Math.sqrt(v), estado: 'ok' } : { se: NaN, estado: 'negativa' };
  }
  /** Estado inferencial de un contraste (P0-1). Entrada: { estimacion, inferior, superior (IC individual), nulo (0 por defecto),
   * p (sin ajustar), pAjustado, ajuste ('Holm' | 'ninguno'), m (contrastes planificados de la familia), alpha, descriptivo }.
   * Con ajuste de Holm y m > 1 la decisión usa exclusivamente pAjustado, aunque no sea estimable: nunca el p sin ajustar ni el IC.
   * Salida: { decision, motivo, criterio, ajuste, m, estimable, icEstimable, icExcluyeNulo }. Motivos: 'significativo',
   * 'significativoTrasAjuste', 'sinEvidencia', 'noConcluyenteTrasAjuste' (IC individual sin el nulo, p ajustado ≥ α),
   * 'ajusteNoEstimable' (cifras válidas, p ajustado no estimable), 'noEstimable', 'entradaInvalida', 'descriptivo'. */
  function contraste(c) {
    c = c || {};
    var a = c.alpha === undefined || c.alpha === null ? ALPHA : c.alpha, m = Number.isFinite(c.m) && c.m >= 1 ? Math.round(c.m) : 1,
      holm = c.ajuste === 'Holm' && m > 1, nulo = Number.isFinite(c.nulo) ? c.nulo : 0,
      est = typeof c.estimacion === 'number' && Number.isFinite(c.estimacion), lo = c.inferior, hi = c.superior,
      icE = est && Number.isFinite(lo) && Number.isFinite(hi) && lo <= hi && hi > lo,
      out = { decision: 'noEst', motivo: 'noEstimable', criterio: holm ? 'pAjustado' : 'p', ajuste: holm ? 'Holm' : 'ninguno', m: m, estimable: est, icEstimable: icE, icExcluyeNulo: icE ? !(lo <= nulo && hi >= nulo) : null };
    if (c.descriptivo) { out.decision = 'noTest'; out.motivo = 'descriptivo'; out.criterio = null; return out; }
    var given = function (v) { return v !== undefined && v !== null && !(typeof v === 'number' && Number.isNaN(v)); };
    var fuera = function (v) { return given(v) && !(typeof v === 'number' && (pValido(v) || !Number.isFinite(v))); };
    if (!alfaValido(a) || fuera(c.p) || fuera(c.pAjustado)) { out.motivo = 'entradaInvalida'; return out; }
    var pv = holm ? c.pAjustado : (given(c.pAjustado) && m === 1 && pValido(c.pAjustado) ? c.pAjustado : c.p);
    if (!pValido(pv)) { out.motivo = holm && est && pValido(c.p) ? 'ajusteNoEstimable' : 'noEstimable'; return out; }
    if (!est) { out.motivo = 'noEstimable'; return out; }
    if (pv < a) { out.decision = 'sig'; out.motivo = holm ? 'significativoTrasAjuste' : 'significativo'; }
    else { out.decision = 'ns'; out.motivo = holm && out.icExcluyeNulo ? 'noConcluyenteTrasAjuste' : 'sinEvidencia'; }
    return out;
  }
  /** Rótulo breve y uniforme de un estado de contraste (tarjeta, tabla, texto y exportación lo comparten). */
  function etiqueta(d) {
    return ({ significativo: 'Significativo', significativoTrasAjuste: 'Significativo tras el ajuste por comparaciones múltiples', sinEvidencia: 'No significativo; no demuestra igualdad',
      noConcluyenteTrasAjuste: 'No concluyente tras el ajuste por comparaciones múltiples', ajusteNoEstimable: 'No se puede evaluar la significación tras el ajuste por comparaciones múltiples',
      noEstimable: 'Contraste no estimable', entradaInvalida: 'Entrada inválida: el contraste no permite una decisión', descriptivo: 'Descripción sin contraste' })[d && d.motivo] || 'Contraste no estimable';
  }
  /** entrada: { thin: [etiquetas]|número, noInf: número, noInference: bool, p, noP, n, exploratory, ordinales: [etiquetas], universos: [etiquetas],
   *  avisos: [textos de cautela del motor, p. ej. extrapolación o soporte limitado de un perfil de márgenes] } */
  function fiabilidad(i) {
    var why = [], thin = Array.isArray(i.thin) ? i.thin : [], thinN = Array.isArray(i.thin) ? i.thin.length : (i.thin || 0);
    (i.ordinales || []).forEach(function (l) { why.push('«' + l + '» es una escala ordinal de pocas categorías tratada como aproximadamente métrica'); });
    (i.universos || []).forEach(function (l) { why.push('«' + l.nombre + '» solo describe a ' + String(l.universo).replace(/^solo\s+/i, '')); });
    if (thinN) why.push('base escasa (menos de ' + MIN_N + ' casos o ' + MIN_PSU + ' PSU)' + (thin.length ? ' en ' + thin.join(', ') : ' en ' + thinN + ' fila(s)'));
    if (i.noInf) why.push('sin inferencia en ' + i.noInf + ' fila(s) (error típico no estimable)');
    if (Number.isFinite(i.n) && i.n < MIN_N) why.push('solo ' + Math.round(i.n) + ' casos');
    if (i.exploratory) why.push('resultado exploratorio sin inferencia poblacional');
    (i.avisos || []).forEach(function (t) { if (t) why.push(String(t)); });
    if (i.noInference || (!i.noP && i.p !== undefined && !Number.isFinite(i.p))) return { state: 'no', label: 'No estimable', why: ['no hay condiciones suficientes para calcular la incertidumbre'] };
    return why.length ? { state: 'warn', label: 'Interpretar con cautela', why: why } : { state: 'ok', label: 'Estimable', why: [] };
  }
  // Contrato común mínimo, solo agregados. No reconstruye estadísticas ni infiere un estimando a partir de texto formateado.
  function resumen(i) {
    var n=function(v){return Number.isFinite(v)?v:null;}, pairs=i.pares||[], holm=pairs.some(function(p){return p.pHolm!==undefined;}), fam=holm?familia(pairs.map(function(p){return p.pHolm;})):null;
    var rows=(i.filas||[]).map(function(r){return {etiqueta:r.label===undefined?null:r.label,n:n(r.n),psu:n(r.psu),estimacion:n(r.m),ee:n(r.se),ic:{nivel:.95,tipo:'individual',inferior:n(r.lo),superior:n(r.hi)},noEstimable:!!r.noInference};});
    return {version:1,metodo:i.metodo||null,base:{nSeleccion:n(i.nSeleccion),nAnalitico:n(i.n),unidad:i.unidad||null},diseno:i.diseno||null,exploratorio:!!i.exploratorio,
      pruebaGlobal:{p:i.descriptivo||i.exploratorio?null:n(i.p),decision:i.descriptivo?'noTest':i.exploratorio?'noTest':decision(i.p)},fiabilidad:i.fiabilidad||null,estimandos:rows,
      contrastes:pairs.map(function(r){var d=contraste({estimacion:r.m,inferior:r.lo,superior:r.hi,p:r.p,pAjustado:r.pHolm,ajuste:holm?'Holm':'ninguno',m:pairs.length});return {a:r.a===undefined?null:r.a,b:r.b===undefined?null:r.b,estimacion:n(r.m),ee:n(r.se),gl:n(r.df),ic:{nivel:.95,tipo:holm?'simultaneo Bonferroni':'individual',inferior:n(r.lo),superior:n(r.hi)},p:n(r.p),pAjustado:n(r.pHolm),decision:d.decision,motivo:d.motivo};}),familia:fam};
  }
  return { ALPHA: ALPHA, MIN_N: MIN_N, MIN_PSU: MIN_PSU, TOL_VAR: TOL_VAR, pValido: pValido, alfaValido: alfaValido, decision: decision, elige: elige, familia: familia,
    seDesdeVarianza: seDesdeVarianza, contraste: contraste, etiqueta: etiqueta, fiabilidad: fiabilidad, resumen:resumen };
});
