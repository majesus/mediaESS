// Interacciones (11-dic-2026): el R exportado contrasta las mismas hipótesis que el panel cuando hay un término X × Z.
// 1) I1 · Tercera variable con interacción, Z numérica y categórica: «X tras Z» (modelo aditivo), interacción, X sola y Z; estadístico,
//    gl del numerador y del denominador y p, sin pasar por cifras redondeadas.
// 2) I2 · Regresión con moderador: cada bloque del contraste conjunto, por nombre (focal y moderador con su interacción), con su
//    estadístico, gl y p; lm, logit y cuasi-Poisson, con y sin diseño. Ordinal: excepción declarada en el R (car::Anova tipo II).
// 3) I3/I4 · Coeficientes por término (centrados en la media ponderada) y diferencia de diferencias de los márgenes (estimación, EE,
//    IC, p y p de Holm), con moderadores de 2 y 3 categorías y numérico, y Poisson.
// 4) I7 · Holm con un contraste no estimable: el R exportado conserva la familia planificada (n = contrastes planificados), como el panel.
// El R exportado se ejecuta tal cual; solo se añaden líneas que imprimen cifras (marcadas con @@) y, en la parte 4, una línea que anula
// un EE. Se omiten el VIF, el AUC y el gráfico de efectos (car, pROC y effects no se instalan en la CI); el script completo, con esos
// paquetes, se ejecuta aparte (véase docs/margenes.md).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict'),S=require('../assets/js/stats.js');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
let checked=0;
const close=(a,b,tol,msg)=>{checked++;assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' R '+b);};
const rel=(a,b,tol,msg)=>{checked++;assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.abs(b),msg+': JS '+a+' R '+b);};
// p: relativo, salvo que R lo imprima como «< 2.22e-16»
const pEq=(a,b,msg)=>{if(b.lt){checked++;assert(a<1e-15,msg+': JS '+a+' R < 2.2e-16');return;}if(b.v<1e-300){checked++;assert(a<1e-300,msg);return;}rel(a,b.v,2e-3,msg);};
const UP=(()=>{const L=fs.readFileSync(path.join(ROOT,'data','ess11_europa.csv'),'utf8').trim().split(/\r?\n/),H=L[0].split(','),ix=k=>H.indexOf(k),K=['cntry','anweight','psu','stratum','conteo','sexo','edad','ingresos'],src={conteo:'dosprt'};
  return [K.join(',')].concat(L.slice(1).map(l=>l.split(',')).filter(v=>v[ix('cntry')]==='ES').map(v=>K.map(k=>v[ix(src[k]||k)]).join(','))).join('\n')+'\n';})();
const rscript=(code,up)=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r8-'));fs.mkdirSync(path.join(dir,'data'));
  if(up)fs.writeFileSync(path.join(dir,'data','conteo.csv'),UP);else fs.symlinkSync(path.join(ROOT,'data','ess11_europa.csv'),path.join(dir,'data','ess11_europa.csv'));
  fs.writeFileSync(path.join(dir,'s.R'),'options(digits = 15)\n'+code);
  const run=cp.spawnSync('Rscript',['s.R'],{cwd:dir,env:{...process.env,LC_ALL:'C.UTF-8'},encoding:'utf8',maxBuffer:1<<26});assert.equal(run.status,0,run.stderr);return run.stdout;};
// salida de regTermTest / anova.svyglm: «Wald test for <términos>\n in …\nF = x on q and d df: p= y» o «Chisq = x on q df: p= y»
const wald=out=>[...out.matchAll(/Wald test for (.+)\n[\s\S]*?(F|Chisq) =\s+(\S+)\s+on\s+(\d+)\s+(?:and\s+(\S+)\s+)?df: p=\s*(<?)\s*(\S+)/g)]
  .map(m=>({name:m[1].trim(),kind:m[2],stat:Number(m[3]),q:Number(m[4]),df:m[5]===undefined?Infinity:Number(m[5]),p:{lt:m[6]==='<',v:Number(m[7])}}));
