// Clusterización por personas: bajo «Perfil sociodemográfico…» un botón abre el modal con el perfil de cada grupo,
// los gráficos y los contrastes (Holm). Las variables de agrupación solo se describen. Uso: node tests/perfil-clusters-browser.js [carpeta-capturas]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'},SHOTS=process.argv[2];
async function open(b,opt){
  const page=await b.newPage({...opt,acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full);
  await page.locator('#mtabs button:visible',{hasText:'Clusterización'}).first().click().catch(async()=>{await page.evaluate(()=>{const A=window.__ess;A.st.mode='clu';A.setDefaults();A.renderAll();});});
  await page.waitForFunction(()=>window.__ess.st.mode==='clu'&&document.querySelector('#post [data-x=perfil]'));
  return {page,errors};
}
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const {page,errors}=await open(b,{viewport:{width:1280,height:900}});
    // el botón está bajo el epígrafe del perfil sociodemográfico y no añade controles al panel de configuración
    const card=page.locator('#post .ctlcard',{hasText:'Perfil sociodemográfico (variables observables, no usadas para formar los grupos)'});
    assert.equal(await card.locator('[data-x=perfil]').count(),1);
    assert.equal(await page.locator('#controls [data-x=perfil]').count(),0);
    await card.locator('[data-x=perfil]').click();
    await page.waitForSelector('#bmodal.open');
    const body=page.locator('#bm-body'), txt=await body.textContent();
    assert.equal(await page.locator('#bm-t').textContent(),'Perfil de los grupos');
    assert.match(txt,/¿Son útiles estos grupos\?/);assert.match(txt,/Lo que lo define/);assert.match(txt,/Quiénes son/);
    assert.match(txt,/F de Rao–Scott/);assert.match(txt,/F de Wald \(gl de diseño\)/);assert.match(txt,/p de Holm/);
    assert.match(txt,/contrastarlas sería circular/);assert.match(txt,/Sin contraste/);
    const k=await page.evaluate(()=>window.__ess.st.ds&&document.querySelectorAll('#bm-body .pc-card').length);
    assert(k>=2,'una tarjeta por grupo');
    assert.equal(await page.locator('#bm-body .pc-grid .pc-fig').count(),k,'un perfil de agrupación por grupo');
    assert(await page.locator('#bm-body .pc-grid2 .pc-fig').count()>=6,'gráficos de las variables externas');
    // contrastes: una fila por variable externa más las de agrupación (sin p)
    const vars=await page.evaluate(()=>window.__ess.st.sel.vars.length);
    assert.equal(await page.locator('#bm-body .pc-con').count(),6);assert.match(await page.locator('#bm-body p.pc-circ').textContent(),/contrastarlas sería circular/);
    // ficha JSON: agregados externos con la familia de Holm, sin filas individuales
    const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#pc-json')]);
    const ficha=JSON.parse(fs.readFileSync(await dl.path(),'utf8')), ext=ficha.cluster.external;
    assert.match(dl.suggestedFilename(),/^mediaESS_perfil_grupos_.*\.json$/);
    assert(ext&&!ext.error,'la ficha JSON debe llevar el perfil externo');
    assert.equal(ext.design,true);assert.equal(ext.tests.length,ext.holmFamily);assert.equal(ext.descriptiveOnly.length,vars);
    assert(ext.tests.every(t=>t.error||(t.pHolm>=t.p&&/Rao–Scott|Wald/.test(t.method))));
    if(SHOTS){await page.screenshot({path:path.join(SHOTS,'perfil-escritorio.png'),fullPage:false});await page.locator('#bm-body .pc-grid2').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(SHOTS,'perfil-graficos.png')});await page.locator('#bm-body .pc-cons').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(SHOTS,'perfil-contrastes.png')});}
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.getElementById('bmodal').classList.contains('open'));
    // la receta R incluye los contrastes externos con Holm planificado
    const code=await page.locator('#rcode').textContent();
    assert.match(code,new RegExp('p\\.adjust\\(res\\$p, "holm", n = '+ext.holmFamily+'\\)'));assert.match(code,/datos\[rownames\(X\), "grupo"\] <- km\$cluster/);
    assert.deepEqual(errors,[]);
    // móvil: el modal cabe en el ancho y apila tarjetas y gráficos
    const m=await open(b,{viewport:{width:360,height:740},deviceScaleFactor:1,isMobile:true,hasTouch:true});
    await m.page.locator('#post [data-x=perfil]').scrollIntoViewIfNeeded();await m.page.locator('#post [data-x=perfil]').click();await m.page.waitForSelector('#bmodal.open');
    const over=await m.page.evaluate(()=>{const box=document.querySelector('#bmodal .eb-box');return box.scrollWidth-box.clientWidth;});
    assert(over<=1,'el modal no debe desbordar en horizontal ('+over+' px)');
    const cols=await m.page.evaluate(()=>getComputedStyle(document.querySelector('#bm-body .pc-cards')).gridTemplateColumns.split(' ').length);
    assert.equal(cols,1);
    // contrastes legibles en móvil: tarjetas a todo el ancho, sin columnas de texto vertical
    const narrow=await m.page.evaluate(()=>Math.min(...[...document.querySelectorAll('#bm-body .pc-con')].map(e=>e.getBoundingClientRect().width)));
    assert(narrow>=280,'tarjeta de contraste demasiado estrecha ('+narrow+' px)');
    if(SHOTS){await m.page.screenshot({path:path.join(SHOTS,'perfil-movil.png')});await m.page.locator('#bm-body .pc-grid2').scrollIntoViewIfNeeded();await m.page.screenshot({path:path.join(SHOTS,'perfil-movil-graficos.png')});}
    assert.deepEqual(m.errors,[]);
    console.log('perfil-clusters-browser: modal de perfil, gráficos y contrastes correcto en escritorio y móvil');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
