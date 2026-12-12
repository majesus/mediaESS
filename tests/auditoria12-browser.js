// Regresión de la auditoría independiente del 12-dic-2026 en la interfaz real (Chromium): E01–E04 y U01–U03.
// Cada comprobación fallaba en ec08f5f. Uso: node tests/auditoria12-browser.js (requiere playwright y Chromium).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const open=async(b,viewport={width:1400,height:1000},extra={})=>{
  const page=await b.newPage({viewport,...extra});page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
  page.importCSV=async(text,declared={})=>{await page.setInputFiles('#file',{name:'c.csv',mimeType:'text/csv',buffer:Buffer.from(text)});await page.waitForFunction(()=>window.__ess.st.meta.id==='up');
    for(const [k,v] of Object.entries(declared)){await page.selectOption('select[data-measure="'+k+'"]',v);await page.waitForTimeout(150);}};
  page.run=sel=>page.evaluate(sel=>{const A=window.__ess,st=A.st;if(sel.cs)A.setCountries(sel.cs);st.mode=sel.mode||'manual';if(sel.tab)st.tab=sel.tab;A.setDefaults();Object.assign(st.sel,sel.s||{});A.renderAll();const o=window.__mediaESS.result;
    return {err:o.error||null,o:JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='function'||k==='dsg'?undefined:(typeof v==='number'&&!isFinite(v)?String(v):v))),head:document.querySelector('#headline')?.innerText||'',post:(document.querySelector('#pairs')?.innerText||'')+' '+(document.querySelector('#post')?.innerText||'')};},sel);
  return page;};
// Brecha nacional en 07 (svyGap sobre el diseño del país) para varios países a la vez.
const gap07=(page,cs,y)=>page.evaluate(([cs,y])=>{const A=window.__ess,st=A.st;A.setCountries(cs);st.mode='cty';A.setDefaults();st.sel=Object.assign({},st.sel,{y,lv:'',gx:'sexo',ga:'Mujer',gb:'Hombre'});A.renderAll();
  const c=window.__ctyb,list=cs.length>1&&c?c.list:null;if(list)return Object.fromEntries(list.map(q=>[q.c,{m:q.e.m,se:q.e.se,df:q.e.df,lo:q.e.ci[0],hi:q.e.ci[1],p:q.e.p,sdf:q.e.sensitivity.df}]));
  const r=window.__mediaESS.result.countryRows[0];return {[cs[0]]:{m:r.m,se:r.se,df:r.df,lo:r.lo,hi:r.hi,sdf:r.sensitivity.df}};},[cs,y]);
