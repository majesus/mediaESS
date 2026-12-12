// Regresión de motor de la auditoría post-PR 92 (sobre a2c3bf6): E1, E2, E4, U1 (cifras) y E3, E5.
// Reproduce los bloques de la sección 4 del informe. Uso: node tests/auditoria-post92.test.js
const assert=require('node:assert/strict'), S=require('../assets/js/stats.js'), M=require('../assets/js/survey2.js');
const near=(a,b,t=1e-9,m='')=>assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),m+' '+a+' ≠ '+b);
const I=Array.from({length:40},(_,i)=>i);
function caso(c,shift){
  const a=I.map(i=>Number(i>=20)), b=I.map(i=>c==='duplicado'?a[i]:Math.floor(i/10)%2);
  const y=I.map(i=>(shift||(c==='traslado'?1e9:0))+(c==='perfecto'?0:c==='pequeño'?1e-6*(i%5):i%5)+Math.floor(i/10)-(c==='umbral'?.05*b[i]:0));
  const terms=[a,b,I.map(i=>a[i]*b[i])].map(v=>({cols:[v]}));
  return {full:S.lmSequential(y,terms),add:S.lmSequential(y,terms.slice(0,2)),onlyA:S.lmSequential(y,terms.slice(0,1))};
}
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
// Caso base, contrastado con R: anova(aov(y ~ a*b)) → F_B = 4,5 (1; 36), p = 0,040848; R² = 0,3846;
// anova(lm(y ~ a), lm(y ~ a + b)) → F = 4,625 (1; 37), p = 0,038111 (tests/post92-reference.R).
const base=caso('base');
near(base.full.rows[1].F,4.5,1e-12,'F de B');near(base.full.rows[1].p,0.04084847169,1e-9,'p de B');near(base.full.r2,50/130,1e-12,'R²');
near(base.full.rows[1].eta2p,10/90,1e-12,'η²p de B');near(S.compareModels(base.onlyA,base.add).p,0.03811099108,1e-9,'p anidada');n+=5;
ok(!base.full.noInference&&base.full.res.df===36&&near(base.full.res.ss,80,1e-12)===undefined,'base estimable con SC residual 80');
// E2: invariancia ante traslación, con y sin interacción, con varias constantes.
for(const sh of [1e3,1e6,1e9,-1e9,1e12]){
  const t=caso('traslado',sh);
  for(const k of ['full','add']){const B=base[k],T=t[k];
    T.rows.forEach((r,j)=>{near(r.F,B.rows[j].F,1e-6,'E2 F '+k+' '+sh);near(r.p,B.rows[j].p,1e-6,'E2 p');near(r.eta2p,B.rows[j].eta2p,1e-6,'E2 η²p');ok(r.F>=0&&r.eta2p>=0&&r.eta2p<=1,'E2 límites');});
    near(T.r2,B.r2,1e-6,'E2 R² '+k);near(T.res.ss,B.res.ss,1e-6,'E2 SC residual');}
  near(S.compareModels(t.onlyA,t.add).p,S.compareModels(base.onlyA,base.add).p,1e-6,'E2 p anidada');n+=4;
}
// E1: ajuste perfecto → sin F, p ni η² parcial; propaga a la comparación anidada.
const per=caso('perfecto');
ok(per.full.noInference&&/coinciden|residual/.test(per.full.reason),'E1 noInference con motivo');
ok(per.full.rows.every(r=>Number.isNaN(r.F)&&Number.isNaN(r.p)&&Number.isNaN(r.eta2p)),'E1 sin F, p ni η²p');
ok(per.add.noInference===false||per.add.noInference===true,'E1 aditivo definido');
const cmpP=S.compareModels(per.onlyA,per.full);ok(Number.isNaN(cmpP.p)&&cmpP.noInference,'E1 comparación anidada sin p');
// Control: variación pequeña pero real (1e-6) sigue siendo estimable y escala igual que la base.
const peq=caso('pequeño');ok(!peq.full.noInference&&isFinite(peq.full.rows[1].p),'E1 control con variación pequeña estimable');
// Y constante: sin inferencia y R² no definido.
const cst=S.lmSequential(I.map(()=>5),[{cols:[I.map(i=>Number(i>=20))]}]);ok(cst.noInference&&Number.isNaN(cst.r2),'E1 Y constante');
// E4: factor duplicado → 0 gl, aliased, sin F, p ni η²p.
const dup=caso('duplicado');ok(dup.full.rows[1].df===0&&dup.full.rows[1].aliased&&Number.isNaN(dup.full.rows[1].eta2p)&&Number.isNaN(dup.full.rows[1].p),'E4 B aliased');
ok(!dup.full.rows[0].aliased&&isFinite(dup.full.rows[0].p),'E4 A sigue estimable');
// E4: pérdida parcial de rango (B de tres niveles con dos que reproducen A) y celda vacía en la interacción.
{const a=I.map(i=>Number(i>=20)),b3=I.map(i=>i<20?0:(i%2?1:2)),y=I.map(i=>i%5+(i%3));
 const D=S.dummies(b3,3),A=S.dummies(a,2),m=S.lmSequential(y,[{cols:A},{cols:D},{cols:S.interaction(A,D)}]);
 ok(m.rows[1].df===1&&!m.rows[1].aliased&&isFinite(m.rows[1].p),'E4 rango parcial: 1 de 2 gl');ok(m.rows[2].df===0&&m.rows[2].aliased,'E4 interacción sin celdas cruzadas: 0 gl');}
