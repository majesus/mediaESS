const assert=require('node:assert/strict'),P=require('../assets/js/schwartz.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-10);
assert.equal(P.items.length,21);
assert.equal(new Set(P.items).size,21);
let a=P.score(Array(21).fill(2));
assert.equal(a.mrat,5);assert(a.values.every(v=>v===0));
assert(P.score(Array(21).fill(2),false).values.every(v=>v===5));
assert.equal(P.score([...Array(20).fill(2),77]),null);
assert.equal(P.score([...Array(20).fill(2),'']),null);
const raw=Array.from({length:21},(_,i)=>1+i%6),b=P.score(raw),c=P.score(raw,false);
near(b.basic.reduce((s,v,i)=>s+v*P.defs[i][2].length,0),0);
b.values.forEach((v,i)=>near(v,c.values[i]-b.mrat));
const h=['essround','edition','cntry','anweight','stratum','psu','gndr','agea',...P.items.map(i=>i+'a')];
let csv=[h.join(',')];
for(let p=1;p<=12;p++)for(let i=0;i<5;i++)csv.push([11,'4.2','ES',1+p/12,1,p,1+i%2,20+i*10,...raw.map((v,j)=>1+(v+p+i+j)%6)].join(','));
const rows=P.parseCSV(csv.join('\n')),prof=P.profile(rows,true);
assert.equal(prof.n,60);assert(prof.design);
assert(prof.values.every(v=>Number.isFinite(v.m)));
const direct=rows.map(r=>P.score(r.raw));
const sw=rows.reduce((s,r)=>s+r.weight,0);
near(prof.values[0].m,rows.reduce((s,r,i)=>s+r.weight*direct[i].values[0],0)/sw);
const older=rows.map(r=>({...r,psu:'',stratum:''}));
assert(!P.profile(older,true).design);
assert(P.profile(older,true).values.every(v=>v.lo===null));
assert.equal(P.profile(rows,true,r=>Number(r.sex)===1).eligible,36);

// Archivo oficial ESS11 e04.2 con códigos originales (data/ess11_europa_pvq.csv) y rechazo claro del CSV recodificado.
{
  const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
  const S=require('../assets/js/schwartz.js'),root=path.join(__dirname,'..','data');
  const rows=S.parseCSV(fs.readFileSync(path.join(root,'ess11_europa_pvq.csv'),'utf8'));
  assert.equal(rows.length,50116);assert.equal(new Set(rows.map(r=>r.country)).size,30);
  assert.ok(rows.every(r=>r.round===11&&r.edition==='4.2'));
  const es=S.profile(rows.filter(r=>r.country==='ES'),true);assert.equal(es.total,1844);assert.equal(es.n,1757);assert.ok(es.design);
  assert.throws(()=>S.parseCSV(fs.readFileSync(path.join(root,'ess11_europa.csv'),'utf8').slice(0,2000)+'\n'),/ess11_europa_pvq\.csv/);
}
console.log('Schwartz: puntuación, alias, cobertura y diseño comprobados.');

// Mujeres frente a hombres por tramo de edad: dominios dentro del diseño completo.
{
  const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),S=require('../assets/js/schwartz.js');
  const rows=S.parseCSV(fs.readFileSync(path.join(__dirname,'..','data','ess11_europa_pvq.csv'),'utf8')).filter(r=>r.country==='ES');
  const j=9,r=S.sexAge(rows,true,j),near=(a,b)=>assert(Math.abs(a-b)<1e-10,a+' vs '+b);
  // La media de dominio coincide con la media ponderada del subconjunto y la brecha es su diferencia.
  const wm=sub=>{let a=0,b=0;for(const x of sub){const s=S.score(x.raw);if(!s||!(x.weight>0))continue;a+=x.weight*s.values[j];b+=x.weight;}return a/b;};
  near(r.overall[j].f.m,wm(rows.filter(x=>Number(x.sex)===2)));near(r.overall[j].m.m,wm(rows.filter(x=>Number(x.sex)===1)));
  near(r.overall[j].gap.m,r.overall[j].f.m-r.overall[j].m.m);
  near(r.bands[0].f.m,wm(rows.filter(x=>Number(x.sex)===2&&x.age>=15&&x.age<=29)));
  assert.ok(r.design&&r.hetero&&r.hetero.df1===4);
  // IC simultáneos (Bonferroni) más anchos que los individuales; Holm nunca por debajo del p individual.
  const e=r.bands[0].gap;assert.ok(e.hi-e.lo>2*1.96*e.se);
  r.overall.forEach(o=>assert.ok(o.gap.pHolm>=o.gap.p-1e-12));
  assert.equal(r.nF+r.nM,r.n);assert.equal(r.bands.length,5);
  // Criterio único de decisión: la brecha es concluyente si y solo si su p de Holm < 0,05 (no el IC de Bonferroni).
  [...r.overall,...r.bands].forEach(o=>assert.equal(o.gap.sig,o.gap.pHolm!=null&&o.gap.pHolm<.05));
  // Sin diseño: estimaciones puntuales, sin intervalos.
  const nod=S.sexAge(rows.map(x=>({...x,psu:''})),true,j);assert.ok(!nod.design);assert.equal(nod.overall[0].gap.lo,null);near(nod.overall[j].gap.m,r.overall[j].gap.m);
}
// Edad 999 (no sabe/no responde en el ESS) no pertenece a ningún tramo ni se cuenta como «75+».
{const csv='essround,edition,cntry,anweight,stratum,psu,gndr,agea,'+P.items.join(',')+'\n11,4.2,ES,1,1,1,1,999,'+P.items.map(()=>3).join(',');const x=P.parseCSV(csv)[0];assert.ok(Number.isNaN(x.age));assert.equal(P.bandOf(x),-1);assert.equal(P.bandOf({age:97}),4);}
console.log('Schwartz: brecha mujeres/hombres por dominios, Bonferroni y Holm comprobados.');