// Brecha por país en 10 a través de la interfaz (selectores + Calcular) y de la ficha JSON descargada.
async function gap10(page,cs,y){
  await page.evaluate(cs=>window.__ess.setCountries(cs),cs);
  if(await page.locator('#survey2').isHidden())await page.click('#mtabs button[data-i="10"]');
  await page.waitForSelector('#sv2-method');await page.selectOption('#sv2-method','gap');await page.selectOption('#sv2-x','sexo');await page.selectOption('#sv2-y',y);
  await page.selectOption('#sv2-a','Mujer');await page.selectOption('#sv2-b','Hombre');await page.click('#sv2-run');await page.waitForSelector('#sv2-result .sv2-headline');
  const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#sv2-export')]);const json=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
  const table=await page.$$eval('#sv2-result details.sv2-dup table tbody tr',rs=>rs.map(r=>[...r.cells].map(c=>c.textContent)));
  return {json,table,text:await page.locator('#sv2-result').innerText()};
}
const close=(a,b,tol=1e-9)=>Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b));
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  let checks=0;const ok=(c,m)=>{assert(c,m);checks++;};
  try{
    let page=await open(b),r;
    // ---------- E01: la fila nacional de 10 coincide con 07 y no depende de qué otros países se seleccionen.
    const all=await page.evaluate(()=>window.__ess.ctyAll());
    for(const [c,y,sets] of [['SI','health',[['SI'],['SI','AT','HR'],all]],['ES','stflife',[['ES'],['ES','PT'],all]],['PT','stflife',[['PT'],['ES','PT'],all]]]){
      let ref=null;
      for(const cs of sets){
        const a=(await gap07(page,cs,y))[c],g=await gap10(page,cs,y),e=g.json.result.rows.find(v=>v.label===c);
        ok(close(a.m,e.m)&&close(a.se,e.se,1e-7)&&a.df===e.df&&close(a.lo,e.lo,1e-7)&&close(a.hi,e.hi,1e-7),'E01 '+c+' ('+cs.length+' países): 07 y 10 coinciden '+JSON.stringify([a,e]));
        ok(e.sensitivity.df===a.sdf,'E01 sensibilidad nacional '+c+': '+e.sensitivity.df+' vs '+a.sdf);
        ok(e.dfPolicy==='gl-nacionales'&&g.json.result.equal.dfPolicy==='gl-conjunto','E01 política de gl declarada en la ficha');
        if(cs.length>1)ok(g.json.result.equal.df===g.json.result.df&&g.json.result.df>e.df,'E01 la brecha agregada usa los gl del conjunto');
        const row=g.table.find(t=>t[0].includes(c==='SI'?'Eslovenia':c==='ES'?'España':'Portugal'));
        ok(row&&row[3]===String(e.df).replace(/\B(?=(\d{3})+(?!\d))/g,'.'),'E01 la tabla muestra los gl nacionales: '+JSON.stringify(row));
        ok(/gl del diseño de su país/.test(g.text),'E01 nota sobre la referencia de gl');
        ok(/dfc <- sapply.*degf\(subset\(des, cntry == cn\)\)/.test(g.json.referenceR),'E01 la receta R usa degf del país');
        if(ref)ok(close(ref.m,e.m)&&ref.df===e.df&&close(ref.lo,e.lo,1e-7)&&close(ref.hi,e.hi,1e-7),'E01 '+c+' estable al añadir países');
        ref=e;
        if(c==='SI'){
          ok(e.df===289&&close(e.lo,-0.200104,1e-5)&&close(e.hi,0.000341,1e-3),'E01 Eslovenia: 289 gl, IC [−0,200104, +0,000341]');
          // E03: «−0,200 a 0,0003 (incluye cero)»; nunca «−0,000».
          ok(row[4]==='-0,200 a 0,0003 (incluye cero)','E03 IC de Eslovenia: '+row[4]);
          ok(!/-0,000\b/.test(g.text),'E03 sin «−0,000» en el módulo 10');
        }
      }
    }
    // E03 sobre el formateador común: −0,000073, 0 y +0,000341.
    const fmt=await page.evaluate(()=>{const R=window.Resultado;return [R.intervalo(-0.199689,-0.000073,3,0),R.intervalo(-0.2,0,3,0),R.intervalo(-0.200104,0.000341,3,0),R.intervalo(0.8,0.97,3,1),R.numero(-0,3),R.numero(-0.000073,3)];});
    ok(fmt[0]==='-0,200 a -0,0001 (excluye cero)'&&fmt[1]==='-0,200 a 0,000 (incluye cero)'&&fmt[2]==='-0,200 a 0,0003 (incluye cero)'&&fmt[3]==='0,800 a 0,970 (excluye uno)'&&fmt[4]==='0,000'&&fmt[5]==='-0,0001','E03 formateador '+JSON.stringify(fmt));

    // ---------- E02: ANOVA sin variación dentro de los grupos.
    await page.close();page=await open(b);
    await page.importCSV('x,y\nA,0\nA,0\nB,1\nB,1\nC,2\nC,2\n',{y:'quantitative'});
    r=await page.run({tab:'anova',s:{y:'y',x:'x',z:''}});ok(!r.err,r.err);
    ok(r.o.pairsCount.previstos===3&&r.o.pairsCount.estimables===0&&r.o.pairsCount.significativos===null,'E02 3 previstos, 0 estimables, sin recuento de significación '+JSON.stringify(r.o.pairsCount));
    ok(/3 diferencias observadas\. Ninguna comparación estimable porque los valores son idénticos dentro de cada grupo/.test(r.post),'E02 botón de pares: '+r.post.slice(0,200));
    ok(!/0 de 3/.test(r.post+r.head),'E02 sin «0 de 3»');
    const ev=r.o.three.find(t=>t[0]==='Evidencia');ok(ev&&/no estimable/i.test(ev[1])&&!/algún sitio/.test(ev[1]),'E02 evidencia: '+(ev&&ev[1]));
    ok(!/algún sitio/.test(r.o.read+r.head),'E02 sin «algún sitio»');
    const ci=await page.evaluate(()=>window.__bonf.st.map(g=>g.ci.map(String)));ok(ci.every(c=>c[0]==='NaN'&&c[1]==='NaN'),'E02 sin IC degenerados '+JSON.stringify(ci));
    ok(r.o.stats[1][1]==='1,000','E02 η² descriptivo = 1');
    ok(r.o.stats[2][1]==='no estimables','E02 estadístico de pares');
    await page.click('#bbtn');const modal=await page.locator('#bm-body').innerText();await page.keyboard.press('Escape');
    ok(/Ninguna comparación estimable/.test(modal)&&/no estimable/.test(modal)&&!/pHolm|p\s*Holm\s*—/.test(modal),'E02 modal de pares: '+modal.slice(0,160));
    // Cambiar la segunda observación de C a 3 recupera la inferencia.
    await page.close();page=await open(b);
    await page.importCSV('x,y\nA,0\nA,0\nB,1\nB,1\nC,2\nC,3\n',{y:'quantitative'});
    r=await page.run({tab:'anova',s:{y:'y',x:'x',z:''}});ok(!r.err,r.err);
    ok(r.o.pairsCount.estimables===3&&Number.isInteger(r.o.pairsCount.significativos)&&/de 3 pares difieren/.test(r.post)&&r.o.p!=='NaN','E02 inferencia recuperada '+r.post.slice(0,120));
    // Tres grupos con la misma media y variación positiva: ANOVA válido sin evidencia, con otra explicación.
    await page.close();page=await open(b);
    await page.importCSV('x,y\nA,1\nA,3\nB,1\nB,3\nC,1\nC,3\n',{y:'quantitative'});
    r=await page.run({tab:'anova',s:{y:'y',x:'x',z:''}});ok(!r.err,r.err);
    const ev2=r.o.three.find(t=>t[0]==='Evidencia')[1];ok(/No se detectan diferencias entre las medias; no demuestra que sean iguales/.test(ev2)&&!/algún sitio/.test(ev2),'E02 ANOVA válido sin evidencia: '+ev2);
    ok(/0 de 3 pares difieren/.test(r.post),'E02 válido: 0 de 3 estimables es un recuento legítimo');

    // ---------- E04: correlación con pendiente exactamente nula.
    await page.close();page=await open(b);
    await page.importCSV('x,y\n1,1\n2,0\n3,0\n4,1\n',{x:'quantitative',y:'quantitative'});
    r=await page.run({tab:'cor',s:{x:'x',y:'y',z:''}});ok(!r.err,r.err);
    const all4=r.o.read+r.o.three.map(t=>t[1]).join(' ')+r.head;
    ok(/La recta estimada es horizontal\. Estos datos no muestran una tendencia lineal/.test(all4),'E04 pendiente nula: '+r.o.read);
    ok(!/menos|es menor|es mayor/.test(r.o.read+r.o.three.find(t=>t[0]==='Tamaño')[1]),'E04 sin dirección atribuida');
    // Ambas direcciones con pendiente pequeña distinta de cero conservan el signo y la primera cifra significativa.
    for(const [csv,word] of [['x,y\n1,0\n2,0\n3,0\n4,0\n100,0.0001\n','más'],['x,y\n1,0.0001\n2,0\n3,0\n4,0\n100,0\n','menos']]){
      await page.close();page=await open(b);await page.importCSV(csv,{x:'quantitative',y:'quantitative'});
      r=await page.run({tab:'cor',s:{x:'x',y:'y',z:''}});ok(!r.err,r.err);
      ok(new RegExp('puntúan, en promedio, 0,0000\\d+ puntos '+word).test(r.o.read)&&!/0,00 puntos/.test(r.o.read),'E04 pendiente pequeña ('+word+'): '+r.o.read.slice(0,160));
    }
    // Control positivo: X constante en los pares completos sigue siendo no estimable.
    await page.close();page=await open(b);await page.importCSV('x,y\n1,1\n1,0\n1,0\n1,1\n2,\n',{x:'quantitative',y:'quantitative'});
    r=await page.run({tab:'cor',s:{x:'x',y:'y',z:''}});ok(r.err||r.o.noInference,'E04 control positivo: no estimable');
    await page.close();

    // ---------- U01 y U02: tres anchuras de móvil.
    for(const vp of [{width:320,height:800},{width:360,height:800},{width:390,height:844}]){
      page=await open(b,vp,{hasTouch:true});
      // U02: menú plegado (módulo activo + «Elegir técnica») y la pregunta en la primera pantalla, antes del ámbito.
      const home=await page.evaluate(()=>{const g=s=>document.querySelector(s).getBoundingClientRect();return {nav:g('#mtabs').bottom,ask:g('#ask-first').top,askB:g('#asCase').getBoundingClientRect?document.querySelector('#ask-first label').getBoundingClientRect().bottom:0,tool:g('.toolbar').top,visible:[...document.querySelectorAll('#mtabs button')].filter(x=>x.offsetParent).map(x=>x.textContent)};});
      ok(home.visible.length===2&&/Asistente/.test(home.visible[0])&&/Elegir técnica/.test(home.visible[1]),'U02 menú compacto '+vp.width+': '+home.visible);
      ok(home.askB<vp.height&&home.ask<home.tool,'U02 «¿Qué quieres averiguar?» visible y antes del ámbito '+JSON.stringify(home));
      ok(await page.locator('#ask-first label').innerText().then(t=>/¿Qué quieres averiguar\?/i.test(t)),'U02 rótulo');
      // U01: cada módulo, desde arriba, con una sola pulsación (toque), deja su destino en la primera pantalla.
      for(const i of [1,2,3,4,6,7,8,9,10,11,0]){
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.tap('#mtabs-toggle');await page.waitForTimeout(50);
        const btn=page.locator('#mtabs button[data-i="'+i+'"]');if(await btn.isDisabled())continue;
        await btn.tap();await page.waitForTimeout(150);
        const pos=await page.evaluate(i=>{const t=i===11?document.querySelector('#schwartz h2'):i===10?document.querySelector('.toolbar'):document.querySelector('#ask-first').hidden?document.querySelector('.toolbar'):document.querySelector('#ask-first');const r=t.getBoundingClientRect();
          return {top:r.top,ae:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),inNav:!!document.activeElement.closest('#mtabs'),open:document.querySelector('#mtabs').classList.contains('open'),sv2:i===10?document.querySelector('#survey2 h2').getBoundingClientRect().top:null,scope:i===10?!document.querySelector('.toolbar').hidden:null};},i);
        ok(pos.top>=-1&&pos.top<vp.height*.5,'U01 '+vp.width+' módulo '+i+': destino a la vista '+JSON.stringify(pos));
        ok(!pos.inNav&&!pos.open,'U01 foco fuera del menú y menú plegado '+JSON.stringify(pos));
        if(i===10)ok(pos.scope&&pos.sv2<vp.height+400,'U01 10 conserva la elección de ámbito visible');
      }
      // Recalcular dentro del mismo módulo no provoca saltos.
      await page.evaluate(()=>window.scrollTo(0,600));const y0=await page.evaluate(()=>scrollY);
      await page.evaluate(()=>{window.__ess.renderAll();});const y1=await page.evaluate(()=>scrollY);ok(y0===y1,'U01 sin salto al recalcular');
      ok(!page.errors.length,'sin excepciones '+page.errors.join(' | '));await page.close();
    }
    // U01 con teclado en escritorio: el foco pasa al encabezado del destino y el siguiente Tab entra en sus controles.
    page=await open(b);
    await page.focus('#mtabs button[data-i="10"]');await page.keyboard.press('Enter');await page.waitForTimeout(150);
    ok(await page.evaluate(()=>document.activeElement===document.querySelector('#survey2 h2')),'U01 teclado: foco en «Inferencia avanzada»');
    await page.keyboard.press('Tab');ok(await page.evaluate(()=>!!document.activeElement.closest('#survey2')),'U01 siguiente Tab dentro del módulo');
    await page.close();

    // ---------- U03: historial solo para cambios deliberados de módulo, sin datos en la URL.
    page=await open(b);const url0=page.url();
    const len0=await page.evaluate(()=>history.length);
    await page.click('#mtabs button[data-i="7"]');await page.waitForTimeout(100);
    await page.evaluate(()=>{const A=window.__ess;A.setCountries(['ES','PT','FR']);A.st.sel.y='stflife';A.renderAll();});   // cambio de ámbito y de variable: sin entradas nuevas
    const selCty=await page.evaluate(()=>JSON.stringify(window.__ess.st.sel));
    await page.click('#mtabs button[data-i="10"]');await page.waitForTimeout(100);
    ok(await page.evaluate(()=>history.length)===len0+2,'U03 dos entradas para dos cambios de módulo');
    ok(page.url()===url0,'U03 la URL no cambia');
    await page.goBack();await page.waitForTimeout(200);
    ok(await page.evaluate(()=>window.__ess.st.mode==='cty'&&document.querySelector('#survey2').hidden),'U03 Atrás vuelve a Países');
    ok(await page.evaluate(()=>JSON.stringify(window.__ess.st.sel))===selCty,'U03 Atrás recupera la selección de Países');
    await page.goBack();await page.waitForTimeout(200);
    ok(await page.evaluate(()=>window.__ess.st.mode==='auto'),'U03 Atrás vuelve al Asistente');
    await page.goForward();await page.waitForTimeout(200);ok(await page.evaluate(()=>window.__ess.st.mode==='cty'),'U03 Adelante vuelve a Países');
    // Un cambio de ámbito que invalida la selección antigua: no se restaura una selección de otro ámbito.
    await page.click('#mtabs button[data-i="0"]');await page.waitForTimeout(100);
    await page.evaluate(()=>{window.__ess.setCountries(['DE']);window.__ess.renderAll();});
    await page.goBack();await page.waitForTimeout(200);
    ok(await page.evaluate(()=>window.__ess.st.mode==='cty'&&!window.__mediaESS.result.error),'U03 Atrás tras cambiar el ámbito abre Países con una selección válida');
    ok(await page.evaluate(()=>!/c\.csv|stflife|ES|PT/.test(location.href)&&Object.keys(history.state).join()==='mediaESSModule'),'U03 estado sin datos ni selecciones');
    ok(!page.errors.length,'sin excepciones '+page.errors.join(' | '));
    await page.close();
    console.log('Auditoría independiente 12-dic: '+checks+' comprobaciones superadas');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
