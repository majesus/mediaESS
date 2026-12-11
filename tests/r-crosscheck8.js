// Interacciones (11-dic-2026): el R exportado contrasta las mismas hipótesis que el panel cuando hay un término X × Z.
// 1) Tercera variable con interacción: «X tras Z» procede del modelo aditivo (con X:Z, el coeficiente de X sería el efecto con Z = 0).
// 2) Regresión con moderador: el contraste conjunto de focal y moderador es «principal + interacción» (con y sin diseño).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' R '+b);
const rscript=code=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r8-'));fs.symlinkSync(path.join(ROOT,'data'),path.join(dir,'data'));fs.writeFileSync(path.join(dir,'s.R'),code);
  const run=cp.spawnSync('Rscript',['s.R'],{cwd:dir,env:{...process.env,LC_ALL:'C.UTF-8'},encoding:'utf8',maxBuffer:1<<26});assert.equal(run.status,0,run.stderr);return run.stdout;};
const tests=out=>[...out.matchAll(/(?:F =\s+|Chisq =\s+)([\d.e+-]+)\s+on\s+(\d+)/g)].map(m=>({stat:Number(m[1]),q:Number(m[2])}));
(async()=>{const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});try{
  const page=await b.newPage();await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));return fs.existsSync(p)?r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)}):r.fulfill({status:404,body:''});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
  const run=C=>page.evaluate(C=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode=C.mode;if(C.tab)st.tab=C.tab;A.setDefaults();Object.assign(st.sel,C.sel);A.renderAll();const o=window.__mediaESS.result;
    return {err:o.error||null,code:o.code,joint:o.eff?o.eff.joint.map(j=>({tag:j.tag,stat:j.w.stat,q:j.w.q})):null,three:o.three};},C);
  // 1) correlación salud–satisfacción controlando por edad con interacción (ES, diseño): panel F(1; 407) = 98,28
  let r=await run({mode:'manual',tab:'cor',s:null,sel:{y:'stflife',x:'health',z:'edad',zi:true,zm:'num'}});assert(!r.err,r.err);
  const ctl=r.three.find(t=>t[0]==='Control')[1],fA=Number(/Tras «edad»: F = (\d+,\d+)/.exec(ctl)[1].replace(',','.'));
  const i0=r.code.indexOf('# --- Control por');let out=rscript(r.code.slice(0,r.code.indexOf('library(survey)'))+r.code.slice(i0,r.code.indexOf('# --- Control clásico',i0)));
  assert(!/svyglm\(stflife ~ edad \+ health \+ health:edad/.test(r.code),'el R no contrasta X en el modelo con interacción');
  const T=tests(out);assert.equal(T.length,4,out);close(T[0].stat,fA,1e-4*100,'X tras Z (modelo aditivo) = panel');
  // 2) regresión con moderador, con y sin diseño: contraste conjunto «principal + interacción» de focal y moderador
  for(const C of [{design:true,model:'lm'},{design:true,model:'logit',y:'fuma',lv:'Sí'},{design:false,model:'lm'},{design:false,model:'logit',y:'fuma',lv:'Sí'}]){
    r=await run({mode:'reg',sel:Object.assign({y:'stflife',xs:['edad','sexo','ingresos'],focal:'edad',form:'lin',mod:'sexo'},C)});assert(!r.err,r.err);
    out=rscript(r.code.slice(0,r.code.indexOf('# ---- Márgenes')>0?r.code.indexOf('# ---- Márgenes'):undefined).split('\n').filter(l=>!/library\((car|pROC)\)/.test(l)).join('\n'));   // VIF y AUC no forman parte de esta comprobación (car y pROC no están en la CI)
    const rt=tests(out),jt=r.joint.filter(j=>j.tag!=='int'&&j.tag!=='nl');
    assert(rt.length>=jt.length,JSON.stringify(C)+': faltan contrastes en R\n'+out);
    jt.forEach((j,q)=>{assert.equal(rt[q].q,j.q,JSON.stringify(C)+' gl del contraste '+q);close(j.kind==='F'||C.model==='lm'||C.design?j.stat:j.stat,rt[q].stat,2e-3,JSON.stringify(C)+' contraste conjunto '+q+' (tag '+j.tag+')');});
  }
  console.log('Interacciones: el R exportado reproduce «X tras Z» y los contrastes «principal + interacción» del panel.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
