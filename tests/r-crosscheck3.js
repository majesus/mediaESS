// Comparación JavaScript–R (3): correlación, χ² (Rao–Scott), dos factores con diseño y tendencia entre rondas.
// Ejecuta el código R EXPORTADO y compara con las cifras sin formatear que calcula la consola.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' vs R '+b);
const rd=(dir,f)=>{const t=fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/);const h=t[0].split(',').map(s=>s.replace(/"/g,''));return t.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[h[i],v.replace(/"/g,'')])));};
function runR(script,dir){fs.writeFileSync(path.join(dir,'run.R'),script);const r=cp.spawnSync('Rscript',[path.join(dir,'run.R')],{cwd:ROOT,env:{...process.env,OUT:dir},encoding:'utf8'});assert.equal(r.status,0,'Rscript falló: '+(r.stderr||'').slice(-400).replace(/^[\s\S]*?(Error)/,'$1'));}
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r3-'));
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    const calc=(tab,sel)=>page.evaluate(([tab,sel])=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode='manual';st.tab=tab;A.setDefaults();st.sel=Object.assign({},st.sel,sel);A.renderAll();const o=window.__mediaESS.result;return {code:o.code,raw:o.raw,p:o.p};},[tab,sel]);
    let checked=0;
    // ---- correlación ponderada con diseño: r, EE, p (t con gl de diseño) e IC (delta, escala de Fisher)
    {const js=await calc('cor',{x:'edad',y:'netustm',z:''});assert(js.raw,'o.raw de correlación');
      const dir=tmp();runR(js.code.replace(/\nc\(r = r, ee = se,/,'\nCOR <- c(r = r, ee = se,')+`\nwrite.csv(as.data.frame(t(COR)), file.path(Sys.getenv("OUT"), "cor.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'cor.csv')[0];close(js.raw.r,+c.r,1e-8,'correlación r');close(js.raw.se,+c.ee,1e-8,'correlación EE');close(js.raw.p,+c.p,1e-6,'correlación p');close(js.raw.lo,+c.lo,1e-6,'correlación IC inf');close(js.raw.hi,+c.hi,1e-6,'correlación IC sup');checked+=5;}
    // ---- χ² con diseño: F de Rao–Scott de segundo orden
    {const js=await calc('chi',{x:'sexo',y:'fuma',z:''});assert(js.raw,'o.raw de χ²');
      const dir=tmp();runR(js.code+`\nwrite.csv(data.frame(F=as.numeric(sc$statistic), ndf=as.numeric(sc$parameter[1]), ddf=as.numeric(sc$parameter[2]), p=as.numeric(sc$p.value)), file.path(Sys.getenv("OUT"), "chi.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'chi.csv')[0];close(js.raw.F,+c.F,1e-6,'Rao–Scott F');close(js.raw.df1,+c.ndf,1e-8,'Rao–Scott gl numerador');close(js.raw.df2,+c.ddf,1e-6,'Rao–Scott gl denominador');close(js.raw.p,+c.p,1e-6,'Rao–Scott p');checked+=4;}
    // ---- dos factores con diseño (con interacción): F de Wald de cada término
    {const js=await calc('two',{y:'stflife',a:'edad_t',b:'sexo',inter:true,z:''});assert(js.raw&&js.raw.inter,'o.raw de dos factores con interacción');
      const dir=tmp();runR(js.code+`
w <- function(x) data.frame(F=as.numeric(x$Ftest), df=as.numeric(x$df), ddf=as.numeric(x$ddf), p=as.numeric(x$p))
write.csv(rbind(cbind(t="aAlone", w(rtAs)), cbind(t="bGivenA", w(rtB)), cbind(t="aGivenB", w(rtA)), cbind(t="bAlone", w(rtBs)), cbind(t="inter", w(rtI))), file.path(Sys.getenv("OUT"), "two.csv"), row.names=FALSE)
`,dir);
      const rows=rd(dir,'two.csv');for(const k of ['aAlone','bGivenA','aGivenB','bAlone','inter']){const r=rows.find(x=>x.t===k),q=js.raw[k];close(q.F,+r.F,1e-6,'dos factores F '+k);close(q.q,+r.df,1e-8,'dos factores gl '+k);close(q.df,+r.ddf,1e-6,'dos factores gl denominador '+k);close(q.p,+r.p,1e-6,'dos factores p '+k);checked+=4;}}
    // ---- tendencia entre rondas (módulo avanzado, CSV de dos rondas × tres países): cambios, IC simultáneo y p de Holm
    {let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
      const data=['cntry,essround,anweight,stratum,psu,actitud'];
      for(const [ci,c] of ['ES','PT','FR'].entries())for(const r of [10,11])for(const h of [1,2])for(let u=1;u<=4;u++)for(let i=0;i<10;i++)
        data.push([c,r,(0.5+rnd()).toFixed(3),h,u,(5+ci*0.7+(r-10)*(0.3+0.4*ci)+h*0.2+u*0.05+(rnd()-0.5)*3).toFixed(3)].join(','));
      const dir=tmp(),csv=path.join(dir,'rondas.csv');fs.writeFileSync(csv,data.join('\n'));
      await page.locator('#mtabs button[data-i="10"]').click();
      await page.locator('#file').setInputFiles({name:'rondas.csv',mimeType:'text/csv',buffer:Buffer.from(data.join('\n'))});
      await page.waitForFunction(()=>document.querySelector('#sv2-method')?.value==='trend');
      await page.selectOption('#variable-type-list [data-measure="actitud"]','quantitative');
      await page.waitForFunction(()=>window.__ess.st.full.byK.actitud.type==='num'&&!window.__ess.st.full.byK.actitud.hidden);
      await page.evaluate(()=>window.__ess.setCountries(['ES','PT','FR']));
      await page.selectOption('#sv2-y','actitud');await page.check('#sv2-comparable');await page.click('#sv2-run');
      await page.waitForFunction(()=>/Evolución en muestras independientes/.test(document.querySelector('#sv2-result').textContent));
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#sv2-export')]);
      const ficha=JSON.parse(fs.readFileSync(await dl.path(),'utf8')),r=ficha.result;
      const code=ficha.referenceR.replace('data/rondas.csv',csv.replace(/\\/g,'/'));   // A07: la receta lee ya el archivo importado (data/<nombre>.csv), con su delimitador y tipos
      assert(/\nprint\(res\)/.test(code),'el R de tendencia imprime res');
      runR(code+`\nwrite.csv(res, file.path(Sys.getenv("OUT"), "trend.csv"), row.names=FALSE)\nwrite.csv(data.frame(cntry=by$cntry, round=by$essround, m=as.numeric(coef(by)), se=as.numeric(SE(by))), file.path(Sys.getenv("OUT"), "dom.csv"), row.names=FALSE)\n`,dir);
      runR(code+`\nwrite.csv(cbind(res[,c("cntry","desde","hasta")],sc,pHolm=p.adjust(sc[,"p"],"holm",n=m)),file.path(Sys.getenv("OUT"),"trend_sc.csv"),row.names=FALSE)\nwrite.csv(cbind(data.frame(cntry=by$cntry,round=by$essround),sc_domain),file.path(Sys.getenv("OUT"),"trend_domain_sc.csv"),row.names=FALSE)\n`,dir);
      const sc=rd(dir,'trend_sc.csv'),scDom=rd(dir,'trend_domain_sc.csv');
      r.pairs.forEach(q=>{const x=sc.find(t=>t.cntry===q.country&&+t.desde===+q.from&&+t.hasta===+q.to);assert(x);for(const [a,b] of [['df','df'],['lo','lo'],['hi','hi'],['p','p'],['pHolm','pHolm']]){close(q.sensitivity[a],+x[b],1e-6,'sensibilidad tendencia '+a);checked++;}});
      r.rows.forEach(q=>{const x=scDom.find(t=>t.cntry===q.country&&+t.round===+q.round);assert(x);for(const a of ['df','lo','hi']){close(q.sensitivity[a],+x[a],1e-6,'sensibilidad dominio '+a);checked++;}});
      const res=rd(dir,'trend.csv'),dom=rd(dir,'dom.csv');
      assert.equal(r.pairs.length,3,'tres países en la tendencia');assert.equal(res.length,r.pairs.length,'número de cambios');
      r.rows.forEach(row=>{const d=dom.find(x=>x.cntry===row.country&&+x.round===+row.round);assert(d,'dominio '+row.country+row.round);close(row.m,+d.m,1e-8,'tendencia media '+row.country+row.round);close(row.se,+d.se,1e-8,'tendencia EE '+row.country+row.round);checked+=2;});
      r.pairs.forEach(q=>{const x=res.find(t=>t.cntry===q.country&&+t.desde===+q.from&&+t.hasta===+q.to);assert(x,'cambio '+q.country);
        close(q.m,+x.est,1e-8,'tendencia cambio '+q.country);close(q.se,+x.se,1e-8,'tendencia EE del cambio '+q.country);close(q.lo,+x.lo,1e-6,'tendencia IC inf '+q.country);close(q.hi,+x.hi,1e-6,'tendencia IC sup '+q.country);close(q.p,+x.p,1e-6,'tendencia p '+q.country);close(q.pHolm,+x.p_holm,1e-6,'tendencia p Holm '+q.country);checked+=6;});}
    assert.deepEqual(errors,[]);
    console.log('Comparación JavaScript–R (correlación, χ², dos factores y tendencia): '+checked+' valores coinciden.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
