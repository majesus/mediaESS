// Validación por simulación de las aproximaciones de grados de libertad (D-pendiente).
// Genera muestras con estratos y conglomerados bajo H0 conocida (semilla fija) y mide, con el motor real (Stats.svyMean, diffIndep, waldEqual, holmAdjust):
//  S1/S2 cobertura del IC 95 % con t(gl de diseño) frente a la normal; S3 error tipo I de la diferencia entre dos países (t con el menor gl) frente a z;
//  S4 error tipo I del Wald F de igualdad entre K países (gl del denominador = suma) frente a χ²; S5 FWER de Holm sobre los pares de K países.
const assert=require('node:assert/strict'),S=require('../assets/js/stats.js');
let st=20261206;const rnd=()=>{st|=0;st=st+0x6D2B79F5|0;let t=Math.imul(st^st>>>15,1|st);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const norm=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(2*Math.PI*rnd());
// una muestra: H estratos, n PSU por estrato, m personas por PSU; efecto de PSU con CCI = icc; media verdadera mu; pesos U(0,5; 1,5) independientes
function sample(H,n,m,icc,mu,sd){const su=Math.sqrt(icc)*sd,se=Math.sqrt(1-icc)*sd,y=[],w=[],h=[],c=[],pi=[];let id=0;
  for(let a=0;a<H;a++)for(let p=0;p<n;p++){const u=su*norm();id++;for(let i=0;i<m;i++){y.push(mu+u+se*norm());w.push(.5+rnd());h.push(a);c.push(id);pi.push(p);}}
  return {y,w,h,c,pi};}
const est=(s)=>S.svyMean(s.y,s.w,s.h,s.c);
const rate=(k,R)=>k/R;
const out=[];const report=(s)=>{out.push(s);console.log(s);};
// ---- S1/S2: cobertura del IC 95 %
for(const [H,n,label] of [[4,2,'gl = 4 (4 estratos × 2 PSU)'],[4,5,'gl = 16 (4 estratos × 5 PSU)'],[10,4,'gl = 30 (10 estratos × 4 PSU)']]){
  const R=4000;let covT=0,covZ=0;for(let r=0;r<R;r++){const e=est(sample(H,n,15,.25,0,1));assert(e.df===H*(n-1));
    if(Math.abs(e.m)<=S.qt(.975,e.df)*e.se)covT++;if(Math.abs(e.m)<=1.959964*e.se)covZ++;}
  report('S1 cobertura IC 95 % · '+label+': t = '+(100*covT/R).toFixed(1)+' %, normal = '+(100*covZ/R).toFixed(1)+' % ('+R+' réplicas)');
  assert(covT>covZ,'t cubre más que la normal');
  if(H*(n-1)>=16)assert(covT/R>=.925,'cobertura con t ≥ 92,5 % con gl ≥ 16: '+covT/R);
  else assert(covT/R>=.88,'cobertura con t ≥ 88 % con gl = 4: '+covT/R);
}
// ---- S3: diferencia entre dos países con la misma media verdadera: t con el menor gl frente a z
{const R=4000;let rt=0,rz=0;for(let r=0;r<R;r++){const a=est(sample(4,2,15,.25,0,1)),b=est(sample(4,6,15,.25,0,1)),d=S.diffIndep(a,b);if(d.p<.05)rt++;if(Math.abs(d.z)>1.959964)rz++;}
  report('S3 error tipo I, dos países con gl 4 y 20: t con el menor gl = '+(100*rt/R).toFixed(1)+' %, z = '+(100*rz/R).toFixed(1)+' %');
  assert(rt<rz,'t es más conservadora que z');assert(rt/R<=.075,'error tipo I de la t ≤ 7,5 %: '+rt/R);}
// ---- S4: Wald de igualdad entre K países con la misma media. F de Welch (el que usa la consola) frente a F(K−1, Σ gl) (el anterior) y χ² asintótico
for(const [K,H,n,sds] of [[3,4,3,[1,1,1]],[5,4,3,[1,1,1,1,1]],[5,4,3,[.5,1,2,1,.7]],[8,4,3,Array(8).fill(1)],[5,10,4,[1,1,1,1,1]]]){
  const R=3000;let rW=0,rS=0,rC=0;for(let r=0;r<R;r++){const es=sds.map(sd=>est(sample(H,n,15,.25,0,sd)));
    const ms=es.map(e=>e.m),ses=es.map(e=>e.se),dfs=es.map(e=>e.df),wF=S.waldEqual(ms,ses,dfs),wC=S.waldEqual(ms,ses);
    const pSuma=S.pF(wF.stat/(K-1),K-1,dfs.reduce((a,b)=>a+b,0));
    if(wF.p<.05)rW++;if(pSuma<.05)rS++;if(wC.p<.05)rC++;}
  report('S4 error tipo I, igualdad entre '+K+' países (gl '+H*(n-1)+' cada uno, sd '+sds.join('/')+'): F de Welch = '+(100*rW/R).toFixed(1)+' %, F(K−1, Σ gl) = '+(100*rS/R).toFixed(1)+' %, χ² = '+(100*rC/R).toFixed(1)+' %');
  assert(rW/R>=.035&&rW/R<=.068,'error tipo I del F de Welch cercano a 5 %: '+rW/R);assert(rC>=rW,'χ² es más liberal que Welch');}
// ---- S5: FWER de Holm sobre los 6 pares de 4 países (t con el menor gl), todas las medias iguales
{const R=3000,K=4;let fw=0,fb=0;for(let r=0;r<R;r++){const es=[];for(let k=0;k<K;k++)es.push(est(sample(4,3,15,.25,0,1)));const ps=[];
    for(let i=0;i<K;i++)for(let j=i+1;j<K;j++)ps.push(S.diffIndep(es[i],es[j]).p);
    if(S.holmAdjust(ps).some(p=>p<.05))fw++;if(ps.some(p=>p*ps.length<.05))fb++;}
  report('S5 FWER sobre 6 pares de 4 países: Holm = '+(100*fw/R).toFixed(1)+' %, Bonferroni = '+(100*fb/R).toFixed(1)+' %');
  assert(fw/R<=.075,'FWER de Holm ≤ 7,5 %: '+fw/R);assert(fw>=fb,'Holm no es más estricto que Bonferroni');}
// ---- S6 (limitación medida): estimación de un subdominio concentrado en pocas PSU. El motor usa los gl del diseño completo (como R survey con degf(des));
// los gl de las PSU con datos del dominio cubren mejor. Se fija el comportamiento actual y se documenta la diferencia.
for(const [H,n,keep,lab] of [[4,5,2,'dominio en 2 de 5 PSU por estrato'],[4,8,3,'dominio en 3 de 8 PSU por estrato']]){
  const R=4000;let cd=0,cm=0;for(let r=0;r<R;r++){const s=sample(H,n,15,.25,0,1),e=S.svyMean(s.y,s.w,s.h,s.c,s.pi.map(p=>p<keep));
    if(Math.abs(e.m)<=S.qt(.975,e.df)*e.se)cd++;if(Math.abs(e.m)<=S.qt(.975,e.nPsuValid-H)*e.se)cm++;}
  report('S6 cobertura IC 95 % · '+lab+': gl de diseño ('+H*(n-1)+') = '+(100*cd/R).toFixed(1)+' %, gl de las PSU con datos ('+(H*keep-H)+') = '+(100*cm/R).toFixed(1)+' %');
  assert(cd/R>=.90,'cobertura con gl de diseño ≥ 90 %: '+cd/R);assert(cm>=cd,'los gl del dominio no cubren menos');}
console.log('Simulación de grados de libertad: criterios superados.');
