// Browser integration smoke test: actual bundled ESS CSV, no external traffic.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:390,height:844}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();
      let p=path.join(ROOT,decodeURIComponent(u.pathname));
      if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});
      return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});
    });
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full && document.querySelector('#asCase')?.value==='0' && document.querySelector('#headline:not([hidden])'));
    assert.equal(await page.evaluate(()=>window.__ess.st.mode),'auto');
    await page.click('#mtabs [data-i="4"]');
    await page.click('#reset');
    // Comprobar ANOVA de la valoración de la inmigración por tramo de edad, con sexo como control e interacción
    assert.deepEqual(await page.evaluate(()=>{const s=window.__ess.st;return [s.mode,s.tab,s.sel.y,s.sel.x,s.sel.z,!!s.sel.zi];}),['manual','anova','imwbcnt','edad_t','sexo',true]);
    // El recorrido unificado debe conservar las salidas efectivas del formulario factorial.
    async function downloadFile(selector) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const [file] = await Promise.all([
            page.waitForEvent('download', { timeout: 12000 }), page.locator(selector).click({ timeout: 5000 })
          ]);
          return fs.readFileSync(await file.path());
        } catch (error) {
          if (error.name !== 'TimeoutError' || attempt === 2) throw new Error(selector + ': ' + error.message);
        }
      }
    }
    async function factorialOutput() {
      const screen = await page.evaluate(() => {
        const o = window.__mediaESS.result;
        return { wald: o.dsg, table: document.querySelector('#post').innerHTML,
          svg: document.querySelector('#svg').outerHTML, code: document.querySelector('#rcode').textContent };
      });
      await page.locator('#figxWrap').evaluate(e => { e.open = true; });
      const json = JSON.parse(await downloadFile('#dlrecipe'));
      delete json.exploration; // El historial incluye la hora de cada visita.
      const svg = await downloadFile('#dlsvg');
      const png = await downloadFile('#dlpng');
      return { screen, json, svg, png };
    }
    for (const interaction of [true, false]) {
      await page.evaluate(inter => {
        const A = window.__ess;
        A.setCountries(['ES']);
        A.st.tab = 'two';
        A.st.sel = { y: 'rlgdgr', a: 'edad_t', b: 'sexo', inter };
        A.renderAll();
      }, interaction);
      const legacy = await factorialOutput();
      assert.match(legacy.screen.table, /Contraste de Wald/);
      assert.equal(!!legacy.screen.wald.inter, interaction);
      assert.deepEqual(Object.keys(legacy.json.commonResult.wald), ['aAlone','bAlone','aGivenB','bGivenA','inter']);
      if (interaction) {
        assert.match(legacy.screen.table, /31,78/);
        assert.match(legacy.screen.table, /0,310/);
      }
      await page.locator('#mtabs button[data-i="4"]').click();
      await page.selectOption('#controls select[data-k="y"]', 'rlgdgr');
      await page.selectOption('#controls select[data-k="x"]', 'edad_t');
      await page.selectOption('#controls select[data-k="z"]', 'sexo');
      await page.locator('#controls input[data-k="zi"]').setChecked(interaction);
      const unified = await factorialOutput();
      assert.deepEqual(unified, legacy);
      assert.deepEqual(await page.locator('#chartsKey .subchart').evaluateAll(nodes => nodes.map(n => n.dataset.kind)),
        interaction ? ['means', 'pairIntervals'] : ['means', 'pairIntervals', 'lines']);
      if (interaction) {
        assert.match(unified.screen.svg, />Total</);
        assert.match(unified.svg.toString(), /Medias sin ponderar/);
        const charts = await page.evaluate(() => {
          const A = window.__ess, st = A.st, current = window.__mediaESS.result;
          const previous = { mode: st.mode, tab: st.tab, sel: st.sel };
          st.mode = 'auto';
          st.sel = { y: 'rlgdgr', x: 'edad_t', z: 'sexo', zi: true, zm: 'cat', mode: 'num' };
          A.renderAll();
          const base = window.__mediaESS.result;
          const reference = [base.svg, ...base.charts2.map(c => c.svg)];
          Object.assign(st, previous);
          A.renderAll();
          return { actual: [...current.charts2.map(c => c.svg), current.svg], reference };
        });
        assert.deepEqual(charts.actual, charts.reference);
        const pairsSvg = await downloadFile('#chartsKey [data-kind="pairIntervals"] button:first-child');
        assert.match(pairsSvg.toString(), /primer factor por separado/i);
      }
    }
    await page.locator('#figxWrap').evaluate(e => { e.open = false; });
    await page.locator('#mtabs button[data-i="0"]').click();
    await page.waitForFunction(()=>window.__ess.st.mode==='auto'&&document.querySelector('#headline:not([hidden])'));
    await page.evaluate(()=>window.__essCards.load(0));
    await page.waitForFunction(()=>document.querySelector('#asCase')?.value==='0');
    assert.equal(await page.locator('#mtabs button.on').getAttribute('data-i'),'0');
    assert.equal(await page.evaluate(()=>window.__ess.st.mode),'auto');
    assert.equal(await page.locator('#mtabs button').count(),11);
    assert.equal(await page.locator('#mtabs button').filter({ hasText: 'Dos factores' }).count(),0);
    assert.equal(await page.locator('#tabs [data-t="two"]').count(),0);
    assert(await page.locator('#survey2').isHidden());
    assert(await page.locator('#schwartz').isHidden());
    assert(await page.locator('#proposals').isVisible());
    // D3: el módulo avanzado muestra el estado de fiabilidad y la familia Holm con el contrato único
    await page.locator('#mtabs button[data-i="10"]').click();
    await page.waitForSelector('#sv2-method');
    assert.deepEqual(await page.evaluate(()=>window.__ess.st.ctys),['ES']);
    await page.selectOption('#sv2-method','claim');
    await page.fill('#sv2-threshold','');
    await page.click('#sv2-run');
    assert.match(await page.locator('#sv2-result').innerText(),/Indique con qué valor/);
    assert(await page.isDisabled('#sv2-export'));
    await page.fill('#sv2-threshold','0');
    await page.click('#sv2-run');
    assert(await page.isEnabled('#sv2-export'));
    // Regresión (selector móvil): cada método debe poder elegirse con el desplegable real, no solo el primero
    for(const v of (await page.$$eval('#sv2-method option',o=>o.map(x=>[x.value,x.textContent]))).slice(1)){
      await page.locator('#sv2-method + details.ssel > summary').click();
      await page.locator('#sv2-method + details.ssel .ms-list label',{hasText:v[1]}).click();
      await page.waitForFunction(m=>document.querySelector('#sv2-method')?.value===m&&document.querySelector('#sv2-method + details.ssel > summary')?.textContent===document.querySelector('#sv2-method').selectedOptions[0].textContent,v[0]);
    }
    // Los ejemplos predefinidos ejecutan el motor real y no exigen configuración manual.
    for(const method of await page.$$eval('#sv2-method option',o=>o.map(x=>x.value))){
      await page.selectOption('#sv2-method',method);
      assert(await page.evaluate(()=>document.querySelector('#sv2-example').getBoundingClientRect().bottom<document.querySelector('#sv2-y').closest('.ctl').getBoundingClientRect().top),'ejemplo antes de personalización');
      await page.click('#sv2-example');
      assert.equal(await page.locator('#sv2-result .err').count(),0,method+': '+await page.locator('#sv2-result').innerText());
      assert(await page.locator('#sv2-export').isEnabled(),method);
      assert.match(await page.locator('#sv2-result').innerText(),/Cómo interpretar este ejemplo/i);
      assert.equal(await page.locator('#sv2-result .sv2-headline').count(),1,method);
      assert(await page.locator('#sv2-result .sv2-details .rsec').count()>=2,method);
      assert(await page.evaluate(()=>{const e=document.querySelector('#survey2');return e.scrollWidth<=e.clientWidth+1;}),method+' desbordamiento móvil');
      if(method==='equivGap')assert.equal(await page.locator('#sv2-eqmargin').inputValue(),'5');
      if(method==='countries')assert.equal(await page.locator('.rank-chart svg').count(),1);
      assert(await page.locator('#sv2-result .sv2-chart svg').count()>=1,method+' visualización');
      const svg=await page.locator('#sv2-result .sv2-chart svg').first().evaluate(e=>e.outerHTML);assert(!/="(?:NaN|Infinity|-Infinity)"/.test(svg),method+' coordenadas finitas');
      let download;for(let attempt=0;attempt<3&&!download;attempt++){try{[download]=await Promise.all([page.waitForEvent('download',{timeout:12000}),page.locator('#sv2-result .sv2-svg').first().click()]);}catch(e){if(e.name!=='TimeoutError'||attempt===2)throw new Error(method+' · descarga SVG: '+e.message);assert.match(await page.locator('#sv2-result .sv2-chart-status').first().textContent(),/SVG descargado/,'el exportador completó la operación');}}const exported=fs.readFileSync(await download.path(),'utf8');assert(exported.includes('MEDIAESS')&&exported.includes('DOI 10.21338/ess11e04_2')&&exported.includes('Universo:'),method+' ficha editorial');
      if(method==='equivGap'){const [png]=await Promise.all([page.waitForEvent('download'),page.locator('#sv2-result .sv2-png').first().click()]);assert(fs.readFileSync(await png.path()).subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));}
    }
    await page.evaluate(()=>window.__ess.setCountries(['ES']));
    assert.deepEqual(await page.$$eval('#sv2-method option',o=>o.map(x=>x.value)),['countries','gap','adjusted','ordinal','holdout','cluster','claim','distribution','equivGap','decomposition']);
    const same=await page.evaluate(()=>{const A=window.__ess,B=A.st.ds.byK,v=k=>B[k].v,M=window.Survey2,d=M.design(v('anweight'),v('stratum'),v('psu'),v('cntry'));const r=M.cross(d,v('sexo'),v('fuma')),c=A.calc.chi({x:'sexo',y:'fuma',yates:true,gof:false});const p=M.correlation(d,v('edad'),v('ppltrst')),q=A.calc.cor({x:'edad',y:'ppltrst'});return c.dsg&&Math.abs(c.p-r.p)<1e-12&&Math.abs(c.dsg.F-r.F)<1e-12&&q.dsg&&Math.abs(q.dsg.r-p.m)<1e-12&&Math.abs(q.p-p.p)<1e-12;});assert(same,'Rao–Scott y Pearson siguen disponibles con diseño en 02 y 07');
    await page.locator('#mtabs button[data-i="4"]').click();
    await page.evaluate(()=>{const A=window.__ess;Object.assign(A.st.sel,{y:'stflife',x:'estudios',z:''});A.renderAll();});
    assert.match(await page.locator('#post').innerText(),/IC 95 % simultáneo \(Bonferroni\)/i);
    assert.equal(await page.locator('#chartsKey .subchart[data-kind="pairIntervals"] svg').count(),1);
    const [pairExport]=await Promise.all([page.waitForEvent('download'),page.locator('#chartsKey .subchart[data-kind="pairIntervals"] button').first().click()]);assert.match(fs.readFileSync(await pairExport.path(),'utf8'),/Bonferroni/);
    await page.locator('#mtabs button[data-i="10"]').click();
    await page.evaluate(()=>window.__ess.setCountries(['ES','PT','IT']));
    await page.selectOption('#sv2-method','countries');
    await page.selectOption('#sv2-y','stflife');
    await page.click('#sv2-run');
    await page.waitForSelector('.rank-chart');
    assert.equal(await page.locator('.rank-chart svg').count(),1);
    assert.match(await page.locator('#sv2-result').innerText(),/Puesto puntual/i);
    assert.match(await page.locator('#sv2-result').innerText(),/Puesto posible conservador/i);
    assert.equal(await page.evaluate(()=>window.__ess.f(null,0)),'—');
    await page.evaluate(()=>window.__ess.setCountries(['ES']));
    await page.locator('#mtabs button[data-i="0"]').click();
    await page.waitForFunction(()=>document.querySelector('#headline:not([hidden])'));
    // selectores de elección única: mismo desplegable que «marque los países», con radio y cierre al elegir
    assert.equal(await page.locator('#asCase + details.ssel').count(),1);
    assert.equal(await page.locator('#ds + details.ssel .ms-list label').count(),0);
    await page.locator('#asCase + details.ssel > summary').click();
    await page.waitForSelector('#asCase + details.ssel input[type=radio]:checked',{state:'attached'});
    assert(await page.locator('#asCase + details.ssel input[type=radio]').count()>1);
    assert.equal(await page.locator('#asCase + details.ssel input[type=radio]:checked').count(),1);
    await page.locator('#asCase + details.ssel input[type=radio]:not(:checked)').first().check({force:true});
    await page.waitForFunction(()=>document.querySelector('#asCase').value!=='0');
    assert.equal(await page.locator('#asCase + details.ssel').getAttribute('open'),null);
    await page.selectOption('#asCase','0');
    await page.waitForFunction(()=>document.querySelector('#asCase + details.ssel .ms-sum').textContent.includes('edad'));
    // A01: el caso «Perfil · edad» parte de la distribución por categorías (sin aproximación métrica); la media solo por elección expresa.
    assert(/Fiabilidad: estimable/.test(await page.locator('#headline').innerText()));
    await page.locator('button[data-mode="num"]').click();
    await page.waitForFunction(()=>window.__ess.st.sel.mode==='num'&&window.__mediaESS.result&&window.__mediaESS.result.metricApprox);
    // estado de fiabilidad de tres niveles en la tarjeta (ítem ordinal tratado como métrico → cautela)
    assert(/Fiabilidad: interpretar con cautela/.test(await page.locator('#headline').innerText()));
    // tercera variable: el titular y los textos editoriales deben mencionar el control y la interacción
    await page.selectOption('select[data-k="z"]',{label:await page.evaluate(()=>[...document.querySelector('select[data-k="z"]').options].find(o=>/sexo/i.test(o.textContent)).textContent)});
    await page.waitForSelector('#headline .ctl-line');
    await page.locator('input[data-k="zi"]').check();
    await page.waitForFunction(()=>/interacción, p/.test(document.querySelector('#headline .ctl-line')?.textContent||''));
    await page.locator('#headline .contarlo-btn').click();
    const modal=await page.locator('#bm-body').innerText();
    assert(/Control por «Sexo»[^.]*interacción «[^»]+» × «Sexo»: p/.test(modal));
    assert(/Al tener en cuenta «Sexo»/.test(modal));
    await page.keyboard.press('Escape');
    // H03: el control por una tercera variable no sustituye el gráfico ni el n del resultado base
    const ctl=await page.evaluate(()=>{const A=window.__ess,st=A.st,sv={mode:st.mode,tab:st.tab,sel:Object.assign({},st.sel)};A.st.mode='manual';A.st.tab='anova';Object.assign(st.sel,{y:'stflife',x:'estudios',z:'',zi:false});A.renderAll();const base=window.__mediaESS.result.n;st.sel.z='edad';st.sel.zm='num';A.renderAll();const r=window.__mediaESS.result;const out={base,n:r.n,ch:(r.charts2||[]).filter(c=>/^Control por/.test(c.title)).length};st.mode=sv.mode;st.tab=sv.tab;st.sel=sv.sel;A.renderAll();return out;});
    assert.equal(ctl.n,ctl.base);assert.equal(ctl.ch,1);
    // H17: CSV con filas descuadradas o cabeceras repetidas se rechaza con mensaje claro
    const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());d.dismiss();});
    await page.setInputFiles('#file',{name:'malo.csv',mimeType:'text/csv',buffer:Buffer.from('a,b,c\n1,2,3\n4,5\n')});
    await page.waitForFunction(()=>true);await page.waitForTimeout(200);
    await page.setInputFiles('#file',{name:'dup.csv',mimeType:'text/csv',buffer:Buffer.from('a,a\n1,2\n')});
    await page.waitForTimeout(200);
    await page.setInputFiles('#file',{name:'comillas.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n1,"2\n')});
    await page.waitForTimeout(200);
    assert(/comillas sin cerrar/.test(dialogs[2]||''),JSON.stringify(dialogs));
    assert(dialogs.length===3&&/fila 3 tiene 2 campos/.test(dialogs[0])&&/repetida/.test(dialogs[1]),JSON.stringify(dialogs));
    await page.selectOption('select[data-k="z"]','');
    await page.waitForFunction(()=>!document.querySelector('#headline .ctl-line'));
    assert.equal(await page.locator('#figxWrap').getAttribute('open'),null);
    await page.locator('#headline .contarlo-btn').click();
    const titular=await page.locator('.editorial-copy section').nth(0).locator('p').textContent();
    assert.equal(titular,'En España, las personas de 15 a 29 años se identifican más con la búsqueda de diversión y placer que las de 75 años o más');
    await page.keyboard.press('Escape');
    await page.locator('#mtabs button[data-i="4"]').click();
    const an=await page.evaluate(()=>window.__mediaESS.result);
    assert(an.dsg&&!an.exploratory&&!an.noP&&an.editorialInference.design&&Number.isFinite(an.editorialInference.p));
    assert.equal(await page.locator('.descriptives').evaluate(el=>getComputedStyle(el).borderTopWidth),'1px');
    await page.locator('#headline .contarlo-btn').click();
    const divulgativo=await page.locator('.editorial-copy section').nth(1).textContent();
    assert(divulgativo.includes(an.editorialInference.p<.05?'Se observan diferencias estadísticamente significativas':'no detecta diferencias estadísticamente significativas'));
    assert(divulgativo.includes('diseño muestral del ESS')&&!divulgativo.includes('sin ajuste por diseño')&&divulgativo.includes('variabilidad observada'));
    await page.keyboard.press('Escape');
    const subset=await page.evaluate(()=>{const A=window.__ess;A.setCountries(['ES','PT','IT']);const col=A.st.ds.byK.cntry,fac=A.factorOf(col),r=A.calc.anova({y:'stflife',x:'cntry'});let means={};col.v.forEach((v,i)=>{const y=A.st.ds.byK.stflife.v[i];if(y!==null){const w=A.st.ds.byK.anweight.v[i],t=means[v]||(means[v]=[0,0]);t[0]+=w*y;t[1]+=w;}});return {n:col.v.length,levels:fac.levels,codes:fac.codes.length,aligned:fac.codes.every((x,i)=>fac.levels[x]===col.v[i]),groups:r.editorialClassic.groups,means};});
    assert.equal(subset.n,6082);assert.equal(subset.codes,subset.n);assert.deepEqual(subset.levels.sort(),['ES','IT','PT']);assert(subset.aligned);for(const g of subset.groups)assert(Math.abs(g.mean-subset.means[g.label][0]/subset.means[g.label][1])<1e-10);
    const regSubset=await page.evaluate(()=>{const A=window.__ess,s={y:'stflife',xs:['edad'],model:'lm',std:true,fe:true,design:true,view:'forest',focal:'edad',form:'lin',mod:'',refs:{}};return A.calc.reg(s);});
    assert(!regSubset.error);assert(regSubset.post.includes('país: IT')&&regSubset.post.includes('país: PT'));assert(!regSubset.post.includes('país: BE'));assert(!regSubset.code.includes('scale(edad)'));assert(regSubset.code.includes('I((edad - ('));
    // Referencias WLS independientes, numpy.linalg.lstsq sobre las mismas filas.
    assert.match(regSubset.post,/país: IT<\/td><td class="r">-0,767/);assert.match(regSubset.post,/país: PT<\/td><td class="r">-0,935/);
    await page.evaluate(()=>window.__ess.setCountries(['ES']));
    // Contrastes 01–05 con el diseño del ESS; cifras idénticas a R survey (tests/disenio-reference.R) y código R coherente.
    // p de la correlación y de la proporción en la escala de su IC (z de Fisher y logit), como en tests/disenio-reference.R.
    const dis=await page.evaluate(()=>{const A=window.__ess,o={};o.chi=A.calc.chi({x:'sexo',y:'fuma',yates:true,gof:false});o.cor=A.calc.cor({x:'edad',y:'ppltrst'});o.t=A.calc.t({y:'stflife',x:'sexo',l1:'Mujer',l2:'Hombre',welch:true});o.an=A.calc.anova({y:'stflife',x:'estudios'});o.bin=A.calc.bin({v:'fuma',lv:'Sí',p0:.25,alt:'two.sided'});o.two=A.calc.two({y:'stflife',a:'estudios',b:'sexo',inter:false});o.gof=A.calc.chi({x:'sexo',gof:true});
      return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{dsg:!!v.dsg,p:v.p,fail:v.dsgFail||null,code:v.code||'',test:v.test}]));});
    for(const k of ['chi','cor','t','an','bin','two'])assert(dis[k].dsg&&!dis[k].fail,k+' '+dis[k].fail);
    assert(Math.abs(dis.chi.p-5.495880251424092e-7)<1e-12&&Math.abs(dis.cor.p-0.6321404081022184)<1e-9&&Math.abs(dis.t.p-0.4642449519205112)<1e-9&&Math.abs(dis.bin.p-0.00689418472781007)<1e-9);
    assert(/svychisq\(~sexo \+ fuma, des, statistic = "F"\)/.test(dis.chi.code)&&/regTermTest\(fit, ~estudios, df = degf\(des\)\)/.test(dis.an.code)&&/svyciprop/.test(dis.bin.code)&&/survey.lonely.psu = "fail"/.test(dis.t.code));
    // La bondad de ajuste y el control por una tercera variable (t, ANOVA, correlación) también usan el diseño.
    const gz=await page.evaluate(()=>{const A=window.__ess,st=A.st;const g=A.calc.chi({x:'estudios',gof:true});A.st.mode='manual';A.st.tab='anova';Object.assign(st.sel,{y:'stflife',x:'estudios',z:'sexo',zi:false});A.renderAll();return {g:{dsg:!!g.dsg,p:g.p,code:g.code},post:document.getElementById('post').innerText,code:document.getElementById('rcode').textContent};});
    assert(gz.g.dsg&&gz.g.p<1e-10&&/pf\(W\/\(k - 1\)/.test(gz.g.code));
    assert.match(gz.post,/Contraste de Wald/i);
    assert.match(gz.post,/estudios\s*\|\s*sexo/);
    assert.match(gz.code,/regTermTest\(fit, ~estudios\)/);
    await page.locator('#mtabs button[data-i="7"]').click();
    assert.equal(await page.locator('#mtabs button.on').getAttribute('data-i'),'7');
    await page.locator('#ctysel summary').click();
    await page.locator('#ctysel [data-ms="p0"]').click();
    assert(await page.locator('#proposals').isHidden());
    const countries=['Finlandia','Islandia','Noruega','Suecia'];
    for (const country of countries) {
      assert((await page.locator('#headline').textContent()).includes(country));
      assert((await page.locator('#chart-scope').textContent()).includes(country));
      assert((await page.evaluate(()=>window.__essFigura.svg())).includes(country));
    }
    assert((await page.locator('#headline .big').textContent()).includes('Conjunto seleccionado'));
    await page.locator('#figxWrap summary').click();
    assert(await page.locator('#fxfic').isVisible());
    await page.locator('#cbtn').click();
    assert(await page.locator('#bmodal').isVisible());
    assert(await page.locator('.eb-box').evaluate(e=>e.getBoundingClientRect().width<=innerWidth));
    await page.keyboard.press('Escape');
    await page.evaluate(()=>window.__ess.setCountries(['ES']));
    assert((await page.locator('#headline .universe').textContent()).includes('España'));
    assert((await page.locator('#headline .big').textContent()).includes('Media ponderada'));
    assert((await page.locator('#svg').textContent()).includes('Distribución de respuestas'));
    assert((await page.locator('#svg').textContent()).includes('IC 95 % de diseño'));
    assert.equal(await page.locator('.descriptives').getAttribute('open'),null);
    await page.locator('#headline .contarlo-btn').click();
    assert.equal(await page.locator('#bm-t').textContent(),'Cómo contarlo');
    assert.equal(await page.locator('.editorial-copy-btn').count(),4);
    assert((await page.locator('#bm-body').textContent()).includes('no un contraste de hipótesis'));
    assert((await page.locator('#bm-body').textContent()).includes('España'));
    assert.equal(await page.locator('.editorial-source').count(),2);
    await page.context().grantPermissions(['clipboard-read','clipboard-write']);
    await page.locator('.editorial-copy-btn[data-copy="1"]').click();
    await page.waitForFunction(()=>document.querySelector('.editorial-copy-btn[data-copy="1"]').textContent==='Copiado');
    const copied=await page.evaluate(()=>navigator.clipboard.readText());assert(copied.includes('España')&&copied.includes('\nFuente: '));assert(!copied.includes('..'));
    await page.keyboard.press('Escape');
    assert(await page.locator('#headline .contarlo-btn').evaluate(b=>b===document.activeElement));
    await page.locator('.descriptives summary').click();
    assert((await page.locator('.descriptives').innerText()).includes('Mediana'));
    await page.locator('#mtabs button[data-i="9"]').click();
    await page.waitForSelector('#headline');
    assert((await page.locator('#headline .universe').textContent()).includes('España'));
    // regresión múltiple sin predictor focal (por defecto): la tarjeta recorre cada predictor y el gráfico es el diagrama de coeficientes
    await page.waitForSelector('#headline .hl-items li');
    assert.equal(await page.locator('#headline .hl-items li').count(),await page.evaluate(()=>window.__ess.st.sel.xs.length));
    assert.equal(await page.locator('select[data-k="focal"]').inputValue(),'*');
    assert((await page.locator('#svg').innerHTML()).includes('sin efecto = 0'));
    // gráfico ampliado: el clic abre el modal con el tipo de gráfico y su lectura
    await page.locator('#svg').click({position:{x:40,y:40}});
    await page.waitForSelector('#bmodal.open .zoom-fig svg');
    assert.match(await page.locator('#bmodal .zoom-type').innerText(),/Diagrama de bosque/);
    assert.match(await page.locator('#bmodal .zoom-info').innerText(),/Qué muestra[\s\S]*Cómo leerlo[\s\S]*Cautelas/i);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('#bmodal.open'));
    // con predictor focal y diseño muestral, la tarjeta resume los márgenes predictivos (percentil 10 frente a 90) sin leer la ausencia de evidencia como igualdad
    await page.selectOption('select[data-k="focal"]','edad');
    await page.waitForFunction(()=>!document.querySelector('#headline .hl-items'));
    {const hl=await page.locator('#headline').textContent();assert(hl.includes('percentil 10')&&hl.includes('no se distingue de cero')&&hl.includes('no demuestra que sea nula'),hl);}
    assert.equal(await page.evaluate(()=>window.__mediaESS.result.chartKind),'margins');
    assert((await page.locator('body').textContent()).includes('Márgenes predictivos con diseño muestral'));
    assert(!((await page.locator('#headline').textContent()).includes('disminuye')));
    // gráficos clave apilados bajo el principal y gráficos de apoyo en el modal
    assert.equal(await page.locator('#chartsKey .subchart').count(),1);
    assert.match(await page.locator('#chartsKey figcaption').innerText(),/Coeficientes del modelo/i);
    await page.locator('#chartsMoreBtn').click();
    await page.waitForSelector('#bmodal.open .subchart');
    assert.equal(await page.locator('#bmodal .subchart').count(),3);
    assert.match(await page.locator('#bmodal').innerText(),/residuos frente a valores ajustados/i);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('#bmodal.open'));
    await page.selectOption('select[data-k="focal"]','*');
    await page.waitForFunction(()=>document.querySelectorAll('#chartsKey .subchart').length===0);
    assert(await page.locator('#chartsMoreBtn').isVisible());
    // el pie de descarga ocupa poco en móvil
    assert((await page.locator('.fx-act').boundingBox()).height<130);
    await page.selectOption('select[data-k="focal"]','edad');
    await page.waitForFunction(()=>!document.querySelector('#headline .hl-items')&&document.querySelectorAll('#chartsKey .subchart').length===1);
    assert.equal(await page.locator('.descriptives .descriptive-variable').count(),5);
    assert((await page.locator('#fxfic').textContent()).includes('anweight'));assert(!(await page.locator('#fxfic').textContent()).includes('Sin ponderar'));
    const age=page.locator('.descriptive-variable').filter({hasText:'Edad (años)'}), education=page.locator('.descriptive-variable').filter({hasText:'Nivel de estudios'}), sex=page.locator('.descriptive-variable').filter({hasText:'Sexo'});
    assert((await age.textContent()).includes('MAD')&&(await age.textContent()).includes('RIC'));
    assert((await education.textContent()).includes('Mediana (categoría)'));
    assert(!((await education.textContent()).includes('Desviación típica'))&&!((await education.textContent()).includes('MAD')));
    assert(!((await sex.textContent()).includes('Mediana'))&&!((await sex.textContent()).includes('Media')));
    await page.locator('#headline .contarlo-btn').click();
    const editorial=await page.locator('#bm-body').textContent();
    // con diseño, «Cómo contarlo» lee los márgenes predictivos de la tarjeta (diferencia P90 − P10 en la escala de la respuesta)
    assert(editorial.includes('no se detecta una diferencia estadísticamente significativa en los márgenes predictivos'),editorial);
    assert(editorial.includes('no demuestra que la diferencia sea nula'));assert(!/razón de|exp\(/.test(editorial));
    assert(editorial.includes('Edad (años)')&&editorial.includes('10.21338/ess11e04_2'));
    await page.keyboard.press('Escape');
    await page.locator('#mtabs button[data-i="7"]').click();
    await page.setViewportSize({width:1440,height:900});
    assert(await page.locator('#headline').isVisible());
    await page.locator('#ctysel summary').click();
    await page.locator('#ctysel [data-ms="all"]').click();
    await page.locator('#mtabs button[data-i="10"]').click();
    assert(await page.locator('main.layout').isHidden());
    await page.waitForSelector('#sv2-run',{timeout:30000});
    await page.selectOption('#sv2-method','countries');
    await page.selectOption('#sv2-y','stflife');
    await page.click('#sv2-run');
    const resultText=await page.locator('#sv2-result').textContent();
    assert(resultText.includes('Dos estimandos'), 'Resultado de países: '+resultText);
    assert(await page.locator('#sv2-export').isEnabled());
    await page.locator('#sv2-result .contarlo-btn').click();
    assert.match(await page.locator('#bm-body').textContent(),/país|media/i);
    await page.keyboard.press('Escape');
    await page.selectOption('#sv2-method','countries');
    await page.selectOption('#sv2-y','ppltrst');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Dos estimandos'), await page.locator('#sv2-result').textContent());
    await page.selectOption('#sv2-method','ordinal');
    await page.selectOption('#sv2-x','edad');
    await page.selectOption('#sv2-y','polintr');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Modelo de odds proporcionales'), await page.locator('#sv2-result').textContent());
    const data=['cntry,essround,anweight,stratum,psu,actitud,respondent_id,codigo_grupo'];
    for(let r=10;r<=11;r++)for(let p=1;p<=8;p++)for(let i=0;i<4;i++)data.push(['ES',r,1,1,p,2+(r-10)+p/10+i/5,10000+data.length,i%2].join(','));
    await page.locator('#file').setInputFiles({name:'rondas.csv',mimeType:'text/csv',buffer:Buffer.from(data.join('\n'))});
    await page.waitForFunction(()=>document.querySelector('#sv2-method')?.value==='trend');
    assert(await page.locator('#variable-types').isVisible());
    assert(await page.evaluate(()=>window.__ess.st.full.byK.respondent_id.hidden&&window.__ess.st.full.byK.codigo_grupo.type==='cat'&&window.__ess.st.full.byK.actitud.hidden));
    await page.selectOption('#variable-type-list [data-measure="actitud"]','quantitative');
    await page.waitForFunction(()=>window.__ess.st.full.byK.actitud.type==='num'&&!window.__ess.st.full.byK.actitud.hidden);
    assert((await page.locator('#msg').textContent()).includes('varias rondas'));
    // D9: el manifiesto descargable documenta archivo, huella, diseño y tipo de cada columna
    {const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#manifest-dl')]);
     const man=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
     assert.equal(man.formato,'mediaESS-manifiesto-1');assert.equal(man.archivo.nombre,'rondas.csv');assert.equal(man.archivo.filas,64);
     assert(/^[0-9a-f]{64}$/.test(man.archivo.sha256),'huella SHA-256');assert.equal(man.diseno.completo,true);
     const v=n=>man.variables.find(x=>x.nombre===n);
     assert.equal(v('actitud').medida,'quantitative');assert.equal(v('actitud').declaradaPorUsuario,'quantitative');
     assert.equal(v('respondent_id').excluidaDelAnalisis,true);assert(v('actitud').min<v('actitud').max);}
    await page.selectOption('#sv2-y','actitud');
    await page.check('#sv2-comparable');
    await page.click('#sv2-run');
    assert((await page.locator('#sv2-result').textContent()).includes('Evolución en muestras independientes'), await page.locator('#sv2-result').textContent());
    const items=await page.evaluate(()=>window.Schwartz.items);
    await page.locator('#mtabs button[data-i="11"]').click();
    assert(await page.locator('#survey2').isHidden());
    const pvq=[['essround','edition','cntry','anweight','stratum','psu','gndr','agea',...items].join(',')];
    for(let p=1;p<=8;p++)for(let i=0;i<4;i++)pvq.push([11,'2.0','ES',1,1,p,1+i%2,25,...items.map((_,j)=>1+(p+i+j)%6)].join(','));
    // La pestaña carga el ESS11 e04.2 por defecto y calcula el perfil conjunto sin pulsar ningún botón.
    await page.waitForSelector('#pvq-result .headline',{timeout:30000});
    assert.equal(await page.inputValue('#pvq-country'),'*');
    assert((await page.locator('#pvq-status').textContent()).includes('50.116 entrevistas'));
    assert.equal(await page.locator('#pvq-run').count(),0,'sin botón «Calcular perfiles»');
    assert.equal(await page.locator('#pvq-result .pvq-chart').count(),2);
    assert((await page.locator('#pvq-result').textContent()).includes('Qué significa un valor negativo'));
    // Solo el botón «Importar CSV PVQ» abre el explorador; el resto del panel no.
    let chooser=false;const onChooser=()=>{chooser=true;};page.on('filechooser',onChooser);
    for(const sel of ['#schwartz>h2','#pvq-status','#pvq-side .panelhead','#pvq-result .rsec']){const box=await page.locator(sel).first().boundingBox();await page.mouse.click(box.x+box.width-4,box.y+box.height/2);}
    await page.waitForTimeout(300);assert.equal(chooser,false,'un clic fuera del botón abrió el explorador');page.off('filechooser',onChooser);
    const [fc]=await Promise.all([page.waitForEvent('filechooser',{timeout:5000}),page.click('#pvq-import')]);assert(fc.isMultiple());
    assert((await page.locator('#pvq-file').boundingBox()).x<0,'el selector nativo «Elegir archivos» queda oculto');
    // Elección con el desplegable real (radio de selectores.js): la selección debe conservarse
    const pick=async(id,label)=>{const d=page.locator('#pvq-controls .ctl:has(#'+id+') details.ssel');await d.locator('summary').click();await d.locator('label',{hasText:label}).first().click();await page.waitForTimeout(600);};
    await pick('pvq-filter','Hombres');
    assert.equal(await page.inputValue('#pvq-filter'),'m');
    assert((await page.locator('#pvq-result').textContent()).includes('hombres'),'el perfil no se recalculó para hombres');
    await pick('pvq-view','Mujeres frente');
    assert.equal(await page.inputValue('#pvq-view'),'sexage');
    await page.waitForFunction(()=>document.querySelectorAll('#pvq-result .pvq-chart').length===3);
    await pick('pvq-view','Perfil de valores');
    assert.equal(await page.inputValue('#pvq-view'),'profile');
    await pick('pvq-filter','Todas las personas');
    // «Cada país por separado»: las filas llevan el nombre del país, no el del valor
    await pick('pvq-country','Cada país por separado');
    await page.waitForFunction(()=>document.querySelector('#pvq-result .pvq-chart svg text')&&document.querySelectorAll('#pvq-result .pvq-chart svg text').length>30);
    const rowLabels=await page.evaluate(()=>[...document.querySelectorAll('#pvq-result .pvq-chart svg text')].map(t=>t.textContent));
    assert(rowLabels.includes('España')&&rowLabels.includes('Alemania'),'las filas del gráfico por país no muestran países');
    await pick('pvq-country','Todos los países');
    // Comparación mujeres/hombres por edad con el ESS11
    await page.selectOption('#pvq-view','sexage');
    await page.waitForFunction(()=>document.querySelectorAll('#pvq-result .pvq-chart').length===3);
    assert((await page.locator('#pvq-result').textContent()).includes('IC simultáneos de Bonferroni'));
    await page.selectOption('#pvq-view','profile');
    await page.locator('#pvq-file').setInputFiles({name:'PVQ.csv',mimeType:'text/csv',buffer:Buffer.from(pvq.join('\n'))});
    await page.waitForFunction(()=>document.querySelector('#pvq-status').textContent.includes('PVQ.csv')&&document.querySelector('#pvq-result .headline'));
    assert((await page.locator('#pvq-result').textContent()).includes('Diez valores básicos'));
    assert((await page.locator('#pvq-result').textContent()).includes('Taylor'));
    await page.locator('#pvq-result .contarlo-btn').click();
    assert((await page.locator('#bm-body').textContent()).includes('prioridad relativa'));
    await page.keyboard.press('Escape');
    await page.selectOption('#pvq-metric','raw');
    await page.waitForFunction(()=>document.querySelector('#pvq-result').textContent.includes('Puntuación bruta'));
    // diseño incompleto: una fila sin PSU invalida el modo con diseño (misma política que Survey2.design)
    const mk=bad=>'cntry,anweight,stratum,psu,y,x\n'+Array.from({length:40},(_,i)=>['ES',1,'s'+(i%2),(bad&&i===5)?'':'p'+(i%4),i%7,i%5].join(',')).join('\n');
    await page.setInputFiles('#file',{name:'dis_ok.csv',mimeType:'text/csv',buffer:Buffer.from(mk(false))});
    await page.waitForFunction(()=>window.__ess.st.meta.id==='up'&&window.__ess.st.full.name==='dis_ok.csv');
    assert.equal(await page.evaluate(()=>window.__ess.hasDesign()),true);
    await page.setInputFiles('#file',{name:'dis_mal.csv',mimeType:'text/csv',buffer:Buffer.from(mk(true))});
    await page.waitForFunction(()=>window.__ess.st.full.name==='dis_mal.csv');
    assert.equal(await page.evaluate(()=>window.__ess.hasDesign()),false);
    // Auditoría del PR 52: un peso inválido (negativo o cero) invalida el diseño y el manifiesto no lo declara completo
    // (página nueva: en la pestaña del PVQ el panel de tipos, con el botón del manifiesto, está oculto)
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    await page.locator('#mtabs button[data-i="10"]').click();
    await page.selectOption('#sv2-method','distribution');
    await page.selectOption('#sv2-x','sexo');
    await page.selectOption('#sv2-y','stflife');
    await page.selectOption('#sv2-low','2');
    await page.selectOption('#sv2-high','8');
    await page.click('#sv2-run');
    await page.waitForFunction(()=>/Distribución de respuestas ponderadas/i.test(document.querySelector('#sv2-result').textContent));
    assert.match(await page.locator('#sv2-result').innerText(),/cobertura ponderada/i);
    assert.equal(await page.locator('#sv2-result [role="img"]').count(),2);
    await page.locator('#sv2-result .contarlo-btn').click();
    assert.match(await page.locator('#bm-body').innerText(),/extremos/i);
    await page.keyboard.press('Escape');
    await page.selectOption('#sv2-method','equivGap');await page.selectOption('#sv2-x','sexo');await page.selectOption('#sv2-y','stflife');
    await page.locator('#sv2-eqmargin').fill('0.5');await page.locator('#sv2-eqmargin').press('Tab');await page.click('#sv2-run');
    await page.waitForFunction(()=>/IC 90%/i.test(document.querySelector('#sv2-result').textContent));
    assert.match(await page.locator('#sv2-result').innerText(),/p TOST/i);
    await page.selectOption('#sv2-y','fuma');assert.equal(await page.locator('#sv2-eqmargin').inputValue(),'0');
    await page.selectOption('#sv2-event','Sí');await page.locator('#sv2-eqmargin').fill('5');await page.locator('#sv2-eqmargin').press('Tab');await page.click('#sv2-run');
    await page.waitForFunction(()=>/IC 90%/i.test(document.querySelector('#sv2-result').textContent));
    assert.match(await page.locator('#sv2-result').innerText(),/pp/i);
    await page.selectOption('#sv2-method','decomposition');
    await page.selectOption('#sv2-x','sexo');
    await page.selectOption('#sv2-y','stflife');
    await page.selectOption('#sv2-c1','edad');
    await page.selectOption('#sv2-c2','estudios');
    await page.click('#sv2-run');
    await page.waitForFunction(()=>/Residual de la descomposición/i.test(document.querySelector('#sv2-result').textContent));
    assert.match(await page.locator('#sv2-result').innerText(),/no mide discriminación/i);
    await page.locator('#sv2-result .contarlo-btn').click();
    assert.match(await page.locator('#bm-body').innerText(),/no mide discriminación/i);
    await page.keyboard.press('Escape');
    for(const [nm,wv] of [['peso_neg.csv','-1'],['peso_cero.csv','0']]){
      const csv='cntry,anweight,stratum,psu,y,x\n'+Array.from({length:40},(_,i)=>['ES',i===7?wv:1,'s'+(i%2),'p'+(i%4),i%7,i%5].join(',')).join('\n');
      await page.setInputFiles('#file',{name:nm,mimeType:'text/csv',buffer:Buffer.from(csv)});
      await page.waitForFunction(n=>window.__ess.st.full.name===n,nm);
      assert.equal(await page.evaluate(()=>window.__ess.hasDesign()),false,nm);
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#manifest-dl')]);
      const man=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));
      assert.deepEqual([man.diseno.completo,man.diseno.valido,man.diseno.columnasPresentes],[false,false,true],nm);assert.match(man.diseno.problema,/peso positivo y finito/);
    }
    // Auditoría del PR 52: márgenes de una logística con diseño. «Cómo contarlo» los da en puntos porcentuales (no como razón de odds),
    // el moderador no figura entre las covariables de composición y titular, tarjeta y textos usan la misma decisión (Holm)
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    await page.evaluate(()=>{const A=window.__ess,st=A.st;A.setCountries(['ES']);st.mode='reg';A.setDefaults();Object.assign(st.sel,{design:true,model:'logit',y:'fuma',lv:'Sí',focal:'edad',mod:'sexo'});A.renderAll();});
    {const o=await page.evaluate(()=>{const o=window.__mediaESS.result;return {con:o.raw.margins.con,rows:window.MediaESSContarlo.main(o,{mode:'reg',ess:true,y:'Fuma actualmente',level:'Sí',countries:'España',scope:'España',source:'ESS11'}).map(r=>r.text),hl:document.querySelector('#headline').textContent};});
     assert.equal(o.con.length,2);
     for(const i of [1,2]){assert.match(o.rows[i],/puntos porcentuales/);assert.doesNotMatch(o.rows[i],/razón de (odds|posibilidades)/);}
     assert.doesNotMatch(o.rows[1],/composición en «Sexo»/);assert.match(o.rows[2],/p ajustado por Holm/);
     const best=o.con.slice().sort((a,b)=>Math.abs(b.est)-Math.abs(a.est))[0], sig=best.pHolm<.05;
     assert.equal(/no se aprecia una diferencia clara/.test(o.rows[0]),!sig);assert.equal(/no se distingue de cero/.test(o.hl),!sig);
     const pp=Math.abs(best.est*100).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1});assert(o.rows[2].includes(pp+' puntos porcentuales'),pp);}
    assert.deepEqual(errors,[]);
    console.log('Interfaz real: correlación, Rao-Scott y ámbito nacional comprobados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
