const assert = require('node:assert/strict');
const S = require('../assets/js/stats.js');
const ML = require('../assets/js/ml.js');
// Los identificadores locales pueden repetirse entre países: sus estratos son independientes.
{
  const y=[1,2,10,20], w=[1,1,1,1], h=['1','1','1','1'], p=['1','2','1','2'], c=['A','A','B','B'];
  const M=require('../assets/js/survey2.js'), a=S.svyMean(y,w,S.countryStrata(h,c),p), b=M.means(M.design(w,h,p,c),[y]);
  assert.equal(a.df,2); assert(Math.abs(a.se-Math.sqrt(b.V[0][0]))<1e-12);
}
assert.throws(()=>S.svyMean([1, 9], [1, 1], [1, 1], [1, 1]),/una sola PSU/);
const rare = S.svyProp([1, 0, 0, 0], [1, 1, 1, 1], [1, 1, 1, 1], [1, 2, 3, 4]);
assert.equal(rare.m, .25);
assert(rare.ci[0] > 0 && rare.ci[0] < rare.m && rare.ci[1] > rare.m && rare.ci[1] < 1);
const noRegDf = ML.glm([1, 3, 2, 6], [[1, 0], [1, 1], [1, 2], [1, 3]], {family:'gaussian', w:[1, 1, 1, 1], strata:[1, 1, 2, 2], psu:[1, 1, 2, 3]});
assert(noRegDf.error);
const xs=Array.from({length:10},(_,i)=>[1,i]), ys=xs.map((r,i)=>i*.4+(i%3)*.7), ids=xs.map((_,i)=>i), str=ids.map(()=>1);
const complete=ML.glm(ys,xs,{family:'gaussian',w:ids.map(()=>1),strata:str,psu:ids,fullStrata:Array(12).fill(1),fullPsu:Array.from({length:12},(_,i)=>i)});
assert(!complete.error);assert.equal(complete.df,8);assert.equal(complete.dinfo.nPsu,10);
const fs=require('node:fs'), path=require('node:path'), lines=fs.readFileSync(path.join(__dirname,'../data/ess11_europa.csv'),'utf8').trim().split(/\r?\n/), cols=lines.shift().split(','), col=k=>cols.indexOf(k), rows=lines.map(r=>r.split(','));
for(const [cn,expected] of [['ES',370],['UA',181]]){const all=rows.filter(r=>r[col('cntry')]===cn),a=all.filter(r=>['fuma','edad','sexo','ingresos','anweight','stratum','psu'].every(k=>r[col(k)]!==''));const fit=ML.glm(a.map(r=>+(r[col('fuma')]==='Sí')),a.map(r=>[1,+r[col('edad')],+(r[col('sexo')]==='Mujer'),+(r[col('ingresos')]==='Medios'),+(r[col('ingresos')]==='Altos')]),{family:'binomial',quasi:true,w:a.map(r=>+r[col('anweight')]),strata:a.map(r=>r[col('stratum')]),psu:a.map(r=>r[col('psu')]),fullStrata:all.map(r=>r[col('stratum')]),fullPsu:all.map(r=>r[col('psu')])});assert(!fit.error);assert.equal(fit.df,expected,cn+' gl de referencia R survey de auditoría');}
assert.throws(()=>S.svyMean([1,2,3,4],[1,1,1,1],[1,1,2,2],[1,2,3,3]),/una sola PSU/);
const quasi = ML.glm([1,2,1,3,4,2], [[1,0],[1,1],[1,2],[1,3],[1,4],[1,5]], {family:'poisson', quasi:true});
assert.equal(quasi.aic, undefined);
const dist = S.weightedDistribution(['a','b',null],[1,3,7]);
assert.equal(dist.n,2);
assert.equal(dist.missing,1);
assert.deepEqual(dist.levels.map(r=>r.prop),[.25,.75]);
assert.equal(ML.auc([1,0,1],[.5,.5,.9],[2,3,1]),2/3);
// H11: pF con dominio inválido es no estimable (NaN), nunca p = 1; F = 0 sí da p = 1
assert(Number.isNaN(S.pF(5, 0, 10)) && Number.isNaN(S.pF(5, 3, 0)) && Number.isNaN(S.pF(5, -1, 10)) && Number.isNaN(S.pF(NaN, 3, 10)));
assert.equal(S.pF(0, 3, 10), 1);
assert(Math.abs(S.pF(4.1, 2, 30) - 0.02635) < 1e-3);
// H04/H09: los cortes de las escalas 1-5 en el diccionario coinciden con el código (≥ 4,5 = alta)
['es', 'europa'].forEach(k => {
  const dic = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data/ess11_' + k + '_diccionario.json'), 'utf8'));
  ['v_ape', 'v_pro', 'v_con', 'v_tra'].forEach(v => {
    const d = dic.variables.find(x => x.k === v);
    assert.deepEqual(d.cutLabels, ['Baja (< 3,5)', 'Media (3,5 a menos de 4,5)', 'Alta (4,5 o más)'], k + ' ' + v);
  });
  assert(/Internet/.test(dic.variables.find(x => x.k === 'netustm').universe), 'netustm universo');
});
console.log('Auditoría: casos límite comprobados.');
// Segunda fase de la auditoría (H06, H07, H19, H21)
{
  const S2 = require('../assets/js/survey2.js');
  const ml = (a, b, dfa, dfb) => S.diffIndep({ m: a, se: 1, df: dfa }, { m: b, se: 1, df: dfb });
  const t = ml(3, 0, 5, 200), z = S.diffIndep({ m: 3, se: 1 }, { m: 0, se: 1 });
  assert(t.p > z.p, 'H06: t con pocos gl es más conservador que z');
  const w = S.waldEqual([1, 2, 3], [1, 1, 1], [10, 10, 10]);
  assert(w.kind === 'F' && Math.abs(w.ddf - 20) < 1e-9 && w.p > S.waldEqual([1, 2, 3], [1, 1, 1]).p, 'H06: F de Welch con gl de diseño (K = 3, gl = 10 → gl del denominador 20)');
  // diseño sintético: 2 estratos × 2 PSU; dominio constante no aborta las demás filas (H21) y señala base escasa (H07)
  const n = 40, w2 = Array(n).fill(1), h = Array.from({ length: n }, (_, i) => i < 20 ? 'a' : 'b'), p2 = Array.from({ length: n }, (_, i) => String(i % 2)), c = Array(n).fill('X');
  const d = S2.design(w2, h, p2, c);
  const y = Array.from({ length: n }, (_, i) => i < 30 ? i % 7 : 5), g = Array.from({ length: n }, (_, i) => i < 30 ? 'A' : 'B');
  const r = S2.groups(d, y, g);
  assert(r.rows[1].noInference === true && Number.isFinite(r.rows[0].se), 'H21: fila sin EE no aborta');
  assert(r.rows[1].thin === true && r.rows[0].thin === false, 'H07: < 30 casos marca base escasa');
  // H19: países excluidos no aportan gl ni PSU a la tendencia
  const N = 80, cc = Array.from({ length: N }, (_, i) => i < 40 ? 'P' : 'Q'), rd = Array.from({ length: N }, (_, i) => i % 2 ? 11 : 10);
  const ww = Array(N).fill(1), hh = cc.map(x => x), pp = Array.from({ length: N }, (_, i) => String(i % 8)), yy = Array.from({ length: N }, (_, i) => (i * 7) % 5 + (i % 2));
  const yQ = yy.map((v, i) => cc[i] === 'Q' && rd[i] === 11 ? null : v);
  const tr = S2.trend(ww, hh, pp, cc, rd, yQ);
  assert.deepEqual(tr.common, ['P']); assert.deepEqual(tr.excluded, ['Q']);
  assert(tr.df === 6, 'H19: gl solo de P (' + tr.df + ')');
}
// Reauditoría: dominio numérico y estados independientes
assert(Number.isNaN(S.pF(-1, 2, 10)) && Number.isNaN(S.pF(-0.5, 3, 20)) && S.pF(-1e-14, 2, 10) === 1 && S.pF(Infinity, 2, 10) === 0, 'pF: F negativa no es evidencia');
{
  const S2 = require('../assets/js/survey2.js');
  const d = S2.design(Array(8).fill(1), Array(8).fill('a'), ['1', '1', '2', '2', '3', '3', '4', '4'], Array(8).fill('X'));
  const g = S2.groups(d, [1, 1, 2, 2, 1, 1, 2, 2], ['A', 'A', 'B', 'B', 'A', 'A', 'B', 'B']);
  assert(g.test.noInference === true && g.rows.length === 2, 'contraste global no estimable no aborta medias ni pares');
  const c = S2.countries(d, Array(8).fill(3));
  assert(c.equal.noInference === true && c.rows.length === 1, 'variable constante: estimación conservada sin inferencia');
  assert(g.pairs.every(p => typeof p.thin === 'boolean'), 'pares heredan base escasa');
}
console.log('Reauditoría: casos límite comprobados.');
// D1: clasificación de medida explícita en el diccionario (sin heurística) y justificación de la aproximación métrica
['es', 'europa'].forEach(k => {
  const dic = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data/ess11_' + k + '_diccionario.json'), 'utf8'));
  dic.variables.filter(v => v.type === 'num' && !['id', 'anweight', 'psu', 'stratum'].includes(v.k)).forEach(v => {
    assert(['quantitative', 'scale', 'ordinal'].includes(v.measure), k + ' ' + v.k + ' sin medida');
    if (v.measure === 'scale') assert(v.metricNote && v.metricNote.length > 40, k + ' ' + v.k + ' sin justificación métrica');
    if (v.measure === 'quantitative') assert(v.unit, k + ' ' + v.k + ' cuantitativa sin unidad');
  });
  assert.equal(dic.variables.find(v => v.k === 'stflife').measure, 'scale');
  assert.equal(dic.variables.find(v => v.k === 'polintr').measure, 'ordinal');
});
console.log('Medidas del diccionario: comprobadas.');
// Coherencia del motor: conglomerados con datos, no estimable ≠ no significativo, Holm
{
  const h = Array.from({ length: 40 }, (_, i) => i % 2 ? 'a' : 'b'), c = Array.from({ length: 40 }, (_, i) => String(i % 8)), w = Array(40).fill(1);
  const y = Array.from({ length: 40 }, (_, i) => (i % 8 < 4) ? null : i % 5), g = Array.from({ length: 40 }, (_, i) => i % 3 ? 0 : 1);
  const e = S.svyMean(y, w, h, c);
  assert.equal(e.nPsu, 8); assert.equal(e.nPsuValid, 4, 'PSU con datos ≠ PSU del diseño');
  const gp = S.svyGap(y, w, h, c, g);
  assert(gp.nPsuA >= 1 && gp.nPsuB >= 1 && gp.nPsuValid === 4, 'svyGap devuelve conglomerados con datos');
  const an = S.anovaOneWay([[1, 1, 1], [2, 2, 2], [3, 3, 3]]);
  assert(an.noInference && Number.isNaN(an.F) && Number.isNaN(an.p) && an.pairs.every(q => Number.isNaN(q.pb)), 'varianza residual nula: no estimable');
  const hm = S.holmAdjust([0.01, 0.04, NaN, 0.03]);
  assert(Math.abs(hm[0] - 0.04) < 1e-12 && Math.abs(hm[3] - 0.09) < 1e-12 && Math.abs(hm[1] - 0.09) < 1e-12 && Number.isNaN(hm[2]), 'Holm con familia planificada de 4 y un p no estimable: ' + hm);
}
console.log('Coherencia del motor: comprobada.');

// Holm único: survey2 delega en Stats.holmAdjust (misma familia planificada, NaN para no estimables)
{
  const M2 = require('../assets/js/survey2.js'), S2 = require('../assets/js/stats.js'), a = [.01, NaN, .03, .04];
  assert.deepEqual(M2.holm(a).map(v => Number.isNaN(v) ? 'n' : +v.toFixed(6)), S2.holmAdjust(a).map(v => Number.isNaN(v) ? 'n' : +v.toFixed(6)));
  assert.equal(+M2.holm(a)[0].toFixed(6), .04, 'm = 4 incluye el no estimable');
  const src = require('fs').readFileSync(require('path').join(__dirname, '../assets/js/consola.js'), 'utf8') + require('fs').readFileSync(require('path').join(__dirname, '../assets/js/portada.js'), 'utf8');
  assert(!/Math\.min\(1, q\.e\.p \* K\)/.test(src), 'sin Bonferroni manual rotulado como Holm');
  assert(!/p\.adjust\.method = "bonferroni"|p\.bonf/.test(src), 'el R exportado usa Holm');
  console.log('Holm único comprobado.');
}