// U1: umbral, las dos p cruzan 0,05 (por eso la tarjeta solo muestra la del modelo elegido).
const um=caso('umbral');near(um.full.rows[1].p,0.05139,2e-4,'U1 p modelo con interacción');near(S.compareModels(um.onlyA,um.add).p,0.04822,2e-4,'U1 p anidada');n+=2;
// E3: Francia sin Y válida queda excluida con motivo; el resultado coincide con España sola.
{const J=Array.from({length:160},(_,i)=>i),rows=J.map(i=>[i<80?'ES':'FR',1,i+1,1,i%2?'A':'B',i<80?i%7+.87*(i%2):null,i%11]),col=j=>rows.map(r=>r[j]);
 const r=M.adjustedMeans(col(3),col(1),col(2),col(0),col(5),col(4),'A','B',col(6));
 ok(JSON.stringify(r.countries)==='["ES"]'&&r.selectedCountries.join()==='ES,FR','E3 países efectivos y seleccionados');
 ok(r.excludedCountries.length===1&&r.excludedCountries[0].country==='FR'&&/respuestas válidas de Y/.test(r.excludedCountries[0].reason),'E3 motivo de exclusión de Francia');
 ok(r.n===80&&r.warnings.some(w=>/Francia|FR/.test(w)),'E3 n = 80 y aviso');
 const K=J.slice(0,80),es=M.adjustedMeans(K.map(i=>rows[i][3]),K.map(i=>rows[i][1]),K.map(i=>rows[i][2]),K.map(i=>rows[i][0]),K.map(i=>rows[i][5]),K.map(i=>rows[i][4]),'A','B',K.map(i=>rows[i][6]));
 near(r.gap.m,es.gap.m,1e-12,'E3 estimación');near(r.gap.se,es.gap.se,1e-12,'E3 EE');ok(r.gap.df===es.gap.df,'E3 gl');
 // Falta la covariable en Francia en lugar de Y.
 const rz=M.adjustedMeans(col(3),col(1),col(2),col(0),rows.map((q,i)=>i<80?q[5]:i%7),col(4),'A','B',rows.map((q,i)=>i<80?q[6]:null));
 ok(rz.countries.join()==='ES'&&/covariable/.test(rz.excludedCountries[0].reason),'E3 exclusión por covariable');}
// E5: brechas positiva, negativa y nula con igual peso y sin incertidumbre estimable.
{const J=Array.from({length:80},(_,i)=>i),d=M.design(J.map(()=>1),J.map(()=>1),J,J.map(i=>i<40?'ES':'FR'));
 for(const [hi,lo,exp] of [[7,4,3],[4,7,-3],[5,5,0]]){const e=M.standardizedGap(d,J.map(i=>i%2?hi:lo),J.map(i=>i%2?'A':'B'),'A','B').equal;
   ok(Object.is(e.m+0,exp+0)||Math.abs(e.m-exp)<1e-12,'E5 brecha con igual peso '+exp+': '+e.m);ok(!isFinite(e.p)&&!isFinite(e.lo),'E5 sin IC ni p');}}
console.log('auditoria-post92: '+n+' comprobaciones superadas');
