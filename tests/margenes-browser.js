// Márgenes predictivos en la interfaz real (P0-1, P0-2, P0-3, P1-1): el perfil, el tipo de estimando, la categoría positiva,
// las cautelas de extrapolación o soporte y la decisión de cada contraste llegan iguales a la tarjeta, la tabla, «Cómo contarlo»,
// la imagen descargable y la ficha JSON; los percentiles del focal son ponderados; un fallo no se sustituye por otro estimando.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),S=require('../assets/js/stats.js');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
// archivo importado con diseño y un focal casi constante (P10 = P90 ponderados): los márgenes no existen y debe declararse
const UP=(()=>{const L=fs.readFileSync(path.join(ROOT,'data','ess11_europa.csv'),'utf8').trim().split(/\r?\n/),H=L[0].split(','),ix=k=>H.indexOf(k);
  const rows=L.slice(1).map(l=>l.split(',')).filter(v=>v[ix('cntry')]==='ES'&&v[ix('fuma')]!==''&&v[ix('sexo')]!=='');
  return ['cntry,anweight,psu,stratum,fuma,sexo,casi'].concat(rows.map((v,i)=>[v[ix('cntry')],v[ix('anweight')],v[ix('psu')],v[ix('stratum')],v[ix('fuma')],v[ix('sexo')],i%25===0?6:5].join(','))).join('\n');})();
