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
    var rows=(i.filas||[]).map(function(r){return {etiqueta:r.label===undefined?(r.country===undefined?null:r.country+' · '+r.round):r.label,medida:r.measure||null,n:n(r.n),psu:n(r.psu),estratos:n(r.strata),gl:n(r.df),glSoporte:n(r.supportDf),estimacion:n(r.m),ee:n(r.se),ic:{nivel:.95,tipo:'individual',inferior:n(r.lo),superior:n(r.hi)},estadoIncertidumbre:r.noInference?'noEst':Number.isFinite(r.lo)&&Number.isFinite(r.hi)?'ok':'noDisponible',noEstimable:!!r.noInference};});
    return {version:1,metodo:i.metodo||null,base:{nSeleccion:n(i.nSeleccion),nAnalitico:n(i.n),unidad:i.unidad||null},diseno:i.diseno||null,exploratorio:!!i.exploratorio,
      pruebaGlobal:{p:i.descriptivo||i.exploratorio?null:n(i.p),decision:i.descriptivo?'noTest':i.exploratorio?'noTest':decision(i.p)},fiabilidad:i.fiabilidad||null,estimandos:rows,
      contrastes:pairs.map(function(r){var d=contraste({estimacion:r.m,inferior:r.lo,superior:r.hi,p:r.p,pAjustado:r.pHolm,ajuste:holm?'Holm':'ninguno',m:pairs.length});return {a:r.a===undefined?null:r.a,b:r.b===undefined?null:r.b,estimacion:n(r.m),ee:n(r.se),gl:n(r.df),ic:{nivel:.95,tipo:holm?'simultaneo Bonferroni':'individual',inferior:n(r.lo),superior:n(r.hi)},p:n(r.p),pAjustado:n(r.pHolm),decision:d.decision,motivo:d.motivo};}),familia:fam};
  }
  // Sensibilidad editorial: se exige concordancia de la referencia y la alternativa
  // conservadora para afirmar diferencia o equivalencia. Nunca se cambia el EE.
  function sensibilidadPublicacion(r, method) {
    var lines=[], changes=0, unavailable=0;
    function add(label,e,multiple,compare){if(!e||!e.sensitivity)return;var s=e.sensitivity, p=multiple?e.pHolm:e.p, q=multiple?s.pHolm:s.p, a=decision(p),b=decision(q),fragile=compare&&a==='sig'&&b!=='sig';if(s.noInference)unavailable++;else if(fragile)changes++;lines.push({label:label,referenceDf:e.df??null,df:s.df??null,estimate:e.m??null,se:s.se??null,lower:s.lo??null,upper:s.hi??null,referenceP:compare&&pValido(p)?p:null,p:compare&&pValido(q)?q:null,referenceDecision:compare?a:'noTest',decision:compare?b:'noTest',status:s.noInference?'noEstimable':fragile?'fragil':compare&&a==='sig'&&b==='sig'?'robusto':compare?'noConcluyente':'descriptivo',multiple:!!multiple,noInference:!!s.noInference});}
    (r.rows||[]).forEach(function(e){add(e.label||(e.country?e.country+(e.round!==undefined?' · ronda '+e.round:''):'Dominio'),e,false,Number.isFinite(e.nA));if(e.conservativeBest!==undefined&&(e.conservativeBest!==e.best||e.conservativeWorst!==e.worst)){changes++;if(e.sensitivity){var v=lines[lines.length-1];v.status='fragil';v.rankReference=[e.best,e.worst];v.rankConservative=[e.conservativeBest,e.conservativeWorst];}}});
    (r.pairs||[]).forEach(function(e){add(e.band||(e.country?e.country+' · '+e.from+' → '+e.to:[e.a,e.b].join(' − ')),e,e.pHolm!==undefined,true);});
    ['raw','equal','estimate','population'].forEach(function(k){add(k,r[k],false,k==='raw'||k==='estimate'&&(!r.conservativeEquivalence||r.proportion!==undefined)||k==='equal'&&!!r.raw);});
    if(r.sensitivity)add('Estimación / contraste',r,false,true);
    if(r.conservativeTest){var t=r.conservativeTest,ref=r.test?r.test.p:r.p,a=decision(ref),b=decision(t.p),fragile=a==='sig'&&b!=='sig';if(t.noInference)unavailable++;else if(fragile)changes++;lines.push({label:'Contraste conjunto',df:t.df??null,referenceP:pValido(ref)?ref:null,p:pValido(t.p)?t.p:null,referenceDecision:a,decision:b,status:t.noInference?'noEstimable':fragile?'fragil':a==='sig'&&b==='sig'?'robusto':'noConcluyente',noInference:!!t.noInference});}
    var eqChanged=!!r.conservativeEquivalence&&r.conservativeEquivalence.verdict!==r.verdict;if(eqChanged)changes++;
    var affected=unavailable>0||changes>0, globalStable=(r.kind==='groups'||method==='countryComparison')&&r.test&&!r.test.noInference&&r.conservativeTest&&!r.conservativeTest.noInference&&pValido(r.test.p)&&pValido(r.conservativeTest.p)&&decision(r.test.p)===decision(r.conservativeTest.p),multi=['distribution','trend','gap','countries','equivGap','countryComparison'].includes(method),partial=affected&&(globalStable||multi&&lines.some(v=>!v.noInference)),blocked=affected&&!partial;
    return {method:'gl mínimos de dominios contribuyentes; varianza Taylor sin cambios',policy:method||r.kind||'single',globalStable:!!globalStable,rows:lines,blocked:blocked,partial:!!partial,changes:changes,unavailable:unavailable,equivalence:r.conservativeEquivalence||null,equivalenceChanged:eqChanged,notice:blocked?'La sensibilidad conservadora no respalda la conclusión principal de referencia. No publicar una afirmación concluyente sin comprobar los estados por contraste.':partial?(globalStable?'El contraste global conserva su decisión. ':'La robustez difiere entre estimandos. ')+'Solo las conclusiones respaldadas por ambas especificaciones son robustas; consulte los estados por estimando.':'Sin discrepancia detectada en los contrastes evaluados; no garantiza cobertura nominal.'};
  }
  // Adaptadores explícitos: los valores se toman del motor, no de textos formateados.
  function filasAvanzadas(method,r){
    var row=function(label,e){return Object.assign({},e,{label:label});}, rows=(r.rows||[]).filter(function(e){return Number.isFinite(e.m);});
    if(method==='distribution')return r.rows.flatMap(function(e){return e.parts.map(function(v){return row(e.label+' · '+v.band,Object.assign({n:e.n,psu:e.psu},v));});});
    if(method==='decomposition')return r.components.map(function(e){return row(e.component,e);});
    if(method==='cross')return r.cells.map(function(e){return {label:e.x+' × '+e.y,m:e.prop,n:e.n,measure:'proporción conjunta'};});
    if(method==='countries')return rows.concat([row('Media poblacional',r.population),row('Media con peso igual por país',r.equal)]);
    if(method==='gap')return rows.concat([row('Brecha bruta',r.raw),row('Brecha estandarizada',r.equal)]);
    if(method==='adjusted')return [row('A ajustada',r.A),row('B ajustada',r.B),row('Brecha ajustada',r.gap)];
    if(method==='claim'||method==='equivGap')return rows.concat([row('Estimación del contraste',r.estimate)]);
    if(method==='corr'||method==='ordinal')return [row(method==='corr'?'r ponderada':'Coeficiente ordinal',r)];
    if(method==='holdout')return ['rmse','baselineRMSE','relativeRMSE'].map(function(k){return {label:k,m:r[k]};});
    if(method==='cluster')return ['median','min','max'].map(function(k){return {label:'ARI '+k,m:r[k]};});
    return rows;
  }
  function filasConsola(o){
    var d=o.dsg||{}, e=o.editorialClassic||{}, c=o.editorialCountry||{}, row=function(label,m,ci,se){return {label:label,m:m,lo:ci&&ci[0],hi:ci&&ci[1],se:se};};
    if(o.coefs)return o.coefs.map(function(v){return row(v.name,v.b,[v.lo,v.hi],v.se);});
    if(o.clusterAggregates)return o.clusterAggregates.groups.flatMap(function(g){return g.means.map(function(v){return {label:g.label+' · '+v.variable,m:v.value,n:g.n};});});
    if(d.rows&&d.rows.length)return d.rows.concat(Number.isFinite(d.diff)?[row('Brecha A − B',d.diff,d.ci,d.se)]:[]);
    if(d.cells&&d.cells.length)return d.cells.map(function(v){return {label:[v.x??v.a,v.y??v.b].join(' × '),m:v.m??v.prop,n:v.n,psu:v.psu,lo:v.lo,hi:v.hi};});
    if(Number.isFinite(d.est))return [row('Proporción',d.est,d.ci,d.se)];
    if(Number.isFinite(d.r))return [row('Correlación ponderada',d.r,d.ci,d.se)];
    if(d.props)return d.props.map(function(v,i){return row(d.levels[i],v,null,d.se&&d.se[i]);});
    if(o.countryRows)return o.countryRows;
    if(c.groups)return c.groups.map(function(v){return row(v.label,v.mean);});
    if(Number.isFinite(c.estimate))return [row('Estimación nacional',c.estimate)];
    if(e.groups)return e.groups.map(function(v){return row(v.label,v.mean);}).concat(Number.isFinite(e.diff)?[row('Brecha',e.diff,e.ci)]:[]);
    if(Number.isFinite(e.estimate))return [row('Proporción',e.estimate,e.ci)];
    if(Number.isFinite(e.r))return [row('Correlación',e.r,e.ci)];
    return [];
  }
  // E03 (12-dic): formato de cifras e intervalos. Nunca «−0,000»: el cero exacto se escribe sin signo y un valor distinto de cero que
  // redondearía a cero gana decimales hasta mostrar su primera cifra significativa (máximo 8). La posición de un intervalo respecto
  // del valor de referencia (0 para diferencias, 1 para razones) se decide con las cifras sin redondear, antes de formatear.
  function numero(v, d) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
    if (v === 0) v = 0;   // −0 → 0
    var dd = d;
    while (dd < 8 && v !== 0 && Math.abs(v) < 0.5 * Math.pow(10, -dd)) dd++;
    if (v === 0) return (0).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
    if (Number(v.toFixed(dd)) === 0) return v.toExponential(1).replace('.', ',');
    return v.toLocaleString('es-ES', { minimumFractionDigits: dd, maximumFractionDigits: dd });
  }
  function posicion(lo, hi, ref) {
    var r = ref === undefined || ref === null ? 0 : ref;
    if (typeof lo !== 'number' || typeof hi !== 'number' || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    return lo <= r && r <= hi ? 'incluye' : 'excluye';
  }
  function marcaIntervalo(lo, hi, ref) { var p = posicion(lo, hi, ref), r = ref === undefined || ref === null ? 0 : ref; return p ? p + ' ' + (r === 0 ? 'cero' : r === 1 ? 'uno' : String(r)) : ''; }
  /** Intervalo «lo a hi», con la marca «incluye/excluye cero (uno)» cuando se indica la referencia. */
  function intervalo(lo, hi, d, ref) {
    if (typeof lo !== 'number' || typeof hi !== 'number' || !Number.isFinite(lo) || !Number.isFinite(hi)) return '—';
    var t = numero(lo, d) + ' a ' + numero(hi, d);
    return ref === undefined || ref === null ? t : t + ' (' + marcaIntervalo(lo, hi, ref) + ')';
  }
  return { numero: numero, posicion: posicion, marcaIntervalo: marcaIntervalo, intervalo: intervalo, ALPHA: ALPHA, MIN_N: MIN_N, MIN_PSU: MIN_PSU, TOL_VAR: TOL_VAR, pValido: pValido, alfaValido: alfaValido, decision: decision, elige: elige, familia: familia,
    seDesdeVarianza: seDesdeVarianza, contraste: contraste, etiqueta: etiqueta, fiabilidad: fiabilidad, resumen:resumen, sensibilidadPublicacion:sensibilidadPublicacion, filasAvanzadas:filasAvanzadas,filasConsola:filasConsola };
});
