/* Visualizaciones de inferencia avanzada: primitives y paleta de la consola.
   Solo presentan estimaciones ya calculadas; no estiman varianzas ni contrastes. */
(function(){
  'use strict';
  const A=window.__ess, f=A.f, txt=A.txt, RED=A.RED, DARK=A.DARK, SLATE=A.SLATE, W=600;
  const finite=Number.isFinite;
  const line=(x,y,x2,y2,c=DARK,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"${dash?' stroke-dasharray="'+dash+'"':''}/>`;
  const dot=(x,y,c=RED)=>`<circle cx="${x}" cy="${y}" r="4.8" fill="${c}"/>`;
  const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${h}" fill="${c}"/>`;
  const labelLines=s=>{const words=String(s).split(/\s+/),lines=[];let l='';for(const w of words){if(l&&l.length+w.length>23){lines.push(l);l='';}l+=(l?' ':'')+w;}if(l)lines.push(l);return lines;};
  const row=(label,e,m=1)=>({label,value:finite(e?.m)?e.m*m:NaN,lo:finite(e?.lo)&&!e.noInference?e.lo*m:NaN,hi:finite(e?.hi)&&!e.noInference?e.hi*m:NaN});
  function plot(title,rows,{unit='',note='',zero=false,domain=null,band=null,rank=false,reference=null,rangeLabel='IC'}={}){
    if(!rows.length)return null;
    const vals=rows.flatMap(r=>[r.value,r.lo,r.hi]).filter(finite);
    if(band)vals.push(...band);if(finite(reference))vals.push(reference);if(zero)vals.push(0);
    if(!vals.length)return null;
    let lo=domain?domain[0]:Math.min(...vals),hi=domain?domain[1]:Math.max(...vals);if(hi===lo){const p=Math.max(Math.abs(lo)*.08,.1);lo-=p;hi+=p;}else if(!domain){const p=(hi-lo)*.07;lo-=p;hi+=p;}
    const L=168,R=54,T=24,B=40,pw=W-L-R,X=v=>L+(v-lo)/(hi-lo)*pw;
    const heights=rows.map(r=>Math.max(32,labelLines(r.label).length*13+10)),H=T+heights.reduce((s,v)=>s+v,0)+B,bot=H-B;
    let svg='';if(band&&band.every(finite))svg+=rect(X(band[0]),T,X(band[1])-X(band[0]),bot-T,'#e6e1d9');
    const ticks=rank?Array.from({length:hi-lo+1},(_,i)=>lo+i).filter(v=>v===lo||v===hi||(v-lo)%Math.max(1,Math.ceil((hi-lo)/8))===0):A.ticks(lo,hi,5);
    for(const v of ticks){svg+=line(X(v),T,X(v),bot,'#dedbd5');svg+=txt(X(v),bot+16,rank?String(v):A.tf(v,hi-lo),{a:'middle',s:10,w:500});}
    if(zero&&lo<=0&&hi>=0)svg+=line(X(0),T,X(0),bot,DARK,1.3,'4 3');
    if(finite(reference)&&reference>=lo&&reference<=hi)svg+=line(X(reference),T,X(reference),bot,DARK,1.5,'4 3');
    let top=T;
    rows.forEach((r,i)=>{const hh=heights[i],y=top+hh/2,ls=labelLines(r.label);ls.forEach((l,j)=>svg+=txt(L-8,y+(j-(ls.length-1)/2)*13+4,l,{a:'end',s:11}));svg+=line(L,top+hh,L+pw,top+hh,'#e6e3de');
      if(finite(r.lo)&&finite(r.hi)&&r.lo<=r.hi){svg+=line(X(r.lo),y,X(r.hi),y,SLATE,2.4)+line(X(r.lo),y-5,X(r.lo),y+5,SLATE,1.5)+line(X(r.hi),y-5,X(r.hi),y+5,SLATE,1.5);}
      if(finite(r.value)){svg+=dot(X(r.value),y,RED)+txt(W-5,y+4,rank?String(r.value):f(r.value,2),{a:'end',s:10,c:RED});}else svg+=txt(W-5,y+4,'—',{a:'end',s:10});top+=hh;
    });
    svg+=line(L,bot,L+pw,bot,DARK,1.2)+txt(L+pw/2,H-5,unit,{a:'middle',s:10,w:600});
    return {title,svg,viewBox:`0 0 ${W} ${H}`,note,rangeLabel};
  }
  function distribution(r){
    const L=60,R=24,T=35,B=48,pw=W-L-R,rows=r.levels.length,H=Math.max(210,T+rows*25+B),X=v=>L+pw*v/100;
    let svg='';for(const v of [0,20,40,60,80,100]){svg+=line(X(v),T,X(v),H-B,'#dedbd5')+txt(X(v),H-B+16,v+' %',{a:'middle',s:10,w:500});}
    r.rows.forEach((e,i)=>{const c=i?SLATE:RED;svg+=rect(L+i*pw/2,10,10,10,c)+txt(L+14+i*pw/2,19,e.label,{s:11});});
    r.levels.forEach((v,j)=>{const y=T+(H-B-T)*(j+.5)/rows;svg+=txt(L-8,y+4,String(v),{a:'end',s:11});r.rows.forEach((e,i)=>{const p=e.distribution[j]?.prop;if(finite(p))svg+=rect(L,y+(i?1:-8),pw*p,7,i?SLATE:RED);});});
    svg+=line(L,H-B,W-R,H-B,DARK)+txt(L+pw/2,H-5,'Porcentaje ponderado de respuestas válidas',{a:'middle',s:11});return {title:'Distribución completa de respuestas',svg,viewBox:`0 0 ${W} ${H}`,note:'Cada barra representa el porcentaje ponderado dentro del grupo. No se muestran intervalos por respuesta; las diferencias entre bandas se muestran en el gráfico siguiente.'};
  }
  function charts(method,r,c){
    const out=[],add=(...args)=>{const q=plot(...args);if(q)out.push(q);},u='Unidades de respuesta',ic='Punto: estimación. Segmento: IC 95 % individual; no comparar solapamientos como si fueran contrastes.';
    switch(method){
      case 'groups':add('Medias por grupo',r.rows.map(e=>row(e.label,e)),{unit:u,note:ic});add('Diferencias entre grupos · IC simultáneos',r.pairs.map(e=>row(e.a+' − '+e.b,e)),{unit:u,zero:true,note:'Intervalos simultáneos de Bonferroni (95 % familiar). Los valores p de Holm se consultan en la tabla.'});break;
      case 'countries':if(r.ranking.k>1){add('Puestos e intervalos simultáneos',r.rows.map(e=>({label:A.CNAME(e.label),value:e.rank,lo:e.best,hi:e.worst})),{unit:'Puesto · 1 = media mayor',domain:[1,r.ranking.k],rank:true,note:'Punto: puesto estimado. Segmento: intervalo simultáneo de puestos (95 % familiar), no una distribución de probabilidad.'});add('Puestos con sensibilidad conservadora',r.rows.map(e=>({label:A.CNAME(e.label),value:e.rank,lo:e.conservativeBest,hi:e.conservativeWorst})),{unit:'Puesto · 1 = media mayor',domain:[1,r.ranking.k],rank:true,note:'Mismas estimaciones puntuales; intervalos de puesto con grados de libertad conservadores.'});}else add('Estimación nacional',r.rows.map(e=>row(A.CNAME(e.label),e)),{unit:u,note:ic});break;
      case 'gap':add('Brecha bruta y estandarizada',[row('Bruta',r.raw),row('Igual peso por país',r.equal)],{unit:u,zero:true,note:ic});add('Brecha por país',r.rows.map(e=>row(A.CNAME(e.label),e)),{unit:u,zero:true,note:ic});break;
      case 'adjusted':add('Medias ajustadas',[row(c.a,r.A),row(c.b,r.B)],{unit:u,note:ic});add('Diferencia ajustada',[row(c.a+' − '+c.b,r.gap)],{unit:u,zero:true,note:'IC 95 % de la diferencia ajustada. No es un efecto causal.'});break;
      case 'ordinal':add('Pendientes por umbral',r.thresholdSlopes.map((v,i)=>({label:'Y > '+r.levels[i],value:v})),{unit:'Pendiente logística',zero:true,note:'Estimaciones puntuales; no se muestran IC por umbral. Consulte el diagnóstico de igualdad de pendientes.'});break;
      case 'holdout':add('Error predictivo en datos reservados',[{label:'Modelo',value:r.rmse},{label:'Referencia (media)',value:r.baselineRMSE}],{unit:'RMSE · menor es mejor',zero:true,note:'Errores de la partición de prueba, sin intervalos inferenciales. No es validación externa.'});break;
      case 'cluster':add('Estabilidad de la agrupación',[{label:'ARI mediana',value:r.median,lo:r.min,hi:r.max}],{unit:'Índice de Rand ajustado',domain:[-1,1],zero:true,note:'Segmento: mínimo y máximo entre las réplicas válidas; no es un intervalo de confianza.'});break;
      case 'claim':{const limit=r.direction==='equiv'?r.threshold:r.threshold+(r.direction==='gt'?r.margin:-r.margin);add('Media frente a la afirmación',[{label:'Media estimada',value:r.estimate.m,lo:r.lo,hi:r.hi}],{unit:u,reference:limit,band:r.direction==='equiv'?[r.threshold-r.margin,r.threshold+r.margin]:null,note:'IC '+r.level+' %. Línea discontinua: '+(r.direction==='equiv'?'umbral de referencia; banda gris: margen de equivalencia.':'límite de la afirmación, '+f(limit,2)+'.')});break;}
      case 'distribution':out.push(distribution(r));add('Diferencias entre bandas',r.pairs.map(e=>row(e.band,e,100)),{unit:'Puntos porcentuales (A − B)',zero:true,note:'IC simultáneos de Bonferroni (95 % familiar). No mide polarización mediante un índice.'});break;
      case 'equivGap':{const m=r.proportion?100:1,delta=r.margin*m,rows=[{label:'Brecha de referencia',value:r.estimate.m*m,lo:finite(r.lo)?r.lo*m:NaN,hi:finite(r.hi)?r.hi*m:NaN}],sc=r.conservativeEquivalence;if(sc&&finite(sc.lo)&&finite(sc.hi))rows.push({label:'Sensibilidad conservadora',value:r.estimate.m*m,lo:sc.lo*m,hi:sc.hi*m});add('Equivalencia práctica de la brecha',rows,{unit:r.proportion?'Puntos porcentuales (A − B)':u,zero:true,band:[-delta,delta],note:'Banda gris: margen ±Δ; segmento: IC 90 %. La equivalencia exige que el intervalo quede íntegramente dentro de la banda.'});break;}
      case 'decomposition':add('Componentes de la brecha',r.components.map((e,i)=>row(['Brecha total','Características observadas','Residual'][i],e)),{unit:u,zero:true,note:'IC 95 % individuales. Componentes aditivos, no necesariamente del mismo signo; no miden causalidad ni discriminación.'});break;
      case 'trend':add('Cambios entre rondas',r.pairs.map(e=>row(A.CNAME(e.country)+' · '+e.from+' → '+e.to,e)),{unit:u,zero:true,note:'IC simultáneos de Bonferroni (95 % familiar); muestras independientes.'});break;
    }
    return out;
  }
  function render(method,r,c,editorial,metadata){
    const host=document.createElement('div');host.className='sv2-charts';const list=charts(method,r,c);
    for(const [i,g] of list.entries()){
      const box=document.createElement('figure');box.className='chart panel chartcard sv2-chart'+(method==='countries'&&i===0?' rank-chart':'');
      box.innerHTML='<div class="panelhead"><span class="overline">Visualización '+String(i+1).padStart(2,'0')+'</span><span><button type="button" class="link sv2-svg">SVG ↓</button> <button type="button" class="link sv2-png">PNG ↓</button></span></div><figcaption class="cap"><span>'+A.esc(g.title)+'</span><span>n = '+f(r.n,0)+'</span></figcaption><svg viewBox="'+g.viewBox+'" role="img" aria-label="'+A.esc(g.title)+'">'+g.svg+'</svg><p class="hint">'+A.esc(g.note)+'</p><p class="hint sv2-chart-status" aria-live="polite"></p>';
      const chips=[['Muestra','n = '+f(r.n,0)],['Análisis','Exploratorio · '+(metadata.design?'ponderado con diseño':'validación interna ponderada')],['Variable',c.y]];
      if(c.x)chips.push(['Variable X',c.x]);if(c.a&&c.b)chips.push(['Grupos','A = '+c.a+'; B = '+c.b]);if(method==='gap'&&i===1)chips.push(['gl de inferencia','los del diseño de cada país']);else if(metadata.design&&finite(metadata.design.dfInferencia))chips.push(['gl de inferencia',f(metadata.design.dfInferencia,0)]);
      if(method==='equivGap')chips.push(['Margen','±'+f(r.margin*(r.proportion?100:1),2)+(r.proportion?' pp':' unidades')]);
      if(method==='distribution')chips.push(['Cortes','≤ '+r.low+'; ≥ '+r.high]);
      if(method==='decomposition')chips.push(['Características',r.covariates.join(', ')]);
      const fig={title:editorial[0].text,kicker:g.title,results:[g.note,...(c.sensitivity?.blocked||c.sensitivity?.partial?[c.sensitivity.notice]:[])],chips,scope:c.countries,viewBox:g.viewBox,o:{svg:g.svg,reliab:c.fiabilidad},universe:[c.scope,...metadata.universo.map(e=>e.variable+': '+e.universo)],sourceLine:c.ess?'Fuente: ESS11, ed. 4.2 · DOI 10.21338/ess11e04_2 · CC BY-NC-SA 4.0 · datos adaptados.':c.source};
      const status=t=>box.querySelector('.sv2-chart-status').textContent=t,name='mediaESS_'+method+'_'+(i+1);
      for(const format of ['svg','png'])box.querySelector('.sv2-'+format).addEventListener('click',()=>window.__essFigura.exportFigure(fig,format,name,status));host.append(box);
    }
    return host;
  }
  window.MediaESSAdvancedCharts={render,charts};
})();