(async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await b.newPage({viewport:{width:1400,height:1000},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{let u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();let p=path.join(ROOT,decodeURIComponent(u.pathname));if(!fs.existsSync(p))return r.fulfill({status:404,body:'missing'});return r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)});});
    await page.goto('http://localhost/index.html');
    await page.waitForFunction(()=>window.__ess?.st?.full&&document.querySelector('#headline:not([hidden])'));
    const run=async C=>{await page.evaluate(C=>{const A=window.__ess,st=A.st;if(C.c)A.setCountries(C.c);st.mode='reg';A.setDefaults();Object.assign(st.sel,{design:true},C.sel);A.renderAll();},C);
      await page.waitForFunction(()=>window.__essFigura.current()&&window.__mediaESS&&window.__mediaESS.result);
      const r=await page.evaluate(()=>{const o=window.__mediaESS.result,A=window.__ess,cur=window.__essFigura.current();
        return {err:o.error||null,M:o.margenes,raw:o.raw&&o.raw.margins,rows:o.editorialRows||null,title:A.editorialTitle(o),head:document.getElementById('headline').innerText,post:o.post,svg:window.__essFigura.svg(),reliab:o.reliab,ficha:cur.ficha,chart:o.svg};});
      assert(!r.err,C.name+': '+r.err);
      // la ficha JSON es la descarga real del botón, no un objeto interno
      const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#dlrecipe')]);const json=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
      const flat=t=>String(t||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');r.svg=flat(r.svg);r.chart=flat(r.chart);r.json=json;r.text=(r.rows||[]).map(x=>x.text).join('\n');assert(r.rows&&r.rows.length===4,C.name+': «Cómo contarlo»');
      assert(r.head.includes(r.title),C.name+': la tarjeta muestra el mismo titular que «Cómo contarlo»');
      assert.deepEqual(json.predictiveMargins,JSON.parse(JSON.stringify(r.M)),C.name+': el JSON exporta el mismo objeto de márgenes');
      return r;};
    const decisionesCoherentes=(r,name)=>{const M=r.json.predictiveMargins;M.contrastes.forEach((c,i)=>{assert.equal(c.decision,r.raw.con[i].decision,name+': decisión JSON = motor');assert(['sig','ns','noEst','noTest'].includes(c.decision));});
      assert.equal((r.post.slice(r.post.indexOf('Márgenes predictivos con diseño muestral'),r.post.indexOf('>Coeficientes')).match(/<td class="r s">/g)||[]).length,M.contrastes.filter(c=>c.decision==='sig').length,name+': la tabla marca solo los contrastes significativos');
      M.contrastes.forEach(c=>{['estimacion','ee','p','pAjustado'].forEach(k=>assert(c[k]===null||Number.isFinite(c[k]),name+': '+k+' finito o null'));});};
    let n=0;
    // 1) perfil fuera del rango observado (edad = 110): extrapolación en titular, texto, cautelas, fiabilidad, imagen y JSON
    let r=await run({name:'edad = 110',c:['ES'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'estudios',prof:{edad:'110',ingresos:'Altos'}}});
    let M=r.json.predictiveMargins;assert.equal(M.tipo,'margen_estandarizado');assert.equal(M.respuesta.categoriaPositiva,'Sí');
    assert.deepEqual(M.perfil.fijadas.map(q=>[q.variable,q.valor]),[['edad',110],['ingresos','Altos']]);assert.equal(M.perfil.fijadas[0].unidad,'años');
    assert(M.avisos.some(a=>a.tipo==='extrapolacion'&&a.variable==='edad'));assert.equal(r.json.reliability.state,'warn');assert(r.json.reliability.why.some(t=>/fuera del rango observado/.test(t)));
    assert.match(r.title,/para el perfil «Edad \(años\)» = «110»/);assert.match(r.title,/\(extrapolación del modelo\)/);
    assert.match(r.text,/Cautela sobre el perfil: «Edad \(años\)» = 110 queda fuera del rango observado/);assert.match(r.text,/No generalizar el perfil fijado/);
    assert.match(r.svg,/FIABILIDAD: INTERPRETAR CON CAUTELA/);assert.match(r.svg,/fuera del rango observado/);assert.match(r.svg,/perfil fijado \(Edad \(años\) = 110/);
    assert(Object.fromEntries(r.json.methodology)['Fiabilidad'].includes('extrapolación'));decisionesCoherentes(r,'edad = 110');n++;
    // 2) perfil completo: predicción condicional, no margen poblacional; moderador numérico
    r=await run({name:'perfil completo',c:['FR'],sel:{focal:'edad',form:'poly2',mod:'ppltrst',xs:['sexo','edad','estudios','ppltrst'],prof:{sexo:'Mujer',estudios:'Medios'}}});
    M=r.json.predictiveMargins;assert.equal(M.tipo,'prediccion_condicional');assert.deepEqual(M.perfil.distribucionObservada,[]);assert.equal(M.perfil.moderador.niveles.length,3);
    const mb=await page.evaluate(()=>{const st=window.__ess.st,b=st.ds.byK,ks=[st.sel.y,...st.sel.xs],v=[],w=[];for(let i=0;i<st.ds.n;i++)if(ks.every(k=>b[k].v[i]!==null)&&b.anweight.v[i]>0){v.push(b.ppltrst.v[i]);w.push(b.anweight.v[i]);}let sw=w.reduce((s,x)=>s+x,0),mu=v.reduce((s,x,i)=>s+w[i]*x,0)/sw,sd=Math.sqrt(v.reduce((s,x,i)=>s+w[i]*(x-mu)**2,0)/sw);return [mu-sd,mu,mu+sd];});
    assert.match(M.perfil.moderador.convencion,/ponderadas/);M.perfil.moderador.niveles.forEach((v,i)=>assert(Math.abs(v.valor-mb[i])<1e-10,'media y DE ponderadas del moderador'));
    assert.match(r.text,/predicción condicional de ese perfil, no un efecto marginal poblacional/);assert.match(r.title,/\(predicción condicional\)/);assert.match(r.post,/predicción condicional de ese perfil/);assert.match(r.chart,/Predicción condicional del perfil fijado/);
    decisionesCoherentes(r,'perfil completo');n++;
    // 3) dentro del rango marginal pero con soporte escaso por grupo del focal: soporte limitado (no extrapolación)
    r=await run({name:'soporte limitado',c:['ES'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'estudios',prof:{edad:'85',ingresos:'Altos'}}});
    M=r.json.predictiveMargins;assert(M.avisos.length&&M.avisos.every(a=>a.tipo==='soporteLimitado'),'solo soporte limitado');assert(M.avisos.some(a=>(a.grupos||[]).some(g=>/Superiores/.test(g))));
    assert.match(r.title,/\(soporte limitado en los datos\)/);assert.match(r.text,/soporte limitado para «Edad \(años\)» = 85/);assert.match(M.diagnosticoSoporte,/no evalúa la densidad conjunta/i);decisionesCoherentes(r,'soporte limitado');n++;
    // 4) moderación categórica con focal numérico: percentiles PONDERADOS de la base, los mismos en todos los grupos
    r=await run({name:'moderación categórica',c:['ES'],sel:{model:'logit',y:'fuma',lv:'Sí',focal:'edad',mod:'sexo'}});
    M=r.json.predictiveMargins;const base=await page.evaluate(()=>{const st=window.__ess.st,ds=st.ds,k=['fuma','edad','sexo','estudios','ingresos'].filter(k=>ds.byK[k]),x=[],w=[];for(let i=0;i<ds.n;i++){if(k.some(q=>ds.byK[q].v[i]===null)||!(ds.byK.anweight.v[i]>0))continue;x.push(ds.byK.edad.v[i]);w.push(ds.byK.anweight.v[i]);}return {x,w,xs:st.sel.xs};});
    assert.deepEqual(base.xs.slice().sort(),['edad','estudios','fuma','ingresos','sexo'].filter(k=>k!=='fuma').sort(),'predictores por defecto');
    assert.deepEqual(M.perfil.focal.valores.map(v=>v.valor),S.wquantile(base.x,base.w,[.1,.5,.9]).filter((v,i,a)=>i===0||v!==a[i-1]),'P10/P50/P90 ponderados de la base');
    assert.deepEqual(r.raw.fvals,M.perfil.focal.valores.map(v=>v.valor));assert.match(M.perfil.percentiles.convencion,/F_w\(x\) ≥ p/);
    assert.equal(M.contrastes.length,2);assert.deepEqual(M.contrastes.map(c=>c.grupo),['Hombre','Mujer']);assert.equal(M.familias[0].metodo,'Holm');assert.equal(M.familias[0].mPlanificados,2);decisionesCoherentes(r,'moderación categórica');n++;
    // 5) categoría de referencia invertida: «No» como éxito; márgenes complementarios y diferencias con signo opuesto
    const si=M;r=await run({name:'categoría invertida',c:['ES'],sel:{model:'logit',y:'fuma',lv:'No',focal:'edad',mod:'sexo'}});M=r.json.predictiveMargins;
    assert.equal(M.respuesta.categoriaPositiva,'No');assert.match(r.text,/probabilidad de responder «No»/);
    M.estimandos.forEach((e,i)=>assert(Math.abs(e.estimacion+si.estimandos[i].estimacion-1)<1e-6,'p(No) = 1 − p(Sí)'));M.contrastes.forEach((c,i)=>{assert(Math.abs(c.estimacion+si.contrastes[i].estimacion)<1e-6,'Δ con signo opuesto');assert.equal(c.decision,si.contrastes[i].decision,'misma decisión');});n++;
    // 6) focal (casi) constante en un archivo importado: P10 = P90 → no hay márgenes, se declara y no se sustituye en silencio
    await page.locator('#file').setInputFiles({name:'casi.csv',mimeType:'text/csv',buffer:Buffer.from(UP)});await page.waitForFunction(()=>window.__ess.st.full.name==='casi.csv');
    await page.selectOption('#variable-type-list [data-measure="casi"]','quantitative');await page.waitForFunction(()=>window.__ess.st.full.byK.casi.type==='num');
    r=await run({name:'sin márgenes',sel:{model:'logit',y:'fuma',lv:'Sí',xs:['casi','sexo'],focal:'casi'}});
    assert.equal(r.json.predictiveMargins.estado,'noCalculado');assert.match(r.json.predictiveMargins.motivo,/percentiles 10 y 90 ponderados .* coinciden/);
    assert.match(r.text,/No se han calculado márgenes predictivos/);assert.doesNotMatch(r.title,/márgen/i);assert.match(r.chart,/No se han calculado márgenes predictivos/);
    assert(r.json.reliability.why.some(t=>/no se han calculado márgenes predictivos/.test(t)));n++;
    r=await run({name:'moderador asimétrico y acotado',sel:{model:'logit',y:'fuma',lv:'Sí',xs:['sexo','casi'],focal:'sexo',mod:'casi'}});
    M=r.json.predictiveMargins;assert(M.perfil.moderador.niveles[0].valor<5);assert(M.avisos.some(a=>a.variable==='casi'&&a.tipo==='extrapolacion'));assert.match(r.text,/extrapolación/);assert.equal(r.json.reliability.state,'warn');n++;
    assert.deepEqual(errors,[]);
    console.log('Márgenes en la interfaz: '+n+' configuraciones con perfil, soporte, percentiles ponderados, decisión única y exportación coherentes.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
