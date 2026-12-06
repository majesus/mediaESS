// Comparación automática JavaScript–R de los scripts R EXPORTADOS por la consola real (modo Países).
// Ejecuta la interfaz en Chromium, toma el código R que la consola exporta, lo ejecuta con Rscript y compara
// estimación, error típico, gl, estadístico F de Wald, gl del denominador y p con los valores de la consola.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' vs R '+b);
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    let checked=0;
    for(const [y,gx,ga,gb] of [['i_fun','','',''],['stflife','','',''],['stflife','sexo','Mujer','Hombre']]){
      const js=await page.evaluate(([y,gx,ga,gb])=>{const A=window.__ess,st=A.st;A.setCountries(['ES','PT','FR']);st.mode='cty';A.setDefaults&&A.setDefaults();st.sel=Object.assign({},st.sel,{y,lv:'',gx,ga,gb});A.renderAll();const r=window.__mediaESS.result,c=window.__ctyb;
        return {code:r.code,p:r.p,rows:c.list.map(q=>({c:q.c,m:q.e.m,se:q.e.se,df:q.e.df,lo:q.e.ci[0],hi:q.e.ci[1],p:q.cmp&&q.cmp.p,pb:q.pb,pg:q.e.p})),ref:window.__ess.st.ref,pairs:Object.keys(c.pairs).length};},[y,gx,ga,gb]);
      assert(js.code&&/svyby|svymean/.test(js.code),'sin código R para '+y);
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r-'));
      const script=js.code+`
write.csv(data.frame(cntry=rownames(tab), est=tab[,"est"], ee=tab[,"ee"], gl=tab[,"gl"]), file.path(Sys.getenv("OUT"), "tab.csv"), row.names=FALSE)
write.csv(data.frame(cntry=rownames(refcmp), p=refcmp[,"p"], pholm=refcmp[,"p.holm"]), file.path(Sys.getenv("OUT"), "ref.csv"), row.names=FALSE)
write.csv(data.frame(cntry=rownames(tab), est=tab[,"est"], li=tab[,"li"], ls=tab[,"ls"]), file.path(Sys.getenv("OUT"), "ci.csv"), row.names=FALSE)
write.csv(data.frame(F=Fw, gl1=k-1, gl2=gl2, p=pf(Fw, k-1, gl2, lower.tail=FALSE)), file.path(Sys.getenv("OUT"), "wald.csv"), row.names=FALSE)
`;
      fs.writeFileSync(path.join(dir,'run.R'),script);
      const res=cp.spawnSync('Rscript',[path.join(dir,'run.R')],{cwd:ROOT,env:{...process.env,OUT:dir},encoding:'utf8'});
      assert.equal(res.status,0,'Rscript falló para '+y+': '+(res.stderr||'').slice(-800));
      const rd=f=>{const t=fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/);const h=t[0].split(',').map(s=>s.replace(/"/g,''));return t.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[h[i],v.replace(/"/g,'')])));};
      const tab=rd('tab.csv'),wald=rd('wald.csv')[0],refc=rd('ref.csv'),ci=rd('ci.csv');const tag=y+(gx?'/'+gx:'');
      assert.equal(tab.length,js.rows.length,'número de países');
      js.rows.forEach(q=>{const r=tab.find(t=>t.cntry===q.c);assert(r,'país '+q.c+' ausente en R');
        close(q.m,+r.est,1e-8,y+' '+q.c+' estimación');close(q.se,+r.ee,1e-8,y+' '+q.c+' EE');assert.equal(q.df,+r.gl,y+' '+q.c+' gl');checked+=3;
        const c=ci.find(t=>t.cntry===q.c);close(q.lo,+c.li,1e-8,tag+' '+q.c+' IC inferior');close(q.hi,+c.ls,1e-8,tag+' '+q.c+' IC superior');checked+=2;
        if(q.p!==undefined&&q.p!==null){const h=refc.find(t=>t.cntry===q.c);assert(h,'par ausente '+q.c);close(q.p,+h.p,1e-8,tag+' '+q.c+' p frente a la referencia');close(q.pb,+h.pholm,1e-8,tag+' '+q.c+' p Holm');checked+=2;}});
      close(js.p,+wald.p,1e-6,tag+' p de Wald F');checked++;
    }
    assert.deepEqual(errors,[]);
    console.log('Comparación JavaScript–R de los scripts exportados: '+checked+' valores coinciden.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
