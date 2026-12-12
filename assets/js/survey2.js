/* Survey inference for ESS: fixed weights and ultimate-cluster Taylor covariance.
 * The reference implementation is R survey. No inference without design IDs. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./stats.js'),require('./ml.js'));
  else root.Survey2=factory(root.Stats,root.ML);
})(typeof self!=='undefined'?self:this,function(S,ML){
  'use strict';
  const sum=a=>a.reduce((s,v)=>s+v,0), valid=v=>v!==null&&v!==undefined&&v!=='', num=v=>typeof v==='number'&&Number.isFinite(v);
  const fail=message=>{throw new Error(message);};
  const MIN_N=30,MIN_PSU=2;
  // H21: una fila sin error típico estimable (p. ej. variable constante en el dominio) no aborta el resto: se informa sin inferencia.
  const safe=(fn,m,df)=>{try{return fn();}catch(e){return {m,se:NaN,df,lo:NaN,hi:NaN,p:NaN,noInference:true,reason:e.message};}};
  // Familia planificada completa: los no estimables cuentan en m y su p ajustado es NaN (misma función que el resto de módulos).
  const holmFinite=rows=>{holm(rows.map(r=>r.p)).forEach((p,i)=>{rows[i].pHolm=p;});};
  function design(w, strata, psu, country) {
    let n=w.length, groups=new Map();
    if(!n||[strata,psu,country].some(a=>!a||a.length!==n)) fail('Diseño incompleto.');
    for(let i=0;i<n;i++){
      if(!num(w[i])||w[i]<=0||![strata[i],psu[i],country[i]].every(valid)) fail('Pesos o identificadores de diseño inválidos.');
      let h=JSON.stringify([country[i],strata[i]]), c=String(psu[i]);
      if(!groups.has(h)) groups.set(h,new Map());
      let m=groups.get(h); if(!m.has(c))m.set(c,[]);m.get(c).push(i);
    }
    let lonely=0,df=0; for(const m of groups.values()){if(m.size<2)lonely++;else df+=m.size-1;}
    if(lonely)fail('Hay '+lonely+' estratos con una única PSU. Se requiere decisión metodológica explícita.');
    if(df<1)fail('Sin grados de libertad de diseño.');
    return {w,n,groups,df,country};
  }
  function covariance(d,z){
    const k=z[0].length,V=Array.from({length:k},()=>Array(k).fill(0));
    for(const group of d.groups.values()){
      const m=group.size, t=[];
      for(const rows of group.values()){
        const a=Array(k).fill(0);for(const i of rows)for(let j=0;j<k;j++)a[j]+=z[i][j];t.push(a);
      }
      const avg=Array.from({length:k},(_,j)=>sum(t.map(a=>a[j]))/m);
      for(const a of t)for(let j=0;j<k;j++)for(let l=0;l<=j;l++)V[j][l]+=m/(m-1)*(a[j]-avg[j])*(a[l]-avg[l]);
    }
    for(let j=0;j<k;j++)for(let l=0;l<j;l++)V[l][j]=V[j][l];
    return V;
  }
  function means(d,values,domains){
    let k=values.length,n=Array(k).fill(0),sw=Array(k).fill(0),ss=Array(k).fill(0),sw2=Array(k).fill(0);
    for(let j=0;j<k;j++) for(let i=0;i<d.n;i++) if(num(values[j][i])&&(!domains||domains[j][i])){
      n[j]++;sw[j]+=d.w[i];sw2[j]+=d.w[i]**2;ss[j]+=d.w[i]*values[j][i];
    }
    if(n.some(x=>x<2))fail('Algún dominio tiene menos de dos respuestas válidas.');
    // H07: PSU con al menos una respuesta válida en cada dominio; base escasa = < 30 casos o < 2 PSU (aviso, no bloqueo)
    const psuN=Array(k).fill(0), strataN=Array(k).fill(0);
    for(const group of d.groups.values()) { const counts=Array(k).fill(0);for(const rows of group.values())for(let j=0;j<k;j++)if(rows.some(i=>num(values[j][i])&&(!domains||domains[j][i])))counts[j]++;counts.forEach((v,j)=>{psuN[j]+=v;if(v)strataN[j]++;}); }
    const thin=n.map((c,j)=>c<MIN_N||psuN[j]<MIN_PSU||psuN[j]<=strataN[j]);
    const m=ss.map((s,j)=>s/sw[j]), z=Array.from({length:d.n},(_,i)=>m.map((v,j)=>num(values[j][i])&&(!domains||domains[j][i])?d.w[i]*(values[j][i]-v)/sw[j]:0));
    return {m,V:covariance(d,z),n,psu:psuN,strata:strataN,supportDf:psuN.map((v,j)=>v-strataN[j]),thin,kish:sw.map((s,j)=>s*s/sw2[j]),sw,df:d.df};
  }
  function estimate(m,se,df,alpha=.05){
    if(!num(m)||!num(se)||se<=0||df<1)fail('Incertidumbre no estimable.');
    let q=S.qt(1-alpha/2,df);return {m,se,df,lo:m-q*se,hi:m+q*se,p:S.pT2(m/se,df)};
  }
  function contrast(r,a,alpha=.05){
    const m=sum(a.map((v,i)=>v*r.m[i])),v=sum(a.map((v,i)=>v*sum(a.map((u,j)=>u*r.V[i][j]))));
    return estimate(m,Math.sqrt(v),r.df,alpha);
  }
  // Sensibilidad conservadora: misma varianza Taylor, gl mínimos entre los dominios
  // que intervienen. No sustituye silenciosamente la referencia de diseño completo.
  function sensitivity(r,a,alpha=.05){
    const df=Math.min(r.df,...r.supportDf.filter((_,i)=>a[i]!==0));
    const m=sum(a.map((v,i)=>v*r.m[i]));
    return {...safe(()=>contrast({...r,df},a,alpha),m,df),policy:'min-gl-dominios',dfReference:r.df};
  }
  function correlation(d,x,y){
    const ok=x.map((v,i)=>num(v)&&num(y[i])), r=means(d,[x,y], [ok,ok]), mx=r.m[0],my=r.m[1];
    let xx=x.map((v,i)=>ok[i]?(v-mx)**2:null),yy=y.map((v,i)=>ok[i]?(v-my)**2:null), xy=x.map((v,i)=>ok[i]?(v-mx)*(y[i]-my):null);
    const m=means(d,[xx,yy,xy]), a=m.m[0],b=m.m[1],c=m.m[2];
    if(!(a>0&&b>0))fail('Variable constante.');
    let rho=c/Math.sqrt(a*b);if(Math.abs(rho)>=1-1e-12)fail('Correlación perfecta: intervalo no estimable.');
    const grad=[-rho/(2*a),-rho/(2*b),1/Math.sqrt(a*b)], v=sum(grad.map((g,i)=>g*sum(grad.map((h,j)=>h*m.V[i][j])))), se=Math.sqrt(v);
    const e=estimate(rho,se,d.df),z=Math.atanh(rho), q=S.qt(.975,d.df)*se/(1-rho*rho);
    // Contraste e IC en la misma escala (z de Fisher, EE delta = se/(1 − r²)): la decisión y el intervalo no pueden contradecirse.
    const tz=z*(1-rho*rho)/se;
    const df=Math.min(d.df,...m.supportDf),sc=safe(()=>estimate(rho,se,df),rho,df);if(!sc.noInference){const qs=S.qt(.975,df)*se/(1-rho*rho);sc.lo=Math.tanh(z-qs);sc.hi=Math.tanh(z+qs);sc.p=S.pT2(tz,df);}
    return {...e,p:S.pT2(tz,d.df),t:tz,lo:Math.tanh(z-q),hi:Math.tanh(z+q),sensitivity:sc,n:m.n[0],kish:m.kish[0]};
  }
  // Holm único del proyecto (S.holmAdjust): m = familia planificada; p no estimable → NaN.
  const holm=p=>S.holmAdjust(p);
  function groups(d,y,g){
    const levels=[...new Set(g.filter((v,i)=>valid(v)&&num(y[i])))].sort();
    if(levels.length<2||levels.length>12)fail('Seleccione una variable con entre 2 y 12 grupos válidos.');
    const r=means(d,levels.map(()=>y),levels.map(v=>g.map(x=>x===v))), k=levels.length;
    const rows=levels.map((label,i)=>({...safe(()=>estimate(r.m[i],Math.sqrt(r.V[i][i]),d.df),r.m[i],d.df),label,n:r.n[i],psu:r.psu[i],strata:r.strata[i],supportDf:r.supportDf[i],sensitivity:sensitivity(r,levels.map((_,j)=>Number(j===i))),thin:r.thin[i],kish:r.kish[i]}));
    const b=r.m.slice(1).map(v=>v-r.m[0]),V=r.V.slice(1).map((row,i)=>row.slice(1).map((v,j)=>v-r.V[i+1][0]-r.V[0][j+1]+r.V[0][0]));
    // contraste global como estado independiente: si no es estimable, se conservan medias, IC y pares
    let test;
    try{
      if(d.df<k-1)fail('Grados de libertad insuficientes para el contraste conjunto.');
      test=ML.wald(b,V,b.map((_,i)=>i),d.df);
      if(test.error||!num(test.p))fail('Covarianza singular o contraste no estimable.');
    }catch(e){test={stat:NaN,q:k-1,df:d.df,p:NaN,noInference:true,reason:e.message};}
    let pairs=[];for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){let a=Array(k).fill(0);a[i]=1;a[j]=-1;pairs.push({...safe(()=>contrast(r,a,.05/(k*(k-1)/2)),r.m[i]-r.m[j],d.df),sensitivity:sensitivity(r,a,.05/(k*(k-1)/2)),a:levels[i],b:levels[j]});}
    pairs.forEach(p=>{p.thin=rows[levels.indexOf(p.a)].thin||rows[levels.indexOf(p.b)].thin;});
    holmFinite(pairs);holmFinite(pairs.map(p=>p.sensitivity));
    const df=Math.min(d.df,...r.supportDf);let conservativeTest;try{if(df<k-1)fail('Gl de soporte insuficientes para el contraste conjunto');conservativeTest=ML.wald(b,V,b.map((_,i)=>i),df);if(conservativeTest.error||!num(conservativeTest.p))fail('Contraste conjunto no estimable');}catch(e){conservativeTest={p:NaN,df,noInference:true,reason:e.message};}
    return {rows,pairs,test,conservativeTest,n:sum(r.n),df:d.df};
  }
  // Second-order Rao–Scott. Interaction contrasts span the complement of the additive log-cell model.
  function cross(d,x,y){
    const ok=x.map((v,i)=>valid(v)&&valid(y[i])), a=[...new Set(x.filter((v,i)=>ok[i]))].sort(),b=[...new Set(y.filter((v,i)=>ok[i]))].sort();
    const nr=a.length,nc=b.length,k=nr*nc,q=(nr-1)*(nc-1);
    if(nr<2||nc<2||k>64||d.df<q)fail('Tabla demasiado grande o grados de libertad insuficientes.');
    let vals=[],labels=[];a.forEach(u=>b.forEach(v=>{vals.push(x.map((s,i)=>ok[i]?Number(s===u&&y[i]===v):null));labels.push([u,v]);}));
    const r=means(d,vals),p=r.m,n=r.n[0], observed=vals.map(v=>v.reduce((s,x)=>s+(x===1),0));
    if(observed.some(v=>v<5)||p.some(v=>!(v>0)))fail('Hay celdas con menos de cinco observaciones. Agrupe categorías justificadamente.');
    const rm=a.map((_,i)=>sum(p.slice(i*nc,(i+1)*nc))),cm=b.map((_,j)=>sum(a.map((_,i)=>p[i*nc+j])));
    let chisq=0;for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){let e=rm[i]*cm[j];chisq+=n*(p[i*nc+j]-e)**2/e;}
    let C=[];for(let i=1;i<nr;i++)for(let j=1;j<nc;j++){let c=Array(k).fill(0);c[0]=1;c[i*nc]=-1;c[j]=-1;c[i*nc+j]=1;C.push(c);}
    let B=C.map(c=>c.map((v,i)=>v/p[i])), D=C.map(c=>C.map(f=>sum(c.map((v,i)=>v*f[i]/p[i]))/n));
    let U=B.map(c=>B.map(f=>sum(c.map((v,i)=>v*sum(f.map((u,j)=>u*r.V[i][j]))))));
    let Di=ML.inv(D);if(!Di)fail('Corrección de diseño singular.');
    let delta=Di.map(row=>U[0].map((_,j)=>sum(row.map((v,i)=>v*U[i][j])))), tr=sum(delta.map((row,i)=>row[i])),tr2=sum(delta.map((row,i)=>sum(row.map((v,j)=>v*delta[j][i]))));
    if(!(tr>0&&tr2>0))fail('Corrección Rao–Scott no estimable.');
    let df1=tr*tr/tr2,df2=df1*d.df,F=chisq/tr;
    const supportDf=Math.min(d.df,...r.supportDf),df2s=df1*supportDf;
    return {F,df1,df2,p:S.pF(F,df1,df2),conservativeTest:{stat:F,df:supportDf,df1,df2:df2s,p:supportDf>0?S.pF(F,df1,df2s):NaN,noInference:supportDf<=0},n,df:d.df,v:Math.sqrt(chisq/(n*Math.min(nr-1,nc-1))),cells:labels.map((l,i)=>({x:l[0],y:l[1],n:observed[i],prop:p[i],rowProp:p[i]/rm[Math.floor(i/nc)]}))};
  }
  // gl del diseño de cada país: PSU − estratos del país (todas las PSU, con o sin respuesta válida), la misma referencia que la pestaña 07.
  const countryDf=(d,labels)=>labels.map(label=>sum([...d.groups.entries()].filter(([key])=>JSON.parse(key)[0]===label).map(([,g])=>g.size-1)));
  function countries(d,y){
    const labels=[...new Set(d.country)].sort(),r=means(d,labels.map(()=>y),labels.map(v=>d.country.map(c=>c===v))),k=labels.length;
    const dfs=countryDf(d,labels);
    const rows=labels.map((label,i)=>({...safe(()=>estimate(r.m[i],Math.sqrt(r.V[i][i]),dfs[i]),r.m[i],dfs[i]),label,n:r.n[i],psu:r.psu[i],supportDf:r.supportDf[i],sensitivity:sensitivity({...r,df:dfs[i]},labels.map((_,j)=>Number(j===i))),thin:r.thin[i],best:1,worst:k,conservativeBest:1,conservativeWorst:k}));
    const m=k*(k-1)/2;let nonEstimablePairs=0;
    for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
      let a=Array(k).fill(0);a[i]=1;a[j]=-1;let e=safe(()=>contrast({...r,df:Math.min(dfs[i],dfs[j])},a,.05/m),0,0);
      if(e.noInference){nonEstimablePairs++;continue;}
      if(e.lo>0){rows[i].worst--;rows[j].best++;}else if(e.hi<0){rows[j].worst--;rows[i].best++;}
      const sc=sensitivity({...r,df:Math.min(dfs[i],dfs[j])},a,.05/m);if(!sc.noInference){if(sc.lo>0){rows[i].conservativeWorst--;rows[j].conservativeBest++;}else if(sc.hi<0){rows[j].conservativeWorst--;rows[i].conservativeBest++;}}
    }
    const pop=means(d,[y]);
    rows.forEach(e=>{e.rank=1+rows.filter(v=>v.m>e.m).length;e.tied=rows.some(v=>v!==e&&v.m===e.m);});
    return {rows:rows.sort((a,b)=>b.m-a.m),ranking:{k,pairs:m,nonEstimablePairs,level:.95,method:'Bonferroni',orientation:'descending',ties:'competition'},equal:{...safe(()=>contrast(r,Array(k).fill(1/k)),sum(r.m)/k,d.df),sensitivity:sensitivity(r,Array(k).fill(1/k))},population:{...safe(()=>contrast(pop,[1]),pop.m[0],d.df),sensitivity:sensitivity(pop,[1])},n:sum(r.n),df:d.df};
  }
  function standardizedGap(d,y,g,a,b){
    if(a===b||!valid(a)||!valid(b))fail('Seleccione dos grupos distintos.');
    const countries=[...new Set(d.country)].sort();
    const values=countries.flatMap(()=>[y,y]), domains=countries.flatMap(c=>[a,b].map(v=>g.map((x,i)=>x===v&&d.country[i]===c)));
    let r=means(d,values,domains),k=countries.length;
    // E01 (12-dic): la covarianza se estima de forma conjunta, pero cada brecha nacional usa los gl del diseño de su país
    // (PSU − estratos del país), igual que la pestaña 07 y que countries(). Las brechas agregadas conservan los gl del conjunto.
    const dfs=countryDf(d,countries);
    const rows=countries.map((label,j)=>{let a=Array(2*k).fill(0);a[2*j]=1;a[2*j+1]=-1;const rc={...r,df:dfs[j]};return {...safe(()=>contrast(rc,a),r.m[2*j]-r.m[2*j+1],dfs[j]),sensitivity:sensitivity(rc,a),label,dfPolicy:'gl-nacionales',nA:r.n[2*j],nB:r.n[2*j+1],supportDf:Math.min(r.supportDf[2*j],r.supportDf[2*j+1]),thin:r.thin[2*j]||r.thin[2*j+1]};});
    const raw=means(d,[y,y],[g.map(x=>x===a),g.map(x=>x===b)]);
    // E5: si la incertidumbre no es estimable se conserva la brecha puntual con igual peso por país (combinación lineal de las medias).
    const wEq=Array.from({length:2*k},(_,i)=>(i%2?-1:1)/k),equal=safe(()=>contrast(r,wEq),sum(wEq.map((v,i)=>v*r.m[i])),d.df);
    equal.sensitivity=sensitivity(r,Array.from({length:2*k},(_,i)=>(i%2?-1:1)/k));equal.dfPolicy='gl-conjunto';
    return {rows,equal,raw:{...safe(()=>contrast(raw,[1,-1]),raw.m[0]-raw.m[1],d.df),sensitivity:sensitivity(raw,[1,-1]),dfPolicy:'gl-conjunto'},n:sum(raw.n),df:d.df,dfPolicy:{paises:'gl del diseño de cada país (PSU − estratos del país), como la pestaña 07',agregadas:'gl del diseño de todos los países seleccionados',covarianza:'Taylor conjunta de todos los dominios'}};
  }
  // Post-estimation standardization for an additive country-fixed-effects model
  // with group-by-numeric-covariate interaction. Covariate distribution treated fixed.
  function adjustedMeans(w,h,p,c,y,g,a,b,z){
    if(a===b||!valid(a)||!valid(b))fail('Seleccione dos grupos distintos.');
    const d=design(w,h,p,c),ix=y.map((v,i)=>num(v)&&num(z[i])&&(g[i]===a||g[i]===b)?i:-1).filter(i=>i>=0);
    if(ix.length<30||[a,b].some(v=>ix.filter(i=>g[i]===v).length<10))fail('Base insuficiente para el modelo ajustado.');
    const countries=[...new Set(ix.map(i=>c[i]))].sort();
    // E3 (auditoría post-PR 92): países seleccionados frente a países con casos completos. Un país sin casos analizables no entra en
    // el modelo ni en el ámbito publicado; se declara con su motivo. El diseño completo se conserva para la varianza.
    const selected=[...new Set(c.filter(valid))].sort(),excluded=selected.filter(v=>!countries.includes(v)).map(v=>{
      const rs=c.map((x,i)=>x===v?i:-1).filter(i=>i>=0),gr=rs.filter(i=>g[i]===a||g[i]===b);
      const reason=!gr.length?'no hay personas de los grupos comparados':!gr.some(i=>num(y[i]))?'no hay respuestas válidas de Y':!gr.some(i=>num(z[i]))?'no hay valores válidos de la covariable':'no hay casos completos (Y y covariable a la vez)';
      return {country:v,reason};});
    if(countries.some(v=>[a,b].some(group=>!ix.some(i=>c[i]===v&&g[i]===group))))fail('Algún país carece de uno de los grupos.');
    const sw=sum(ix.map(i=>w[i])),mu=sum(ix.map(i=>w[i]*z[i]))/sw;
    // A05: soporte común de la covariable. Las medias ajustadas predicen a cada grupo sobre la distribución de referencia de todos los casos;
    // si un grupo no tiene datos en esa región, la predicción es extrapolación de la recta, no una comparación. Sin intersección de rangos, o
    // con menos de la mitad de la masa ponderada de referencia dentro del rango común, no se publica el contraste.
    const rng=group=>{const v=ix.filter(i=>g[i]===group).map(i=>z[i]);return [Math.min(...v),Math.max(...v)];}, ra=rng(a), rb=rng(b);
    const lo=Math.max(ra[0],rb[0]), hi=Math.min(ra[1],rb[1]), mass=(l,u)=>sum(ix.filter(i=>z[i]>=l&&z[i]<=u).map(i=>w[i]))/sw;
    const fmtR=r=>r[0]+'–'+r[1];
    if(lo>hi)fail('Sin soporte común de la covariable: «'+a+'» se observa entre '+fmtR(ra)+' y «'+b+'» entre '+fmtR(rb)+'. Las medias ajustadas serían extrapolaciones y no se publican; use una covariable con rangos solapados o compare sin ajuste.');
    const support={a:{label:a,min:ra[0],max:ra[1],mass:mass(ra[0],ra[1])},b:{label:b,min:rb[0],max:rb[1],mass:mass(rb[0],rb[1])},common:[lo,hi],massCommon:mass(lo,hi),referenceMean:mu};
    if(support.massCommon<.5)fail('Soporte común insuficiente: solo el '+Math.round(100*support.massCommon)+' % de la población de referencia (ponderada) cae en el rango común '+lo+'–'+hi+'. Las medias ajustadas extrapolarían para la mayoría y no se publican.');
    const warnings=[];
    if(Math.min(support.a.mass,support.b.mass)<.9)warnings.push('Un grupo no tiene datos en parte de la distribución de referencia (cobertura '+Math.round(100*Math.min(support.a.mass,support.b.mass))+' %): esa parte es extrapolación lineal.');
    const disjoint=countries.filter(cn=>{const f=group=>ix.filter(i=>c[i]===cn&&g[i]===group).map(i=>z[i]);const x=f(a),y2=f(b);return Math.max(Math.min(...x),Math.min(...y2))>Math.min(Math.max(...x),Math.max(...y2));});
    support.countriesWithoutOverlap=disjoint;
    if(disjoint.length)warnings.push('Sin solapamiento de la covariable dentro de: '+disjoint.join(', ')+'. En esos países la comparación se apoya en la pendiente común, no en datos de ambos grupos.');
    const row=(i,group)=>[1,Number(group===a),z[i]-mu,Number(group===a)*(z[i]-mu),...countries.slice(1).map(v=>Number(c[i]===v))];
    const X=ix.map(i=>row(i,g[i])), sh=h.map((v,i)=>JSON.stringify([c[i],v]));
    const fit=ML.glm(ix.map(i=>y[i]),X,{family:'gaussian',w:ix.map(i=>w[i]),strata:ix.map(i=>sh[i]),psu:ix.map(i=>p[i]),fullStrata:sh,fullPsu:p});
    if(fit.error||!fit.converged||!Number.isFinite(fit.df))fail(fit.error||'Modelo ajustado no convergente.');
    const average=group=>X[0].map((_,j)=>sum(ix.map(i=>w[i]*row(i,group)[j]))/sw);
    const r={m:fit.coef.map(q=>q.b),V:fit.V,df:fit.df},u=average(a),v=average(b);
    const A=contrast(r,u),B=contrast(r,v),gap=contrast(r,u.map((q,j)=>q-v[j]));
    if(excluded.length)warnings.push('Excluidos del modelo y del ámbito: '+excluded.map(e=>e.country+' ('+e.reason+')').join('; ')+'.');
    return {A,B,gap,n:ix.length,df:fit.df,meanCovariate:mu,countries,selectedCountries:selected,excludedCountries:excluded,conditionalReference:true,support,warnings};
  }
  // Oaxaca–Blinder agregado; referencia WLS conjunta con indicador de grupo.
  // D = media(A) − media(B) por las ecuaciones normales con intercepto.
  // C = (xA − xB)' beta*, R = D − C. La influencia conjunta conserva la covarianza.
  function decomposition(d,y,g,a,b,covariates){
    if(!valid(a)||!valid(b)||a===b||!Array.isArray(covariates)||!covariates.length||covariates.length>3)fail('Seleccione dos grupos distintos y entre una y tres covariables.');
    const ix=y.map((v,i)=>num(v)&&(g[i]===a||g[i]===b)&&covariates.every(c=>c.categorical?valid(c.v[i]):num(c.v[i]))?i:-1).filter(i=>i>=0),groups=[a,b], ii=groups.map(k=>ix.filter(i=>g[i]===k));
    if(ii.some(r=>r.length<MIN_N))fail('Cada grupo necesita al menos 30 casos completos.');
    const warnings=[], W=ii.map(r=>sum(r.map(i=>d.w[i]))), columns=[];
    covariates.forEach(c=>{
      if(c.categorical){const lev=[...new Set(ix.map(i=>c.v[i]))].sort();if(lev.length<2||lev.length>12||lev.some(k=>ii.some(r=>!r.some(i=>c.v[i]===k))))fail('Categorías sin soporte común o demasiado numerosas: '+c.name);if(lev.some(k=>ii.some(r=>r.filter(i=>c.v[i]===k).length<MIN_N)))warnings.push('Categorías con base pequeña para '+c.name+' (menos de 30 casos).');lev.slice(1).forEach(k=>columns.push({name:c.name+'='+k,value:i=>Number(c.v[i]===k)}));}
      else {const vals=ii.map(r=>r.map(i=>c.v[i])),mins=vals.map(v=>v.reduce((m,x)=>Math.min(m,x),Infinity)),maxs=vals.map(v=>v.reduce((m,x)=>Math.max(m,x),-Infinity));if(Math.min(...maxs)<=Math.max(...mins))fail('Sin intervalo de soporte común: '+c.name);if(mins[0]!==mins[1]||maxs[0]!==maxs[1])warnings.push('Rangos distintos para '+c.name+'; posible extrapolación.');const mu=sum(ix.map(i=>d.w[i]*c.v[i]))/(W[0]+W[1]),sd=Math.sqrt(sum(ix.map(i=>d.w[i]*(c.v[i]-mu)**2))/(W[0]+W[1]));if(!(sd>0))fail('Covariable constante: '+c.name);columns.push({name:c.name,center:mu,scale:sd,value:i=>(c.v[i]-mu)/sd});}
    });
    const k=columns.length+1;if(k>16)fail('Demasiados parámetros para la primera versión.');
    const X=i=>[1,...columns.map(c=>c.value(i))],Xp=i=>[...X(i),Number(g[i]===a)], dot=(u,v)=>sum(u.map((x,j)=>x*v[j]));
    const h=Array(d.n),p=Array(d.n);for(const [key,units] of d.groups)for(const [id,rows] of units)rows.forEach(i=>{h[i]=key;p[i]=id;});
    const fit=(r,fn)=>{if(r.length<=fn(r[0]).length)fail('Base insuficiente para el ajuste.');const f=ML.glm(r.map(i=>y[i]),r.map(fn),{family:'gaussian',w:r.map(i=>d.w[i]),strata:r.map(i=>h[i]),psu:r.map(i=>p[i]),fullStrata:h,fullPsu:p});if(f.error||!f.converged)fail(f.error||'Ajuste no convergente.');return f;};
    const fa=fit(ii[0],X),fb=fit(ii[1],X),fp=fit(ix,Xp),beta=fp.coef.map(q=>q.b),bs=beta.slice(0,k),
      xm=ii.map((r,j)=>X(r[0]).map((_,k0)=>sum(r.map(i=>d.w[i]*X(i)[k0]))/W[j])), ym=ii.map((r,j)=>sum(r.map(i=>d.w[i]*y[i]))/W[j]),diff=xm[0].map((v,j)=>v-xm[1][j]);
    const D=ym[0]-ym[1],C=dot(diff,bs),R=D-C;
    if(Math.abs(D-(dot(xm[0],fa.coef.map(q=>q.b))-dot(xm[1],fb.coef.map(q=>q.b))))>1e-8*Math.max(1,Math.abs(D),Math.abs(ym[0]),Math.abs(ym[1])))fail('No se cumple la identidad de la brecha ponderada.');
    const z=Array.from({length:d.n},()=>[0,0,0]);
    ix.forEach(i=>{const j=g[i]===a?0:1,sign=j===0?1:-1,x=X(i),xp=Xp(i),w=d.w[i],dIF=sign*w*(y[i]-ym[j])/W[j],xIF=x.map((v,l)=>sign*w*(v-xm[j][l])/W[j]),res=w*(y[i]-dot(xp,beta)),bIF=fp.Ainv.slice(0,k).map(row=>dot(row,xp)*res),cIF=dot(bs,xIF)+dot(diff,bIF);z[i]=[dIF,cIF,dIF-cIF];});
    const V=covariance(d,z),df=Math.min(fa.df,fb.df,fp.df),names=['total','caracteristicas','residual'];
    const components=[D,C,R].map((m,i)=>({...safe(()=>estimate(m,Math.sqrt(V[i][i]),df),m,df),component:names[i]}));
    const rows=ii.map((r,j)=>{const psu=new Set(r.map(i=>JSON.stringify([h[i],p[i]]))).size;return {label:groups[j],n:r.length,nSelected:g.filter(v=>v===groups[j]).length,psu,thin:psu<MIN_PSU,mean:ym[j]};});
    return {components,V,rows,df,n:ix.length,warnings,reference:'modelo conjunto con indicador de grupo (A), excluido del vector común',columns:columns.map(({name,center,scale})=>({name,center,scale})),orientation:'A − B',model:'lineal, casos completos',variance:'Taylor conjunta de D, C y D−C; gl mínimos residuales de los tres ajustes'};
  }
  // Weighted proportional odds with a single explicitly numeric predictor.
  // Scores are linearized across the original PSU/strata, including zero scores for out-of-domain rows.
  function ordinal(d,y,x){
    const ix=y.map((v,i)=>num(v)&&num(x[i])?i:-1).filter(i=>i>=0),levels=[...new Set(ix.map(i=>y[i]))].sort((a,b)=>a-b),k=levels.length;
    if(k<3||k>11||ix.length<30||levels.some(v=>ix.filter(i=>y[i]===v).length<10)||d.df<k)fail('Se necesitan 3–11 categorías ordenadas, al menos 10 casos por categoría y grados de libertad suficientes.');
    const sw=sum(ix.map(i=>d.w[i])),mu=sum(ix.map(i=>d.w[i]*x[i]))/sw,sd=Math.sqrt(sum(ix.map(i=>d.w[i]*(x[i]-mu)**2))/sw);
    if(!(sd>0))fail('Predictor constante.');
    const w=ix.map(i=>d.w[i]*ix.length/sw),X=ix.map(i=>[(x[i]-mu)/sd]),Y=ix.map(i=>levels.indexOf(y[i]));
    const fit=ML.polr(Y,X,k,{w});if(fit.error||!fit.converged)fail('Modelo ordinal no convergente.');
    const th=fit.thresholds.map(t=>t.b),beta=fit.coef[0].b,logistic=v=>1/(1+Math.exp(-v)),bread=fit.Vfull;
    const z=Array.from({length:d.n},()=>Array(k).fill(0));
    ix.forEach((i,j)=>{
      let a=Y[j],eta=beta*X[j][0],u=a<k-1?logistic(th[a]-eta):1,l=a>0?logistic(th[a-1]-eta):0,pr=u-l;
      if(!(pr>1e-14))fail('Probabilidad ordinal extrema, modelo inestable.');
      let gu=u*(1-u),gl=l*(1-l),s=Array(k).fill(0);
      if(a<k-1)s[a]+=gu;if(a>0)s[a-1]-=gl;s[k-1]=(gl-gu)*X[j][0];
      s=s.map(v=>w[j]*v/pr);z[i]=bread.map(row=>sum(row.map((v,a)=>v*s[a])));
    });
    const V=covariance(d,z),df=d.df-k+1,e=estimate(beta,Math.sqrt(V[k-1][k-1]),df);
    // Test equality of slopes across cumulative binary models using joint PSU influence.
    let b=[], Z=Array.from({length:d.n},()=>Array(k-1).fill(0));
    for(let cut=0;cut<k-1;cut++){
      const bin=Y.map(v=>Number(v>cut)), xx=X.map(v=>[1,v[0]]), f=ML.glm(bin,xx,{family:'binomial',w});
      if(f.error||!f.converged||f.coef.some(q=>!num(q.b)||Math.abs(q.b)>20))fail('Diagnóstico de odds proporcionales no estimable (separación).');
      const W=f.fitted.map((v,j)=>w[j]*v*(1-v)), B=ML.inv([[sum(W),sum(W.map((v,j)=>v*X[j][0]))],[sum(W.map((v,j)=>v*X[j][0])),sum(W.map((v,j)=>v*X[j][0]**2))]]);
      if(!B)fail('Diagnóstico ordinal singular.');
      b.push(f.coef[1].b);
      ix.forEach((i,j)=>{Z[i][cut]=w[j]*(bin[j]-f.fitted[j])*(B[1][0]+B[1][1]*X[j][0]);});
    }
    const C=covariance(d,Z),bd=b.slice(1).map(v=>v-b[0]),Cd=C.slice(1).map((r,i)=>r.slice(1).map((v,j)=>v-C[i+1][0]-C[0][j+1]+C[0][0]));
    const diagnostic=ML.wald(bd,Cd,bd.map((_,i)=>i),df);
    if(diagnostic.error||!num(diagnostic.p))fail('Diagnóstico ordinal no estimable.');
    return {...e,oddsRatio:Math.exp(e.m),orLo:Math.exp(e.lo),orHi:Math.exp(e.hi),levels,n:ix.length,sd,diagnostic,thresholdSlopes:b};
  }
  // A09: la partición por PSU no depende del orden de las filas. Cada PSU recibe una clave pseudoaleatoria fija, función solo de la semilla y
  // de su identidad (país, estrato, PSU); dentro de cada estrato se ordena por esa clave. Permutar o reordenar el CSV no cambia el reparto.
  function fnv(str){let h=0x811c9dc5;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h>>>0;}
  function splitPSU(d,seed=20261204){
    const train=[],test=[], trainPSU=[], trainKeys=[], testKeys=[];
    for(const [stratum,group] of [...d.groups.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)){ // orden canónico de estratos: el sorteo del remuestreo tampoco depende del orden de las filas
      const units=[...group.entries()].map(([psu,rows])=>({rows,id:stratum+'|'+psu,key:fnv(seed+'|'+stratum+'|'+psu)/4294967296})).sort((a,b)=>a.key-b.key||(a.id<b.id?-1:a.id>b.id?1:0));
      const nt=Math.max(1,Math.min(units.length-1,Math.round(units.length*.25)));
      units.forEach((unit,i)=>{if(i<nt){test.push(...unit.rows);testKeys.push(unit.id);}else{train.push(...unit.rows);trainKeys.push(unit.id);}});
      trainPSU.push(units.slice(nt).map(u=>u.rows));
    }
    const psuTotal=trainKeys.length+testKeys.length;
    return {train,test,trainPSU,psuTrain:trainKeys.length,psuTest:testKeys.length,psuTotal,psuFractionTest:testKeys.length/psuTotal,fingerprint:fnv(testKeys.slice().sort().join('\n')).toString(16).padStart(8,'0')};
  }
  function holdout(d,y,x,audit){
    const split=splitPSU(d), validRows=rs=>rs.filter(i=>num(x[i])&&num(y[i])),tr=validRows(split.train),te=validRows(split.test);
    if(tr.length<30||te.length<30)fail('Bases de entrenamiento y prueba insuficientes.');
    const w=tr.map(i=>d.w[i]), fit=ML.glm(tr.map(i=>y[i]),tr.map(i=>[1,x[i]]),{family:'gaussian',w});
    if(fit.error||!fit.converged)fail('Modelo no convergente.');
    const sw=sum(w),base=sum(tr.map(i=>d.w[i]*y[i]))/sw,tw=sum(te.map(i=>d.w[i])), b=fit.coef.map(q=>q.b);
    const pred=te.map(i=>b[0]+b[1]*x[i]),mse=sum(te.map((i,j)=>d.w[i]*(y[i]-pred[j])**2))/tw,baseMSE=sum(te.map(i=>d.w[i]*(y[i]-base)**2))/tw;
    if(typeof audit==='function')audit({train:tr.slice(),test:te.slice()}); // exclusivamente pruebas; no se incluye en el resultado público
    return {train:tr.length,test:te.length,n:tr.length+te.length,rmse:Math.sqrt(mse),baselineRMSE:Math.sqrt(baseMSE),relativeRMSE:baseMSE>0?Math.sqrt(mse/baseMSE):null,seed:20261204,df:d.df,psuTotal:split.psuTotal,psuTest:split.psuTest,psuFractionTest:split.psuFractionTest,fingerprint:split.fingerprint,personsBeforeCompleteness:{train:split.train.length,test:split.test.length}};
  }
  function ari(a,b){
    let rows=new Map(),cols=new Map(),cells=new Map();const c2=n=>n*(n-1)/2;
    a.forEach((v,i)=>{rows.set(v,(rows.get(v)||0)+1);cols.set(b[i],(cols.get(b[i])||0)+1);let k=v+':'+b[i];cells.set(k,(cells.get(k)||0)+1);});
    const s=sum([...cells.values()].map(c2)),r=sum([...rows.values()].map(c2)),c=sum([...cols.values()].map(c2)),n=c2(a.length),e=r*c/n,den=(r+c)/2-e;
    return den>0?(s-e)/den:NaN;
  }
  function clusterStability(d,x,y,k=3,audit){
    if(!Number.isInteger(k)||k<2||k>6)fail('k debe estar entre 2 y 6.');
    const split=splitPSU(d),ok=i=>num(x[i])&&num(y[i]),tr=split.train.filter(ok),te=split.test.filter(ok);
    if(tr.length<50||te.length<30)fail('Bases insuficientes de entrenamiento y prueba.');
    const wsum=sum(tr.map(i=>d.w[i])),cols=[x,y],mu=cols.map(v=>sum(tr.map(i=>d.w[i]*v[i]))/wsum),sd=cols.map((v,j)=>Math.sqrt(sum(tr.map(i=>d.w[i]*(v[i]-mu[j])**2))/wsum));
    if(sd.some(v=>!(v>0)))fail('Variable constante.');
    const row=i=>[(x[i]-mu[0])/sd[0],(y[i]-mu[1])/sd[1]],dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
    const fit=(ix,seed)=>{
      // Orden canónico de los puntos (por coordenadas y peso): los centroides iniciales no dependen del orden de las filas.
      const sorted=ix.map(i=>({p:row(i),w:d.w[i]})).sort((a,b)=>a.p[0]-b.p[0]||a.p[1]-b.p[1]||a.w-b.w);
      const rng=ML.rng(seed),points=sorted.map(q=>q.p),w=sorted.map(q=>q.w);let best=null;
      for(let restart=0;restart<4;restart++){
        let cen=Array.from({length:k},()=>points[Math.floor(rng()*points.length)].slice()),assignment=[];
        for(let it=0;it<50;it++){
          let s=Array.from({length:k},()=>[0,0]),mass=Array(k).fill(0),labels=[];
          for(let j=0;j<points.length;j++){let v=points[j],a=0;for(let t=1;t<k;t++)if(dist(v,cen[t])<dist(v,cen[a]))a=t;
            labels.push(a);mass[a]+=w[j];s[a][0]+=w[j]*v[0];s[a][1]+=w[j]*v[1];}
          let next=s.map((v,j)=>mass[j]>0?v.map(a=>a/mass[j]):points[Math.floor(rng()*points.length)].slice());
          let stable=labels.every((a,j)=>a===assignment[j]);assignment=labels;cen=next;if(stable)break;
        }
        if(new Set(assignment).size!==k)continue;
        let loss=sum(points.map((v,j)=>w[j]*dist(v,cen[assignment[j]])));
        if(!best||loss<best.loss)best={cen,loss};
      }
      if(!best)fail('No se pudieron identificar k grupos distintos.');
      return best.cen;
    };
    const labels=cen=>te.map(i=>{let v=row(i),a=0;for(let t=1;t<k;t++)if(dist(v,cen[t])<dist(v,cen[a]))a=t;return a;});
    // A12: el remuestreo de PSU solo varía en estratos con al menos dos PSU de entrenamiento; con una sola, cada réplica la reutiliza.
    const variable=split.trainPSU.filter(u=>u.length>=2).length, strataTotal=split.trainPSU.length;
    if(!variable)fail('Estabilidad no estimable: cada estrato conserva una sola PSU de entrenamiento, de modo que el remuestreo reproduce siempre la misma muestra.');
    const base=labels(fit(tr,20261204)),rng=ML.rng(917),scores=[],distinct=new Set();
    for(let b=0;b<12;b++){
      let sample=[],picks=[];for(const units of split.trainPSU)for(let j=0;j<units.length;j++){const u=Math.floor(rng()*units.length);picks.push(u);sample.push(...units[u].filter(ok));}
      distinct.add(picks.join(','));
      const current=labels(fit(sample,917+b)),r=ari(base,current);if(num(r)){scores.push(r);if(typeof audit==='function'){const cells=Array.from({length:k},()=>Array(k).fill(0));base.forEach((v,i)=>cells[v][current[i]]++);audit({cells,ari:r});}}
    }
    if(!scores.length)fail('Estabilidad no estimable.');
    if(distinct.size<2)fail('Estabilidad no estimable: los remuestreos no produjeron muestras de entrenamiento distintas.');
    scores.sort((a,b)=>a-b);
    return {k,strataVariable:variable,strataTotal,strataDegenerate:strataTotal-variable,distinctSamples:distinct.size,psuTrain:split.psuTrain,psuTest:split.psuTest,fingerprint:split.fingerprint,train:tr.length,test:te.length,n:tr.length+te.length,median:(scores[Math.floor((scores.length-1)/2)]+scores[Math.ceil((scores.length-1)/2)])/2,min:scores[0],max:scores.at(-1),scores,replicates:scores.length,df:d.df};
  }
  function claim(e,threshold,margin,direction){
    if(!num(threshold)||!num(margin)||margin<0)fail('Introduzca umbral y margen válidos.');
    if(direction==='equiv'&&!(margin>0))fail('La equivalencia exige un margen positivo fijado por adelantado.');
    if(!num(e.m)||!num(e.se)||!(e.se>0)||!num(e.df)||e.df<1)return {verdict:'No estimable',lo:null,hi:null,level:direction==='equiv'?90:95,pTOST:null,noInference:true};
    const q=S.qt(.95,e.df),l=e.m-q*e.se,u=e.m+q*e.se;
    if(direction==='equiv'){
      const tL=(e.m-threshold+margin)/e.se,tU=(e.m-threshold-margin)/e.se,upper=t=>t>=0?S.pT2(t,e.df)/2:1-S.pT2(t,e.df)/2,pL=upper(tL),pU=upper(-tU),pTOST=Math.max(pL,pU);
      return {verdict:pTOST<.05&&l>threshold-margin&&u<threshold+margin?'Equivalencia respaldada (TOST)':'Equivalencia no demostrada',lo:l,hi:u,level:90,pL,pU,pTOST};
    }
    let lo=e.lo,hi=e.hi,edge=threshold+(direction==='gt'?margin:-margin);
    return {verdict:direction==='gt'?(lo>edge?'Respaldada':hi<edge?'Contradicha':'No concluyente'):(hi<edge?'Respaldada':lo>edge?'Contradicha':'No concluyente'),lo,hi,level:95};
  }
  // Distribución ordinal/discreta en dos dominios; cortes sustantivos explícitos, no índice de polarización.
  function distribution(d,y,g,a,b,low,high,levels,countryComparison=false){
    if(!valid(a)||!valid(b)||a===b||!num(low)||!num(high)||low>=high)fail('Seleccione dos grupos y cortes inferior y superior distintos, fijados antes de mirar los resultados.');
    if(!Array.isArray(levels)||levels.length<2||levels.length>21||levels.some(v=>!num(v))||!levels.includes(low)||!levels.includes(high)||new Set(levels).size!==levels.length||y.some(v=>num(v)&&!levels.includes(v)))fail('Se requiere una escala discreta con cortes en categorías de respuesta.');
    levels=levels.slice().sort((x,z)=>x-z);
    const groups=[a,b],bands=[v=>v<=low,v=>v>low&&v<high,v=>v>=high],names=['inferior','central','superior'];
    const dom=groups.flatMap(k=>bands.map(()=>g.map(v=>v===k))), values=groups.flatMap(()=>bands.map(fn=>y.map(v=>num(v)?Number(fn(v)):null))), r=means(d,values,dom);
    const dfs=groups.map(label=>countryComparison?sum([...d.groups.entries()].filter(([id])=>JSON.parse(id)[0]===label).map(([,u])=>u.size-1)):d.df);r.df=Math.min(...dfs);
    const rows=groups.map((label,j)=>{
      const ix=g.map((v,i)=>v===label?i:-1).filter(i=>i>=0),ok=ix.filter(i=>num(y[i])),W=sum(ix.map(i=>d.w[i])),Wv=sum(ok.map(i=>d.w[i]));
      const masses=new Map(levels.map(v=>[v,0])),ns=new Map(levels.map(v=>[v,0]));ok.forEach(i=>{masses.set(y[i],masses.get(y[i])+d.w[i]);ns.set(y[i],ns.get(y[i])+1);});
      const parts=names.map((band,k)=>{const i=3*j+k,m=r.m[i],se=Math.sqrt(r.V[i][i]);if(!(m>0&&m<1&&se>0&&dfs[j]>0))return {band,m,se:null,lo:null,hi:null,noInference:true};const q=S.qt(.975,dfs[j]),l=Math.log(m/(1-m)),s=q*se/(m*(1-m)),inv=x=>1/(1+Math.exp(-x));return {band,m,se,df:dfs[j],lo:inv(l-s),hi:inv(l+s)};});
      return {label,n:ok.length,nSelected:ix.length,coverage:Wv/W,psu:r.psu[3*j],thin:r.thin[3*j],distribution:levels.map(v=>({value:v,n:ns.get(v),prop:masses.get(v)/Wv})),parts};
    });
    const pairs=names.map((band,k)=>{const L=Array(6).fill(0);L[k]=1;L[k+3]=-1;let e=rows.some(row=>row.parts[k].noInference)?{m:r.m[k]-r.m[k+3],se:NaN,lo:NaN,hi:NaN,p:NaN,noInference:true}:safe(()=>contrast(r,L,.05/3),r.m[k]-r.m[k+3],r.df);return {...e,sensitivity:e.noInference?{p:NaN,noInference:true,df:Math.min(...r.supportDf)}:sensitivity(r,L,.05/3),band,a,b};});
    holmFinite(pairs);holmFinite(pairs.map(p=>p.sensitivity));return {rows,pairs,low,high,levels,n:sum(rows.map(r=>r.n)),df:r.df,orientation:'A − B',family:'tres bandas; Holm / IC simultáneos de Bonferroni'};
  }
  function gapEquivalence(d,y,g,a,b,margin,proportion=false,countryComparison=false){
    if(!valid(a)||!valid(b)||a===b||!num(margin)||margin<=0||proportion&&margin>=1)fail('Seleccione dos grupos distintos y un margen sustantivo positivo (menor de 100 pp para proporciones).');
    if(proportion&&y.some(v=>num(v)&&v!==0&&v!==1))fail('La proporción exige una variable indicadora 0/1.');
    const r=means(d,[y,y],[g.map(v=>v===a),g.map(v=>v===b)]);
    if(countryComparison){const df=k=>sum([...d.groups.entries()].filter(([id])=>JSON.parse(id)[0]===k).map(([,v])=>v.size-1));r.df=Math.min(df(a),df(b));}
    const e=proportion&&r.m.some(v=>v<=0||v>=1)?{m:r.m[0]-r.m[1],se:NaN,lo:NaN,hi:NaN,p:NaN,df:r.df,noInference:true}:safe(()=>contrast(r,[1,-1]),r.m[0]-r.m[1],r.df);
    const sc=e.noInference?{...e,df:Math.min(...r.supportDf)}:sensitivity(r,[1,-1]);return {...claim(e,0,margin,'equiv'),estimate:{...e,sensitivity:sc},conservativeEquivalence:claim(sc,0,margin,'equiv'),margin,threshold:0,direction:'equiv',proportion,orientation:'A − B',rows:[a,b].map((label,i)=>({label,m:r.m[i],n:r.n[i],psu:r.psu[i],supportDf:r.supportDf[i],thin:r.thin[i]})),n:sum(r.n),df:r.df};
  }
  function trend(w,h,p,c,round,y){
    if(round.some(r=>!valid(r)||!Number.isInteger(Number(r))))fail('Ronda ausente o inválida.');
    round=round.map(Number); const rounds=[...new Set(round)].sort((a,b)=>a-b), countries=[...new Set(c)].sort();
    if(rounds.length<2||rounds.length>10)fail('Se necesitan entre dos y diez rondas armonizadas.');
    const common=countries.filter(a=>rounds.every(r=>c.some((v,i)=>v===a&&Number(round[i])===r&&num(y[i]))));
    if(!common.length)fail('No hay países comunes con respuestas válidas en todas las rondas.');
    // H19: el diseño (y sus gl) se calcula solo con los países comunes; los excluidos no aportan gl ni exigen PSU válidas
    const keep=c.map((v,i)=>i).filter(i=>common.includes(c[i]));
    const sub=a=>keep.map(i=>a[i]);
    w=sub(w);h=sub(h);p=sub(p);y=sub(y);round=sub(round);c=sub(c);
    const d=design(w,h,p,c.map((v,i)=>JSON.stringify([v,round[i]])));
    const keys=common.flatMap(a=>rounds.map(r=>[a,r]));
    if(keys.length>60)fail('Seleccione menos países o rondas (máximo 60 dominios país-ronda por cálculo).');
    const r=means(d,keys.map(()=>y),keys.map(([a,b])=>c.map((v,i)=>v===a&&Number(round[i])===b)));
    // gl por dominio país-ronda (suma de PSU − estratos de ese dominio); los cambios usan el menor de los dos dominios
    const ddf=keys.map(([a,b])=>sum([...d.groups.entries()].filter(([key])=>JSON.parse(key)[0]===JSON.stringify([a,b])).map(([,g])=>g.size-1)));
    const rows=keys.map(([country,round],i)=>({...safe(()=>estimate(r.m[i],Math.sqrt(r.V[i][i]),ddf[i]),r.m[i],ddf[i]),sensitivity:sensitivity({...r,df:ddf[i]},keys.map((_,j)=>Number(j===i))),country,round,n:r.n[i],psu:r.psu[i],df:ddf[i],thin:r.thin[i]}));
    let pairs=[];
    for(let i=0;i<keys.length;i+=rounds.length)for(let j=1;j<rounds.length;j++){
      let a=keys.map((_,k)=>k===i+j?1:k===i?-1:0),df=Math.min(ddf[i],ddf[i+j]),alpha=.05/(common.length*(rounds.length-1));pairs.push({...safe(()=>contrast({...r,df},a,alpha),r.m[i+j]-r.m[i],df),sensitivity:sensitivity({...r,df},a,alpha),country:keys[i][0],from:rounds[0],to:rounds[j],thin:r.thin[i]||r.thin[i+j]});
    }
    holmFinite(pairs);holmFinite(pairs.map(p=>p.sensitivity));
    return {rows,pairs,rounds,common,excluded:countries.filter(c=>!common.includes(c)),n:sum(r.n),df:d.df};
  }
  return {MIN_N,MIN_PSU,design,covariance,means,estimate,contrast,sensitivity,correlation,holm,groups,cross,countries,standardizedGap,adjustedMeans,decomposition,ordinal,holdout,clusterStability,claim,distribution,gapEquivalence,trend};
});
