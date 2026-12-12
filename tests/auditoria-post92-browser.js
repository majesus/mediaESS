// Regresión de la auditoría post-PR 92 (sobre a2c3bf6) en la interfaz real (Chromium): E1–E5 y U1–U3.
// Uso: node tests/auditoria-post92-browser.js (requiere playwright y Chromium).
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const open=async(b,viewport={width:1400,height:1000},extra={})=>{
  const page=await b.newPage({viewport,...extra});page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
  await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
  page.importCSV=async(text,declared={})=>{await page.setInputFiles('#file',{name:'c.csv',mimeType:'text/csv',buffer:Buffer.from(text)});await page.waitForFunction(()=>window.__ess.st.meta.id==='up');
    for(const [k,v] of Object.entries(declared)){await page.selectOption('select[data-measure="'+k+'"]',v);await page.waitForTimeout(150);}};
  return page;};
const I=Array.from({length:40},(_,i)=>i);
// Selecciona una opción esperando a que exista (las listas dependientes se redibujan de forma asíncrona).
const pick=async(page,id,val)=>{await page.waitForSelector(id+' option[value="'+val+'"]',{state:'attached',timeout:20000});await page.selectOption(id,val);};
function csv(c){const a=I.map(i=>Number(i>=20)),b=I.map(i=>c==='duplicado'?a[i]:Math.floor(i/10)%2);
  const y=I.map(i=>(c==='traslado'?1e9:0)+(c==='perfecto'?0:c==='pequeño'?1e-6*(i%5):i%5)+Math.floor(i/10)-(c==='umbral'?.05*b[i]:0));
  return ['a,b,y',...I.map(i=>['A'+a[i],'B'+b[i],y[i]].join(','))].join('\n')+'\n';}
