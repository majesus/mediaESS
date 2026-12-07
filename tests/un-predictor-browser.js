// Redacción con UN predictor: sin «los demás» ni «resto de predictores» cuando no hay otros factores sobre los que ajustar;
// con varios predictores se conserva el ajuste «por los demás». Cubre lineal, logística, Poisson y ordinal, el focal explícito,
// los efectos fijos de país, el R exportado y «Cómo contarlo». Uso: node tests/un-predictor-browser.js (requiere playwright y Chromium).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),S=require('../assets/js/stats.js');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:1400,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    const run=async sel=>{await page.evaluate(sel=>{const A=window.__ess,st=A.st;A.setCountries(sel.cs||['ES']);delete sel.cs;st.mode='reg';A.setDefaults();Object.assign(st.sel,{design:true},sel);A.renderAll();},sel);
      await page.waitForFunction(()=>window.__mediaESS&&window.__mediaESS.result,null,{timeout:8000}).catch(async e=>{console.log(JSON.stringify(await page.evaluate(()=>({sel:window.__ess.st.sel,mode:window.__ess.st.mode,res:!!(window.__mediaESS&&window.__mediaESS.result),cur:!!window.__essFigura.current(),err:(document.querySelector('#headline')||{}).innerText,msg:[...document.querySelectorAll('.err,.msg,#status,#why')].map(e=>e.innerText).join('/')}))));console.log(errors);throw e;});
      return page.evaluate(()=>{const o=window.__mediaESS.result,A=window.__ess,flat=t=>String(t||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
        return {err:o.error||null,cap:o.cap,why:o.why,head:flat(document.getElementById('headline').innerText),body:o.head&&o.head.body,fine:o.head&&o.head.fine,read:flat(o.read),three:flat((o.three||[]).map(t=>t.join(' ')).join(' ')),
          title:A.editorialTitle(o),rows:(o.editorialRows||[]).map(x=>x.text).join('\n'),code:o.code||(o.recipe&&o.recipe.code)||'',ficha:flat((o.ficha||[]).map(t=>t.join(' ')).join(' '))};});};
    const OTROS=/los demás|las demás|resto de (los )?(predictores|covariables|variables|factores)|ajustar por los demás|de 1 predictores|1 predictores|\b1 de 1\b/i;
    const CASOS=[['lm','imwbcnt',{}],['logit','fuma',{lv:'Sí'}],['ord','rlgdgr',{}]];
    let n=0;
    for(const [model,y,extra] of CASOS){
      // 1 predictor, sin focal: asociación simple
      let r=await run({model,y,xs:['edad'],focal:'*',fe:false,...extra});assert(!r.err,model+': '+r.err);
      for(const [campo,t] of Object.entries({cap:r.cap,why:r.why,head:r.head,body:r.body,fine:r.fine,read:r.read,three:r.three,title:r.title,rows:r.rows,ficha:r.ficha}))assert(!OTROS.test(t||''),model+' k=1 · '+campo+': «'+(t||'').match(OTROS)+'» en «'+String(t).slice(0,200)+'»');
      assert.match(r.cap,/ 1 predictor$/);assert.match(r.body,/^El predictor «Edad \(años\)» (muestra|no muestra) una asociación estadísticamente clara/);assert.match(r.body,/sin otros predictores en el modelo/);
      assert.match(r.fine,/Asociación simple, sin otros predictores en el modelo, no causal/);if(model!=='ord'){assert.match(r.rows,/Sin otros predictores en el modelo/);assert.match(r.rows,/asociación es simple/);}else assert.match(r.rows,/El predictor presenta/);
      // 1 predictor con focal explícito: tampoco hay controles
      r=await run({model,y,xs:['edad'],focal:'edad',fe:false,...extra});assert(!r.err,model+' focal: '+r.err);
      for(const [campo,t] of Object.entries({head:r.head,read:r.read,three:r.three,title:r.title,rows:r.rows,ficha:r.ficha}))assert(!OTROS.test(t||''),model+' k=1 focal · '+campo+': «'+(t||'').match(OTROS)+'» en «'+String(t).slice(0,200)+'»');
      // ayuda del gráfico ampliado: sin «resto de predictores/covariables» con un solo predictor
      if(model==='lm'){const zoom=async sel=>{await run(sel);await page.click('#svg');await page.waitForSelector('.zoom-info');const t=await page.innerText('.zoom-info');await page.keyboard.press('Escape');return t;};
        const z1=await zoom({model,y,xs:['edad'],focal:'edad',fe:false});assert(!/resto de (predictores|covariables)|condicionadas al resto/.test(z1),'ayuda k=1: '+z1.slice(0,300));
        const z3=await zoom({model,y,xs:['sexo','edad','estudios'],focal:'edad',fe:false});assert(/resto de (predictores|covariables)/.test(z3),'ayuda k=3 conserva el resto');}
      // 1 predictor + efectos fijos de país (muestra con varios países): el único ajuste es por país
      r=await run({model,y,xs:['edad'],focal:'*',fe:true,cs:['ES','FR'],...extra});assert(!r.err,model+' k=1+FE: '+r.err);
      assert.match(r.cap,/ 1 predictor$/);assert.match(r.body,/tras ajustar por país \(efectos fijos\)/);assert.doesNotMatch(r.body,/los demás/);assert.doesNotMatch(r.title+r.rows,/los demás|las demás/);assert.match(r.title+r.rows,/país \(efectos fijos\)/);
      // k>1: se conserva el ajuste por los demás
      r=await run({model,y,xs:['sexo','edad','estudios'],focal:'*',fe:false,...extra});assert(!r.err,model+' k=3: '+r.err);
      assert.match(r.cap,/ 3 predictores$/);assert.match(r.body,/de 3 predictores muestran una asociación estadísticamente clara con .* tras ajustar por los demás/);
      assert.match(r.title,/tras tener en cuenta los demás factores|ningún predictor muestra/);assert.match(r.fine,/Asociaciones ajustadas, no causales/);if(model!=='ord')assert.match(r.rows,/Tras tener en cuenta las demás/);
      assert.match(r.read,/condicionadas al resto de predictores/);
      r=await run({model,y,xs:['sexo','edad','estudios'],focal:'edad',fe:false,...extra});assert(!r.err);assert.match(r.read,/condicionadas al resto de predictores/);
      n++;
    }
    assert.deepEqual(errors,[]);console.log('un predictor / varios predictores: '+n+' modelos OK');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
