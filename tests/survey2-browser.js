// Browser integration smoke test: actual bundled ESS CSV, no external traffic.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
(async()=>{
  const b=await chromium.launch();
  try{
    const page=await b.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();
      let p=path.join(ROOT,decodeURIComponent(u.pathname));
      if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});
      return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});
    });
    await page.goto('http://localhost/index.html');
    await page.waitForSelector('#sv2-run',{timeout:30000});
    await page.selectOption('#sv2-method','corr');
    await page.selectOption('#sv2-x','edad');
    await page.selectOption('#sv2-y','ppltrst');
    await page.click('#sv2-run');
    const resultText=await page.locator('#sv2-result').textContent();
    assert(resultText.includes('Correlación Pearson ponderada'), 'Resultado de correlación: '+resultText+'; estado: '+JSON.stringify(await page.evaluate(()=>({method:document.querySelector('#sv2-method')?.value,x:document.querySelector('#sv2-x')?.value,y:document.querySelector('#sv2-y')?.value,countries:window.__ess.st.ctys})))+'; errores: '+errors.join('; '));
    assert(await page.locator('#sv2-export').isEnabled());
    await page.selectOption('#sv2-method','cross');
    await page.selectOption('#sv2-x','sexo');
    await page.selectOption('#sv2-y','fuma');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Rao–Scott F'), await page.locator('#sv2-result').textContent());
    await page.selectOption('#sv2-method','countries');
    await page.selectOption('#sv2-y','ppltrst');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Dos estimandos'), await page.locator('#sv2-result').textContent());
    await page.selectOption('#sv2-method','ordinal');
    await page.selectOption('#sv2-x','edad');
    await page.selectOption('#sv2-y','polintr');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Modelo de odds proporcionales'), await page.locator('#sv2-result').textContent());
    const data=['cntry,essround,anweight,stratum,psu,actitud'];
    for(let r=10;r<=11;r++)for(let p=1;p<=8;p++)for(let i=0;i<4;i++)data.push(['ES',r,1,1,p,2+(r-10)+p/10+i/5].join(','));
    await page.locator('#file').setInputFiles({name:'rondas.csv',mimeType:'text/csv',buffer:Buffer.from(data.join('\n'))});
    await page.waitForFunction(()=>document.querySelector('#sv2-method')?.value==='trend');
    assert((await page.locator('#msg').innerText()).includes('varias rondas'));
    await page.selectOption('#sv2-y','actitud');
    await page.check('#sv2-comparable');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Evolución en muestras independientes'), await page.locator('#sv2-result').textContent());
    assert.deepEqual(errors,[]);
    console.log('Interfaz real: correlación, Rao-Scott y ámbito nacional comprobados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
