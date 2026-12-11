// Monte Carlo: población generadora conocida, muestreo de conglomerados independientes estratificados.
// Los pesos son positivos, independientes del resultado; los escenarios fijan A=0/1 y
// promedian X~Bernoulli(.5). Compara cobertura marginal y de la diferencia para los dos
// estimadores de varianza del motor. No es una certificación universal de cobertura ESS.
const assert=require('node:assert/strict'), ML=require('../assets/js/ml.js'), S=require('../assets/js/stats.js');
const nrep=2000, rng=ML.rng(20261207), norm=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng()), logistic=x=>1/(1+Math.exp(-x));
for(const omitInteraction of [false,true]) for(const family of ['gaussian','binomial']) for(const P of [4,12]) {
  const H=6, N=16, df=H*(P-1), q=S.qt(.975,df), counts=[[0,0,0],[0,0,0]], valid=[0,0], failed=0;
  const mu=(a,x)=>family==='gaussian'?1+.4*a+.8*x+.3*a*x:logistic(-.8+.5*a+.7*x+.4*a*x);
  // Al omitir la interacción, el modelo es incorrecto condicionalmente. Como A y X son independientes,
  // las ecuaciones poblacionales de intercepto e indicador A calibran las medias de ambos grupos;
  // el promedio estandarizado del modelo proyectado sigue teniendo esta verdad marginal.
  const truth=[0,1].map(a=>(mu(a,0)+mu(a,1))/2); truth.push(truth[1]-truth[0]);
  for(let r=0;r<nrep;r++) {
    const X=[],y=[],w=[],strata=[],psu=[];
    for(let h=0;h<H;h++)for(let p=0;p<P;p++){
      const u=norm();
      for(let i=0;i<N;i++){
        const a=Number(rng()<.5),x=Number(rng()<.5),m=mu(a,x);
        X.push(omitInteraction?[1,a,x]:[1,a,x,a*x]);w.push(.5+rng());strata.push(h);psu.push(p);
        // Binario: mezcla de probabilidades cuya esperanza sigue el modelo logístico exacto.
        y.push(family==='gaussian'?m+.6*u+norm():Number(rng()<m+.35*m*(1-m)*Math.sign(u)));
      }
    }
    const D={w,strata,psu},fit=ML.glm(y,X,{...D,family});
    if(fit.error||!fit.converged){failed++;continue;}
    // A=1 requiere recalcular A×X: vía general, no especificación de columnas constantes.
    const mg=ML.margins({...D,family,beta:fit.coef.map(c=>c.b),Ainv:fit.Ainv,V:fit.V,X,y,scen:omitInteraction?[row=>[1,0,row[2]],row=>[1,1,row[2]]]:[row=>[1,0,row[2],0],row=>[1,1,row[2],row[2]]]});
    assert(!mg.error);
    for(let k=0;k<2;k++){
      const V=k?mg.Vfull:mg.V, es=[[1,0],[0,1],[-1,1]].map(L=>ML.marginContrast(mg,L,V));
      if(es.some(e=>!(e.se>0)||!Number.isFinite(e.est)))continue;
      valid[k]++;
      es.forEach((e,j)=>{let lo=e.est-q*e.se,hi=e.est+q*e.se;
        if(family==='binomial'&&j<2&&e.est>0&&e.est<1){const l=Math.log(e.est/(1-e.est)),s=e.se/(e.est*(1-e.est));lo=logistic(l-q*s);hi=logistic(l+q*s);}
        if(lo<=truth[j]&&truth[j]<=hi)counts[k][j]++;
      });
    }
  }
  const result={family,omitInteraction,H,P,N,df,nrep,failed,truth,methods:counts.map((c,k)=>({method:k?'joint':'svypredmeans',n:valid[k],coverage:c.map(x=>x/valid[k]),mcse:c.map(x=>Math.sqrt((x/valid[k])*(1-x/valid[k])/valid[k]))}))};
  assert(valid.every(n=>n>.95*nrep),'demasiadas réplicas no estimables');
  for(const method of result.methods)assert(method.coverage.every(x=>x>.91&&x<.99),'Cobertura de márgenes fuera de la banda de regresión');
  console.log(JSON.stringify(result));
}
