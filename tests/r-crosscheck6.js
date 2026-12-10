// Ejecuta la referencia R que la interfaz avanzada exporta, sin corregirla en el arnés.
// Compara la ficha JSON real (descarga) y las cifras que devuelve el R exportado.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r6-'));
const close=(a,b,tol,msg)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' R '+b);
const cases=[
  // Rao–Scott y Pearson permanecen cubiertos por r-crosscheck3.js en 02 y 07.
  // ANOVA, IC simultáneos y sensibilidad: r-crosscheck2.js.
  {method:'countries',y:'stflife',countries:['ES','PT','IT'],r:'result <- unlist(lapply(order(by$cntry),function(i) c(coef(by)[i],SE(by)[i],rank(-coef(by),ties.method="min")[i],1+colSums(sig)[i],k-rowSums(sig)[i])))',expected:r=>r.rows.slice().sort((a,b)=>a.label.localeCompare(b.label)).flatMap(e=>[e.m,e.se,e.rank,e.best,e.worst])},
  {method:'gap',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',countries:['ES','PT'],r:'e <- svycontrast(raw, ifelse(as.character(raw$G)=="Mujer",1,-1)); eq <- svycontrast(by,cc/K)\nresult <- c(coef(e),SE(e),coef(eq),SE(eq))',expected:r=>[r.raw.m,r.raw.se,r.equal.m,r.equal.se]},
  // A05: medias ajustadas (con efectos fijos de país): A, B y A − B del R exportado frente a la ficha JSON.
  {method:'adjusted',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',z:'edad',countries:['ES','PT'],r:'result <- as.vector(t(res[,c("est","se","df","lo","hi","p")]))',expected:r=>[r.A,r.B,r.gap].flatMap(e=>[e.m,e.se,e.df,e.lo,e.hi,e.p]),tol:1e-6},
  {method:'ordinal',x:'edad',y:'polintr',r:'result <- c(coef(fit,intercepts=FALSE),sqrt(vcov(fit)[1,1]),slopes,Fw,q,gl,pdiag)',expected:r=>[r.m,r.se,...r.thresholdSlopes,r.diagnostic.stat,r.diagnostic.q,r.diagnostic.df,r.diagnostic.p],tol:1e-3},
  {method:'distribution',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',low:'2',high:'8',r:'result <- as.vector(t(cbind(res,p_holm=p.adjust(res[,"p"],"holm",n=3))))',expected:r=>r.pairs.flatMap(e=>[e.m,e.se,e.lo,e.hi,e.p,e.pHolm])},
  {method:'equivGap',x:'sexo',y:'fuma',a:'Mujer',b:'Hombre',event:'Sí',margin:'5',r:'result <- c(est,se,df,pL,pU,max(pL,pU),est-qt(.95,df)*se,est+qt(.95,df)*se)',expected:r=>[r.estimate.m,r.estimate.se,r.df,r.pL,r.pU,r.pTOST,r.lo,r.hi]},
  {method:'decomposition',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',c1:'edad',c2:'estudios',r:'result <- c(as.vector(est),as.vector(se),df,as.vector(V))',expected:r=>[...r.components.map(e=>e.m),...r.components.map(e=>e.se),r.df,...r.V.flat()],tol:1e-7},
  {method:'distribution',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',low:'2',high:'8',r:'result <- as.vector(t(cbind(sc,p_holm=p.adjust(sc[,"p"],"holm",n=3))))',expected:r=>r.pairs.flatMap(e=>[e.sensitivity.m,e.sensitivity.se,e.sensitivity.df,e.sensitivity.lo,e.sensitivity.hi,e.sensitivity.p,e.sensitivity.pHolm])},
  {method:'equivGap',x:'sexo',y:'fuma',a:'Mujer',b:'Hombre',event:'Sí',margin:'5',r:'result <- as.vector(sc)',expected:r=>[r.estimate.sensitivity.df,r.conservativeEquivalence.pTOST,r.conservativeEquivalence.lo,r.conservativeEquivalence.hi]},
  {method:'countries',y:'stflife',countries:['ES','PT','IT'],r:'result <- unlist(lapply(order(by$cntry),function(i) c(1+colSums(sig_sc)[i],k-rowSums(sig_sc)[i])))',expected:r=>r.rows.slice().sort((a,b)=>a.label.localeCompare(b.label)).flatMap(e=>[e.conservativeBest,e.conservativeWorst])},
  {method:'claim',y:'stflife',r:'result <- as.vector(sc[c("est","se","df","lo","hi")])',expected:r=>[r.estimate.m,r.estimate.se,r.estimate.sensitivity.df,r.estimate.sensitivity.lo,r.estimate.sensitivity.hi]},
  {method:'gap',x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',countries:['ES','PT'],r:'result <- c(sc_raw,sc_equal,as.vector(t(sc_country)))',expected:r=>[r.raw,r.equal,...r.rows.slice().sort((a,b)=>a.label.localeCompare(b.label))].flatMap(e=>[e.m,e.se,e.sensitivity.df,e.sensitivity.lo,e.sensitivity.hi,e.sensitivity.p])},
];
(async()=>{const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});try{
  const page=await browser.newPage({acceptDownloads:true});await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));return fs.existsSync(p)?r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)}):r.fulfill({status:404,body:'missing'});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full);await page.locator('#mtabs button[data-i="10"]').click();
  for(const C of cases){
    await page.evaluate(c=>window.__ess.setCountries(c),C.countries||['ES']);
    for(const [key,value] of Object.entries({method:C.method,x:C.x,y:C.y,a:C.a,b:C.b,low:C.low,high:C.high,event:C.event,c1:C.c1,c2:C.c2,z:C.z}))if(value!==undefined)await page.selectOption('#sv2-'+key,value);
    if(C.margin){await page.locator('#sv2-eqmargin').fill(C.margin);await page.locator('#sv2-eqmargin').press('Tab');}
    await page.click('#sv2-run');await page.waitForFunction(()=>!document.querySelector('#sv2-export').disabled||document.querySelector('#sv2-result .err'));
    assert.equal(await page.locator('#sv2-result .err').count(),0,C.method+': '+await page.locator('#sv2-result').innerText());
    const [download]=await Promise.all([page.waitForEvent('download'),page.click('#sv2-export')]);const j=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(j.method,C.method);
    const script=path.join(dir,C.method+'.R'),out=path.join(dir,C.method+'.csv');fs.writeFileSync(script,j.referenceR+'\n'+C.r+'\nwrite.csv(data.frame(v=as.numeric(result)),Sys.getenv("OUT"),row.names=FALSE)\n');
    const run=cp.spawnSync('Rscript',[script],{cwd:ROOT,env:{...process.env,OUT:out,LC_ALL:'C.UTF-8'},encoding:'utf8'});assert.equal(run.status,0,C.method+': '+run.stderr);
    const got=fs.readFileSync(out,'utf8').trim().split(/\r?\n/).slice(1).map(Number),expected=C.expected(j.result);assert.equal(got.length,expected.length,C.method);
    expected.forEach((v,i)=>close(v,got[i],C.tol||1e-7,C.method+' '+i));console.log(C.method+': '+got.length+' cifras de la ficha coinciden con R exportado');
  }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
