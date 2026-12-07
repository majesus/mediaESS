const assert=require('node:assert/strict'), fs=require('node:fs'), M=require('../assets/js/survey2.js');
const S=require('../assets/js/stats.js');
assert(S.qt(.99995,1)>1000);
const near=(a,b,t=1e-8)=>assert(Math.abs(a-b)<t, a+' != '+b);
let rows=[];
for(let c=0;c<2;c++)for(let h=0;h<3;h++)for(let p=0;p<8;p++)for(let i=0;i<4;i++){
  const x=(p+i)%3, g=['A','B'][i%2], y=2+x+c+.1*h+.2*p+.4*(g==='B')+Math.sin(p+i*h)*.3;
  rows.push({c:'C'+c,h,p,x,g,y,w:1+c+((p+i)%3)*.2});
}
const v=k=>rows.map(r=>r[k]), d=M.design(v('w'),v('h'),v('p'),v('c'));
assert.equal(d.df,42);
const cor=M.correlation(d,v('x'),v('y')), cross=M.cross(d,v('x'),v('g')), gr=M.groups(d,v('y'),v('x')), c=M.countries(d,v('y')), g=M.standardizedGap(d,v('y'),v('g'),'A','B'), dist=M.distribution(d,v('x'),v('g'),'A','B',0,2,[0,1,2]);
const sparse=M.groups(d,rows.map(r=>r.p<r.x+2?r.y:null),v('x'));
assert(sparse.rows.every(e=>e.sensitivity.df<e.df));assert(sparse.pairs.every(e=>e.sensitivity.pHolm>=e.pHolm&&e.sensitivity.se===e.se));
const zero=M.groups(d,rows.map(r=>r.p===0?r.y:null),v('x'));assert(zero.rows.every(e=>e.supportDf===0&&e.sensitivity.noInference));assert(zero.pairs.every(e=>e.sensitivity.noInference));assert(zero.conservativeTest.noInference);
assert(cor.m>0&&cor.lo<cor.m&&cor.hi>cor.m);
assert(cross.p>=0&&cross.p<=1&&cross.cells.length===6);
assert.equal(gr.pairs.length,3); assert(gr.pairs.every(p=>p.pHolm>=p.p));
near(c.equal.m,c.rows.reduce((s,r)=>s+r.m,0)/2);
near(g.equal.m,g.rows.reduce((s,r)=>s+r.m,0)/2);
assert(c.rows.every(r=>r.best>=1&&r.worst<=2&&r.best<=r.worst));
assert(c.rows.every(r=>r.best<=r.rank&&r.rank<=r.worst));
const ties=M.countries(d,rows.map(()=>0));
assert(ties.rows.every(r=>r.rank===1&&r.tied&&r.best===1&&r.worst===2));
assert.equal(ties.ranking.nonEstimablePairs,1);
const single=M.countries(M.design(v('w'),v('h'),v('p'),rows.map(()=> 'C')),v('y'));
assert.equal(single.ranking.k,1);assert.equal(single.ranking.pairs,0);
assert.deepEqual(M.holm([.01,.04,.03]),[.03,.06,.06]);
const d2=M.design(v('w').map(w=>10*w),v('h'),v('p'),v('c'));
near(M.cross(d2,v('x'),v('g')).F,cross.F);near(M.correlation(d2,v('x'),v('y')).se,cor.se);
assert.throws(()=>M.design([1,1],[1,1],[1,1],['A','A']),/única PSU/);
assert.throws(()=>M.cross(d,v('g'),v('g')),/celdas/);
assert(M.claim({m:0,se:.1,df:40,lo:-.2,hi:.2},0,.3,'equiv').verdict.includes('respaldada'));
assert(M.claim({m:0,se:.1,df:40,lo:-.2,hi:.2},0,.05,'equiv').verdict.includes('no demostrada'));
{const yy=rows.map((r,i)=>r.g==='A'?5:(i%4===1?0:10)),e=M.distribution(d,yy,v('g'),'A','B',0,10,[0,5,10]);
 near(e.rows[0].parts[1].m,1);near(e.rows[1].parts[1].m,0);assert(e.rows.every(r=>Math.abs(r.distribution.reduce((s,v)=>s+v.prop,0)-1)<1e-12));
 assert(e.pairs.every(p=>p.noInference));assert.throws(()=>M.distribution(d,yy,v('g'),'A','B',10,0,[0,5,10]));}
{const e=M.distribution(d,v('x'),v('g'),'A','B',0,2,[0,1,2]),rev=M.distribution(d,v('x'),v('g'),'B','A',0,2,[0,1,2]);e.pairs.forEach((p,i)=>{near(p.m,-rev.pairs[i].m);if(!p.noInference){near(p.se,rev.pairs[i].se);near(p.pHolm,rev.pairs[i].pHolm);}});}
assert.equal(M.claim({m:0,se:0,df:40},0,.3,'equiv').noInference,true);
const exact=S.qt(.95,40)*.1;assert.equal(M.claim({m:0,se:.1,df:40},0,exact,'equiv').verdict,'Equivalencia no demostrada');
const eq=M.gapEquivalence(d,v('y'),v('g'),'A','B',.8),er=M.gapEquivalence(d,v('y'),v('g'),'B','A',.8);near(eq.estimate.m,-er.estimate.m);near(eq.pTOST,er.pTOST);near(eq.pL,er.pU);assert(eq.pTOST>=0&&eq.pTOST<=1);
const ep=M.gapEquivalence(d,v('x').map(x=>Number(x===0)),v('g'),'A','B',.1,true);assert(ep.proportion);assert.equal(M.gapEquivalence(d,rows.map(()=>1),v('g'),'A','B',.1,true).noInference,true);
const tr=M.trend(v('w').concat(v('w')),v('h').concat(v('h')),v('p').concat(v('p')),v('c').concat(v('c')),rows.map(()=>10).concat(rows.map(()=>11)),v('y').concat(v('y').map(x=>x+1)));
assert.equal(tr.df,84);assert.equal(tr.pairs.length,2);tr.pairs.forEach(e=>near(e.m,1));
const adj=M.adjustedMeans(v('w'),v('h'),v('p'),v('c'),v('y'),v('g'),'A','B',v('x'));
near(adj.gap.m,adj.A.m-adj.B.m);
assert(adj.gap.se>0&&adj.n===rows.length);
const ob=M.decomposition(d,v('y'),v('g'),'A','B',[{name:'x',v:v('x')}]);
near(ob.components[0].m,ob.components[1].m+ob.components[2].m);near(ob.V[0][0],ob.V[1][1]+ob.V[2][2]+2*ob.V[1][2]);
const rev=M.decomposition(d,v('y'),v('g'),'B','A',[{name:'x',v:v('x')}]);ob.components.forEach((e,i)=>{near(e.m,-rev.components[i].m);near(e.se,rev.components[i].se);});
assert.throws(()=>M.decomposition(d,v('y'),v('g'),'A','B',[{name:'duplicado',v:v('g'),categorical:true}]));
let partition;const pred=M.holdout(d,v('y'),v('x'),a=>partition=a);assert(pred.rmse<pred.baselineRMSE&&pred.test>30);
const psuKey=i=>JSON.stringify([rows[i].c,rows[i].h,rows[i].p]),trainPSU=new Set(partition.train.map(psuKey));assert(partition.test.every(i=>!trainPSU.has(psuKey(i))));assert.equal(partition.train.length+partition.test.length,rows.length);
const clusterAudit=[];const cluster=M.clusterStability(d,v('x'),v('y'),3,a=>clusterAudit.push(a));assert(cluster.replicates===12&&cluster.median<=1&&cluster.median>=-1);assert.equal(clusterAudit.length,cluster.replicates);assert(clusterAudit.every(a=>a.cells.flat().reduce((s,v)=>s+v,0)===cluster.test));
// Verify real ESS using a small independent fixture in addition to deterministic synthetic cases.
const csv=fs.readFileSync(require('node:path').join(__dirname,'../data/ess11_europa.csv'),'utf8').trim().split(/\r?\n/);
const header=csv.shift().split(','), es=csv.filter(l=>l.startsWith('ES,')).map(l=>Object.fromEntries(l.split(',').map((x,i)=>[header[i],x===''?null:x])));
const cv=k=>es.map(r=>r[k]), nv=k=>cv(k).map(x=>x===null?null:Number(x));
const dd=M.design(nv('anweight'),cv('stratum'),cv('psu'),cv('cntry'));
const rr=M.correlation(dd,nv('edad'),nv('ppltrst'));
assert(rr.n>1000&&Number.isFinite(rr.se)&&rr.se>0);
const ct=M.cross(dd,cv('sexo'),cv('fuma'));assert(Number.isFinite(ct.F)&&ct.n>1000);
const ordinal=M.ordinal(dd,nv('polintr'),nv('edad'));
assert(ordinal.n>1000&&ordinal.se>0&&ordinal.diagnostic.p>=0&&ordinal.diagnostic.p<=1);
if(process.argv[2]==='--dump') {
  const text=['c,h,p,x,g,y,w',...rows.map(r=>[r.c,r.h,r.p,r.x,r.g,r.y,r.w].join(','))].join('\n');
  fs.writeFileSync(process.argv[3],text);
  fs.writeFileSync(process.argv[4],JSON.stringify({cor,cross,gr,c,g,adj,ordinal,dist,eq,ep,ob,sparse,pred,partition,cluster,clusterAudit}));
}
console.log('Inferencia avanzada: comprobaciones superadas');
