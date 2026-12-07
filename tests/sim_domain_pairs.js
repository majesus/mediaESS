// Calibración de la regla editorial conservadora para diferencias y familia Holm.
// Varianza Taylor con todas las PSU; únicamente gl mínimos de soporte.
const assert=require('node:assert/strict'),M=require('../assets/js/survey2.js'),ML=require('../assets/js/ml.js');
const rng=ML.rng(61207),norm=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng()),R=2000;
for(const overlap of [true,false])for(const shift of [0,.5]){
 let ref=0,con=0,globalRef=0,globalCon=0,unavailable=0;
 for(let r=0;r<R;r++){
  const y=[],w=[],h=[],p=[],c=[],g=[];
  for(let j=0;j<6;j++)for(let k=0;k<8;k++){const u=norm();for(let i=0;i<12;i++){const a=i%3,ok=overlap?k<3+a:k>=2*a&&k<2*a+2;y.push(ok?u+norm()+(a===0?shift:0):null);w.push(.5+rng());h.push(j);p.push(k);c.push('ES');g.push('G'+a);}}
  const out=M.groups(M.design(w,h,p,c),y,g),a=out.pairs.some(q=>q.pHolm<.05),b=out.pairs.some(q=>q.sensitivity.pHolm<.05);
  assert(!b||a,'la sensibilidad no puede introducir un rechazo nuevo');ref+=a;con+=b;globalRef+=out.test.p<.05;globalCon+=out.conservativeTest.p<.05;unavailable+=out.pairs.some(q=>q.sensitivity.noInference);
 }
 console.log(JSON.stringify({overlap,shift,R,reference:ref/R,conservative:con/R,globalReference:globalRef/R,globalConservative:globalCon/R,unavailable}));
}
