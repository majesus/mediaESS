/* Perfil de los grupos de una clusterización (assets/js/perfil-clusters.js): contrastes de variables externas con y sin
 * diseño, Holm sobre la familia planificada, regla de agrupación de categorías escasas y ficha sin filas individuales.
 * Con --dump <fixture.csv> <resultados.json> vuelca los datos y resultados para tests/perfil-clusters-reference.R (R survey). */
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const PC=require('../assets/js/perfil-clusters.js'), ML=require('../assets/js/ml.js'), S=require('../assets/js/stats.js');
const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<t*Math.max(1,Math.abs(b)),a+' != '+b);
const lines=fs.readFileSync(path.join(__dirname,'../data/ess11_europa.csv'),'utf8').trim().split(/\r?\n/), H=lines.shift().split(',');
const all=lines.map(l=>l.split(',')), ix=k=>H.indexOf(k);
const LV={sexo:['Hombre','Mujer'],edad_t:['15-29','30-44','45-59','60-74','75+'],estudios:['Básicos','Medios','Superiores'],ingresos:['Bajos','Medios','Altos'],habitat:['Gran ciudad','Ciudad o pueblo','Rural'],laboral:['Trabaja','Estudia','Desempleo','Enfermedad o discapacidad','Jubilación','Servicio comunitario o militar','Tareas del hogar','Otra']};
const CLU=['ppltrst','stflife','rlgdgr','imwbcnt'];
function scenario(cs,k){
  const rows=all.filter(r=>cs.includes(r[0])), cv=c=>rows.map(r=>r[ix(c)]===''?null:r[ix(c)]), nv=c=>cv(c).map(x=>x===null?null:Number(x));
  // Grupos reales: k-means (semilla fija) sobre variables actitudinales tipificadas, casos completos.
  const X=[], idx=[]; rows.forEach((r,i)=>{const v=CLU.map(c=>r[ix(c)]);if(v.every(x=>x!==''))(X.push(v.map(Number)),idx.push(i));});
  const km=ML.kmeans(ML.zscore(X).Z,k,{nstart:5,seed:1,maxIter:100}), g=rows.map(()=>null);
  idx.forEach((r,j)=>{g[r]='Grupo '+(km.labels[j]+1);});
  const order=Array.from({length:k},(_,i)=>'Grupo '+(i+1));
  const ext=['sexo','edad_t','edad','estudios','ingresos','habitat','laboral'].map(c=>({k:c,l:c,type:c==='edad'?'num':'cat',levels:LV[c]||null,chartOnly:c==='edad_t',v:c==='edad'?nv(c):cv(c),r:c}));
  ext.forEach(e=>{if(e.type==='cat'&&!e.chartOnly)e.merge=PC.mergePlan(g,order,e.v,e.levels);});
  const design={w:nv('anweight'),h:cv('stratum'),p:cv('psu'),c:cv('cntry')};
  return {rows,g,order,ext,design,cv,nv};
}
const out={};
for(const [name,cs,k] of [['ES',['ES'],3],['ESPTIT',['ES','PT','IT'],4]]){
  const sc=scenario(cs,k), ctxD={g:sc.g,order:sc.order,design:sc.design,ext:sc.ext}, ctxC={g:sc.g,order:sc.order,design:null,ext:sc.ext}, D=PC.analyze(ctxD), C=PC.analyze(ctxC);
  for(const r of [D,C]){
    // edad_t solo se dibuja: la edad se contrasta una vez (numérica); la familia de Holm son las 6 variables restantes.
    assert.equal(r.m,6); assert(!r.vars.find(v=>v.k==='edad_t').test);
    const fam=r.vars.filter(v=>!v.chartOnly), ps=fam.map(v=>Number.isFinite(v.test.p)?v.test.p:NaN), h=S.holmAdjust(ps);
    fam.forEach((v,i)=>{assert(Object.is(v.test.pHolm,h[i])||v.test.pHolm===h[i]);if(Number.isFinite(v.test.p))assert(v.test.pHolm>=v.test.p);});
    // las proporciones de cada fila suman 1; el total ponderado coincide con la mezcla de grupos
    r.vars.filter(v=>v.type==='cat').forEach(v=>{v.rows.forEach(q=>near(q.props.reduce((a,b)=>a+b,0),1,1e-12));near(v.total.props.reduce((a,b)=>a+b,0),1,1e-12);});
    near(r.groups.reduce((a,q)=>a+q.pct,0),1,1e-12);
  }
  // Con diseño, la media de cada grupo es la ponderada (la misma que dibuja el gráfico) y su IC la contiene.
  const ed=D.vars.find(v=>v.k==='edad'); ed.rows.forEach(q=>{let s=0,w=0;sc.g.forEach((x,i)=>{const y=sc.nv('edad')[i];if(x===q.label&&y!==null){s+=sc.design.w[i]*y;w+=sc.design.w[i];}});near(q.m,s/w,1e-12);assert(q.lo<q.m&&q.m<q.hi);});
  // pares de la edad: k(k − 1)/2, Holm dentro de la variable, matriz en el modal
  for(const r of [D,C]){const pr=r.vars.find(v=>v.k==='edad').pairs;assert.equal(pr.length,k*(k-1)/2);const h=S.holmAdjust(pr.map(q=>q.p));pr.forEach((q,i)=>near(q.pHolm,h[i],1e-12));}
  // pares de las categóricas: k(k − 1)/2, Holm dentro de la variable, p en [0, 1], V en [0, 1]; solo se interpretan si el contraste global difiere
  const catPairs={D:{},C:{}};
  for(const [key,r,ctx] of [['D',D,ctxD],['C',C,ctxC]]) r.vars.forEach((v,i)=>{
    if(v.type!=='cat'||v.chartOnly)return; assert.equal(PC.pairsAllowed(v,sc.order),!!v.test.sig&&!v.test.error);
    PC.computePairs(ctx,r,i); assert.equal(v.pairs.length,k*(k-1)/2); const h=S.holmAdjust(v.pairs.map(q=>q.p));
    v.pairs.forEach((q,j)=>{assert(q.error||(q.p>=0&&q.p<=1&&q.es>=0&&q.es<=1),v.k+' par fuera de rango');if(!q.error)near(q.pHolm,h[j],1e-12);else assert(Number.isNaN(q.pHolm));});
    catPairs[key][v.k]={merged:v.merged||null,pairs:v.pairs.map(q=>({a:q.a,b:q.b,p:Number.isFinite(q.p)?q.p:null,es:Number.isFinite(q.es)?q.es:null,pHolm:Number.isFinite(q.pHolm)?q.pHolm:null,error:q.error||null}))};
  });
  // ensurePairs solo calcula las variables que superan el contraste global; la ficha JSON recoge los pares de esas
  { const D2=PC.analyze(ctxD); PC.ensurePairs(ctxD,D2); D2.vars.forEach(v=>{if(v.type==='cat'&&!v.chartOnly)assert.equal(!!v.pairsDone,!!v.test.sig,v.k+' pares calculados sin pasar el filtro');});
    const a2=PC.aggregates(D2,CLU),vs=a2.distributions.filter(d=>d.pairs&&d.pairs.length);assert(vs.length>=1&&vs.every(d=>d.pairs.length===k*(k-1)/2)); }
  const agg=PC.aggregates(D,CLU);
  assert.deepEqual(agg.descriptiveOnly,CLU); assert.equal(agg.holmFamily,6); assert.equal(agg.tests.length,6);
  // la ficha solo lleva agregados: ningún vector del tamaño de la muestra
  (function walk(x){if(Array.isArray(x)){assert(x.length<sc.rows.length/10,'vector individual en la ficha');x.forEach(walk);}else if(x&&typeof x==='object')Object.values(x).forEach(walk);})(agg);
  const html=PC.modalHTML(D,{vars:CLU,labs:{},cenZ:sc.order.map(()=>CLU.map(()=>0.4)),groups:sc.order,n:sc.order.map(()=>10),sil:.3,algo:'k-means',method:'k-means'});
  assert(/data-pc-pairs=|id="pc-pairs-/.test(html)||D.vars.every(v=>v.chartOnly||!v.test.sig)); assert.match(html,/no difiere tras Holm|Comparaciones por pares/); assert.match(html,/Sin contraste/); assert.match(html,/contrastarlas sería circular/); assert.match(html,/6 contrastes planificados/); assert.match(html,/¿Son útiles estos grupos\?/); assert.match(html,new RegExp('Comparaciones por pares</b> · \\d+ de '+k*(k-1)/2));
  assert.equal((html.match(/<svg /g)||[]).length,sc.order.length+7,'un gráfico por grupo y uno por variable externa');
  const code=PC.rCode({design:true,ext:sc.ext,clVec:'km$cluster'});
  assert.match(code,/p\.adjust\(res\$p, "holm", n = 6\)/); assert(!/edad_t/.test(code)); assert.match(code,/svychisq\(~grupo \+ sexo, des, statistic = "F"\)/); assert.match(code,/regTermTest\(fit, ~grupo, df = degf\(des\)\)/);
  assert.match(PC.rCode({design:false,ext:sc.ext,clVec:'km$cluster'}),/oneway\.test\(edad ~ grupo, data = datos, var\.equal = FALSE\)/);
  out[name]={cs,k,file:name,design:D.vars.filter(v=>!v.chartOnly).map(v=>({k:v.k,merged:v.merged||null,...v.test})),classic:C.vars.filter(v=>!v.chartOnly).map(v=>({k:v.k,merged:v.merged||null,...v.test})),catPairs,pairsD:ed.pairs,pairsC:C.vars.find(v=>v.k==='edad').pairs,means:ed.rows.map(q=>({label:q.label,m:q.m,lo:q.lo,hi:q.hi})),sexo:D.vars.find(v=>v.k==='sexo').rows.map(q=>({label:q.label,props:q.props}))};
  out[name].fixture=sc.rows.map((r,i)=>[r[ix('cntry')],r[ix('stratum')],r[ix('psu')],r[ix('anweight')],sc.g[i]===null?'':sc.g[i].replace('Grupo ',''),...['sexo','edad','estudios','ingresos','habitat','laboral'].map(c=>r[ix(c)])]);
}
// Regla de agrupación: una sola categoría escasa se une a «Otra»; ninguna escasa → sin agrupación.
{
  const g=[],v=[];['A','B'].forEach(G=>{for(let i=0;i<30;i++){g.push(G);v.push(i%3===0?'Otra':'Trabaja');}g.push(G);v.push('Rara');});
  g.push('A');v.push('Rara');
  assert.deepEqual(PC.mergePlan(g,['A','B'],v,['Trabaja','Rara','Otra']),{levels:['Rara','Otra'],label:PC.MERGED});
  assert.equal(PC.mergePlan(g,['A','B'],v.map(x=>x==='Rara'?'Otra':x),['Trabaja','Otra']),null);
}
// ANOVA de Welch frente a oneway.test(var.equal = FALSE) de R: y = c(1,2,3,4,5, 2,4,6,8, 10,11,13), g = 3 grupos.
{ const w=PC.welch([[1,2,3,4,5],[2,4,6,8],[10,11,13]]); near(w.F,24.398795370427581730,1e-12); near(w.df1,2); near(w.df2,5.117609421204627473,1e-12); near(w.p,0.002416871157215575,1e-9); }
if(process.argv[2]==='--dump'){
  const [csvPath,jsonPath]=process.argv.slice(3), head='cntry,stratum,psu,anweight,grupo,sexo,edad,estudios,ingresos,habitat,laboral\n', q=x=>/[",]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x;
  for(const name of Object.keys(out)){fs.writeFileSync(csvPath.replace(/\.csv$/,'-'+name+'.csv'),head+out[name].fixture.map(r=>r.map(q).join(',')).join('\n')+'\n');out[name].file=csvPath.replace(/\.csv$/,'-'+name+'.csv');delete out[name].fixture;}
  fs.writeFileSync(jsonPath,JSON.stringify(out));
}
console.log('perfil-clusters: contrastes externos, Holm planificado, categorías agrupadas, Welch y ficha agregada correctos');
