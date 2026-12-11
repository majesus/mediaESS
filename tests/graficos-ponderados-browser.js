// Coherencia entre gráfico y cifras publicadas con el diseño muestral del ESS (auditoría previa al lanzamiento, 9-dic-2026):
// χ² de independencia, bondad de ajuste y proporción frente a p₀ dibujan las mismas estimaciones ponderadas (anweight) que el
// titular y las tablas; la guía de interpretación remite a las pestañas reales y define los términos para la redacción.
// Uso: node tests/graficos-ponderados-browser.js (requiere playwright y Chromium).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const num=t=>Number(String(t).replace(/\s|%/g,'').replace('−','-').replace(',','.'));
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:1400,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    const run=sel=>page.evaluate(sel=>{const A=window.__ess,st=A.st;A.setCountries(sel.cs);st.mode='manual';st.tab=sel.tab;A.setDefaults();Object.assign(st.sel,sel.s);A.renderAll();
      const o=window.__mediaESS.result,svg=document.querySelector('#chart svg, #chart')?.innerHTML||'';return {err:o.error||null,post:o.post||'',three:(o.three||[]).map(t=>t.join(' ')).join(' '),read:String(o.read||''),test:o.test,kind:o.chartKind,svg:o.svg||svg,dsg:o.dsg?{cells:o.dsg.cells,props:o.dsg.props,levels:o.dsg.levels,est:o.dsg.est,ci:o.dsg.ci}:null};},sel);
    // 1. χ² sexo × fuma en Alemania: la muestra sin ponderar da 25 % de fumadores varones; la estimación ponderada, 29 %.
    let r=await run({cs:['DE'],tab:'chi',s:{x:'sexo',y:'fuma',gof:false}});
    assert(!r.err,r.err);assert.match(r.test,/Rao–Scott/);assert.equal(r.kind,'stack');
    const cell=(x,y)=>r.dsg.cells.find(q=>q.x===x&&q.y===y);
    const want=Math.round(cell('Hombre','Sí').rowProp*100);
    const labels=[...r.svg.matchAll(/>(\d+) %</g)].map(m=>Number(m[1]));
    assert(labels.includes(want),'el gráfico debe mostrar el '+want+' % ponderado de fumadores varones; etiquetas: '+labels.join(', '));
    assert.match(r.svg,/% ponderados \(anweight\) de cada fila/);
    assert(!/Residuos tipificados/.test(r.post),'con diseño no se listan residuos sin ponderar');assert.match(r.three,/umbrales de Cohen para una tabla 2 × 2/);assert(!/planificador/i.test(r.read));assert(!/▲|▼/.test(r.svg),'sin marcas de residuos de la muestra sin ponderar');
    // 2. Bondad de ajuste con diseño: proporciones ponderadas.
    r=await run({cs:['DE'],tab:'chi',s:{x:'estudios',gof:true}});
    assert(!r.err,r.err);assert.match(r.svg,/% ponderados \(anweight\)/);
    r.dsg.props.forEach(p=>{const v=Math.round(p*100);if(v>=6)assert(r.svg.includes('>'+v+' %<'),'proporción ponderada '+v+' % ausente');});
    // 3. Proporción frente a p₀: el gráfico es la proporción ponderada con su IC logit, no la binomial sin ponderar.
    r=await run({cs:['ES','DE','PL'],tab:'bin',s:{v:'netdia',lv:'Sí',p0:.5,alt:'two.sided'}});
    assert(!r.err,r.err);assert.equal(r.kind,'propRef');assert.match(r.test,/t de Wald con diseño/);
    const shown=r.svg.match(/>(\d+,\d) %<\/text>/g)||[],pct=(r.dsg.est*100).toFixed(1).replace('.',',');
    assert(shown.some(t=>t.includes(pct)),'el gráfico debe rotular '+pct+' %: '+shown.join(' '));assert(!/Distribución B\(n/.test(r.svg));
    // 4. Guía de interpretación: pestañas reales, Holm como criterio y glosario.
    await page.click('#showMethod');const g=await page.evaluate(()=>document.getElementById('bmodal').innerText);
    assert.match(g,/contrastes 01 a 07/);assert.match(g,/No estimable/);assert.match(g,/ess11e04_2/);assert.match(g,/p de Holm es inferior a 0,05/);assert.match(g,/Glosario para la redacción/i);assert.match(g,/Puntos porcentuales/);
    const tabs=await page.evaluate(()=>[...document.querySelectorAll('#mtabs button')].map(x=>x.innerText.replace(/\s+/g,' ').trim()));
    assert(tabs.some(t=>/^06 correlación$/i.test(t)),'la pestaña de correlación es la 06: '+tabs.join(' | '));
    const s2=await page.evaluate(()=>document.querySelector('#survey2').innerText);assert.match(s2,/pestañas 02, 05 y 06/);
    assert.deepEqual(errors,[]);console.log('Gráficos ponderados: χ², bondad de ajuste y proporción coinciden con las cifras publicadas; guía y numeración de pestañas coherentes.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
