// Comparación JavaScript–R (2): ANOVA con diseño de la consola principal y módulo avanzado «grupos».
// Ejecuta el código R EXPORTADO (con asignaciones mínimas para capturar objetos) y compara medias, EE, F de Wald, p,
// diferencias por pares y p ajustados de Holm.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' vs R '+b);
const rd=(dir,f)=>{const t=fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/);const h=t[0].split(',').map(s=>s.replace(/"/g,''));return t.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[h[i],v.replace(/"/g,'')])));};
function runR(script,dir){fs.writeFileSync(path.join(dir,'run.R'),script);const r=cp.spawnSync('Rscript',[path.join(dir,'run.R')],{cwd:ROOT,env:{...process.env,OUT:dir},encoding:'utf8'});assert.equal(r.status,0,'Rscript falló: '+(r.stderr||'').slice(-300).replace(/^[\s\S]*?(Error)/,'$1'));}
const out=`
write.csv(data.frame(g=names(coef(by)), m=as.numeric(coef(by)), se=as.numeric(SE(by))), file.path(Sys.getenv("OUT"), "means.csv"), row.names=FALSE)
write.csv(data.frame(F=as.numeric(rt$Ftest), p=as.numeric(rt$p)), file.path(Sys.getenv("OUT"), "wald.csv"), row.names=FALSE)
write.csv(data.frame(par=as.character(PARES[,"par"]), est=as.numeric(PARES[,"est"]), p=as.numeric(PARES[,"p"]), holm=as.numeric(PARES[,"p_holm"])), file.path(Sys.getenv("OUT"), "pares.csv"), row.names=FALSE)
`;
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    let checked=0;
    // ---- A: ANOVA con diseño de la consola principal (estudios → stflife, España)
    {const js=await page.evaluate(()=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode='manual';st.tab='anova';A.setDefaults();st.sel=Object.assign({},st.sel,{y:'stflife',x:'estudios',z:''});A.renderAll();
        const o=window.__mediaESS.result,bf=window.__bonf;return {code:o.code,p:o.p,labs:bf.labs,m:bf.st.map(g=>g.m),pairs:bf.an.pairs.map(q=>({i:q.i,j:q.j,diff:q.diff,p:q.p,pb:q.pb}))};});
      assert(/svyglm/.test(js.code)&&/p_holm/.test(js.code),'el R de la consola exporta los pares con diseño');
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r2-'));
      const code=js.code.replace(/\nregTermTest\(/,'\nrt <- regTermTest(')+out.replaceAll('PARES','pares');
      runR(code,dir);
      const means=rd(dir,'means.csv'),wald=rd(dir,'wald.csv')[0],pares=rd(dir,'pares.csv');
      assert.equal(means.length,js.m.length);means.forEach((r,i)=>{close(js.m[i],+r.m,1e-8,'ANOVA media '+js.labs[i]);checked++;});
      close(js.p,+wald.p,1e-6,'ANOVA p de Wald');checked++;
      assert.equal(pares.length,js.pairs.length);
      js.pairs.forEach(q=>{const r=pares.find(x=>x.par===(q.i+1)+'-'+(q.j+1));assert(r,'par ausente '+q.i+'-'+q.j);
        close(Math.abs(q.diff),Math.abs(+r.est),1e-8,'ANOVA diferencia');close(q.p,+r.p,1e-6,'ANOVA p del par');close(q.pb,+r.holm,1e-6,'ANOVA p Holm del par');checked+=3;});}
    // ---- B: módulo avanzado «grupos», tres países (estratos país × estrato)
    {await page.evaluate(()=>window.__ess.setCountries(['ES','PT','FR']));
      await page.locator('#mtabs button[data-i="10"]').click();await page.waitForSelector('#sv2-method');
      await page.selectOption('#sv2-method','groups');await page.selectOption('#sv2-x','estudios');await page.selectOption('#sv2-y','stflife');
      await page.click('#sv2-run');await page.waitForFunction(()=>/Familia de \d+ comparaciones/.test(document.querySelector('#sv2-result').textContent));
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#sv2-export')]);
      const ficha=JSON.parse(fs.readFileSync(await dl.path(),'utf8')),r=ficha.result;
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r2-'));
      const code=ficha.referenceR.replace(/\nregTermTest\(/,'\nrt <- regTermTest(').replace(/\ncbind\(par=/,'\nPARES <- cbind(par=').replace(/^cbind\(par=/m,'PARES <- cbind(par=');
      assert(/PARES <- cbind/.test(code),'captura de pares');
      runR(code+out,dir);
      const means=rd(dir,'means.csv'),wald=rd(dir,'wald.csv')[0],pares=rd(dir,'pares.csv');
      assert.equal(means.length,r.rows.length);
      r.rows.forEach((row,i)=>{close(row.m,+means[i].m,1e-8,'avanzado media '+row.label);close(row.se,+means[i].se,1e-8,'avanzado EE '+row.label);checked+=2;});
      close(r.test.stat,+wald.F,1e-6,'avanzado F de Wald');close(r.test.p,+wald.p,1e-6,'avanzado p de Wald');checked+=2;
      assert.equal(pares.length,r.pairs.length);
      r.pairs.forEach((q,i)=>{close(Math.abs(q.m),Math.abs(+pares[i].est),1e-4,'avanzado diferencia del par (R redondea a 4 decimales)');close(q.p,+pares[i].p,1e-4,'avanzado p del par (R redondea a 4 decimales)');close(q.pHolm,+pares[i].holm,1e-4,'avanzado p Holm del par (R redondea a 4 decimales)');checked+=3;});}
    // ---- C: regresión con diseño (lineal, modelo por defecto, y logística con respuesta binaria), España
    for(const model of ['lm','logit']){const js=await page.evaluate(model=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode='reg';A.setDefaults();if(model==='logit')Object.assign(st.sel,{model:'logit',y:'fuma',lv:'Sí'});A.renderAll();const o=window.__mediaESS.result;return {code:o.code,coefs:o.coefs,design:st.sel.design,model:st.sel.model,err:o.error||null};},model);
      assert(js.design&&js.model===model&&js.coefs&&js.coefs.length,'regresión '+model+' con diseño');
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r2-'));
      const code=js.code.replace(/\nsummary\(mod\)/,'\ncf <- coef(summary(mod))').replace(/\nconfint\(mod\)/,'\nci <- confint(mod)')+`
k <- rownames(cf)[-1]
write.csv(data.frame(est=cf[k,"Estimate"], se=cf[k,"Std. Error"], p=cf[k,"Pr(>|t|)"], lo=ci[k,1], hi=ci[k,2]), file.path(Sys.getenv("OUT"), "coef.csv"), row.names=FALSE)
`;
      runR(code,dir);const cf=rd(dir,'coef.csv');assert.equal(cf.length,js.coefs.length,'número de coeficientes');
      const T=model==='lm'?1:1e3;   // la logística es iterativa (IRLS): R y JS convergen con tolerancias distintas, del orden de 1e-7
      js.coefs.forEach((c,i)=>{close(c.b,+cf[i].est,1e-8*T,'reg b '+c.name);close(c.se,+cf[i].se,1e-8*T,'reg EE '+c.name);close(c.p,+cf[i].p,1e-6*T,'reg p '+c.name);const ex=model==='lm'?(v=>v):Math.exp;close(c.lo,ex(+cf[i].lo),1e-6*T,'reg IC inf '+c.name);close(c.hi,ex(+cf[i].hi),1e-6*T,'reg IC sup '+c.name);checked+=5;});}
    assert.deepEqual(errors,[]);
    console.log('Comparación JavaScript–R (ANOVA con diseño, módulo avanzado y regresión lineal y logística): '+checked+' valores coinciden.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
