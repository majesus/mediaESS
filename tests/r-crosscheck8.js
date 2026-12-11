// Interacciones (11-dic-2026): el R exportado contrasta las mismas hipótesis que el panel cuando hay un término X × Z.
// 1) Tercera variable con interacción: «X tras Z» procede del modelo aditivo (con X:Z, el coeficiente de X sería el efecto con Z = 0).
// 2) Regresión con moderador: el contraste conjunto de focal y moderador es «principal + interacción» (con y sin diseño).
// 3) Coeficientes condicionales (focal y moderador centrados en la media ponderada) y diferencia de diferencias de los márgenes en la escala de la respuesta.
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
    const cut=['# ---- Márgenes','# Gráfico de efectos'].map(t=>r.code.indexOf(t)).filter(i=>i>0);out=rscript(r.code.slice(0,cut.length?Math.min(...cut):undefined).split('\n').filter(l=>!/library\((car|pROC)\)/.test(l)).join('\n'));   // VIF y AUC no forman parte de esta comprobación (car y pROC no están en la CI); se omite también el gráfico de efectos (effects)
    const rt=tests(out),jt=r.joint.filter(j=>j.tag!=='int'&&j.tag!=='nl');
    assert(rt.length>=jt.length,JSON.stringify(C)+': faltan contrastes en R\n'+out);
    jt.forEach((j,q)=>{assert.equal(rt[q].q,j.q,JSON.stringify(C)+' gl del contraste '+q);close(j.kind==='F'||C.model==='lm'||C.design?j.stat:j.stat,rt[q].stat,2e-3,JSON.stringify(C)+' contraste conjunto '+q+' (tag '+j.tag+')');});
  }
  // 3) I3 e I4: coeficientes condicionales con focal y moderador centrados en la media ponderada (también sin tipificar) y diferencia
  //    de diferencias de los márgenes en la escala de la respuesta, con el R exportado sin editar (más una línea que imprime las cifras)
  const num=(out,tag)=>{const m=new RegExp('^'+tag+' (.*)$','m').exec(out);assert(m,tag+'\n'+out);return m[1].trim().split(/\s+/).map(Number);};
  for(const C of [{model:'logit',y:'fuma',lv:'Sí',std:false,focal:'edad',mod:'sexo'},{model:'lm',std:false,focal:'edad',mod:'sexo'},{model:'lm',std:true,focal:'sexo',mod:'edad'},{model:'logit',y:'fuma',lv:'Sí',std:true,focal:'sexo',mod:'edad'}]){
    const sel=Object.assign({design:true,y:'stflife',xs:['edad','sexo','ingresos'],form:'lin'},C);
    const q=await page.evaluate(sel=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode='reg';A.setDefaults();Object.assign(st.sel,sel);A.renderAll();const o=window.__mediaESS.result;return {err:o.error||null,code:o.code,coefs:o.coefs,did:o.raw&&o.raw.margins.did,ix:o.interaccion,read:o.read,post:o.post};},sel);
    assert(!q.err,q.err);assert(q.did&&q.did.length,JSON.stringify(C)+': sin diferencia de diferencias');assert(q.ix&&/no son efectos generales/.test(q.ix.coeficientesCondicionales),'nota de coeficientes condicionales');
    assert(/Coeficientes con interacción/.test(q.post),'la nota está junto a la tabla');assert(/diferencia entre grupos de/.test(q.read),'la lectura incluye la diferencia entre grupos');
    if(C.model==='logit')assert(/escala de log-odds/.test(q.read),'aviso de escala en la logística');
    out=rscript(q.code.split('\n').filter(l=>!/library\((car|pROC)\)/.test(l)).join('\n')+'\ncat("COEF", format(coef(mod)[-1], digits = 15), "\\n")\ncat("DID", format(dd, digits = 15), "\\n")\ncat("DIDSE", format(ee_dd, digits = 15), "\\n")\ncat("DIDP", format(p_dd, digits = 15), "\\n")\n');
    const cf=num(out,'COEF'),dd=num(out,'DID'),ds=num(out,'DIDSE'),dp=num(out,'DIDP');
    const sj=q.coefs.map(c=>c.b).sort((a,b)=>a-b),sr=cf.slice().sort((a,b)=>a-b);assert.equal(sj.length,sr.length);sj.forEach((b,i)=>close(b,sr[i],1e-6,JSON.stringify(C)+' coeficientes (el orden de los términos difiere entre JS y R)'));
    q.did.forEach((d,i)=>{close(d.est,dd[i],1e-6,'Δ−Δref '+i);close(d.se,ds[i],1e-4,'EE Δ−Δref '+i);close(d.p,dp[i],1e-3,'p Δ−Δref '+i);});
    if(C.model==='lm'&&C.focal==='edad'){const it=q.coefs.find(c=>/×/.test(c.name));close(q.did[0].est/q.did[0].se,it.b/it.se,1e-5,'en lm la diferencia de diferencias tiene el mismo t que el término de interacción');}
  }
  console.log('Interacciones: el R exportado reproduce «X tras Z», los contrastes «principal + interacción», los coeficientes centrados y la diferencia de diferencias del panel.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
