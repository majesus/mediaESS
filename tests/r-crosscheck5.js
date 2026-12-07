// Comparación JavaScript–R (5): márgenes predictivos con diseño muestral (regresión de la consola).
// Para cada configuración, ejecuta el código R EXPORTADO por la consola (svyglm + márgenes con svyrecvar) y compara
// márgenes, EE (svypredmeans y linealización conjunta), IC, diferencias con la referencia, p y p de Holm.
// Cuando el focal es categórico, sin moderador ni perfil, compara además con survey::svypredmeans, implementación
// independiente de la de la consola y de la función exportada.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' vs R '+b);
const rel=(a,b,tol,msg)=>assert(Math.abs(a-b)<=tol*Math.abs(b)+1e-15,msg+': JS '+a+' vs R '+b);
const rd=(dir,f)=>{const t=fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/);const h=t[0].split(',').map(s=>s.replace(/"/g,''));return t.slice(1).map(l=>Object.fromEntries(l.split(',').map((v,i)=>[h[i],v.replace(/"/g,'')])));};
function runR(script,dir){fs.writeFileSync(path.join(dir,'run.R'),script);const r=cp.spawnSync('Rscript',[path.join(dir,'run.R')],{cwd:ROOT,env:{...process.env,OUT:dir,LC_ALL:'C.UTF-8'},encoding:'utf8'});assert.equal(r.status,0,'Rscript falló: '+(r.stderr||'').slice(-600));}
const out=`
o <- Sys.getenv("OUT")
write.csv(data.frame(m=margen$margen, se=margen$EE, seFull=margen$EE_conjunta, lo=margen$inf, hi=margen$sup), file.path(o, "margen.csv"), row.names=FALSE)
write.csv(data.frame(est=contrastes$dif, se=contrastes$EE, seFull=contrastes$EE_conjunta, lo=contrastes$inf, hi=contrastes$sup, p=contrastes$p, holm=contrastes$p_holm), file.path(o, "contrastes.csv"), row.names=FALSE)
write.csv(data.frame(gl=mg$gl), file.path(o, "gl.csv"), row.names=FALSE)
if (exists("pm")) write.csv(data.frame(g=names(coef(pm)), m=as.numeric(coef(pm)), se=as.numeric(SE(pm))), file.path(o, "svypredmeans.csv"), row.names=FALSE)
`;
const CASES=[
  {name:'lineal, focal categórico (España)',c:['ES'],sel:{focal:'estudios'},tol:1e-8,pm:true},
  {name:'logística, focal categórico con efectos fijos de país (España y Portugal)',c:['ES','PT'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'estudios',fe:true},tol:1e-6,pm:true},
  {name:'logística, focal numérico con spline cúbico, interacción con sexo y perfil fijado (España y Portugal, efectos fijos)',c:['ES','PT'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'edad',form:'rcs',knots:'4',mod:'sexo',fe:true,prof:{estudios:'Superiores',cntry:'PT'}},tol:1e-6},
  {name:'lineal, focal polinómico, moderador numérico y todas las covariables fijadas (predicción condicional, Francia)',c:['FR'],sel:{focal:'edad',form:'poly2',mod:'ppltrst',xs:['sexo','edad','estudios','ppltrst'],prof:{sexo:'Mujer',estudios:'Medios'}},tol:1e-8},
  // Auditoría del PR 52: contrastes múltiples (familia de Holm de 4), perfiles extremos (extrapolación) y Poisson
  {name:'lineal, focal categórico × moderador categórico: 4 contrastes con Holm (España)',c:['ES'],sel:{focal:'estudios',mod:'sexo'},tol:1e-8,minCon:4},
  {name:'logística, perfil extremo fuera del rango observado (edad = 110, ingresos altos; España)',c:['ES'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'estudios',prof:{edad:'110',ingresos:'Altos'}},tol:1e-6,warn:/fuera del rango observado/},
  {name:'Poisson (cuasi-Poisson) de un archivo importado, focal categórico (España y Portugal)',upload:true,sel:{y:'conteo',model:'pois',xs:['sexo','edad','estudios'],focal:'estudios'},tol:1e-6,pm:true},
  {name:'Poisson de un archivo importado, focal numérico (P10–P90) con interacción por sexo',upload:true,sel:{y:'conteo',model:'pois',xs:['sexo','edad','estudios'],focal:'edad',mod:'sexo'},tol:1e-6},
  {name:'Poisson de un archivo importado, perfil extremo con todas las covariables fijadas (edad = 100, estudios superiores)',upload:true,sel:{y:'conteo',model:'pois',xs:['sexo','edad','estudios'],focal:'sexo',prof:{edad:'100',estudios:'Superiores'}},tol:1e-6,warn:/fuera del rango observado/},
];
// archivo importado de recuentos (días con deporte) con las columnas de diseño: el único modo de obtener una Poisson con diseño
const UP=(()=>{const L=fs.readFileSync(path.join(ROOT,'data','ess11_europa.csv'),'utf8').trim().split(/\r?\n/),H=L[0].split(','),ix=k=>H.indexOf(k),K=['cntry','anweight','psu','stratum','conteo','sexo','edad','estudios'],src={conteo:'dosprt'};
  return [K.join(',')].concat(L.slice(1).map(l=>l.split(',')).filter(v=>v[ix('cntry')]==='ES'||v[ix('cntry')]==='PT').map(v=>K.map(k=>v[ix(src[k]||k)]).join(','))).join('\n');})();
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    let checked=0;
    for(const C of CASES){
      let upPath=null;
      if(C.upload&&!(await page.evaluate(()=>window.__ess.st.full.name==='conteo.csv'))){
        await page.locator('#file').setInputFiles({name:'conteo.csv',mimeType:'text/csv',buffer:Buffer.from(UP)});
        await page.waitForFunction(()=>window.__ess.st.full.name==='conteo.csv');
        for(const k of ['conteo','edad'])await page.selectOption('#variable-type-list [data-measure="'+k+'"]','quantitative');
        await page.waitForFunction(()=>['conteo','edad'].every(k=>window.__ess.st.full.byK[k].type==='num'));
      }
      if(C.upload){upPath=path.join(os.tmpdir(),'mediaess-conteo.csv');fs.writeFileSync(upPath,UP);}
      const js=await page.evaluate(C=>{const A=window.__ess,st=A.st;if(C.c)A.setCountries(C.c);st.mode='reg';A.setDefaults();Object.assign(st.sel,{design:true},C.sel);A.renderAll();const o=window.__mediaESS.result;
        return {code:o.code,raw:o.raw,err:o.error||null,kind:o.chartKind,fine:o.head&&o.head.fine,post:o.post};},C);
      assert(!js.err,C.name+': '+js.err);
      const M=js.raw&&js.raw.margins;assert(M&&M.rows.length>=2,C.name+': sin márgenes');
      assert.equal(js.kind,'margins',C.name+': tipo de gráfico');
      assert(/Márgenes predictivos con diseño muestral/.test(js.post),C.name+': tabla de márgenes en la columna derecha');
      assert(!/efecto causal\b(?!\.)/.test(js.fine)&&!/\bcausa\b|\bprovoca\b|\bdebido a\b/.test(js.fine),C.name+': redacción sin lenguaje causal');
      const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r5-'));
      // La logística es iterativa: R (glm.control por defecto, epsilon = 1e-8) se detiene antes que la consola; en la prueba
      // se ajusta con epsilon = 1e-12 para comparar los márgenes a 1e-6 en vez de a la precisión de la convergencia de R.
      let code=js.code.replace(/family = quasibinomial\(\)\)/g,'family = quasibinomial(), control = glm.control(epsilon = 1e-12, maxit = 100))').replace(/family = quasipoisson\(\)\)/g,'family = quasipoisson(), control = glm.control(epsilon = 1e-12, maxit = 100))');
      if(upPath){assert(/read\.csv\("(data\/)?conteo\.csv"/.test(code),C.name+': el R exportado debe leer el archivo importado');code=code.replace(/read\.csv\("(data\/)?conteo\.csv"/,'read.csv('+JSON.stringify(upPath));}
      if(C.minCon)assert(M.con.length>=C.minCon,C.name+': '+M.con.length+' contrastes');
      if(C.warn)assert(C.warn.test(js.post),C.name+': aviso de extrapolación en la tabla de márgenes');
      if(C.minCon){const h=M.con.map(c=>c.pHolm),p0=M.con.map(c=>c.p);assert(h.every((v,i)=>v>=p0[i]-1e-15),C.name+': Holm ≥ p');}
      runR(code+out,dir);
      const mR=rd(dir,'margen.csv'),cR=rd(dir,'contrastes.csv'),gl=+rd(dir,'gl.csv')[0].gl,T=C.tol;
      assert.equal(gl,M.df,C.name+': gl del diseño');checked++;
      assert.equal(mR.length,M.rows.length,C.name+': número de márgenes');
      M.rows.forEach((r,i)=>{const q=mR[i];close(r.m,+q.m,T,C.name+' margen '+i);rel(r.se,+q.se,T*10,C.name+' EE '+i);rel(r.seFull,+q.seFull,T*10,C.name+' EE conjunta '+i);close(r.lo,+q.lo,T*10,C.name+' IC inf '+i);close(r.hi,+q.hi,T*10,C.name+' IC sup '+i);checked+=5;});
      assert.equal(cR.length,M.con.length,C.name+': número de contrastes');
      M.con.forEach((r,i)=>{const q=cR[i];close(r.est,+q.est,T,C.name+' Δ '+i);rel(r.se,+q.se,T*10,C.name+' EE Δ '+i);rel(r.seFull,+q.seFull,T*10,C.name+' EE conjunta Δ '+i);close(r.lo,+q.lo,T*10,C.name+' IC Δ inf '+i);close(r.hi,+q.hi,T*10,C.name+' IC Δ sup '+i);close(r.p,+q.p,T*100,C.name+' p '+i);close(r.pHolm,+q.holm,T*100,C.name+' p Holm '+i);checked+=7;});
      if(C.pm){assert(fs.existsSync(path.join(dir,'svypredmeans.csv')),C.name+': el R exportado debe incluir svypredmeans');
        const pm=rd(dir,'svypredmeans.csv');assert.equal(pm.length,M.rows.length);
        // svypredmeans ordena los grupos por aparición; se emparejan por etiqueta
        const labs=js.code.match(/esc <- list\(\n([\s\S]*?)\n\)/)[1].split(',\n').map(l=>l.trim().match(/^"(.*?)" =/)[1]);
        labs.forEach((lab,i)=>{const q=pm.find(x=>x.g===lab);assert(q,C.name+': svypredmeans sin '+lab);close(M.rows[i].m,+q.m,T,C.name+' svypredmeans margen '+lab);rel(M.rows[i].se,+q.se,T*10,C.name+' svypredmeans EE '+lab);checked+=2;});}
      const rd0=Math.max(...M.rows.concat(M.con).map(r=>Math.abs(r.seFull/r.se-1)));
      console.log('· '+C.name+': diferencia relativa máxima entre el EE de svypredmeans y el de la linealización conjunta = '+(rd0*100).toFixed(2)+' %');
      console.log('· '+C.name+': coinciden '+(M.rows.length*5+M.con.length*7+1+(C.pm?M.rows.length*2:0))+' valores');
    }
    assert.deepEqual(errors,[]);
    console.log('Comparación JavaScript–R (márgenes predictivos con diseño): '+checked+' valores coinciden.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
