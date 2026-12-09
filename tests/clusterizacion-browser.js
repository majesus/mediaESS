// Clusterización: los botones de «Países de cada grupo» llevan al lugar donde se ve su efecto y lo anuncian;
// sin gráfico (un solo país) el hueco de Visualización explica el motivo. Uso: node tests/clusterizacion-browser.js
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full);
    await page.locator('#mtabs button',{hasText:'Clusterización'}).click();
    // por defecto: personas; con un solo país, «Países» no produce gráfico y el hueco lo explica
    assert.equal(await page.evaluate(()=>window.__ess.st.sel.unit),'pers');
    assert(await page.locator('#svg').isVisible());
    await page.click('[data-x=unit][data-v=cty]');
    await page.waitForSelector('#chartEmpty:not([hidden])');
    assert.match(await page.locator('#chartEmpty').textContent(),/al menos 4 países/);
    await page.click('[data-x=unit][data-v=pers]');
    await page.waitForFunction(()=>document.getElementById('chartEmpty').hidden);
    const all=()=>page.evaluate(()=>{const A=window.__ess;A.setCountries(A.ctyAll());A.st.sel.unit='cty';A.renderAll();});
    await all();await page.waitForSelector('#post [data-x=selc]');
    const grp=(await page.locator('#post [data-x=selc]').first().getAttribute('data-g')).split(',').length;
    await page.locator('#post [data-x=selc]').first().click();
    await page.waitForSelector('#toast.on');
    assert.equal(await page.evaluate(()=>window.__ess.st.ctys.length),grp,'«Usar como ámbito» no cambió el ámbito');
    assert((await page.locator('#toast').textContent()).includes('Ámbito: '+grp+' países'));
    await all();await page.waitForSelector('#post [data-x=cmp]');
    await page.locator('#post [data-x=cmp]').first().click();
    await page.waitForFunction(()=>window.__ess.st.mode==='cty');
    assert((await page.locator('#toast').textContent()).includes('Países · diseño muestral'));
    assert((await page.locator('#mtabs button.on').textContent()).includes('Países · diseño muestral'));
    assert.deepEqual(errors,[]);console.log('Clusterización: unidad por defecto, aviso sin gráfico y botones de grupo comprobados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
