/* Estimador de diseño (svyMean, svyGap, waldEqual) frente a valores de referencia sobre data/ess11_europa.csv.
 * Las referencias coinciden con samplics (TaylorEstimator) y con una implementación independiente en pandas
 * (error relativo < 1e-12; véase tests/svy_crosscheck.py). Ejecutar con: node tests/svy.test.js */
const fs = require('fs'), path = require('path'), assert = require('assert'), S = require('../assets/js/stats.js');
const L = fs.readFileSync(path.join(__dirname, '../data/ess11_europa.csv'), 'utf8').trim().split(/\r?\n/), H = L.shift().split(',');
const R = L.map(l => l.split(',')), col = k => R.map(r => r[H.indexOf(k)]), num = k => col(k).map(x => x === '' ? null : +x);
assert.strictEqual(R.length, 50116); const cn = col('cntry'); assert.strictEqual(new Set(cn).size, 30); assert.strictEqual(cn.filter(x => x === 'ES').length, 1844);
const w = num('anweight'), h = col('stratum'), c = col('psu');
const sub = (a, p) => p === 'ALL' ? a : a.filter((_, i) => cn[i] === p);
const Y = { likrisk: num('likrisk'), netustm: num('netustm'), i_fun: num('i_fun'), fuma01: col('fuma').map(x => x === '' ? null : x === 'Sí' ? 1 : 0) };
let ok = 0; const near = (a, b, msg) => { assert(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`); ok++; };
for (const [k, m, se, deff] of [
  ['likrisk|ALL', 2.6581396981178322, 0.01654293586218579, 3.9778074539621944],
  ['likrisk|ES', 2.0980062117358798, 0.04810019193645735, 1.2335774449818966],
  ['netustm|DE', 235.60093934119027, 7.475803454717284, 3.0202758570350317],
  ['fuma01|ALL', 0.22662502611941762, 0.003453289545394727, 3.402028993278913],
  ['fuma01|CY', 0.2829884074750023, 0.020583061792208163, 1.4198224729236384],
]) { const [y, p] = k.split('|'), e = S.svyMean(sub(Y[y], p), sub(w, p), sub(h, p), sub(c, p)); near(e.m, m, k + ' media'); near(e.se, se, k + ' EE'); near(e.deff, deff, k + ' deff'); }
for (const [k, m, se] of [
  ['likrisk|sexo|Mujer|Hombre|ES', -0.5054903709490828, 0.08570718573472733],
  ['i_fun|edad_t|15-29|60-74|ALL', 0.8158570941289027, 0.03297112925675908],
]) { const [y, g, a, b, p] = k.split('|'), gg = col(g).map(x => x === a ? 0 : x === b ? 1 : null), e = S.svyGap(sub(Y[y], p), sub(w, p), sub(h, p), sub(c, p), sub(gg, p)); near(e.m, m, k + ' brecha'); near(e.se, se, k + ' EE'); }
const cs = [...new Set(cn)].sort(), es = cs.map(p => S.svyMean(sub(Y.likrisk, p), sub(w, p), sub(h, p), sub(c, p)));
near(S.waldEqual(es.map(e => e.m), es.map(e => e.se)).stat, 1589.433469040947, 'Wald likrisk');
const box=S.weightedSummary([0,2,4,10,null,99],[1,3,2,1,1,0]);
assert.deepStrictEqual([box.n,box.missing,box.min,box.q1,box.med,box.q3,box.max,box.low,box.high],[4,2,0,2,2,4,10,0,4]);
assert.deepStrictEqual(box.extremes,[10]);
near(box.mean,24/7,'media descriptiva ponderada');
near(box.sd,Math.sqrt((1*0+3*4+2*16+100)/7-(24/7)**2),'DE de distribución');
near(box.mad,2,'MAD ponderada sin normalizar');near(box.iqr,2,'RIC ponderado');
near(S.weightedSummary([1,2,100],[1,1,1]).mad,1,'MAD robusta al extremo');
assert.equal(S.measurementType('respondent_id',{},true).hidden,true);
assert.equal(S.measurementType('IDNO',{},true).measure,'id');
assert.equal(S.measurementType('codigo_grupo',{},true).type,'cat');
assert.equal(S.measurementType('edad',{type:'num',unit:'años'},true).measure,'quantitative');
assert.equal(S.measurementType('i_fun',{type:'num'},true).measure,'ordinal');
assert.equal(S.measurementType('v_ape',{type:'num'},true).measure,'scale');
assert.equal(S.measurementType('estudios',{type:'cat'},false).measure,'ordinal');
assert.equal(S.measurementType('importe',{},true).measure,'unknown');
assert.equal(S.measurementType('importe',{},true).hidden,true);
assert.equal(S.measurementType('importe',{},true,'quantitative').type,'num');
assert.equal(S.measurementType('importe',{},true,'ordinal').type,'cat');
let ord=S.ordinalSummary(S.weightedDistribution(['Bajo','Medio','Alto'],[1,2,1]).levels,['Bajo','Medio','Alto']);assert.deepEqual([ord.q1,ord.med,ord.q3],['Bajo','Medio','Medio']);
assert.equal(S.ordinalSummary(S.weightedDistribution(['A','B'],[1,1]).levels,[]),null);
assert.strictEqual(S.weightedSummary([null,4],[1,0]),null);
const esBox=S.weightedSummary(sub(num('imwbcnt'),'ES'),sub(w,'ES'));
near(esBox.mean,S.svyMean(sub(num('imwbcnt'),'ES'),sub(w,'ES'),sub(h,'ES'),sub(c,'ES')).m,'media del boxplot coincide con estimador ESS');
console.log('OK · ' + ok + ' comprobaciones del estimador de diseño superadas');