const tag=(out,t)=>{const m=new RegExp('^@@'+t+'\\t(.*)$','m').exec(out);assert(m,'@@'+t+'\n'+out.slice(-3000));return m[1].split('\t');};
const numTag=(out,t)=>tag(out,t).map(v=>v==='NA'?NaN:Number(v));
const sansAux=code=>code.split('\n').filter(l=>!/library\((car|pROC)\)/.test(l)).join('\n');
const cutAt=(code,marks)=>{const c=marks.map(t=>code.indexOf(t)).filter(i=>i>0);return c.length?code.slice(0,Math.min(...c)):code;};
// firma de un término: «edad (centrada en 49,0) × sexo: Mujer» ⇔ «I(edad - (48.97…)):sexoMujer»
const sigJS=(name,keys)=>name.split(' × ').map(c=>{const m=/^([^:]+): (.+)$/.exec(c);return m?'cat:'+m[1]+'='+m[2]:'num:'+c.replace(/ \(.*$/,'');}).sort().join('|');
const sigR=(name,keys)=>name.split(':').map(c=>{const m=/^I\(\(?(\w+)/.exec(c);if(m)return 'num:'+m[1];if(keys.includes(c))return 'num:'+c;const k=keys.filter(k=>c.startsWith(k)).sort((a,b)=>b.length-a.length)[0];assert(k,'término de R sin variable: '+c);return 'cat:'+k+'='+c.slice(k.length);}).sort().join('|');
(async()=>{const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});try{
  const page=await b.newPage();await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));return fs.existsSync(p)?r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)}):r.fulfill({status:404,body:''});});
  const goEss=async()=>{await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));};
  const goUp=async()=>{await page.locator('#file').setInputFiles({name:'conteo.csv',mimeType:'text/csv',buffer:Buffer.from(UP)});await page.waitForFunction(()=>window.__ess.st.full.name==='conteo.csv');
    for(const k of ['conteo','edad'])await page.selectOption('#variable-type-list [data-measure="'+k+'"]','quantitative');await page.waitForFunction(()=>['conteo','edad'].every(k=>window.__ess.st.full.byK[k].type==='num'));};
  const run=C=>page.evaluate(C=>{const A=window.__ess,st=A.st;if(C.c)A.setCountries(C.c);st.mode=C.mode;if(C.tab)st.tab=C.tab;A.setDefaults();Object.assign(st.sel,C.sel);A.renderAll();const o=window.__mediaESS.result;
    return {err:o.error||null,code:o.code,ctl:o.ctl&&o.ctl.raw||null,joint:o.eff&&o.eff.joint?o.eff.joint.map(j=>({k:j.k,tag:j.tag,name:j.name,w:j.w})):null,coefs:o.coefs,did:o.raw&&o.raw.margins?o.raw.margins.did:null,con:o.raw&&o.raw.margins?o.raw.margins.con:null,ix:o.interaccion||null,read:o.read,post:o.post,keys:Object.keys(st.full.byK)};},C);
  await goEss();
  // ---- 1) I1: tercera variable con interacción
  for(const C of [{name:'Z numérica (salud × edad)',tab:'cor',sel:{y:'stflife',x:'health',z:'edad',zi:true,zm:'num'}},{name:'Z categórica (t por sexo × ingresos)',tab:'t',sel:{y:'stflife',x:'sexo',l1:'Hombre',l2:'Mujer',z:'ingresos',zi:true}}]){
    const r=await run({c:['ES'],mode:'manual',tab:C.tab,sel:C.sel});assert(!r.err,r.err);assert(r.ctl&&r.ctl.inter,C.name+': sin resultado con diseño');
    const i0=r.code.indexOf('# --- Control por');assert(i0>0,C.name+': falta el bloque de control');
    assert(!/regTermTest\(fit, ~[^)]*\)\s+# X tras Z/.test(r.code)||/fit <- svyglm\([^\n]* \+ [^\n:*]*, des\)\nregTermTest\(fit/.test(r.code),C.name+': «X tras Z» en el modelo aditivo');
    const code=cutAt(r.code.slice(0,i0)+'cat("@@CTL\\n")\n'+r.code.slice(i0),['# --- Control clásico']);
    const out=rscript(code),T=wald(out.slice(out.indexOf('@@CTL')));assert.equal(T.length,4,C.name+': cuatro contrastes\n'+out.slice(-2000));
    [['X tras Z',r.ctl.xGivenZ,T[0]],['interacción',r.ctl.inter,T[1]],['X sola',r.ctl.xAlone,T[2]],['Z',r.ctl.z,T[3]]].forEach(([nm,j,t])=>{
      rel(j.F,t.stat,1e-6,C.name+' '+nm+' F');assert.equal(j.q,t.q,C.name+' '+nm+' gl numerador');assert.equal(j.df,t.df,C.name+' '+nm+' gl denominador');pEq(j.p,t.p,C.name+' '+nm+' p');});
    assert(/:/.test(T[1].name)&&!/:/.test(T[0].name),C.name+': nombres de los términos');
  }
  // ---- 2) I2: bloques «principal + interacción» por nombre
  const I2=[{design:true,model:'lm'},{design:true,model:'logit',y:'fuma',lv:'Sí'},{design:false,model:'lm'},{design:false,model:'logit',y:'fuma',lv:'Sí'},{design:true,model:'pois',y:'conteo',up:true},{design:false,model:'pois',y:'conteo',up:true}];
  // ---- 3) I3/I4 con diseño
  const I34=[{model:'logit',y:'fuma',lv:'Sí',std:false,focal:'edad',mod:'sexo'},{model:'lm',std:false,focal:'edad',mod:'sexo'},{model:'lm',std:true,focal:'sexo',mod:'edad'},{model:'logit',y:'fuma',lv:'Sí',std:true,focal:'sexo',mod:'edad'},
    {model:'logit',y:'fuma',lv:'Sí',std:false,focal:'edad',mod:'ingresos',three:true},{model:'pois',y:'conteo',std:false,focal:'edad',mod:'sexo',up:true},{model:'pois',y:'conteo',std:false,focal:'edad',mod:'ingresos',up:true,three:true}];
  for(const up of [false,true]){
    if(up)await goUp();
    for(const C of I2.filter(c=>!!c.up===up)){
      const lab='I2 '+JSON.stringify(C),r=await run({c:up?null:['ES'],mode:'reg',sel:Object.assign({y:'stflife',xs:['edad','sexo','ingresos'],focal:'edad',form:'lin',mod:'sexo'},C)});assert(!r.err,lab+': '+r.err);
      const out=rscript(sansAux(cutAt(r.code,['# ---- Márgenes','# Gráfico de efectos'])),up),T=wald(out);
      const blocks=r.joint.filter(j=>j.tag!=='int'&&j.tag!=='nl');assert(T.length>=blocks.length,lab+': faltan contrastes en R\n'+out.slice(-2000));
      blocks.forEach((j,q)=>{const t=T[q],nm=lab+' bloque «'+j.name+'»',ints=t.name.match(/\S*:\S*/g)||[];
        assert(t.name.includes(j.k),nm+': R contrasta «'+t.name+'»');
        if(j.tag==='focal'||j.tag==='mod')assert((t.name.includes('):sexo')||t.name.includes('sexo:I(')),nm+': incluye la interacción («'+t.name+'»)');else assert(!t.name.includes(':'),nm+': sin interacción');
        assert.equal(j.w.q,t.q,nm+' gl numerador');assert.equal(j.w.kind==='F'?'F':'Chisq',t.kind,nm+' tipo de contraste');if(j.w.kind==='F')assert.equal(j.w.df,t.df,nm+' gl denominador');
        rel(j.w.stat,t.stat,2e-3,nm+' estadístico');pEq(j.w.p,t.p,nm+' p');});
      if(C.design){const ji=r.joint.find(j=>j.tag==='int'),t=T[blocks.length];assert(t&&/:/.test(t.name),lab+': contraste de interacción');assert.equal(ji.w.q,t.q);rel(ji.w.stat,t.stat,2e-3,lab+' interacción');pEq(ji.w.p,t.p,lab+' p interacción');}
    }
    for(const C of I34.filter(c=>!!c.up===up)){
      const lab='I3/I4 '+JSON.stringify(C),sel=Object.assign({design:true,y:'stflife',xs:['edad','sexo','ingresos'],form:'lin'},C),r=await run({c:up?null:['ES'],mode:'reg',sel});
      assert(!r.err,lab+': '+r.err);assert(r.did&&r.did.length===(C.three?2:C.focal==='sexo'?2:1),lab+': número de diferencias de diferencias');
      assert(r.ix&&/no son efectos generales/.test(r.ix.coeficientesCondicionales),lab+': nota de coeficientes condicionales');
      assert(/Coeficientes con interacción/.test(r.post)&&/IC 95 % individuales/.test(r.post),lab+': nota y tipo de IC junto a las tablas');
      assert(/iferencia entre grupos de/.test(r.read),lab+': la lectura incluye la diferencia entre grupos');
      if(C.model!=='lm')assert(/escala de log-(odds|tasa)/.test(r.read),lab+': aviso de escala');
      const extra='\ncat("@@COEFN", names(coef(mod))[-1], sep = "\\t"); cat("\\n")\ncat("@@COEF", format(coef(mod)[-1], digits = 15), sep = "\\t"); cat("\\n")\n'+
        'w0 <- weights(mod$survey.design, "sampling"); d0 <- model.frame(mod$survey.design)\ncat("@@CENTRO", format(sum(w0 * d0[["'+(C.focal==='edad'?'edad':'edad')+'"]]) / sum(w0), digits = 15), sep = "\\t"); cat("\\n")\n'+
        'cat("@@DIDN", rownames(C2), sep = "\\t"); cat("\\n")\n'+['dd','EE','inf','sup','p','p_holm'].map(k=>'cat("@@D_'+k+'", format(dif_dif[["'+k+'"]], digits = 15), sep = "\\t"); cat("\\n")').join('\n')+'\n';
      const out=rscript(cutAt(r.code,['# Gráfico de efectos'])+extra,up);
      const keys=['edad','sexo','ingresos'],rn=tag(out,'COEFN'),rv=numTag(out,'COEF'),mp={};rn.forEach((n,i)=>{mp[sigR(n,keys)]=rv[i];});
      assert.equal(Object.keys(mp).length,r.coefs.length,lab+': mismo número de coeficientes');
      r.coefs.forEach(c=>{const sg=sigJS(c.name,keys);assert(sg in mp,lab+': «'+c.name+'» sin equivalente en R ('+sg+')');close(c.b,mp[sg],1e-6,lab+' coeficiente «'+c.name+'»');});
      const ctr=numTag(out,'CENTRO')[0];close(C.focal==='edad'?r.ix.centroFocal:r.ix.centroModerador,ctr,1e-9,lab+': centro = media ponderada de la base de estimación');
      const dn=tag(out,'DIDN'),D=Object.fromEntries(['dd','EE','inf','sup','p','p_holm'].map(k=>[k,numTag(out,'D_'+k)]));
      assert.equal(dn.length,r.did.length,lab+': número de filas');
      r.did.forEach((d,i)=>{close(d.est,D.dd[i],1e-6,lab+' Δ−Δref '+i);rel(d.se,D.EE[i],1e-4,lab+' EE '+i);close(d.lo,D.inf[i],1e-5,lab+' IC inf '+i);close(d.hi,D.sup[i],1e-5,lab+' IC sup '+i);rel(d.p,D.p[i],1e-3,lab+' p '+i);rel(d.pHolm,D.p_holm[i],1e-3,lab+' p Holm '+i);});
      if(C.model==='lm'&&C.focal==='edad'){const it=r.coefs.find(c=>/×/.test(c.name));close(r.did[0].est/r.did[0].se,it.b/it.se,1e-5,'lm: la diferencia de diferencias tiene el t del coeficiente de interacción');}
      // ---- 4) I7: un contraste no estimable sigue contando en la familia de Holm (panel: S.holmAdjust con m planificado)
      if(C.three&&!up){
        const inj=cutAt(r.code,['# Gráfico de efectos']).replace(/(dd <- drop\(C2 %\*% mg\$m\);[^\n]*\n)/,'$1ee_dd[length(ee_dd)] <- 0   # @@ prueba: contraste no estimable\n').replace(/(dif <- drop\(C %\*% mg\$m\);[^\n]*\n)/,'$1ee_d[length(ee_d)] <- 0   # @@ prueba: contraste no estimable\n');
        assert(/@@ prueba[\s\S]*@@ prueba/.test(inj),'I7: inyección');
        const o7=rscript(inj+'\ncat("@@CP", format(contrastes$p, digits = 15), sep = "\\t"); cat("\\n")\ncat("@@CPH", format(contrastes$p_holm, digits = 15), sep = "\\t"); cat("\\n")\ncat("@@DP", format(dif_dif$p, digits = 15), sep = "\\t"); cat("\\n")\ncat("@@DPH", format(dif_dif$p_holm, digits = 15), sep = "\\t"); cat("\\n")\n');
        [['CP','CPH','Δ'],['DP','DPH','Δ−Δref']].forEach(([a,h,nm])=>{const p=numTag(o7,a),ph=numTag(o7,h),js=S.holmAdjust(p);
          assert(Number.isNaN(p[p.length-1])&&Number.isNaN(ph[ph.length-1]),'I7 '+nm+': el contraste con EE nulo queda NA');
          assert(p.length>=2&&p.slice(0,-1).every(Number.isFinite),'I7 '+nm+': resto estimable');
          ph.slice(0,-1).forEach((v,i)=>close(v,js[i],1e-12,'I7 '+nm+': Holm de R = Holm del panel con la familia planificada ('+p.length+')'));
          assert(ph.slice(0,-1).some((v,i)=>v>p[i]*(p.length-1)-1e-12||v===1),'I7 '+nm+': el ajuste cuenta el contraste no estimable');});
      }
    }
    if(!up){ // ordinal: excepción declarada
      const r=await run({c:['ES'],mode:'reg',sel:{design:false,model:'ord',y:'stflife',xs:['edad','sexo','ingresos'],focal:'edad',form:'lin',mod:'sexo'}});
      assert(!r.err,'ordinal: '+r.err);assert(/hipótesis distinta del bloque «principal \+ interacción» del panel/.test(r.code),'ordinal: el R declara que car::Anova tipo II contrasta otra hipótesis');
    }
  }
  assert(S.holmAdjust([.04,NaN])[0]===.08,'Holm del panel con un p ausente');
  console.log('Interacciones: '+checked+' comprobaciones entre el panel y el R exportado (I1, I2, I3, I4 e I7) coinciden.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
