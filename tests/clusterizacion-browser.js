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
    // con «Elegir k por la silueta» el campo k está deshabilitado y se explica; sin ella, se usa k
    assert(await page.locator('#controls input[data-k=k]').isDisabled());
    assert.match(await page.locator('#controls').textContent(),/k lo decide el algoritmo/);
    await page.locator('#controls input[type=checkbox]').first().uncheck();
    await page.waitForFunction(()=>/Grupos: 3/.test(document.querySelector('.headline').textContent));
    await page.locator('#controls input[type=checkbox]').first().check();
    await page.click('[data-x=unit][data-v=cty]');
    await page.waitForSelector('#chartEmpty:not([hidden])');
    assert.match(await page.locator('#chartEmpty').textContent(),/al menos 4 países/);
    await page.click('[data-x=unit][data-v=pers]');
    await page.waitForFunction(()=>document.getElementById('chartEmpty').hidden);
    const all=()=>page.evaluate(()=>{const A=window.__ess;A.setCountries(A.ctyAll());A.st.sel.unit='cty';A.renderAll();});
    // un grupo de menos de 4 países no cambia el ámbito ni borra el resultado: abre un aviso modal
    await all();await page.waitForSelector('#post [data-x=selc]');
    const small=await page.evaluate(()=>[...document.querySelectorAll('#post [data-x=selc]')].findIndex(b=>b.dataset.g.split(',').length<4));
    assert(small>=0,'no hay grupo pequeño en el ejemplo');
    const before=await page.evaluate(()=>window.__ess.st.ctys.length);
    await page.locator('#post [data-x=selc]').nth(small).click();
    await page.waitForSelector('#bmodal.open');
    assert.match(await page.locator('#bm-body').textContent(),/No se ha cambiado nada/);
    assert.equal(await page.evaluate(()=>window.__ess.st.ctys.length),before,'el modal no debe cambiar el ámbito');
    assert(await page.locator('#post [data-x=selc]').first().isVisible(),'el resultado debe seguir en pantalla');
    await page.click('#ts-ok');await page.waitForFunction(()=>!document.getElementById('bmodal').classList.contains('open'));
    await page.locator('#post [data-x=selc]').nth(small).click();await page.waitForSelector('#bmodal.open');
    await page.click('#ts-cmp');await page.waitForFunction(()=>window.__ess.st.mode==='cty');
    await page.locator('#mtabs button',{hasText:'Clusterización'}).click();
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
    // HDBSCAN por personas: el tope de personas es configurable (por defecto 2000) y la opción elegida de cada desplegable se resalta
    await page.locator('#mtabs button',{hasText:'Clusterización'}).click();
    await page.evaluate(()=>{const A=window.__ess;A.setCountries(A.ctyAll());A.st.sel.unit='pers';A.st.sel.algo='hdbscan';A.st.sel.mcsP=60;A.st.sel.vars=['ppltrst','polintr','lrscale','rlgdgr','wrclmch','imbgeco','stflife'];A.renderAll();});
    await page.waitForSelector('#controls input[data-k=capH]');
    assert.equal(await page.locator('#controls input[data-k=capH]').inputValue(),'2000');
    await page.locator('#controls input[data-k=capH]').fill('6000');await page.locator('#controls input[data-k=capH]').dispatchEvent('change');
    await page.waitForFunction(()=>/N = 6000/.test(document.body.innerText),null,{timeout:90000});
    await page.locator('#controls .ctl:has(select[data-k=algo]) details.ssel>summary').click();await page.waitForSelector('#controls details.ssel[open] .ms-list label');
    const bg=await page.evaluate(()=>{const l=document.querySelector('#controls .ctl:has(select[data-k=algo]) details.ssel[open] .ms-list label:has(input:checked)');return l&&getComputedStyle(l).backgroundColor;});
    assert.match(bg||'',/rgba\(200, 16, 46, 0\.12\)/,'la opción elegida debe tener relleno rojo tenue');
    assert.equal((await page.locator('#controls .ctl:has(select[data-k=algo]) details.ssel>summary').textContent()).trim(),'HDBSCAN (densidad, sin fijar k)','la etiqueta del algoritmo no debe fijar un tope');
    await page.click('body',{position:{x:5,y:5}});
    // atajos del desplegable de variables: el que coincide con la selección actual se resalta en rojo tenue
    await page.locator('#clu-vars>summary').click();
    await page.locator('#clu-vars button[data-ms=p1]').click();
    assert.match(await page.evaluate(()=>getComputedStyle(document.querySelector('#clu-vars button[data-ms=p1]')).backgroundColor),/rgba\(200, 16, 46, 0\.14\)/,'el atajo elegido debe tener relleno rojo tenue');
    await page.locator('#clu-vars button[data-ms=none]').click();
    assert.equal(await page.locator('#clu-vars button.on').count(),1);
    assert.equal(await page.evaluate(()=>document.querySelector('#clu-vars button.on').dataset.ms),'none');
    assert.deepEqual(errors,[]);console.log('Clusterización: unidad por defecto, aviso sin gráfico y botones de grupo comprobados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
