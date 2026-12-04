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
    assert((await page.locator('#sv2-result').innerText()).includes('Correlación Pearson ponderada'));
    assert(await page.locator('#sv2-export').isEnabled());
    await page.selectOption('#sv2-method','cross');
    await page.selectOption('#sv2-x','sexo');
    await page.selectOption('#sv2-y','fuma');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').innerText()).includes('Rao–Scott F'));
    await page.selectOption('#sv2-method','countries');
    await page.selectOption('#sv2-y','ppltrst');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').innerText()).includes('Dos estimandos'));
    assert.deepEqual(errors,[]);
    console.log('Interfaz real: correlación, Rao-Scott y ámbito nacional comprobados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