const two=(page,inter)=>page.evaluate(inter=>{const A=window.__ess,st=A.st;st.mode='manual';st.tab='anova';A.setDefaults();Object.assign(st.sel,{y:'y',x:'a',z:'b',zi:inter});A.renderAll();
  const o=window.__mediaESS.result,num=v=>typeof v==='number'&&!isFinite(v)?String(v):v;
  return {p:num(o.p),noInf:!!o.noInference,verdict:o.verdict,stats:o.stats,three:o.three.map(q=>q[1]).join(' '),pLabel:o.pLabel,head:document.querySelector('#headline').innerText,post:document.querySelector('#post').innerText,cmp:document.querySelector('#post details.cmp-models')?.textContent||''};},inter);
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  let checks=0;const ok=(c,m)=>{assert(c,m);checks++;};
  try{
    let page=await open(b);const res={};
    // ---------- E1, E2, E4 y U1 en la tarjeta del ANOVA de dos factores (importación real).
    for(const c of ['base','traslado','perfecto','pequeño','duplicado','umbral']){
      await page.importCSV(csv(c),{y:'quantitative'});res[c]={con:await two(page,true),sin:await two(page,false)};
    }
    const B=res.base.con;
    ok(B.stats[0][0]==='F b (1; 36)'&&B.stats[0][1]==='4,50'&&Math.abs(B.p-0.04084847169)<1e-9,'base: F = 4,50 y p = 0,0408 (R: anova(aov(y ~ a*b)))');
    ok(/0,111\s*Segundo factor tras el primero · η² parcial/.test(B.head)&&/R² = 0,385 es la variación explicada por el modelo completo/.test(B.head),'U1: cifra principal η² parcial de B; R² rotulado como modelo completo');
    ok(B.stats.some(s=>s[0]==='R² · variación explicada por el modelo completo'&&s[1]==='0,385'),'U1: R² con su rótulo en las cifras');
    // U1: una sola p en primer plano (la del modelo elegido); la anidada vive en «Comparar modelos».
    ok(/p de b tras a \(modelo con interacción, 36 gl residuales\) 0,041/.test(B.head)&&!/0,038/.test(B.head),'U1: la tarjeta muestra solo la p del modelo con interacción');
    ok(B.stats.some(s=>s[0]==='p de la interacción')&&/¿Cambia la diferencia entre grupos de «b» según «a»\?/.test(B.three),'U1: interacción en primer plano como pregunta');
    ok(/Comparar modelos · ¿merece la pena añadir «b» al modelo aditivo\?/.test(B.cmp)&&/F\(1; 37\) = 4,63, Pr\(>F\) = 0,038/.test(B.cmp)&&/37 gl residuales/.test(B.cmp)&&/36 gl/.test(B.cmp),'U1: comparación anidada separada con fórmula y gl');
    ok(/modelo aditivo, 37 gl residuales/.test(res.base.sin.pLabel)&&/coincide con la fila/.test(res.base.sin.cmp),'U1: sin interacción la comparación coincide con la tabla');
    const U=res.umbral.con;ok(/0,051/.test(U.head)&&/0,048/.test(U.cmp)&&!/0,048/.test(U.head),'U1 umbral: 0,051 en la tarjeta y 0,048 solo en «Comparar modelos»');
    // E2: sumar 1e9 a Y no cambia nada visible.
    for(const k of ['con','sin']){const T=res.traslado[k],O=res.base[k];
      ok(JSON.stringify(T.stats)===JSON.stringify(O.stats)&&T.verdict===O.verdict&&T.pLabel===O.pLabel&&Math.abs(T.p-O.p)<1e-9,'E2 traslación invariante ('+k+' interacción) '+JSON.stringify(T.stats));
      ok(!/−|-\d/.test(T.stats.map(s=>s[1]).join(' ')),'E2 sin F ni η² negativos ('+k+')');}
    // E1: ajuste perfecto → sin F, p ni fiabilidad positiva; mensaje para quien aprende; control con variación pequeña estimable.
    for(const k of ['con','sin']){const P=res.perfecto[k];
      ok(P.noInf&&P.p==='NaN'&&P.stats.filter(s=>/^F |^p /.test(s[0])).every(s=>s[1]==='—'),'E1 sin F ni p ('+k+')');
      ok(/Fiabilidad: no estimable/.test(P.head)&&!/Fiabilidad: estimable/.test(P.head),'E1 fiabilidad no positiva ('+k+')');
      ok(/Dentro de cada combinación todos los valores coinciden\. Puede comparar las medias observadas, pero no estimar la incertidumbre con este modelo\./.test(P.head+P.verdict),'E1 mensaje del ajuste perfecto ('+k+')');
      ok(!/25\.332|e\+?1\d|< 0,001/.test(P.head+P.post),'E1 sin F astronómica ni p < 0,001 ('+k+')');
      ok(!P.cmp,'E1 sin comparación anidada ('+k+')');}
    ok(!res.pequeño.con.noInf&&/Fiabilidad: estimable/.test(res.pequeño.con.head)&&res.pequeño.con.stats[0][1]!=='—'&&isFinite(res.pequeño.con.p),'E1 control: variación de 1e-6 sigue siendo estimable '+JSON.stringify(res.pequeño.con.stats));
    // E4: factor duplicado → mensaje y sin «despreciable».
    for(const k of ['con','sin']){const D=res.duplicado[k];
      ok(D.noInf&&/El segundo factor reproduce la agrupación del primero\. Elija otra variable para estudiar su contribución\./.test(D.head+D.verdict),'E4 mensaje del factor duplicado ('+k+')');
      ok(!/despreciable/i.test(D.head+D.three+D.post),'E4 sin «despreciable» ('+k+')');
      ok(/F b \(0; 38\)/.test(D.stats[0][0])&&D.stats[0][1]==='—','E4 0 gl y guion ('+k+')');}
    // ---------- E3: Francia sin Y en medias ajustadas (técnica 10).
    const rows=Array.from({length:160},(_,i)=>[i<80?'ES':'FR',1,i+1,1,i%2?'A':'B',i<80?i%7+.87*(i%2):'',i%11]);
    const e3=async(data,label)=>{
      await page.importCSV(['cntry,stratum,psu,anweight,g,y,z',...data.map(r=>r.join(','))].join('\n')+'\n',{y:'quantitative',z:'quantitative'});
      await page.evaluate(()=>window.__ess.setCountries(['ES','FR']));
      if(await page.locator('#survey2').isHidden())await page.click('#mtabs button[data-i="10"]');
      await page.waitForSelector('#sv2-method');await pick(page,'#sv2-method','adjusted');
      await pick(page,'#sv2-x','g');await pick(page,'#sv2-y','y');await pick(page,'#sv2-a','A');await pick(page,'#sv2-b','B');await pick(page,'#sv2-z','z');
      await page.click('#sv2-run');await page.waitForSelector('#sv2-result .sv2-headline');
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#sv2-export')]);const json=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
      const text=await page.locator('#sv2-result').innerText(),chart=await page.locator('#sv2-result svg').first().evaluate(s=>s.textContent).catch(()=>'');
      ok(/España/.test(text)&&/80 casos completos/.test(text)&&new RegExp('Francia quedó excluida porque '+label).test(text),'E3 tarjeta: España · 80 casos completos; Francia excluida ('+label+')');
      ok(!/países España, Francia/.test(text),'E3 el ámbito no cita Francia como incluida ('+label+')');
      ok(JSON.stringify(json.paises.seleccionados)==='["ES","FR"]'&&JSON.stringify(json.paises.incluidos)==='["ES"]'&&json.paises.excluidos[0].country==='FR'&&new RegExp(label).test(json.paises.excluidos[0].reason),'E3 ficha: seleccionados, incluidos y excluidos ('+label+')');
      ok(!/factor\(cntry\)/.test(json.referenceR)&&/Francia|FR/.test(json.referenceR),'E3 R sin factor(cntry) con un solo país efectivo ('+label+')');
      return {json,text};};
    const ey=await e3(rows,'no hay respuestas válidas de Y');
    ok(Math.abs(ey.json.result.gap.m-0.8229)<1e-3&&ey.json.result.n===80,'E3 estimación con España sola');
    await e3(rows.map((r,i)=>i<80?r:[r[0],r[1],r[2],r[3],r[4],i%7,'']),'no hay valores válidos de la covariable');
    // ---------- E5 en la interfaz: brecha con igual peso con IC no estimable sigue mostrando la cifra.
    const g5=Array.from({length:80},(_,i)=>[i<40?'ES':'FR',1,i+1,1,i%2?'A':'B',i%2?7:4]);
    await page.importCSV(['cntry,stratum,psu,anweight,g,y',...g5.map(r=>r.join(','))].join('\n')+'\n',{y:'quantitative'});
    await page.evaluate(()=>window.__ess.setCountries(['ES','FR']));if(await page.locator('#survey2').isHidden())await page.click('#mtabs button[data-i="10"]');
    await pick(page,'#sv2-method','gap');await pick(page,'#sv2-x','g');await pick(page,'#sv2-y','y');await pick(page,'#sv2-a','A');await pick(page,'#sv2-b','B');
    await page.click('#sv2-run');await page.waitForSelector('#sv2-result .sv2-headline');
    const t5=await page.locator('#sv2-result').innerText();
    ok(/Igual peso por país\s*3,00/.test(t5)&&!/NaN/.test(t5),'E5 la brecha con igual peso (3) se conserva');
    ok(page.errors.length===0,'sin errores de página: '+page.errors.join(' | '));
    await page.close();
    // ---------- Registro de carga: fases visibles bajo el menú de módulos mientras llegan los datos.
    {const lp=await b.newPage({viewport:{width:390,height:844}});
     await lp.addInitScript(()=>{window.__ll=[];document.addEventListener('DOMContentLoaded',()=>{const h=document.getElementById('loadlog');new MutationObserver(()=>{window.__ll.push([h.hidden,h.innerText.replace(/\s+/g,' ').trim(),getComputedStyle(h).borderTopStyle,h.getBoundingClientRect().top]);}).observe(h,{childList:true,subtree:true,attributes:true});});});
     await lp.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
     await lp.goto('http://localhost/index.html');await lp.waitForFunction(()=>window.__ess?.st?.full&&/Datos listos/.test(document.getElementById('loadlog').innerText));
     const L=await lp.evaluate(()=>({log:window.__ll,mt:document.getElementById('mtabs').getBoundingClientRect().bottom,lt:document.getElementById('loadlog').getBoundingClientRect().top,end:document.getElementById('loadlog').innerText,bar:getComputedStyle(document.querySelector('#loadlog')).borderTopStyle}));
     ok(L.log.some(x=>/Descargando ess11_europa\.csv/.test(x[1])),'carga: «Descargando ess11_europa.csv» visible');
     ok(L.log.some(x=>/Analizando [\d.]+ filas y el diseño muestral/.test(x[1]))&&L.log.some(x=>/Preparando el Asistente/.test(x[1])),'carga: fases de análisis y preparación visibles');
     ok(/Datos listos · 50\.116 entrevistas · cargado en [\d,]+ s/.test(L.end),'carga: resumen final con el tiempo');
     ok(L.lt>=L.mt-1&&L.lt-L.mt<30&&L.bar==='dashed','carga: bajo el menú de módulos y con borde discontinuo');
     await lp.close();}
    // ---------- U2 y U3 a 360 × 740 con el ESS.
    page=await open(b,{width:360,height:740},{hasTouch:true,isMobile:true});
    // Panel de configuración: «Ver resultado» tras la frase de modo y antes del árbol; cabeceras centradas; sin «Volver a configuración»;
    // el contraste clásico sin diseño se rotula en rojo, negrita y mayúsculas.
    await page.evaluate(()=>{const A=window.__ess,st=A.st;st.mode='manual';st.tab='cor';A.setDefaults();A.renderAll();});
    const pc=await page.evaluate(()=>{const q=s=>document.querySelector(s),t=s=>q(s).getBoundingClientRect().top,j=q('#modehint ~ a.jump'),l=q('.design-ref .ref-label'),c=l&&getComputedStyle(l);
      return {order:!!j&&t('#modehint')<j.getBoundingClientRect().top&&j.getBoundingClientRect().top<t('#tree'),volver:[...document.querySelectorAll('a')].some(a=>/Volver a configuración/.test(a.textContent)),hd:[...document.querySelectorAll('#tree b.hd')].every(e=>getComputedStyle(e).textAlign==='center'),label:l&&l.textContent,css:c&&[c.color,c.fontSize,c.fontWeight,c.textTransform].join(),quote:getComputedStyle(q('.design-ref')).borderLeftWidth};});
    const jb=await page.evaluate(()=>{const f=e=>{const c=getComputedStyle(e);return [c.display==='none'?'none':'visible',c.color,c.borderTopColor,c.borderTopWidth,c.fontSize,c.fontWeight,c.textTransform,c.textAlign,Math.round(e.getBoundingClientRect().width)].join('|');};return [f(document.querySelector('a.jump')),f(document.getElementById('showMethod'))];});
    ok(jb[0].replace(/\|[^|]*$/,'')===jb[1].replace(/\|[^|]*$/,'').replace('visible','visible')&&jb[0].split('|')[8]===jb[1].split('|')[8],'«Ver resultado» tiene el aspecto de la caja «Guía de interpretación» en móvil '+jb.join(' // '));
    ok(pc.order,'«Ver resultado» entre la frase de modo y el árbol');ok(!pc.volver,'sin «Volver a configuración»');ok(pc.hd,'cabeceras del árbol centradas');
    ok(pc.label==='Contraste clásico sin diseño (solo referencia)'&&pc.css==='rgb(200, 16, 46),10px,800,uppercase'&&pc.quote==='0px','contraste clásico: rojo, negrita, mayúsculas y sin cita lateral '+pc.css);
    // Menú móvil: el botón ＋/− no cambia de celda al abrir; las técnicas se despliegan debajo.
    const tb=()=>page.evaluate(()=>{const r=document.getElementById('mtabs-toggle').getBoundingClientRect();return [Math.round(r.x),Math.round(r.y+scrollY),Math.round(r.width)].join();});
    const tb0=await tb();await page.tap('#mtabs-toggle');
    ok(await tb()===tb0&&await page.locator('#mtabs-toggle em').innerText()==='−','menú móvil: el − ocupa la posición del ＋ ('+tb0+')');
    ok(await page.evaluate(()=>{const t=document.getElementById('mtabs-toggle').getBoundingClientRect().bottom;return [...document.querySelectorAll('#mtabs button[data-i]:not(.on)')].every(b=>b.getBoundingClientRect().top>=t-1);}),'menú móvil: las demás técnicas aparecen debajo');
    await page.tap('#mtabs-toggle');ok(await tb()===tb0,'menú móvil: al cerrar vuelve al mismo sitio');
    ok(await page.evaluate(()=>/Ideas para empezar/i.test(document.querySelector('#ask-first label').textContent)&&/Algunos ejemplos entre muchas preguntas posibles/.test(document.querySelector('#ask-first').textContent)),'rótulo orientativo de las preguntas de ejemplo');
    const tab10=async()=>{if(await page.locator('#survey2').isHidden()){await page.click('#mtabs-toggle');await page.click('#mtabs button[data-i="10"]');}await page.waitForSelector('#sv2-method');};
    const where=()=>page.evaluate(()=>{const a=document.activeElement,h=document.querySelector('#sv2-result .sv2-headline'),r=h&&h.getBoundingClientRect();return {focus:a===h,tag:a.tagName,top:r?Math.round(r.top):null,back:!!document.querySelector('#sv2-result .sv2-back')};});
    await page.evaluate(()=>window.__ess.setCountries(['ES']));await tab10();
    await page.waitForSelector('#sv2-result .sv2-headline');const auto=await page.evaluate(()=>!document.activeElement.classList.contains('sv2-headline')&&!document.querySelector('#sv2-result .sv2-back'));
    await pick(page,'#sv2-method','claim');await page.click('#sv2-example');await page.waitForSelector('#sv2-result .sv2-headline');
    let w=await where();ok(w.focus&&w.top>=0&&w.top<740&&w.back,'U2 «Probar ejemplo»: foco en el titular visible ('+JSON.stringify(w)+')');
    await page.click('#sv2-return');await page.waitForSelector('#sv2-result .sv2-headline');
    w=await where();ok(w.focus&&w.top>=0&&w.top<740,'U2 «Volver a mi análisis»: foco en el titular visible ('+JSON.stringify(w)+')');
    await page.click('#sv2-result .sv2-back');ok(await page.evaluate(()=>document.activeElement.id==='sv2-method'),'U2 «Volver a los ajustes» devuelve el foco al método');
    await pick(page,'#sv2-method','gap');await page.click('#sv2-example');await page.waitForSelector('#sv2-result .sv2-headline');
    w=await where();ok(w.focus&&w.top>=0&&w.top<740,'U2 ejemplo de brecha España–Portugal ('+JSON.stringify(w)+')');
    ok(/Diferencia bruta: Mujer menos Hombre/.test(await page.locator('#sv2-result').innerText()),'§3 rótulo «Mujer menos Hombre» en la brecha');
    await page.evaluate(()=>scrollTo(0,0));await page.focus('#sv2-run');await page.keyboard.press('Enter');await page.waitForSelector('#sv2-result .sv2-headline');
    w=await where();ok(w.focus&&w.top>=0&&w.top<740,'U2 «Calcular» con Intro: foco en el titular ('+JSON.stringify(w)+')');
    ok(auto,'U2 el cálculo automático al abrir la sección no mueve el foco');
    // U3: pista solo con desbordamiento, región con nombre, enfocable y primera columna fija.
    await page.evaluate(()=>document.querySelectorAll('#sv2-result details').forEach(d=>d.open=true));await page.waitForTimeout(300);
    const t3=await page.evaluate(()=>[...document.querySelectorAll('#sv2-result .datawrap')].filter(w=>w.offsetParent).map(w=>{const h=w.getAttribute('aria-labelledby'),td=w.querySelector('td');
      return {over:w.scrollWidth>w.clientWidth+1,hint:!!(w.previousElementSibling&&w.previousElementSibling.classList.contains('scroll-hint')),hintText:w.previousElementSibling?.textContent||'',role:w.getAttribute('role'),name:h?document.getElementById(h)?.textContent.trim():w.getAttribute('aria-label'),tab:w.tabIndex,sticky:td?getComputedStyle(td).position:''};}));
    ok(t3.length>=2,'U3 hay tablas visibles en la brecha: '+t3.length);
    ok(t3.some(t=>t.over),'U3 al menos una tabla desborda a 360 px');
    for(const t of t3){ok(t.role==='region'&&t.name&&t.name.length>2,'U3 región con nombre: '+JSON.stringify(t));
      ok(t.hint===t.over&&(!t.over||/^Deslice para ver/.test(t.hintText)),'U3 pista solo con desbordamiento: '+JSON.stringify(t));
      ok(!t.over||t.tab===0,'U3 enfocable con teclado si desborda');ok(!t.sticky||t.sticky==='sticky','U3 primera columna fija');}
    ok(await page.evaluate(()=>getComputedStyle(document.querySelector('a.jump')).display!=='none'),'«Ver resultado» visible en móvil');
    ok(t3.some(t=>t.over&&/intervalo y la base/.test(t.hintText)),'U3 «Deslice para ver el intervalo y la base»');
    // Teclado: la región desplazable se desplaza con la flecha derecha.
    const sc=await page.evaluate(()=>{const w=[...document.querySelectorAll('#sv2-result .datawrap')].find(w=>w.offsetParent&&w.scrollWidth>w.clientWidth+1);w.id=w.id||'u3-test';w.focus();return w.id;});
    for(let k=0;k<6;k++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(500);
    ok(await page.evaluate(id=>document.getElementById(id).scrollLeft>0,sc),'U3 desplazamiento con teclado');
    // Ventana ancha: sin desbordamiento, sin pista.
    await page.setViewportSize({width:1400,height:1000});await page.waitForTimeout(400);
    ok(await page.evaluate(()=>getComputedStyle(document.querySelector('a.jump')).display==='none'),'«Ver resultado» oculto en escritorio');
    ok(await page.evaluate(()=>[...document.querySelectorAll('#sv2-result .datawrap')].filter(w=>w.offsetParent).every(w=>(w.scrollWidth>w.clientWidth+1)===!!(w.previousElementSibling&&w.previousElementSibling.classList.contains('scroll-hint')))),'U3 la pista desaparece al ensanchar');
    ok(page.errors.length===0,'sin errores de página (móvil): '+page.errors.join(' | '));
    await page.close();
    console.log('auditoria-post92-browser: '+checks+' comprobaciones superadas');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
