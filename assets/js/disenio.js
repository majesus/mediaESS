/* Contrastes de la consola (χ², t, ANOVA, correlación y proporción) con el diseño muestral del ESS.
 * Capa fina sobre Survey2 (linealización de Taylor de último conglomerado, política «fail»);
 * la referencia es R survey. Opera sobre vectores alineados con las filas del conjunto de datos:
 * w (anweight), h (stratum), p (psu), c (cntry) y las variables del contraste, con null para los perdidos.
 * Los gl de diseño son los de todo el diseño seleccionado (degf(des)), como en Inferencia avanzada. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./survey2.js'),require('./stats.js'),require('./ml.js'));
  else root.DesignTests=factory(root.Survey2,root.Stats,root.ML);
})(typeof self!=='undefined'?self:this,function(M,S,ML){
  'use strict';
  const num=v=>typeof v==='number'&&Number.isFinite(v), sum=a=>a.reduce((s,v)=>s+v,0);
  const des=c=>M.design(c.w,c.h,c.p,c.c);
  const fail=m=>{throw new Error(m);};

  /* Tabla de contingencia: F de Rao–Scott de segundo orden (svychisq(statistic = "F")). */
  function chi(c){
    const d=des(c), r=M.cross(d,c.x,c.y);
    return {kind:'chi',F:r.F,df1:r.df1,df2:r.df2,p:r.p,conservativeTest:r.conservativeTest,v:r.v,n:r.n,df:d.df,cells:r.cells,N:d.n};
  }

  /* Dos o más grupos: F de Wald del contraste conjunto (regTermTest con df = degf), medias de dominio y
   * pares con IC simultáneo de Bonferroni y p de Holm. g es un vector de etiquetas (null fuera de los grupos). */
  function groups(c){
    const d=des(c), r=M.groups(d,c.y,c.g), valid=[];
    for(let i=0;i<d.n;i++) if(num(c.y[i])&&c.g[i]!==null&&c.g[i]!==undefined&&c.g[i]!=='') valid.push(i);
    const sw=sum(valid.map(i=>c.w[i])), gm=sum(valid.map(i=>c.w[i]*c.y[i]))/sw;
    let ssb=0, sst=sum(valid.map(i=>c.w[i]*(c.y[i]-gm)**2));
    r.rows.forEach(row=>{
      const ix=valid.filter(i=>c.g[i]===row.label), w=sum(ix.map(i=>c.w[i]));
      row.sw=w; row.sd=Math.sqrt(sum(ix.map(i=>c.w[i]*(c.y[i]-row.m)**2))/w*ix.length/Math.max(1,ix.length-1));
      ssb+=w*(row.m-gm)**2;
    });
    return {kind:'groups',rows:r.rows,pairs:r.pairs,test:r.test,conservativeTest:r.conservativeTest,F:r.test.stat,q:r.test.q,p:r.test.p,n:r.n,df:r.df,gm,eta2:sst>0?ssb/sst:NaN};
  }

  /* Dos grupos a y b: diferencia a − b con IC 95 %, F de Wald (= t²) y d de Cohen ponderada (descriptiva). */
  function two(c){
    const g=c.g.map(v=>v===c.a||v===c.b?v:null), r=groups({...c,g});
    if(r.rows.length!==2) fail('Cada grupo necesita al menos dos observaciones.');
    const A=r.rows.find(x=>x.label===c.a), B=r.rows.find(x=>x.label===c.b);
    if(!A||!B) fail('Cada grupo necesita al menos dos observaciones.');
    const pr=r.pairs[0], s=pr.a===c.a?1:-1;
    const diff=s*pr.m, ci=s>0?[pr.lo,pr.hi]:[-pr.hi,-pr.lo];
    const sp=Math.sqrt(((A.n-1)*A.sd**2+(B.n-1)*B.sd**2)/(A.n+B.n-2));
    return {kind:'two',rows:[A,B],pairs:r.pairs,test:r.test,conservativeTest:r.conservativeTest,diff,se:pr.se,ci,F:r.F,p:r.p,df:r.df,n:r.n,d:sp>0?diff/sp:NaN,sd:sp};
  }

  /* Correlación de Pearson ponderada: IC delta en escala de Fisher (svycontrast sobre momentos). */
  function cor(c){
    const d=des(c), r=M.correlation(d,c.x,c.y);
    let sw=0,mx=0,my=0;
    for(let i=0;i<d.n;i++) if(num(c.x[i])&&num(c.y[i])){sw+=c.w[i];mx+=c.w[i]*c.x[i];my+=c.w[i]*c.y[i];}
    mx/=sw;my/=sw;let sxy=0,sxx=0;
    for(let i=0;i<d.n;i++) if(num(c.x[i])&&num(c.y[i])){sxy+=c.w[i]*(c.x[i]-mx)*(c.y[i]-my);sxx+=c.w[i]*(c.x[i]-mx)**2;}
    const b=sxy/sxx;
    return {kind:'cor',r:r.m,m:r.m,se:r.se,t:r.t,ci:[r.lo,r.hi],p:r.p,sensitivity:r.sensitivity,n:r.n,kish:r.kish,df:d.df,b,a:my-b*mx,mx,my};
  }

  /* Proporción frente a p0: estimación ponderada con IC logit (svyciprop) y t de Wald en la misma escala logit, con gl de diseño:
     t = (logit p̂ − logit p0) / [EE / (p̂(1 − p̂))]. Así p < 0,05 si y solo si el IC 95 % excluye p0. */
  function bin(c){
    const d=des(c), m=M.means(d,[c.ind]), e=M.contrast(m,[1]), p=e.m, se=e.se;
    if(!(p>0&&p<1)) fail('Proporción en el límite: intervalo no estimable.');
    const q=S.qt(.975,d.df), l=Math.log(p/(1-p)), dl=q*se/(p*(1-p));
    const t=(l-Math.log(c.p0/(1-c.p0)))*p*(1-p)/se;
    let pv=S.pT2(t,d.df);
    if(c.alt==='greater') pv=t>0?pv/2:1-pv/2; else if(c.alt==='less') pv=t<0?pv/2:1-pv/2;
    const inv=z=>1/(1+Math.exp(-z));
    // A02: con alternativa unilateral el p es unilateral y el intervalo dual es el límite unilateral del 95 % (t(0,95)), no el IC bilateral.
    const one=c.alt==='greater'||c.alt==='less', q1=S.qt(.95,d.df), bound=one?{side:c.alt==='greater'?'lower':'upper',value:inv(l+(c.alt==='greater'?-1:1)*q1*se/(p*(1-p)))}:null;
    const df=Math.min(d.df,m.supportDf[0]),q2=df>0?S.qt(one?.95:.975,df):NaN,s2=q2*se/(p*(1-p));let p2=df>0?S.pT2(t,df):NaN;if(c.alt==='greater')p2=t>0?p2/2:1-p2/2;else if(c.alt==='less')p2=t<0?p2/2:1-p2/2;
    const sLo=c.alt==='less'?0:inv(l-s2), sHi=c.alt==='greater'?1:inv(l+s2);
    return {kind:'bin',est:p,m:p,se,ci:[inv(l-dl),inv(l+dl)],alt:c.alt||'two.sided',bound,t,p:pv,sensitivity:{m:p,se,df,lo:sLo,hi:sHi,p:p2,noInference:df<=0},df:d.df,n:m.n[0],kish:m.kish[0],h:2*Math.asin(Math.sqrt(p))-2*Math.asin(Math.sqrt(c.p0))};
  }

  /* Dos factores categóricos con diseño: svyglm(Y ~ A + B [+ A:B]) y F de Wald por término (regTermTest, gl de
   * residuo del modelo). a y b son etiquetas; la/lb fijan el orden de niveles (el primero es la referencia). */
  function anova2(c){
    const d=des(c), sh=c.h.map((v,i)=>JSON.stringify([c.c[i],v])), ix=[];
    for(let i=0;i<d.n;i++) if(num(c.y[i])&&c.a[i]!=null&&c.b[i]!=null) ix.push(i);
    const la=c.la.filter(l=>ix.some(i=>c.a[i]===l)), lb=c.lb.filter(l=>ix.some(i=>c.b[i]===l));
    if(la.length<2||lb.length<2) fail('Cada factor necesita al menos dos niveles con datos.');
    const colA=i=>la.slice(1).map(l=>Number(c.a[i]===l)), colB=i=>lb.slice(1).map(l=>Number(c.b[i]===l));
    const fit=(f)=>{
      const X=ix.map(i=>[1,...f(i)]), r=ML.glm(ix.map(i=>c.y[i]),X,{family:'gaussian',w:ix.map(i=>c.w[i]),strata:ix.map(i=>sh[i]),psu:ix.map(i=>c.p[i]),fullStrata:sh,fullPsu:c.p});
      if(r.error||!Number.isFinite(r.df)) fail(r.error||'Modelo con diseño no estimable.');
      return r;
    };
    const na=la.length-1, nb=lb.length-1, rng=(a,k)=>Array.from({length:k},(_,i)=>a+i);
    const fA=fit(colA), fB=fit(colB), fAB=fit(i=>[...colA(i),...colB(i)]);
    const wald=(r,idx)=>{const w=ML.wald(r.coef.map(q=>q.b),r.V,idx,r.df);if(w.error)fail(w.error);return {F:w.stat,q:w.q,df:w.df,p:w.p};};
    const out={kind:'anova2',n:ix.length,la,lb,
      aAlone:wald(fA,rng(1,na)), bAlone:wald(fB,rng(1,nb)), bGivenA:wald(fAB,rng(1+na,nb)), aGivenB:wald(fAB,rng(1,na)),
      eta2B:(fA.deviance-fAB.deviance)/fA.deviance, eta2A:(fB.deviance-fAB.deviance)/fB.deviance, r2:fAB.r2};
    if(c.inter){
      const fI=fit(i=>{const a=colA(i),b=colB(i),x=[];a.forEach(u=>b.forEach(v=>x.push(u*v)));return [...a,...b,...x];});
      out.inter=wald(fI,rng(1+na+nb,na*nb)); out.r2=fI.r2;
    }
    // Medias de celda ponderadas con IC de diseño (gl de diseño completo); celdas con menos de 2 casos válidos se omiten.
    const cells=[]; la.forEach(x=>lb.forEach(z=>cells.push({a:x,b:z,dom:c.y.map((v,i)=>num(v)&&c.a[i]===x&&c.b[i]===z)})));
    const ok=cells.filter(q=>q.dom.filter(Boolean).length>=2);
    if(ok.length){
      const r=M.means(d,ok.map(()=>c.y),ok.map(q=>q.dom));
      ok.forEach((q,j)=>{const e=M.estimate(r.m[j],Math.sqrt(r.V[j][j]),d.df);q.n=r.n[j];q.psu=r.psu[j];q.thin=r.thin[j];q.m=e.m;q.lo=e.lo;q.hi=e.hi;});
    }
    out.cells=cells.map(q=>({a:q.a,b:q.b,n:q.n??q.dom.filter(Boolean).length,psu:q.psu,thin:q.thin,m:q.m,lo:q.lo,hi:q.hi}));
    return out;
  }

  /* Bondad de ajuste a proporciones iguales: F de Wald de H0: p_j = 1/k (j = 1..k−1) con la covarianza linealizada
   * de las proporciones ponderadas (regTermTest sobre svymean(~factor), gl = degf(des)). x son etiquetas, lv los niveles. */
  function gof(c){
    const d=des(c), lv=c.lv.filter(l=>c.x.includes(l)), k=lv.length;
    if(k<2) fail('La bondad de ajuste necesita al menos dos categorías con datos.');
    const ind=lv.map(l=>c.x.map(v=>v===null||v===undefined||v===''?null:Number(v===l))), r=M.means(d,ind.slice(0,k-1));
    const b=r.m.map(q=>q-1/k), w=ML.wald(b,r.V,b.map((_,i)=>i),d.df);
    if(w.error) fail(w.error);
    const all=M.means(d,ind);
    return {kind:'gof',F:w.stat,q:w.q,df:d.df,p:w.p,n:r.n[0],k,levels:lv,props:all.m,se:all.V.map((row,i)=>Math.sqrt(row[i]))};
  }

  /* Tercera variable (control e interacción) con diseño: svyglm(Y ~ Z + X [+ X:Z]) y F de Wald por término (regTermTest,
   * gl de residuo del modelo). x y z son {t:'cat'|'num', v:[...], lv:[niveles]}; y numérica. Una variable categórica entra con
   * dummies respecto al primer nivel con datos. η² parcial desde las devianzas ponderadas; r parcial = signo · √η² parcial (X numérica). */
  function ctl(c){
    const d=des(c), sh=c.h.map((v,i)=>JSON.stringify([c.c[i],v])), ix=[], ok=(sp,i)=>sp.t==='num'?num(sp.v[i]):sp.v[i]!=null&&sp.v[i]!=='';
    for(let i=0;i<d.n;i++) if(num(c.y[i])&&ok(c.x,i)&&ok(c.z,i)) ix.push(i);
    const lvx=c.x.t==='cat'?c.x.lv.filter(l=>ix.some(i=>c.x.v[i]===l)):null, lvz=c.z.t==='cat'?c.z.lv.filter(l=>ix.some(i=>c.z.v[i]===l)):null;
    if((lvx&&lvx.length<2)||(lvz&&lvz.length<2)) fail('Cada variable categórica necesita al menos dos niveles con datos.');
    const col=(sp,lv)=>i=>sp.t==='num'?[sp.v[i]]:lv.slice(1).map(l=>Number(sp.v[i]===l)), cx=col(c.x,lvx), cz=col(c.z,lvz);
    const fit=f=>{
      const X=ix.map(i=>[1,...f(i)]), r=ML.glm(ix.map(i=>c.y[i]),X,{family:'gaussian',w:ix.map(i=>c.w[i]),strata:ix.map(i=>sh[i]),psu:ix.map(i=>c.p[i]),fullStrata:sh,fullPsu:c.p});
      if(r.error||!Number.isFinite(r.df)) fail(r.error||'Modelo con diseño no estimable.');
      return r;
    };
    const qx=cx(ix[0]).length, qz=cz(ix[0]).length, rng=(a,k)=>Array.from({length:k},(_,i)=>a+i);
    const wald=(r,idx)=>{const w=ML.wald(r.coef.map(q=>q.b),r.V,idx,r.df);if(w.error)fail(w.error);return {F:w.stat,q:w.q,df:w.df,p:w.p};};
    const fX=fit(cx), fZ=fit(cz), fXZ=fit(i=>[...cz(i),...cx(i)]);
    const out={kind:'ctl',n:ix.length,lvx,lvz,
      xAlone:{...wald(fX,rng(1,qx)),eta2p:1-fX.deviance/fit(()=>[]).deviance},
      z:{...wald(fZ,rng(1,qz)),eta2p:NaN}, xGivenZ:{...wald(fXZ,rng(1+qz,qx)),eta2p:(fZ.deviance-fXZ.deviance)/fZ.deviance}};
    out.z.eta2p=1-fZ.deviance/fit(()=>[]).deviance;
    if(c.x.t==='num') out.rPartial=Math.sign(fXZ.coef[1+qz].b)*Math.sqrt(Math.max(0,out.xGivenZ.eta2p));
    if(c.inter){
      const fI=fit(i=>{const a=cz(i),b=cx(i),x=[];a.forEach(u=>b.forEach(v=>x.push(u*v)));return [...a,...b,...x];});
      out.inter={...wald(fI,rng(1+qz+qx,qz*qx)),eta2p:(fXZ.deviance-fI.deviance)/fXZ.deviance};
    }
    return out;
  }

  const kinds={chi,groups,two,cor,bin,anova2,gof,ctl};
  function test(kind,ctx){const f=kinds[kind];if(!f)fail('Contraste sin versión con diseño.');return f(ctx);}
  return {test,chi,groups,two,cor,bin,anova2,gof,ctl};
});
