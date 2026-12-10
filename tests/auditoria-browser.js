// Regresión de la auditoría externa del 10-dic-2026 en la interfaz real (Chromium): A01, A02, A03, A05–A08, A10, A11.
// Cada comprobación fallaba antes de la corrección. Uso: node tests/auditoria-browser.js (requiere playwright y Chromium).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const open=async b=>{
  const page=await b.newPage({viewport:{width:1400,height:1000}});page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
  page.importCSV=async(text,declared={})=>{await page.setInputFiles('#file',{name:'c.csv',mimeType:'text/csv',buffer:Buffer.from(text)});await page.waitForFunction(()=>window.__ess.st.meta.id==='up');
    for(const [k,v] of Object.entries(declared)){await page.selectOption('select[data-measure="'+k+'"]',v);await page.waitForTimeout(150);}};
  page.run=sel=>page.evaluate(sel=>{const A=window.__ess,st=A.st;if(sel.cs)A.setCountries(sel.cs);st.mode=sel.mode||'manual';if(sel.tab)st.tab=sel.tab;A.setDefaults();Object.assign(st.sel,sel.s||{});A.renderAll();const o=window.__mediaESS.result;
    return {err:o.error||null,o:JSON.parse(JSON.stringify(o,(k,v)=>typeof v==='function'||k==='dsg'?undefined:(typeof v==='number'&&!isFinite(v)?String(v):v))),head:document.querySelector('#headline')?.innerText||''};},sel);
  return page;};
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    let page=await open(b),r;
    // A06: t de Student con dos grupos constantes: diferencia descrita, contraste no estimable, fiabilidad «no», sin «efecto grande».
    const g2='g,y\n'+Array(30).fill('A,1').concat(Array(30).fill('B,2')).join('\n')+'\n';
    await page.importCSV(g2,{y:'quantitative'});
    for(const welch of [false,true]){
      r=await page.run({tab:'t',s:{y:'y',x:'g',l1:'A',l2:'B',welch}});assert(!r.err,r.err);
      assert(r.o.noInference&&r.o.p==='NaN','A06 p no estimable');assert.match(r.o.verdict,/no estimable/i);assert.equal(r.o.reliab.state,'no');
      assert(!/efecto grande|p < 0,001/.test(r.o.read+r.o.three.map(t=>t[1]).join(' ')+r.head),'A06 sin significación ni efecto grande');
      assert.equal(r.o.stats[2][1],'-1,00');
    }
    // A10 + A11: ANOVA con un grupo de un caso: el R exportado usa el mismo dominio y el IC de la figura es t con varianza común.
    await page.close();page=await open(b);
    await page.importCSV('grupo,y\nA,0\nA,1\nA,2\nB,0\nB,1\nB,2\nC,20\n',{y:'quantitative'});
    r=await page.run({tab:'anova',s:{y:'y',x:'grupo'}});assert(!r.err,r.err);
    assert.equal(r.o.n,6);assert.match(r.o.code,/factor\(datos\$grupo, levels = c\("A", "B"\)\)/,'A10 el R exportado excluye el grupo de un caso');
    assert.match(r.o.read,/Se excluyen del contraste los grupos con una sola observación: «C»/);
    const ci=await page.evaluate(()=>window.__bonf.st[0].ci);assert(Math.abs(ci[0]+0.6030)<5e-4&&Math.abs(ci[1]-2.6030)<5e-4,'A11 IC t con MSE común: '+ci);
    // A08: terciles con el primer corte igual al mínimo conservan los tres grupos (5, 3 y 4 casos).
    await page.close();page=await open(b);
    const vals=[0,0,0,0,0,1,2,3,4,5,6,7];
    await page.importCSV('y\n'+vals.join('\n')+'\n',{y:'quantitative'});
    const fx=await page.evaluate(()=>{const A=window.__ess,f=A.factorOf(A.st.ds.byK.y),n=f.levels.map(()=>0);f.codes.forEach(c=>{if(c!==null)n[c]++;});return {levels:f.levels,n};});
    assert.deepEqual(fx.n,[5,3,4],'A08 tamaños de los tres terciles: '+fx.levels.join(' | '));
    // A07: receta R con delimitador «;», coma decimal, nombre con espacio y código «01».
    await page.close();page=await open(b);
    await page.importCSV('grupo;nivel salarial\n'+['01','02'].flatMap(g=>Array.from({length:20},(_,i)=>g+';'+(10+i/2+(g==='02'?1:0)).toString().replace('.',','))).join('\n')+'\n',{'nivel salarial':'quantitative'});
    r=await page.run({tab:'t',s:{y:'nivel salarial',x:'grupo',l1:'01',l2:'02',welch:true}});assert(!r.err,r.err);
    for(const re of [/sep = ";"/,/check\.names = FALSE/,/colClasses = "character"/,/as\.numeric\(sub\(",", "\.", datos\$`nivel salarial`/])assert.match(r.o.code,re,'A07 '+re);
    assert(!/stringsAsFactors = FALSE, na\.strings = c\("", "NA"\)\)/.test(r.o.code));
    // A02: la alternativa unilateral conserva dirección, p unilateral y límite unilateral en el titular, la ficha y la figura.
    await page.close();page=await open(b);
    r=await page.run({cs:['ES'],tab:'bin',s:{v:'fuma',lv:'Sí',p0:.204,alt:'greater'}});assert(!r.err,r.err);
    assert(Math.abs(r.o.p-0.0362053)<1e-6);assert.match(r.o.verdict,/mayor que p₀ \(prueba unilateral\)/);assert(!/difiere de p₀/.test(r.o.verdict));
    assert.match(r.o.three[0][1],/p unilateral = 0,036/);assert.match(r.o.three[0][1],/límite inferior unilateral del 95 %.* es 20,5 %: queda por encima de p₀/);
    assert(r.o.stats.some(s=>/Límite inf\. unilateral/.test(s[0])&&s[1]==='20,5 %'));assert.match(r.o.svg,/límite inferior unilateral 95 %/);
    r=await page.run({cs:['ES'],tab:'bin',s:{v:'fuma',lv:'Sí',p0:.204,alt:'two.sided'}});assert(Math.abs(r.o.p-0.0724105)<1e-6);assert.match(r.o.verdict,/No se rechaza H₀: compatible con p₀/);assert(r.o.stats.some(s=>s[0]==='IC 95 % (logit)'));
    // A03: el pie de Países describe el contraste realmente calculado (t con menor gl, Holm por pasos).
    await page.evaluate(()=>{const A=window.__ess;A.setCountries(['ES','DE','FR']);A.st.mode='cty';A.setDefaults();A.st.sel.y='ppltrst';A.st.sel.ref='ES';A.renderAll();});
    const foot=await page.evaluate(()=>window.__mediaESS.result.post);
    assert.match(foot,/t de dos muestras independientes con errores típicos de diseño y el menor gl de diseño/);assert(!/z de dos muestras|p × 2/.test(foot),'A03 sin descripción z ni multiplicación fija');assert.match(foot,/Holm por pasos sobre la familia de 2 comparaciones/);
    // A01: con Y ordinal el Asistente parte de la distribución por categorías; las medias solo por elección expresa, con aviso registrado.
    r=await page.run({cs:['ES'],mode:'auto',s:{}});assert(!r.err,r.err);
    assert.equal(await page.evaluate(()=>window.__ess.st.sel.mode),'cat');assert.match(r.o.test,/Rao–Scott/);assert.match(r.o.why,/Y agrupada en categorías/);
    r=await page.evaluate(()=>{const A=window.__ess;A.st.sel.mode='num';A.st.sel.modeSet=true;A.renderAll();const o=window.__mediaESS.result;return {test:o.test,why:o.why,read:o.read,metric:o.metricApprox};});
    assert(r.metric&&/aproximación métrica elegida/.test(r.why)&&/distancias iguales/.test(r.read));
    // A05: sin soporte común de la covariable no se publican medias ajustadas.
    await page.locator('#mtabs button[data-i="10"]').click();await page.evaluate(()=>window.__ess.setCountries(['ES']));
    for(const [k,v] of Object.entries({method:'adjusted',x:'edad_t',y:'stflife',a:'15-29',b:'75+',z:'edad'}))await page.selectOption('#sv2-'+k,v);
    await page.click('#sv2-run');await page.waitForSelector('#sv2-result .err');assert.match(await page.locator('#sv2-result .err').innerText(),/Sin soporte común de la covariable/);
    assert.deepEqual(page.errors,[]);
    console.log('Auditoría 10-dic: A01, A02, A03, A05, A06, A07, A08, A10 y A11 verificadas en la interfaz.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
