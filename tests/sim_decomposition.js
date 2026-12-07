// Oaxaca–Blinder bajo dos modelos lineales de grupo conocidos. Una covariable binaria
// con distinta composición; la pendiente común es la media de las dos pendientes cuando
// P(A)=P(B)=.5 y Var(X|A)=Var(X|B). Pesos positivos independientes y efecto de conglomerado.
const M=require('../assets/js/survey2.js'),ML=require('../assets/js/ml.js'),assert=require('node:assert/strict');
const rng=ML.rng(96261207),norm=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng()),R=2000;
for(const P of [4,12]){
  const H=6,N=16,alphaA=2,alphaB=1.5,bA=1.1,bB=.8,pA=.7,pB=.3,delta=alphaA-alphaB+bA*pA-bB*pB,C=(pA-pB)*(bA+bB)/2,truth=[delta,C,delta-C];
  let valid=0,invalid=0,hits=[0,0,0],bias=[0,0,0];
  for(let r=0;r<R;r++){
    const Y=[],G=[],X=[],W=[],Hh=[],Pp=[],countries=[];
    for(let h=0;h<H;h++)for(let p=0;p<P;p++){
      const u=.6*norm();for(let i=0;i<N;i++){const a=rng()<.5,x=Number(rng()<(a?pA:pB));G.push(a?'A':'B');X.push(x);Y.push((a?alphaA:alphaB)+(a?bA:bB)*x+u+norm());W.push(.5+rng());Hh.push(h);Pp.push(p);countries.push('S');}
    }
    let e;try{e=M.decomposition(M.design(W,Hh,Pp,countries),Y,G,'A','B',[{name:'x',v:X}]);}catch(_){invalid++;continue;}
    if(e.components.some(q=>q.noInference)){invalid++;continue;}valid++;
    e.components.forEach((q,j)=>{bias[j]+=q.m-truth[j];if(q.lo<=truth[j]&&truth[j]<=q.hi)hits[j]++;});
  }
  assert(valid>.95*R);console.log(JSON.stringify({H,P,N,R,valid,invalid,truth,bias:bias.map(v=>v/valid),coverage:hits.map(v=>v/valid),mcse:hits.map(v=>Math.sqrt((v/valid)*(1-v/valid)/valid))}));
}
