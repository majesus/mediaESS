// Sensibilidad de los gl a la concentración de casos de un dominio en PSU.
// Varianza de Taylor idéntica (incluye PSU sin contribución); cambia solo el cuantil t.
const S=require('../assets/js/stats.js'),ML=require('../assets/js/ml.js'),assert=require('node:assert/strict');
const rng=ML.rng(76261207),norm=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng()),R=3000;
for(const scenario of [{H:4,P:5,keep:2},{H:4,P:8,keep:3},{H:10,P:4,keep:2},{H:6,P:6,keep:1},{H:6,P:6,keep:3,unequal:true},{H:6,P:6,keep:4,hetero:true}]){
  const {H,P,keep,unequal,hetero}=scenario;let n=0,cover=0,coverDomain=0,validDomain=0;
  for(let r=0;r<R;r++){
    const y=[],w=[],h=[],c=[],dom=[];
    for(let j=0;j<H;j++)for(let p=0;p<P;p++){
      const u=norm()*(hetero?1+j/H:1);
      for(let i=0;i<12;i++){const x=Number(rng()<.5);y.push(u+norm()+x);w.push(unequal?(x?3:1):.5+rng());h.push(j);c.push(p);dom.push(p<keep);}
    }
    const e=S.svyMean(y,w,h,c,dom),truth=unequal?.75:.5;if(!e||!Number.isFinite(e.se)||!(e.se>0))continue;n++;
    if(Math.abs(e.m-truth)<=S.qt(.975,e.df)*e.se)cover++;
    const df=e.nPsuValid-H;if(df>0){validDomain++;if(Math.abs(e.m-truth)<=S.qt(.975,Math.min(df,e.df))*e.se)coverDomain++;}
  }
  const rate=(c,n)=>n?{coverage:c/n,mcse:Math.sqrt((c/n)*(1-c/n)/n)}:null;
  assert(n>.99*R);console.log(JSON.stringify({scenario,R,n,fullDf:rate(cover,n),domainDf:rate(coverDomain,validDomain),domainNotEstimable:R-validDomain}));
}
