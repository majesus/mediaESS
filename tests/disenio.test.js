/* Contrastes χ², t, ANOVA, correlación y proporción con diseño muestral (assets/js/disenio.js).
 * Con --dump <ruta.json> vuelca los resultados para tests/disenio-reference.R (R survey). */
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), D=require('../assets/js/disenio.js');
const near=(a,b,t=1e-8)=>assert(Math.abs(a-b)<t,a+' != '+b);
const lines=fs.readFileSync(path.join(__dirname,'../data/ess11_europa.csv'),'utf8').trim().split(/\r?\n/), H=lines.shift().split(',');
const all=lines.map(l=>l.split(',')), idx=k=>H.indexOf(k);
function view(cs){
  const rows=all.filter(r=>cs.includes(r[0])), cv=k=>rows.map(r=>r[idx(k)]===''?null:r[idx(k)]), nv=k=>cv(k).map(x=>x===null?null:Number(x));
  return {cv,nv,base:{w:nv('anweight'),h:cv('stratum'),p:cv('psu'),c:cv('cntry')},n:rows.length};
}
const out={}, sets={ES:['ES'],ESPTIT:['ES','PT','IT']};
for(const [name,cs] of Object.entries(sets)){
  const v=view(cs), b=v.base, o=out[name]={cs};
  o.chi=D.chi({...b,x:v.cv('sexo'),y:v.cv('fuma')});
  o.chi3=D.chi({...b,x:v.cv('estudios'),y:v.cv('habitat')});
  o.two=D.two({...b,y:v.nv('stflife'),g:v.cv('sexo'),a:'Mujer',b:'Hombre'});
  o.groups=D.groups({...b,y:v.nv('stflife'),g:v.cv('estudios')});
  o.gof=D.gof({...b,x:v.cv('estudios'),lv:['Básicos','Medios','Superiores']});assert(o.gof.k===3&&o.gof.q===2&&Math.abs(o.gof.props.reduce((x,y)=>x+y,0)-1)<1e-12);
  o.ctlA=D.ctl({...b,y:v.nv('stflife'),x:{t:'cat',v:v.cv('estudios'),lv:['Básicos','Medios','Superiores']},z:{t:'cat',v:v.cv('sexo'),lv:['Hombre','Mujer']},inter:true});
  o.ctlB=D.ctl({...b,y:v.nv('stflife'),x:{t:'num',v:v.nv('edad')},z:{t:'num',v:v.nv('ppltrst')},inter:true});
  o.ctlC=D.ctl({...b,y:v.nv('stflife'),x:{t:'num',v:v.nv('edad')},z:{t:'cat',v:v.cv('sexo'),lv:['Hombre','Mujer']},inter:false});
  assert(o.ctlA.inter.q===2&&o.ctlB.xGivenZ.q===1&&Math.abs(o.ctlB.rPartial)<1&&o.ctlC.inter===undefined);
  o.cor=D.cor({...b,x:v.nv('edad'),y:v.nv('ppltrst')});
  o.bin=D.bin({...b,ind:v.cv('fuma').map(x=>x===null?null:Number(x==='Sí')),p0:.25,alt:'two.sided'});
  o.binG=D.bin({...b,ind:v.cv('fuma').map(x=>x===null?null:Number(x==='Sí')),p0:.25,alt:'greater'});
  o.anova2=D.anova2({...b,y:v.nv('stflife'),a:v.cv('estudios'),b:v.cv('sexo'),la:['Básicos','Medios','Superiores'],lb:['Hombre','Mujer'],inter:true});
  assert(o.anova2.cells.length===6&&o.anova2.cells.every(q=>q.n>=2&&q.lo<q.m&&q.m<q.hi));
  assert(o.anova2.inter.q===2&&o.anova2.bGivenA.q===1&&o.anova2.aGivenB.q===2);
  if(name==='ESPTIT'){o.anova2c=D.anova2({...b,y:v.nv('stflife'),a:v.cv('cntry'),b:v.cv('sexo'),la:['ES','IT','PT'],lb:['Hombre','Mujer'],inter:false});assert(!o.anova2c.inter);}
  assert(o.chi.p>=0&&o.chi.p<=1&&o.chi.df1>0);
  assert(o.groups.eta2>0&&o.groups.eta2<1&&o.groups.pairs.length===3);
  near(o.two.F,o.two.diff**2/o.two.se**2,1e-6*Math.max(1,o.two.F));
  assert(o.two.ci[0]<o.two.diff&&o.two.diff<o.two.ci[1]);
  assert(o.cor.ci[0]<o.cor.r&&o.cor.r<o.cor.ci[1]);
  assert(o.bin.ci[0]<o.bin.est&&o.bin.est<o.bin.ci[1]);
  near(o.binG.p,o.bin.est>.25?o.bin.p/2:1-o.bin.p/2,1e-12);
  // A02: con alternativa unilateral, p < 0,05 si y solo si el límite unilateral del 95 % deja fuera p0; el IC bilateral no es el dual.
  assert.strictEqual(o.bin.bound,null);assert.strictEqual(o.binG.bound.side,'lower');
  for(const alt of ['greater','less'])for(let k=-30;k<=30;k++){const p0=Math.min(.95,Math.max(.02,o.bin.est*(1+k/100))),r=D.bin({...b,ind:v.cv('fuma').map(x=>x===null?null:Number(x==='Sí')),p0,alt}),out=alt==='greater'?r.bound.value>p0:r.bound.value<p0;assert.strictEqual(r.p<.05,out,alt+' p0='+p0);}
  assert(o.bin.df===o.chi.df);
}
// El diseño debe ser invariante a un reescalado de los pesos y exigir diseño completo.
const v=view(['ES']), a=D.cor({...v.base,x:v.nv('edad'),y:v.nv('ppltrst')}), b=D.cor({...v.base,w:v.base.w.map(x=>7*x),x:v.nv('edad'),y:v.nv('ppltrst')});
near(a.r,b.r,1e-10);near(a.se,b.se,1e-10);
assert.throws(()=>D.chi({...v.base,p:v.base.p.map(()=>1),x:v.cv('sexo'),y:v.cv('fuma')}),/única PSU/);
assert.throws(()=>D.chi({...v.base,w:v.base.w.map((x,i)=>i?x:null),x:v.cv('sexo'),y:v.cv('fuma')}),/inválidos/);
assert.throws(()=>D.test('xx',{}),/sin versión/);
// Los mismos identificadores locales en dos países no comparten estrato ni PSU.
{
  const S=require('../assets/js/stats'),ML=require('../assets/js/ml'),data=[];
  for(let c=0;c<2;c++)for(let h=0;h<3;h++)for(let p=0;p<4;p++)for(let i=0;i<3;i++){const x=i+p/3+h/7;data.push({cntry:c?'PT':'ES',stratum:h,psu:p,x,y:2+1.3*x+c*.4+Math.sin((p+1)*(h+2)+i+c),w:1+i*.2});}
  const col=k=>data.map(r=>r[k]),fit=ML.glm(col('y'),col('x').map(x=>[1,x]),{family:'gaussian',w:col('w'),strata:S.countryStrata(col('stratum'),col('cntry')),psu:col('psu')});assert(!fit.error);assert.equal(fit.dinfo.nStrata,6);assert.equal(fit.dinfo.nPsu,24);out.nested={data,df:fit.df,V:fit.V};
}
// Decisión e intervalo en la misma escala: p < 0,05 si y solo si el IC 95 % excluye p₀ (logit) o 0 (z de Fisher), en una rejilla de p₀ y países.
{
  let checked=0;
  for(const c of ['ES','DE','PL','IS','CY']){const v=view([c]),ind=v.cv('fuma').map(x=>x===null?null:Number(x==='Sí'));
    const pe=D.bin({...v.base,ind,p0:.5,alt:'two.sided'}).est;
    for(let k=-40;k<=40;k++){const p0=Math.min(.99,Math.max(.01,pe*(1+k/100))),r=D.bin({...v.base,ind,p0,alt:'two.sided'}),out=p0<r.ci[0]||p0>r.ci[1];
      if(Math.abs(r.p-.05)>1e-9){assert.equal(r.p<.05,out,c+' p₀ = '+p0+': p = '+r.p+', IC '+r.ci);checked++;}}
    const rc=D.cor({...v.base,x:v.nv('edad'),y:v.nv('ppltrst')});assert.equal(rc.p<.05,rc.ci[0]>0||rc.ci[1]<0,c+' correlación');checked++;}
  assert(checked>300);
}
const di=process.argv.indexOf('--dump');
if(di>0)fs.writeFileSync(process.argv[di+1],JSON.stringify(out));
console.log('Contrastes con diseño muestral: comprobaciones superadas');
