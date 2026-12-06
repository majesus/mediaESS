// Comparación JavaScript–R (4): contrastes clásicos sin diseño: binomial exacta, t de dos grupos (Welch y Student) y correlación de Pearson.
// Ejecuta el código R EXPORTADO (base R: binom.test, t.test, cor.test) y compara con las cifras sin formatear de la consola (o.rawClassic).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' vs R '+b);
const rd=(dir,f)=>{const t=fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/);const h=t[0].split(',').map(s=>s.replace(/"/g,''));return t.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[h[i],v.replace(/"/g,'')])));};
function runR(script,dir){fs.writeFileSync(path.join(dir,'run.R'),script);const r=cp.spawnSync('Rscript',[path.join(dir,'run.R')],{cwd:ROOT,env:{...process.env,OUT:dir},encoding:'utf8'});assert.equal(r.status,0,'Rscript falló: '+(r.stderr||'').slice(-400).replace(/^[\s\S]*?(Error)/,'$1'));}
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r4-'));
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    // Contraste clásico: se desactiva el diseño (meta.ess) para que la consola exporte solo el código base de R.
    const calc=(tab,sel,countries)=>page.evaluate(([tab,sel,countries])=>{const A=window.__ess,st=A.st,m0=st.meta;A.setCountries(countries||['ES']);st.mode='manual';st.tab=tab;A.setDefaults();st.sel=Object.assign({},st.sel,sel);st.meta=Object.assign({},m0,{ess:false});try{A.renderAll();}finally{st.meta=m0;}const o=window.__mediaESS.result;return {code:o.code,rc:o.rawClassic,sel:st.sel,dsg:!!o.dsg};},[tab,sel,countries]);
    let checked=0;
    // ---- binomial exacta: bilateral y unilateral
    for(const alt of ['two.sided','greater','less']){
      const js=await calc('bin',{v:'fuma',lv:'Sí',p0:0.25,alt});assert(js.rc,'rawClassic binomial');assert(!js.dsg,'sin diseño');
      assert(/\nbinom\.test\(/.test(js.code),'el R de la binomial usa binom.test');
      const dir=tmp();runR(js.code.replace(/\nbinom\.test\(/,'\nBT <- binom.test(')+`\nwrite.csv(data.frame(x=BT$statistic, n=BT$parameter, est=BT$estimate, lo=BT$conf.int[1], hi=BT$conf.int[2], p=BT$p.value), file.path(Sys.getenv("OUT"), "bin.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'bin.csv')[0];close(js.rc.x,+c.x,1e-12,'binomial éxitos '+alt);close(js.rc.n,+c.n,1e-12,'binomial n '+alt);close(js.rc.est,+c.est,1e-10,'binomial proporción '+alt);
      close(js.rc.p,+c.p,1e-8,'binomial p '+alt);close(js.rc.lo,+c.lo,1e-7,'binomial IC inf '+alt);close(js.rc.hi,+c.hi,1e-7,'binomial IC sup '+alt);checked+=6;}
    // ---- t de dos grupos: Welch y varianzas iguales
    for(const welch of [true,false]){
      const js=await calc('t',{y:'likrisk',x:'sexo',welch});assert(js.rc,'rawClassic t');assert(!js.dsg,'sin diseño');
      assert(/\nt\.test\(/.test(js.code),'el R de la t usa t.test');assert(js.code.includes('var.equal = '+(welch?'FALSE':'TRUE')),'var.equal coherente');
      const dir=tmp();runR(js.code.replace(/\nt\.test\(/,'\nTT <- t.test(')+`\nwrite.csv(data.frame(t=TT$statistic, df=TT$parameter, p=TT$p.value, lo=TT$conf.int[1], hi=TT$conf.int[2], m1=TT$estimate[1], m2=TT$estimate[2]), file.path(Sys.getenv("OUT"), "t.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'t.csv')[0],k=(welch?'Welch ':'Student ');
      close(js.rc.m1,+c.m1,1e-9,'t media grupo 1 '+k);close(js.rc.m2,+c.m2,1e-9,'t media grupo 2 '+k);close(js.rc.t,+c.t,1e-8,'t estadístico '+k);close(js.rc.df,+c.df,1e-8,'t gl '+k);
      close(js.rc.p,+c.p,1e-8,'t p '+k);close(js.rc.lo,+c.lo,1e-7,'t IC inf '+k);close(js.rc.hi,+c.hi,1e-7,'t IC sup '+k);checked+=7;}
    // ---- t con otra variable y más de un país
    {const js=await calc('t',{y:'netustm',x:'sexo',welch:true},['ES','PT']);assert(js.rc);
      const dir=tmp();runR(js.code.replace(/\nt\.test\(/,'\nTT <- t.test(')+`\nwrite.csv(data.frame(t=TT$statistic, df=TT$parameter, p=TT$p.value, lo=TT$conf.int[1], hi=TT$conf.int[2]), file.path(Sys.getenv("OUT"), "t2.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'t2.csv')[0];close(js.rc.t,+c.t,1e-8,'t (ES+PT) estadístico');close(js.rc.df,+c.df,1e-8,'t (ES+PT) gl');close(js.rc.p,+c.p,1e-8,'t (ES+PT) p');close(js.rc.lo,+c.lo,1e-7,'t (ES+PT) IC inf');close(js.rc.hi,+c.hi,1e-7,'t (ES+PT) IC sup');checked+=5;}
    // ---- correlación de Pearson sin diseño
    for(const [x,y] of [['edad','netustm'],['edad','stflife']]){
      const js=await calc('cor',{x,y});assert(js.rc,'rawClassic correlación');assert(!js.dsg,'sin diseño');
      assert(/\ncor\.test\(/.test(js.code),'el R de la correlación usa cor.test');
      const dir=tmp();runR(js.code.replace(/\ncor\.test\(/,'\nCT <- cor.test(')+`\nfit <- coef(lm(datos$${y} ~ datos$${x}))\nwrite.csv(data.frame(r=CT$estimate, t=CT$statistic, df=CT$parameter, p=CT$p.value, lo=CT$conf.int[1], hi=CT$conf.int[2], a=fit[1], b=fit[2]), file.path(Sys.getenv("OUT"), "cor.csv"), row.names=FALSE)\n`,dir);
      const c=rd(dir,'cor.csv')[0],k=' '+x+'×'+y;
      close(js.rc.r,+c.r,1e-9,'r'+k);close(js.rc.t,+c.t,1e-8,'t de r'+k);close(js.rc.df,+c.df,1e-12,'gl de r'+k);close(js.rc.p,+c.p,1e-8,'p de r'+k);
      close(js.rc.lo,+c.lo,1e-7,'IC inf de r'+k);close(js.rc.hi,+c.hi,1e-7,'IC sup de r'+k);close(js.rc.b,+c.b,1e-8,'pendiente'+k);close(js.rc.a,+c.a,1e-7,'ordenada'+k);checked+=8;}
    assert.deepEqual(errors,[]);
    console.log('Comparación JavaScript–R (binomial, t de dos grupos y correlación sin diseño): '+checked+' valores coinciden.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
