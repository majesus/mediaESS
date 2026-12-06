// D5 en la interfaz real: motivos de perdidos cargados, desglosados y propagados a la ficha, la imagen y el texto para X.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:1400,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();
      let p=path.join(ROOT,decodeURIComponent(u.pathname));
      if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});
      return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});
    });
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full && document.querySelector('#headline:not([hidden])'));
    assert.equal(await page.evaluate(()=>window.__ess.st.motivos&&window.__ess.st.motivos.ok),true,'motivos cargados');
    // Países · diseño muestral, minutos en Internet, los 30 países
    await page.evaluate(()=>{const A=window.__ess;A.setCountries(A.ctyAll());A.st.mode='cty';A.setDefaults();A.st.sel.y='netustm';A.st.sel.gx='';A.renderAll();});
    await page.waitForFunction(()=>window.__essFigura.current()&&/Internet/.test(window.__essFigura.current().title+window.__essFigura.current().kicker+JSON.stringify(window.__essFigura.current().ficha)));
    const r=await page.evaluate(()=>{const c=window.__essFigura.current();return {ficha:c.ficha,svg:window.__essFigura.svg(),tweet:c.tweet,post:document.body.innerText,reliab:c.o.reliab,missing:c.o.missing};});
    const ficha=Object.fromEntries(r.ficha);
    assert.match(ficha['Valores perdidos'],/10\.730 fuera del universo de la pregunta \(no aplicable\); 535 sin respuesta válida \(443 no sabe, 43 rechazo, 49 sin respuesta\)/);
    assert.match(ficha['Universo de las variables'],/a diario o la mayoría de los días/);
    assert.equal(r.reliab.state,'warn');
    assert.match(ficha['Fiabilidad'],/Interpretar con cautela: «Minutos diarios en Internet \(usuarios\)» solo describe a quienes usan Internet/);
    assert.match(r.svg,/FIABILIDAD: INTERPRETAR CON CAUTELA/);
    assert.match(r.svg,/Universo: «Minutos diarios en Internet/);
    assert.match(r.tweet,/Interpretar con cautela\./);
    assert(r.tweet.length<=280,'tweet '+r.tweet.length);
    assert.match(r.post,/Excluidas: 10\.730 fuera del universo de la pregunta/);
    assert.deepEqual(r.missing.data[0],{variable:'netustm',etiqueta:'Minutos diarios en Internet (usuarios)',vacios:11265,noAplicable:10730,noSabe:443,rechazo:43,sinRespuesta:49,sinCategoria:0,mixto:0});
    // un solo país: los recuentos se recalculan sobre sus filas (España)
    await page.evaluate(()=>{const A=window.__ess;A.setCountries(['ES']);A.st.sel.y='lrscale';A.renderAll();});
    await page.waitForFunction(()=>window.__essFigura.current()&&window.__essFigura.current().o.missing&&window.__essFigura.current().o.missing.data[0]&&window.__essFigura.current().o.missing.data[0].variable==='lrscale');
    const es=await page.evaluate(()=>{const A=window.__ess,c=A.st.ds.byK.lrscale,d={};c.why.forEach(l=>{if(l)d[l]=(d[l]||0)+1;});return {d,m:window.__essFigura.current().o.missing.data[0],n:A.st.ds.n};});
    assert.equal(es.n,1844);
    assert.deepEqual([es.m.noSabe,es.m.rechazo,es.m.sinRespuesta],[es.d.s||0,es.d.r||0,es.d.x||0]);
    assert.deepEqual(errors,[]);
    console.log('Interfaz real: motivos de perdidos, universo y fiabilidad propagados a ficha, imagen y texto para X.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
