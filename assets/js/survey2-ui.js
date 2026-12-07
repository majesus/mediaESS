(function(){
  'use strict';
  const A=window.__ess, M=window.Survey2, st=A.st, esc=A.esc, f=A.f, $=id=>document.getElementById(id);
  const ctl=$('sv2-controls'),out=$('sv2-result');
  let signature='',last=null;
  const methods=[['cross','Asociación categórica · Rao–Scott'],['corr','Correlación ponderada'],['groups','Medias por grupos · Wald y pares'],['countries','Países · promedio y rangos'],['gap','Brecha bruta y estandarizada'],['adjusted','Medias ajustadas · interacción'],['ordinal','Regresión ordinal · diagnóstico'],['holdout','Predicción · validación por PSU'],['cluster','Estabilidad de segmentos · remuestreo'],['claim','Comprobar afirmación sobre una media']];
  methods.push(['distribution','Distribución de opiniones · extremos y centro']);
  methods.push(['equivGap','Equivalencia práctica de una brecha · TOST']);
  methods.push(['decomposition','Brechas · descomposición Oaxaca–Blinder']);
  // Ejemplos pedagógicos predefinidos, independientes de los resultados observados.
  const examples={
    cross:{x:'sexo',y:'fuma',q:'¿Es diferente el hábito de fumar según el sexo?',read:'Compare los porcentajes dentro de cada grupo. El contraste Rao–Scott evalúa la asociación, no su causa; V resume su magnitud.'},
    corr:{x:'edad',y:'ppltrst',q:'¿Se relaciona la edad con la confianza en otras personas?',read:'El signo de r indica la dirección lineal; examine su magnitud y su intervalo. Correlación no implica causalidad.'},
    groups:{x:'estudios',y:'stflife',q:'¿Varía la satisfacción vital según el nivel de estudios?',read:'Compare medias e intervalos. El contraste global no identifica los grupos que difieren; consulte los pares con Holm.'},
    countries:{y:'stflife',countries:['ES','PT','IT'],q:'¿Qué países presentan mayor satisfacción vital y con qué certeza?',read:'El punto es el puesto estimado; el intervalo muestra los puestos compatibles con las comparaciones simultáneas. No interprete un orden puntual como definitivo.'},
    gap:{x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',countries:['ES','PT'],q:'¿Cambia la brecha de satisfacción vital al dar el mismo peso a cada país?',read:'Compare la brecha bruta y la estandarizada. La segunda iguala el peso de los países; no controla todas las características ni establece causas.'},
    adjusted:{x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',z:'edad',q:'¿Qué diferencia de satisfacción vital se observa al comparar ambos grupos con la misma distribución de edad?',read:'Compare las medias ajustadas y el intervalo de su diferencia. Dependen del modelo y de la población de referencia; no son efectos causales.'},
    ordinal:{x:'edad',y:'polintr',q:'¿Se relaciona la edad con el interés por la política?',read:'Revise primero el diagnóstico de pendientes iguales. Si se rechaza, no interprete la razón de odds común; consulte las pendientes por umbral.'},
    holdout:{x:'edad',y:'stflife',q:'¿Ayuda la edad a predecir la satisfacción vital fuera de la muestra de entrenamiento?',read:'Un RMSE relativo inferior a 1 mejora la referencia en la partición de prueba. No prueba capacidad predictiva externa.'},
    cluster:{x:'ppltrst',y:'stflife',k:'3',q:'¿Son estables tres segmentos basados en confianza y satisfacción vital?',read:'El ARI cercano a 1 indica mayor coincidencia entre particiones; cercano a 0, coincidencia similar al azar. No demuestra que existan tres tipos sociales.'},
    claim:{y:'stflife',dir:'gt',threshold:'5',margin:'0',q:'¿Supera la satisfacción vital media el punto medio de la escala (5)?',read:'Compruebe si todo el IC95 queda por encima del umbral. Si lo cruza, la afirmación no queda respaldada; no significa que la media sea exactamente 5.'},
    distribution:{x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',low:'2',high:'8',q:'¿Cómo se distribuye la satisfacción vital entre hombres y mujeres, más allá de la media?',read:'Compare la distribución completa y las bandas 0–2, 3–7 y 8–10 (cortes ilustrativos). Las diferencias entre bandas se contrastan con Holm; no constituyen un índice de polarización.'},
    equivGap:{x:'sexo',y:'fuma',a:'Hombre',b:'Mujer',event:'Sí',eqmargin:'5',q:'¿Son prácticamente equivalentes los porcentajes de fumadores de hombres y mujeres con un margen de ±5 puntos?',read:'La equivalencia exige que todo el IC90 esté dentro de −5 y +5 puntos y que p TOST < 0,05. El margen es ilustrativo, no una recomendación universal; justifíquelo antes de analizar.'},
    decomposition:{x:'sexo',y:'stflife',a:'Mujer',b:'Hombre',c1:'edad',c2:'estudios',c3:'',q:'¿Qué parte de la brecha de satisfacción vital se asocia con diferencias observadas de edad y estudios?',read:'La brecha total se descompone en dos componentes en unidades de la escala. El residual no mide discriminación ni causas; los componentes dependen del modelo.'}
  };
  const purpose={cross:'Compara porcentajes de respuesta entre grupos.',corr:'Comprueba si dos medidas tienden a subir o bajar juntas.',groups:'Compara la satisfacción media entre varios grupos.',countries:'Compara países y muestra cuánta incertidumbre hay en sus puestos.',gap:'Compara dos grupos, distinguiendo la influencia del peso de cada país.',adjusted:'Compara dos grupos teniendo en cuenta sus diferencias de edad.',ordinal:'Estudia una respuesta con categorías ordenadas, de menor a mayor interés.',holdout:'Comprueba si un modelo predice mejor que una referencia sencilla en datos reservados.',cluster:'Comprueba si al repetir el análisis aparecen agrupaciones parecidas.',claim:'Contrasta la media observada con una cifra de referencia.',distribution:'Compara cuántas personas se sitúan en los extremos y en el centro.',equivGap:'Comprueba si la diferencia es suficientemente pequeña según un margen elegido previamente.',decomposition:'Separa una diferencia total en la parte asociada a características observadas y la parte residual.'};
  let controlNumber=0;
  const controlLabel=(id,label)=>(id==='sv2-method'?'':'<em>'+String(++controlNumber).padStart(2,'0')+'</em>')+esc(label);
  const opt=(items,current)=>items.map(([v,l])=>'<option value="'+esc(String(v))+'"'+(String(v)===String(current)?' selected':'')+'>'+esc(String(l))+'</option>').join('');
  const sel=(id,label,items,current)=>'<div class="ctl"><label for="'+id+'">'+controlLabel(id,label)+'</label><select id="'+id+'">'+opt(items,current)+'</select></div>';
  const inp=(id,label,v)=>'<div class="ctl"><label for="'+id+'">'+controlLabel(id,label)+'</label><input id="'+id+'" type="number" step="any" value="'+v+'"></div>';
  const val=(id,fallback)=>$(id)?$(id).value:fallback;
  const reserved=c=>['id','idno','anweight','stratum','psu','essround','cntry','mode','fieldwork'].includes(c.k)||c.k.endsWith('_raw');
  const numeric=()=>st.ds.cols.filter(c=>!c.hidden&&c.type==='num'&&c.nuniq>1&&!reserved(c));
  const categorical=()=>st.ds.cols.filter(c=>!c.hidden&&c.type==='cat'&&c.nuniq>1&&c.nuniq<=12&&!reserved(c));
  const multiRound=()=>st.full&&st.full.byK.essround&&st.full.byK.essround.nuniq>1;
  // H12: ordinales declaradas como texto con orden explícito en el diccionario (3–11 niveles presentes) se codifican 1..m según ese orden.
  const ordText=c=>{if(c.measure!=='ordinal'||c.numericCandidate||!c.dicLevels)return null;const present=new Set(c.v.filter(v=>v!==null)),lv=c.dicLevels.filter(l=>present.has(l));return lv.length>=3&&lv.length<=11&&lv.length===present.size?lv:null;};
  const ordCodes=c=>{const lv=ordText(c);return lv?c.v.map(v=>v===null?null:lv.indexOf(v)+1):c.v.map(v=>v===null?null:Number(v));};
  const vars=cs=>cs.map(c=>[c.k,c.l||c.k]);
  function draw(preset){
    controlNumber=0;
    const read=(id,fallback)=>preset&&Object.prototype.hasOwnProperty.call(preset,id.slice(4))?preset[id.slice(4)]:val(id,fallback);
    if(!st.ds||!A.hasDesign()){ctl.innerHTML='<p class="hint">Se necesitan país, anweight, stratum y psu válidos.</p>';out.textContent='';last=null;return;}
    let m=read('sv2-method','cross'),x=read('sv2-x','sexo'),y=read('sv2-y','fuma'),a=read('sv2-a',''),b=read('sv2-b',''),z=read('sv2-z','edad');
    let t=read('sv2-threshold','5'),margin=read('sv2-margin','0'),dir=read('sv2-dir','gt');
    const continuous=['corr','ordinal','holdout','cluster'];
    let X=continuous.includes(m)?numeric():categorical(),Y=m==='cross'?categorical():m==='ordinal'?st.ds.cols.filter(c=>!c.hidden&&!reserved(c)&&c.nuniq>=3&&c.nuniq<=11&&(c.type==='num'||c.measure==='ordinal'&&(c.numericCandidate||ordText(c)))):numeric();
    if(m==='distribution'){X=X.concat(st.ctys.length>1?[st.ds.byK.cntry]:[]);Y=st.meta.ess?numeric().filter(c=>c.measure==='scale'&&c.nuniq<=21&&c.v.every(v=>v===null||Number.isInteger(v))):[];}
    if(m==='equivGap'){X=X.concat(st.ctys.length>1?[st.ds.byK.cntry]:[]);Y=st.meta.ess?numeric().filter(c=>['scale','quantitative'].includes(c.measure)).concat(categorical()):[];}
    if(m==='decomposition')Y=st.meta.ess?Y.filter(c=>['scale','quantitative'].includes(c.measure)):[];
    if(!X.some(c=>c.k===x))x=X[0]?.k||'';
    if(!Y.some(c=>c.k===y)||(['cross',...continuous].includes(m)&&x===y))y=Y.find(c=>c.k!==x)?.k||'';
    if(multiRound()){m='trend';Y=numeric();if(!Y.some(c=>c.k===y))y=Y[0]?.k||'';}
    else if(m==='trend')m='cross';
    let h=sel('sv2-method','Método',multiRound()?[['trend','Evolución por país y ronda']]:methods,m);
    const ex=st.meta.ess&&examples[m];
    h+=(ex?'<div class="step sv2-example"><span class="overline">Pregunta de ejemplo</span><p class="sv2-question">'+esc(ex.q)+'</p><p class="hint">'+esc(purpose[m])+' Ejemplo: '+esc((ex.countries||['ES']).map(A.CNAME).join(', '))+'.</p><button type="button" class="btn red" id="sv2-example">Probar ejemplo</button><p class="hint">Carga la pregunta y calcula. Después puede cambiar los controles.</p></div>':m==='trend'?'<p class="hint">Compare una misma pregunta en rondas y países comunes. Verifique la comparabilidad antes de calcular.</p>':'')+'<div class="step"><span class="overline">Personalice el análisis</span><p class="hint">Modifique las variables o los grupos para responder a su propia pregunta.</p></div>';
    if(!['countries','claim','trend'].includes(m))h+=sel('sv2-x',continuous.includes(m)?'Variable X':'Grupo / variable X',vars(X),x);
    h+=sel('sv2-y','Variable resultado Y',vars(Y.filter(c=>!['cross',...continuous].includes(m)||c.k!==x)),y);
    if(m==='cluster')h+=sel('sv2-k','Grupos k (preespecificado)',[2,3,4,5,6].map(k=>[k,k]),read('sv2-k','3'));
    if(m==='gap'||m==='adjusted'||m==='distribution'||m==='equivGap'||m==='decomposition'){
      const levels=[...new Set((st.ds.byK[x]?.v||[]).filter(v=>v!=null))].sort().map(v=>[v,v]);
      if(!levels.some(l=>l[0]===a))a=levels[0]?.[0]||'';
      if(!levels.some(l=>l[0]===b)||a===b)b=levels.find(l=>l[0]!==a)?.[0]||'';
      h+=sel('sv2-a','Grupo A',levels,a)+sel('sv2-b','Grupo B',levels.filter(l=>l[0]!==a),b);
    }
    if(m==='adjusted'){const Z=numeric().filter(c=>c.k!==y);if(!Z.some(c=>c.k===z))z=Z[0]?.k||'';h+=sel('sv2-z','Covariable numérica',vars(Z),z);}
    if(m==='decomposition'){
      const Z=numeric().filter(c=>['scale','quantitative'].includes(c.measure)).concat(categorical()).filter(c=>c.k!==x&&c.k!==y),choices=[['','Sin covariable']].concat(vars(Z));
      for(let j=1;j<=3;j++)h+=sel('sv2-c'+j,'Característica '+j,choices,read('sv2-c'+j,''));
      h+='<p class="hint">Selecciona de una a tres características antes de explorar. El análisis es asociativo, no causal.</p>';
    }
    if(m==='claim')h+=sel('sv2-dir','Afirmación', [['gt','Media mayor que umbral + margen'],['lt','Media menor que umbral − margen'],['equiv','Equivalencia con margen (TOST)']],dir)+inp('sv2-threshold','Umbral',Number(t)||0)+inp('sv2-margin','Margen sustantivo',Number(margin)||0);
    if(m==='distribution'){const choices=[['','Seleccione un corte']].concat([...new Set((st.full.byK[y]?.v||[]).filter(Number.isFinite))].sort((a,b)=>a-b).map(v=>[v,v]));h+=sel('sv2-low','Extremo inferior (≤)',choices,read('sv2-low',''))+sel('sv2-high','Extremo superior (≥)',choices,read('sv2-high',''))+'<p class="hint">Fija los cortes según el significado de la pregunta antes de explorar. No se calcula un índice de polarización.</p>';}
    if(m==='equivGap'){const cat=st.ds.byK[y]?.type==='cat';if(cat){const lv=[...new Set(st.ds.byK[y].v.filter(v=>v!=null))].sort().map(v=>[v,v]);h+=sel('sv2-event','Respuesta que se compara',lv,read('sv2-event',''));}h+=inp('sv2-eqmargin','Margen ±Δ ('+(cat?'puntos porcentuales':'unidades de Y')+')',Number(read('sv2-eqmargin','0'))||0)+'<p class="hint">Justifica y fija el margen antes de explorar. No demostrar diferencia no demuestra equivalencia.</p>';}
    if(m==='trend')h+='<label><input id="sv2-comparable" type="checkbox"> He verificado comparabilidad de pregunta, escala, universo, fechas y modo con los codebooks.</label>';
    ctl.innerHTML='<div class="panelhead"><span class="overline">Configuración</span></div>'+h+'<div class="row"><button type="button" class="btn red" id="sv2-run">Calcular</button><button type="button" class="btn" id="sv2-export" disabled>Ficha JSON</button></div>';
  }
  const table=(headers,rows)=>'<div class="datawrap"><table class="res"><thead><tr>'+headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const ci=r=>isFinite(r.lo)&&isFinite(r.hi)?f(r.lo,3)+' a '+f(r.hi,3):'—',eRow=(name,e)=>[name+(e.thin?' ⚠':''),f(e.m,3),f(e.se,3),e.noInference?'no estimable':ci(e)];
  // La tarjeta reutiliza la decisión editorial del mismo resultado, nunca un contraste nuevo.
  function summaryCard(method,r,context,rows){
    let metric='',label='',extra='',entry=null,scale=1;
    const num=(v,d=2)=>Number.isFinite(v)?f(v,d):'No estimable';
    switch(method){
      case 'cross':metric=num(r.v,3);label='Intensidad de asociación (0–1)';extra='Compare los porcentajes de respuesta de cada grupo en la tabla.';break;
      case 'corr':entry=r;label='Correlación (−1 a +1)';extra='El signo indica la dirección; valores cercanos a cero indican poca relación lineal.';break;
      case 'groups':{const ms=r.rows.filter(e=>Number.isFinite(e.m)).map(e=>e.m);metric=ms.length>1?num(Math.max(...ms)-Math.min(...ms)):'No estimable';label='Distancia entre las medias extremas (unidades)';extra='La comparación global no identifica qué pares difieren; consulte la tabla.';break;}
      case 'countries':entry=r.population;label='Media de personas ponderadas';extra='Media con igual peso por país: '+num(r.equal.m)+'. Consulte los intervalos de puesto.';break;
      case 'gap':entry=r.raw;label='Diferencia bruta A − B';extra='Con igual peso por país: '+num(r.equal.m)+'. No implica causalidad.';break;
      case 'adjusted':entry=r.gap;label='Diferencia ajustada A − B';extra='Comparación según el modelo y los casos completos, no causal.';break;
      case 'ordinal':metric=Number.isFinite(r.diagnostic.p)?r.diagnostic.p<.05?'No adecuado':'Sin rechazo':'No estimable';label='Diagnóstico del modelo';extra='Sin rechazo no significa que el supuesto sea correcto.';break;
      case 'holdout':metric=num(r.relativeRMSE,3);label='Error relativo de predicción';extra='Menor que 1: mejora la referencia en esta prueba. No es validación externa.';break;
      case 'cluster':metric=num(r.median,3);label='Acuerdo mediano entre agrupaciones';extra='1 = coincidencia perfecta; 0 = acuerdo esperado por azar.';break;
      case 'claim':entry=r.estimate;label='Media estimada';extra=r.verdict+'. Umbral: '+num(r.threshold)+'; margen: '+num(r.margin)+'.';break;
      case 'distribution':metric=String(r.rows.length);label='Grupos comparados';extra=r.rows.map(e=>e.label+': '+num(e.parts[0].m*100,1)+' % en el extremo inferior y '+num(e.parts[2].m*100,1)+' % en el superior').join('; ')+'. Consulte también el centro; no es un índice de polarización.';break;
      case 'equivGap':entry=r.estimate;scale=r.proportion?100:1;label='Brecha A − B'+(r.proportion?' (puntos porcentuales)':' (unidades)');extra='Margen ±'+num(r.margin*scale)+'. La equivalencia exige todo el IC90 dentro del margen.';break;
      case 'decomposition':entry=r.components[0];label='Brecha total A − B (unidades)';extra='La descomposición separa características observadas y residual. No mide causas ni discriminación.';break;
      case 'trend':metric=String(r.pairs.length);label='Comparaciones entre rondas';extra='Se comparan muestras independientes, no las mismas personas.';break;
    }
    if(entry)metric=num(entry.m*scale);
    const blocked=context.sensitivity?.blocked||context.fiabilidad?.state==='no',chips=[];
    if(Number.isFinite(r.n))chips.push('n = '+f(r.n,0));
    const ref=blocked?' (referencia)':'';
    if(entry&&method!=='equivGap'&&method!=='claim'&&Number.isFinite(entry.lo)&&Number.isFinite(entry.hi))chips.push('IC 95 %'+ref+': '+num(entry.lo*scale)+' a '+num(entry.hi*scale));
    if((method==='equivGap'||method==='claim')&&Number.isFinite(r.lo)&&Number.isFinite(r.hi))chips.push('IC '+(method==='equivGap'?90:r.level)+' %'+ref+': '+num(r.lo*scale)+' a '+num(r.hi*scale));
    const p0=method==='groups'?r.test.p:['cross','corr'].includes(method)?r.p:['gap','adjusted'].includes(method)?entry?.p:method==='ordinal'?r.diagnostic.p:null;
    if(Number.isFinite(p0))chips.push('p'+(method==='ordinal'?' del diagnóstico':'')+ref+' '+A.fp(p0));
    if(Number.isFinite(r.pTOST)&&(method==='equivGap'||method==='claim'))chips.push('p TOST'+ref+' '+A.fp(r.pTOST));
    if(context.fiabilidad)chips.push('Fiabilidad: '+context.fiabilidad.label.toLowerCase());
    if(blocked){metric=context.fiabilidad?.state==='no'?'No estimable':'No concluyente';label='Decisión de publicación';extra=context.sensitivity?.blocked?context.sensitivity.notice:'Consulte las estimaciones disponibles y las limitaciones.';}
    return '<div class="headline sv2-headline"><div class="kick">Resultado principal · análisis exploratorio</div><div class="big'+(blocked||method==='ordinal'?' caution':'')+'">'+esc(metric)+'<small>'+esc(label)+'</small></div><p class="lead">'+esc(rows[0].text)+'</p><p>'+esc(extra)+'</p><div class="chips">'+chips.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div><p class="universe">'+esc(context.scope)+' · respuestas válidas. Revise las cautelas antes de publicar.</p><div class="sv2-editorial"><button type="button" class="contarlo-btn" aria-haspopup="dialog">Cómo contarlo ↗</button></div></div>';
  }
  function detailSections(html){
    const tmp=document.createElement('template');tmp.innerHTML=html;
    const result=document.createElement('div');result.className='panel d results sv2-details';
    result.innerHTML='<div class="overline">Resultados del análisis</div>';
    let section=null,count=0,hasTable=false;
    const start=title=>{section=document.createElement('section');section.className='rsec';const h=document.createElement('h3');h.className='rsec-h';h.innerHTML='<em>'+String(++count).padStart(2,'0')+'</em>'+esc(title);section.append(h);result.append(section);hasTable=false;};
    for(const node of [...tmp.content.children]){
      if(node.tagName==='H3'){start(node.textContent);continue;}
      const table=node.classList.contains('datawrap');
      if(!section)start('Contraste y estimaciones');else if(table&&hasTable)start('Comparaciones y cifras de detalle');else if(node.tagName==='DETAILS')start('Reproducibilidad');
      section.append(node);if(table)hasTable=true;
    }
    return result;
  }
  function rankChart(r){
    const k=r.ranking.k;if(k<2)return '<p class="hint">Un solo país: descripción sin ranking comparativo.</p>';
    return '<figure class="rank-chart"><figcaption><b>Intervalos simultáneos de puesto (95 %)</b> · 1 = media mayor</figcaption><div style="display:grid;grid-template-columns:minmax(5rem,1fr) 2fr;gap:6px;align-items:center;margin:12px 0">'+r.rows.map(e=>{
      const x=v=>100*(v-1)/(k-1),lo=x(e.best),hi=x(e.worst),p=x(e.rank);
      return '<span>'+esc(A.CNAME(e.label))+'</span><svg aria-hidden="true" viewBox="-4 0 108 12" style="width:100%;height:18px;overflow:visible"><line x1="0" x2="100" y1="6" y2="6" stroke="#ddd"/><line x1="'+lo+'" x2="'+hi+'" y1="6" y2="6" stroke="#555" stroke-width="2"/><circle cx="'+p+'" cy="6" r="3" fill="#b60024"/></svg>';
    }).join('')+'<span></span><span style="display:flex;justify-content:space-between"><span>1</span><span>'+k+'</span></span></div><p class="hint">Punto: puesto puntual; segmento: intervalo simultáneo, no distribución de probabilidad. Los empates exactos comparten el mejor puesto correspondiente.</p></figure>';
  }
  function refR(method,x,y,a,b,z){
    const header=['library(survey)','options(survey.lonely.psu="fail")','# Cargue la misma tabla CSV y ajuste los países aquí.','datos <- read.csv("data/ess11_europa.csv", na.strings=c("", "NA"))','datos <- subset(datos, cntry %in% '+A.rv(st.ctys)+')','datos$h <- interaction(datos$cntry, datos$stratum, drop=TRUE)','des <- svydesign(ids=~psu, strata=~h, weights=~anweight, nest=TRUE, data=datos)'];
    // Code uses synthetic column names, never interpolates untrusted identifiers as R code.
    const X='datos[['+A.rs(x)+']]',Y='datos[['+A.rs(y)+']]';
    header.splice(4,0,'# Si se importó otro CSV, sustituya la ruta anterior.');
    header.splice(header.length-1,0,'datos$Y <- '+Y,...(x?['datos$X <- '+X]:[]));
    if(method==='cross')header.push('svychisq(~X+Y, des, statistic="F")');
    if(method==='corr')header.push('des <- update(des, XX=X^2, YY=Y^2, XY=X*Y)','m <- svymean(~X+Y+XX+YY+XY, des, na.rm=TRUE)','svycontrast(m, quote((XY-X*Y)/sqrt((XX-X^2)*(YY-Y^2))))');
    if(method==='groups')header.push('des <- update(des, G=factor(X))','fit <- svyglm(Y~G, des)','regTermTest(fit, ~G, df=degf(des))','# Medias por dominio y covarianza:','by <- svyby(~Y, ~G, des, svymean, na.rm=TRUE, covmat=TRUE)','# Todos los pares: IC simultáneo Bonferroni y p ajustado de Holm (gl = degf(des)).','k <- length(coef(by)); pr <- combn(k, 2); m <- ncol(pr)','res <- t(apply(pr, 2, function(i) { cc <- rep(0, k); cc[i[1]] <- 1; cc[i[2]] <- -1; e <- svycontrast(by, cc); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); q <- qt(1-.05/(2*m), degf(des)); c(est=est, se=se, lo=est-q*se, hi=est+q*se, p=2*pt(-abs(est/se), degf(des))) }))','cbind(par=apply(pr, 2, paste, collapse="-"), round(res, 4), p_holm=round(p.adjust(res[, "p"], "holm"), 4))');
    if(method==='countries')header.push('by <- svyby(~Y, ~cntry, des, svymean, na.rm=TRUE, covmat=TRUE)','svycontrast(by, rep(1/length(coef(by)), length(coef(by))))','svymean(~Y, des, na.rm=TRUE)','# Rangos simultáneos de Bonferroni; gl = mínimo de los gl nacionales del par.','k <- length(coef(by)); m <- k*(k-1)/2','dfc <- sapply(as.character(by$cntry), function(cn) degf(subset(des, cntry == cn)))','sig <- matrix(0, k, k); if (k > 1) for (i in seq_len(k-1)) for (j in seq.int(i+1,k)) { cc <- rep(0, k); cc[i] <- 1; cc[j] <- -1; e <- svycontrast(by, cc); se <- as.numeric(SE(e)); df0 <- min(dfc[i],dfc[j]); if (!is.finite(se) || se <= 0 || df0 < 1) next; q <- qt(1-.05/(2*m), df0); lo <- coef(e)-q*se; hi <- coef(e)+q*se; if (lo > 0) sig[i,j] <- 1 else if (hi < 0) sig[j,i] <- 1 }','data.frame(cntry=by$cntry, puesto=rank(-coef(by), ties.method="min"), mejor=1+colSums(sig), peor=k-rowSums(sig))');
    if(method==='gap')header.push('des <- update(des, G=factor(X, levels=c('+A.rs(a)+','+A.rs(b)+')))','sub <- subset(des, !is.na(G))','by <- svyby(~Y, ~cntry+G, sub, svymean, na.rm=TRUE, covmat=TRUE)','# Brecha por país (A − B) y brecha estandarizada con países de igual peso:','K <- length(unique(by$cntry))','cc <- ifelse(as.character(by$G) == '+A.rs(a)+', 1, -1)','for (cn in unique(by$cntry)) print(svycontrast(by, ifelse(by$cntry == cn, cc, 0)))','svycontrast(by, cc / K)','# Brecha bruta poblacional:','raw <- svyby(~Y, ~G, sub, svymean, na.rm=TRUE, covmat=TRUE)','svycontrast(raw, ifelse(as.character(raw$G) == '+A.rs(a)+', 1, -1))');
    if(method==='claim')header.push('e <- svymean(~Y, des, na.rm=TRUE)','confint(e, df=degf(des))','# Para equivalencia (TOST), compare el IC 90% con los márgenes preespecificados.','confint(e, level=.90, df=degf(des))');
    if(method==='trend'){
      const hi=header.findIndex(s=>s.startsWith('datos$h'));
      header.splice(hi,1,'# Filtro efectivo: solo países con al menos una respuesta válida de Y en todas las rondas.','ok <- tapply(!is.na(datos[['+A.rs(y)+']]), list(datos$cntry, datos$essround), any)','comunes <- rownames(ok)[apply(ok, 1, function(v) all(!is.na(v) & v))]','datos <- subset(datos, cntry %in% comunes)','datos$h <- interaction(datos$essround, datos$cntry, datos$stratum, drop=TRUE)');
      header.push('# Rondas independientes; gl por dominio país-ronda y, en cada cambio, el menor de los dos.','by <- svyby(~Y, ~cntry+essround, des, svymean, na.rm=TRUE, covmat=TRUE)','dfd <- sapply(seq_len(nrow(by)), function(i) degf(subset(des, cntry == by$cntry[i] & essround == by$essround[i])))','res <- NULL','for (cn in unique(by$cntry)) { i <- which(by$cntry == cn); for (j in i[-1]) { cc <- rep(0, nrow(by)); cc[j] <- 1; cc[i[1]] <- -1; e <- svycontrast(by, cc); res <- rbind(res, data.frame(cntry = cn, desde = by$essround[i[1]], hasta = by$essround[j], est = as.numeric(coef(e)), se = as.numeric(SE(e)), gl = min(dfd[i[1]], dfd[j]))) } }','m <- nrow(res); q <- qt(1 - .05 / (2 * m), res$gl)   # IC simultáneo Bonferroni sobre todos los cambios','res$lo <- res$est - q * res$se; res$hi <- res$est + q * res$se','res$p <- 2 * pt(-abs(res$est / res$se), res$gl); res$p_holm <- p.adjust(res$p, "holm")','print(res)');}
    if(method==='adjusted')header.push('des <- update(des, G=factor(X, levels=c('+A.rs(b)+','+A.rs(a)+')), Z=datos[['+A.rs(z)+']])','sub <- subset(des, !is.na(G) & !is.na(Y) & !is.na(Z))','fit <- svyglm(Y~G*Z'+(st.ctys.length>1?'+factor(cntry)':'')+', sub)','summary(fit)','# Promedie las predicciones bajo A y B con los pesos del mismo conjunto de casos completos.');
    if(method==='ordinal')header.push('sub <- subset(des, !is.na(X) & !is.na(Y))','x <- sub$variables$X; w <- weights(sub); mu <- weighted.mean(x,w); sd <- sqrt(weighted.mean((x-mu)^2,w))','sub <- update(sub, Yo=ordered(Y'+(ordText(st.ds.byK[y])?', levels=' + A.rv(ordText(st.ds.byK[y])):'')+'), Xz=(X-mu)/sd)','fit <- svyolr(Yo~Xz, sub)','summary(fit)','# Diagnóstico de pendientes acumulativas: varianza conjunta de las influencias por PSU.','K <- length(levels(sub$variables$Yo)); ok <- complete.cases(datos[,c("X","Y")])','Z <- matrix(0,nrow(datos),K-1); slopes <- numeric(K-1); Xmat <- cbind(1,sub$variables$Xz)','for (j in seq_len(K-1)) { yy <- as.integer(sub$variables$Yo)>j; g <- glm(yy~sub$variables$Xz,weights=w,family=quasibinomial()); p0 <- fitted(g); bread <- solve(crossprod(Xmat,(w*p0*(1-p0))*Xmat)); slopes[j] <- coef(g)[2]; Z[ok,j] <- (yy-p0)*drop(Xmat%*%bread[,2]) }','colnames(Z) <- paste0("inf",seq_len(K-1)); for (nm in colnames(Z)) des$variables[[nm]] <- Z[,nm]','V <- vcov(svytotal(reformulate(colnames(Z)),des)); A <- cbind(-1,diag(K-2)); b <- drop(A%*%slopes); Vd <- A%*%V%*%t(A); q <- K-2; Fw <- drop(crossprod(b,solve(Vd,b)))/q; gl <- degf(des)-K+1; pdiag <- pf(Fw,q,gl,lower.tail=FALSE)','print(c(F=Fw,gl1=q,gl2=gl,p=pdiag)); print(slopes)');
    if(method==='holdout'||method==='cluster')return '# Reproducción exacta: motor JavaScript Survey2 con semilla fija; la referencia R de este procedimiento no se ha implementado.';
    return header.join('\n');
  }
  function calculate(){
    last=null;out.textContent='';$('sv2-export').disabled=true;
    try{
      let method=val('sv2-method'),x=val('sv2-x',''),y=val('sv2-y'),a=val('sv2-a',''),b=val('sv2-b',''),z=val('sv2-z','');
      const col=k=>st.ds.byK[k]?.v,d=method==='trend'?{n:st.ds.n}:M.design(col('anweight'),col('stratum'),col('psu'),col('cntry'));
      let r,h='';
      if(method==='cross'){
        r=M.cross(d,col(x),col(y));h='<h3>Rao–Scott F de segundo orden</h3><p>F = '+f(r.F,3)+' · gl = '+f(r.df1,2)+', '+f(r.df2,2)+' · p '+A.fp(r.p)+' · V de Cramér ponderada (descriptiva) = '+f(r.v,3)+'</p>'+table(['X','Y','n','% total','% dentro de X'],r.cells.map(c=>[c.x,c.y,c.n,f(c.prop*100,1),f(c.rowProp*100,1)]));
      }else if(method==='corr'){
        r=M.correlation(d,col(x),col(y));h='<h3>Correlación Pearson ponderada</h3>'+table(['r','EE','IC 95%','p','n Kish'],[[f(r.m,3),f(r.se,3),ci(r),A.fp(r.p),f(r.kish,0)]])+'<p class="hint">IC delta en escala Fisher; solo es interpretable si la aproximación métrica y la relación lineal son razonables.</p>';
      }else if(method==='groups'){
        r=M.groups(d,col(y),col(x));h='<h3>Medias y contrastes de diseño</h3><p>Wald F = '+f(r.test.stat,3)+' · p '+A.fp(r.test.p)+'</p>'+table(['Grupo','Media','EE','IC 95%','n'],r.rows.map(e=>[...eRow(e.label,e),e.n]))+table(['Diferencia A − B','Estimación','EE','IC simultáneo Bonferroni','p Holm'],r.pairs.map(e=>[...eRow(e.a+' − '+e.b,e),A.fp(e.pHolm)]));
      }else if(method==='countries'){
        r=M.countries(d,col(y));h='<h3>Dos estimandos distintos</h3>'+table(['Estimando','Media','EE','IC 95%'],[eRow('Personas ponderadas',r.population),eRow('Países con peso igual',r.equal)])+rankChart(r)+table(['País','Media','EE','IC 95%','Puesto puntual','Posición posible (95% familiar)','n'],r.rows.map(e=>[...eRow(A.CNAME(e.label),e),r.ranking.k>1?e.rank+(e.tied?' (empate)':''):'—',r.ranking.k>1?e.best+'–'+e.worst:'—',e.n]))+'<p class="hint">Rangos conservadores de posiciones: se cuentan diferencias simultáneas en todos los pares (Bonferroni). No son un ranking exacto.'+(r.ranking.nonEstimablePairs?' '+r.ranking.nonEstimablePairs+' pares no estimables de '+r.ranking.pairs+'; no se establece su orden.':'')+'</p>';
      }else if(method==='gap'){
        r=M.standardizedGap(d,col(y),col(x),a,b);h='<h3>Brecha '+esc(a)+' − '+esc(b)+'</h3>'+table(['Estimando','Diferencia','EE','IC 95%'],[eRow('Bruta, poblacional',r.raw),eRow('Intra-país, países con peso igual',r.equal)])+table(['País','Brecha','EE','IC 95%','n A/B'],r.rows.map(e=>[...eRow(A.CNAME(e.label),e),e.nA+'/'+e.nB]))+'<p class="hint">La estandarización iguala la composición por país de los dos grupos; no controla otras covariables ni identifica causalidad.</p>';
      }else if(method==='adjusted'){
        r=M.adjustedMeans(col('anweight'),col('stratum'),col('psu'),col('cntry'),col(y),col(x),a,b,col(z));
        h='<h3>Medias ajustadas · interacción grupo × covariable</h3>'+table(['Estimando','Media o diferencia','EE','IC 95%'],[eRow(a,r.A),eRow(b,r.B),eRow(a+' − '+b,r.gap)])+'<p class="hint">Modelo lineal con interacción y efectos fijos de país. Predicciones estandarizadas a la distribución observada ponderada de covariable y país en casos completos, tratada como fija. Asociación condicionada; no causal. No verifica la forma funcional ni incorpora la incertidumbre de la distribución de referencia.</p>';
      }else if(method==='ordinal'){
        r=M.ordinal(d,ordCodes(st.ds.byK[y]),col(x));h='<h3>Modelo de odds proporcionales con diseño</h3><p><b>'+esc(r.diagnostic.p<.05?'El diagnóstico rechaza pendientes iguales: no interprete la OR común.':'El diagnóstico no rechaza pendientes iguales; no demuestra el supuesto.')+'</b></p>'+table(['OR por una DE de X','IC 95%','p del diagnóstico'],[r.diagnostic.p<.05?['no interpretable (pendientes distintas)','—',A.fp(r.diagnostic.p)]:[f(r.oddsRatio,3),f(r.orLo,3)+' a '+f(r.orHi,3),A.fp(r.diagnostic.p)]])+table(['Umbral Y >','Pendiente logística'],r.thresholdSlopes.map((b,i)=>[r.levels[i],f(b,3)]))+(ordText(st.ds.byK[y])?'<p class="hint">Codificación 1…m según el orden del diccionario: '+esc(ordText(st.ds.byK[y]).join(' < '))+'.</p>':'')+'<p class="hint">Ajuste ponderado, errores de Taylor y diagnóstico de igualdad de pendientes mediante covarianza conjunta por PSU. La codificación numérica debe respetar el orden de las categorías. Modelo univariable, no causal.</p>';
      }else if(method==='holdout'){
        r=M.holdout(d,col(y),col(x));h='<h3>Validación predictiva interna por conglomerados</h3>'+table(['Entrenamiento','Prueba','RMSE prueba ponderado','RMSE baseline','RMSE relativo'],[[r.train,r.test,f(r.rmse,3),f(r.baselineRMSE,3),f(r.relativeRMSE,3)]])+'<p class="hint">Se retienen PSU completas de cada estrato (aprox. 25%); modelo lineal y baseline entrenados exclusivamente en el resto. No utilice esta misma prueba para elegir predictores. No equivale a validación externa temporal o geográfica.</p>';
      }else if(method==='cluster'){
        r=M.clusterStability(d,col(x),col(y),Number(val('sv2-k')));h='<h3>Estabilidad exploratoria de segmentos</h3>'+table(['k','Entrenamiento','Prueba','ARI mediana','Rango ARI','Réplicas válidas'],[[r.k,r.train,r.test,f(r.median,3),f(r.min,3)+' a '+f(r.max,3),r.replicates]])+'<p class="hint">K-means ponderado en dos variables tipificadas con entrenamiento, 12 remuestreos de PSU dentro de estrato y comparación de particiones en PSU de prueba mediante índice de Rand ajustado (descriptivo, no ponderado). No demuestra tipos sociales reales ni segmentos poblacionales: el ARI es de la muestra, k se fijó de antemano (si se eligió tras explorar, el resultado es solo exploratorio) y solo intervienen dos variables.</p>';
      }else if(method==='trend'){
        if(!$('sv2-comparable').checked)throw Error('Documente la comparabilidad antes de interpretar una evolución.');
        r=M.trend(col('anweight'),col('stratum'),col('psu'),col('cntry'),col('essround'),col(y));d.df=r.df;
        h='<h3>Evolución en muestras independientes</h3>'+table(['País','Ronda','Media','EE','IC 95%','n'],r.rows.map(e=>[A.CNAME(e.country)+(e.thin?' ⚠':''),e.round,f(e.m,3),f(e.se,3),ci(e),e.n]))+table(['País','Rondas','Cambio','EE','IC simultáneo Bonferroni','p Holm'],r.pairs.map(e=>[A.CNAME(e.country),e.from+' → '+e.to,f(e.m,3),f(e.se,3),ci(e),A.fp(e.pHolm)]))+'<p class="hint">Países excluidos por falta de datos comunes: '+esc(r.excluded.join(', ')||'ninguno')+'. La ronda no equivale al año exacto de entrevista; no es seguimiento longitudinal.</p>';
      }else if(method==='distribution'){
        if(!st.meta.ess)throw Error('Esta primera versión requiere el diccionario ESS integrado.');
        const l=val('sv2-low',''),u=val('sv2-high','');if(l===''||u==='')throw Error('Seleccione ambos cortes sustantivos.');
        r=M.distribution(d,col(y),col(x),a,b,Number(l),Number(u),[...new Set(st.full.byK[y].v.filter(Number.isFinite))],x==='cntry');
        const pct=p=>f(p*100,1)+' %',bounds=e=>e.noInference?'no estimable':pct(e.lo)+' a '+pct(e.hi),names={inferior:'≤ '+l,central:'Entre '+l+' y '+u+' (sin extremos)',superior:'≥ '+u};
        h='<h3>Distribución de respuestas ponderadas</h3>'+table(['Respuesta',...r.rows.map(e=>e.label)],r.levels.map((v,i)=>[v,...r.rows.map(e=>pct(e.distribution[i].prop))]))+r.rows.map(e=>'<p><b>'+esc(e.label)+'</b> · '+e.n+'/'+e.nSelected+' respuestas válidas, cobertura ponderada '+pct(e.coverage)+' · '+e.psu+' PSU</p><div role="img" aria-label="'+esc('Distribución de '+e.label)+'" style="display:flex;width:100%;height:18px">'+e.distribution.map((v,i)=>'<span title="'+esc(v.value+': '+pct(v.prop))+'" style="width:'+v.prop*100+'%;background:hsl('+Math.round(220-i*180/Math.max(1,r.levels.length-1))+' 45% 45%);border-right:1px solid white"></span>').join('')+'</div>').join('')+table(['Grupo','Banda','% válido','IC 95%'],r.rows.flatMap(e=>e.parts.map(q=>[e.label,names[q.band],pct(q.m),bounds(q)])))+table(['A − B','Diferencia (pp)','IC simultáneo Bonferroni (pp)','p Holm'],r.pairs.map(q=>[names[q.band],f(q.m*100,1),q.noInference?'no estimable':f(q.lo*100,1)+' a '+f(q.hi*100,1),A.fp(q.pHolm)]))+'<p class="hint">La cobertura indicada es sobre filas seleccionadas, no sobre un universo elegible acreditado. Concentración en extremos no equivale a conflicto social ni demuestra bimodalidad. Los cortes deben justificarse antes de explorar.</p>';
      }else if(method==='equivGap'){
        if(!st.meta.ess)throw Error('Esta primera versión requiere el diseño ESS integrado.');
        if(x===y)throw Error('Elige una respuesta distinta de la variable de grupo.');
        const prop=st.ds.byK[y].type==='cat',event=val('sv2-event',''),mul=prop?100:1,delta=Number(val('sv2-eqmargin'))/mul;
        const yy=prop?col(y).map(v=>v==null?null:Number(v===event)):col(y);r=M.gapEquivalence(d,yy,col(x),a,b,delta,prop,x==='cntry');r.event=prop?event:null;
        const en=r.estimate,unit=prop?' pp':'',fmt=v=>Number.isFinite(v)?f(v*mul,3)+unit:'—',bounds=(lo,hi)=>Number.isFinite(lo)&&Number.isFinite(hi)?fmt(lo)+' a '+fmt(hi):'no estimable';
        const dif=Number.isFinite(en.p)?en.p<.05?'Diferencia detectable':'Diferencia no demostrada':'No estimable';
        h='<h3>'+esc(r.verdict)+'</h3>'+table(['Brecha A − B','Margen ±Δ','IC 90% (TOST)','p TOST','IC 95% (diferencia)','Contraste de diferencia'],[[fmt(en.m),fmt(delta),bounds(r.lo,r.hi),Number.isFinite(r.pTOST)?A.fp(r.pTOST):'—',bounds(en.lo,en.hi),dif+(Number.isFinite(en.p)?' · '+A.fp(en.p):'')]])+table(['Grupo','Estimación','n','PSU'],r.rows.map(e=>[e.label,prop?f(e.m*100,1)+' %':f(e.m,3),e.n,e.psu]))+'<p class="hint">Se prueban ambas hipótesis unilaterales (p máximo; sin ajuste adicional para una brecha). La equivalencia exige IC90 estrictamente dentro de ±Δ. No demostrar equivalencia no demuestra una diferencia importante. Una diferencia detectable puede ser prácticamente equivalente.</p>';
        if(!r.noInference){const mx=Math.max(delta,Math.abs(r.lo),Math.abs(r.hi)),at=v=>50+50*v/mx;h+='<svg role="img" aria-label="IC 90% de la diferencia y banda de equivalencia" viewBox="-4 0 108 20" style="width:100%;height:44px"><rect x="'+at(-delta)+'" width="'+(at(delta)-at(-delta))+'" y="2" height="16" fill="#ddd"/><line x1="50" x2="50" y1="0" y2="20" stroke="#888"/><line x1="'+at(r.lo)+'" x2="'+at(r.hi)+'" y1="10" y2="10" stroke="#444" stroke-width="2"/><circle cx="'+at(en.m)+'" cy="10" r="3" fill="#b60024"/></svg><p class="hint">Banda gris: ±Δ; punto: brecha; segmento: IC90.</p>';}
      }else if(method==='decomposition'){
        if(!st.meta.ess)throw Error('Esta primera versión requiere el diccionario ESS integrado.');
        const keys=[1,2,3].map(j=>val('sv2-c'+j,'')).filter(Boolean);if(new Set(keys).size!==keys.length)throw Error('No repita características.');
        r=M.decomposition(d,col(y),col(x),a,b,keys.map(k=>({name:k,v:col(k),categorical:st.ds.byK[k].type==='cat'})));r.covariates=keys;
        const names={total:'Brecha total A − B',caracteristicas:'Asociada a características observadas',residual:'Residual de la descomposición'};
        h='<h3>Descomposición de la brecha · '+esc(a)+' − '+esc(b)+'</h3>'+table(['Componente','Estimación','EE','IC 95% individual'],r.components.map(e=>eRow(names[e.component],e)))+table(['Grupo','Media ponderada (casos completos)','n completo / seleccionado','PSU'],r.rows.map(e=>[e.label,f(e.mean,3),e.n+'/'+e.nSelected,e.psu]))+'<p class="hint">Referencia: regresión lineal conjunta con indicador de grupo, excluido del vector común. La brecha total y ambos componentes se calculan sobre la misma base de casos completos. Los IC incorporan la covarianza conjunta mediante Taylor; gl mínimos residuales de los tres ajustes. El residual no mide discriminación ni causas, y la selección de características y la forma funcional pueden modificar los componentes.</p>'+(r.warnings.length?'<p class="hint">'+esc(r.warnings.join(' '))+'</p>':'');
      }else{
        let m=M.means(d,[col(y)]),e=M.contrast(m,[1]),threshold=Number(val('sv2-threshold')),margin=Number(val('sv2-margin')),direction=val('sv2-dir'),sc=M.sensitivity(m,[1]);r={...M.claim(e,threshold,margin,direction),estimate:{...e,sensitivity:sc},conservativeEquivalence:M.claim(sc,threshold,margin,direction),n:m.n[0],threshold,margin,direction};
        h='<h3>'+esc(r.verdict)+'</h3>'+table(['Media estimada','IC '+r.level+'%','Umbral','Margen'],[[f(e.m,3),ci(r),f(threshold,3),f(margin,3)]])+'<p class="hint">Evalúa una hipótesis numérica explícita, no la veracidad general de un titular. Los resultados son preliminares si los márgenes se eligieron después de explorar los datos.</p>';
      }
      {const rs=[...(r.rows||[]),...(r.pairs||[]),...(r.components||[])],thin=rs.filter(e=>e.thin).length,noInf=rs.filter(e=>e.noInference).length;
        if(rs.some(e=>e.pHolm!==undefined))h+='<p class="hint"><b>Comparaciones múltiples</b>: el p ajustado es el de Holm (control del error global por familia; uniformemente menos conservador que Bonferroni). Los intervalos simultáneos son de Bonferroni, de modo que un intervalo puede incluir el cero cuando el p de Holm es inferior a 0,05.</p>';
        if(thin)h+='<p class="hint"><b>⚠ Base escasa</b> en '+thin+' fila(s): menos de '+M.MIN_N+' casos válidos o menos de '+M.MIN_PSU+' PSU con datos en el dominio. Los grados de libertad son los del diseño completo; trate esas estimaciones como inestables.</p>';
        if(noInf)h+='<p class="hint"><b>Sin inferencia</b> en '+noInf+' fila(s): el error típico no es estimable (por ejemplo, variable constante en el dominio). La media se muestra, sin intervalo ni p, y el resto de filas se calcula con normalidad.</p>';}
      {const un=[y,x,z].filter((k,i,arr)=>k&&arr.indexOf(k)===i).map(k=>st.ds.byK[k]).filter(c=>c&&c.universe).map(c=>'«'+c.l+'»: '+c.universe+'.');
        if(un.length)h+='<p class="hint"><b>Universo de la variable</b>. '+esc(un.join(' '))+' Las cifras describen a esas personas y no a todas las residentes.</p>';
        if(r&&r.test&&r.test.noInference)h+='<p class="hint"><b>Contraste global no estimable</b>: '+esc(r.test.reason)+' Se conservan las medias, los intervalos y los pares estimables.</p>';}
      let estado;
      const sensitivity=window.Resultado.sensibilidadPublicacion(r);
      const domainWarnings=(r.warnings||[]).slice();
      if(sensitivity.rows.length){h+='<h3>Robustez frente a concentración de PSU</h3><p class="hint">Referencia: cifras anteriores con gl del diseño. Sensibilidad conservadora: misma varianza Taylor, gl mínimos de los dominios. '+esc(sensitivity.notice)+'</p>'+table(['Estimando / contraste','gl conservadores','IC / límites','p conservador'],sensitivity.rows.map(e=>[e.label,e.df??'—',Number.isFinite(e.lower)&&Number.isFinite(e.upper)?f(e.lower,3)+' a '+f(e.upper,3):'—',Number.isFinite(e.p)?A.fp(e.p):'—']));if(sensitivity.blocked)domainWarnings.push(sensitivity.notice);}
      if(sensitivity.rows.length&&(method==='distribution'||r.proportion))h+='<p class="hint">En la tabla de sensibilidad los límites están en escala de proporción (0–1); multiplique por 100 para obtener porcentajes o puntos porcentuales en diferencias.</p>';
      if(sensitivity.equivalence&&sensitivity.equivalence.level===90){const e=sensitivity.equivalence,m=r.proportion?100:1;h+=table(['TOST conservador','IC 90% ('+(r.proportion?'pp':'unidades de respuesta')+')','p TOST'],[[e.verdict,Number.isFinite(e.lo)&&Number.isFinite(e.hi)?f(e.lo*m,3)+' a '+f(e.hi*m,3):'No estimable',Number.isFinite(e.pTOST)?A.fp(e.pTOST):'—']]);}
      if(method==='countries'&&r.ranking.k>1)h+=table(['País','Puesto posible de referencia','Puesto posible conservador'],r.rows.map(e=>[A.CNAME(e.label),e.best+'–'+e.worst,e.conservativeBest+'–'+e.conservativeWorst]));
      if(sensitivity.blocked)h='<p class="hint"><b>Solo referencia, no confirmatoria.</b> '+esc(sensitivity.notice)+'</p>'+h;
      if(d.groups&&r.rows)r.rows.forEach(e=>{if(!Number.isFinite(e.psu))return;const national=method==='countries'||x==='cntry',total=[...d.groups.entries()].filter(([id])=>!national||JSON.parse(id)[0]===e.label).reduce((s,[,u])=>s+u.size,0);if(total&&e.psu<=total/2)domainWarnings.push(String(e.label)+': '+e.psu+' de '+total+' PSU con respuestas válidas; posible infracobertura de IC nominales en dominios concentrados (alerta descriptiva, no garantía).');});
      if(r.ranking?.nonEstimablePairs)domainWarnings.push(r.ranking.nonEstimablePairs+' pares de países no estimables; no se establece su orden.');
      {const R=window.Resultado,cols=[y,x,z,...(r.covariates||[])].filter((k,i,arr)=>k&&arr.indexOf(k)===i).map(k=>st.ds.byK[k]).filter(Boolean),rs2=[...(r.rows||[]),...(r.pairs||[]),...(r.components||[])],
        fi=R.fiabilidad({thin:rs2.filter(e=>e.thin).length,noInf:rs2.filter(e=>e.noInference).length,noInference:!!r.noInference||!!(r.test&&r.test.noInference&&!rs2.some(e=>!e.noInference)),n:r.n,avisos:domainWarnings,
          ordinales:cols.filter(c=>c.type==='num'&&c.measure==='ordinal').map(c=>c.l),universos:cols.filter(c=>c.universe).map(c=>({nombre:c.l,universo:c.universe.replace(/\s*\(.*$/,'')}))});
        h+='<p class="hint"><b>Fiabilidad: '+esc(fi.label.toLowerCase())+'</b>'+(fi.why.length?' · '+esc(fi.why.join('; '))+'.':'.')+'</p>';
        let fam;
        if(r.pairs&&r.pairs.some(e=>e.pHolm!==undefined)){fam=R.familia(r.pairs.map(e=>e.pHolm));h+='<p class="hint">Familia de '+fam.m+' comparaciones (Holm): '+fam.significativos+' significativas'+(fam.noEstimables?', '+fam.noEstimables+' no estimables (no se cuentan como no significativas)':'')+'.</p>';}
        estado={fiabilidad:fi,decision:r.test&&r.test.p!==undefined?R.decision(r.test.p):undefined,familia:fam};}
      let code=refR(method,x,y,a,b,z);
      if(sensitivity.rows.length&&method!=='groups')code+='\n# Este script reproduce el análisis de referencia; la sensibilidad conservadora se presenta por separado en la consola y en el JSON.';
      if(method==='groups')code+='\n# Sensibilidad: recuento independiente de PSU y estratos válidos por grupo.\nvalid <- !is.na(datos$Y) & !is.na(datos$X)\nsupport <- sapply(by$G,function(g) { a <- datos[valid & as.character(datos$X)==as.character(g),]; nrow(unique(a[,c("h","psu")]))-length(unique(a$h)) })\nsc <- t(apply(pr,2,function(i) { cc <- rep(0,k);cc[i[1]]<-1;cc[i[2]]<- -1;e <- svycontrast(by,cc);est<-as.numeric(coef(e));se<-as.numeric(SE(e));df<-min(support[i],degf(des));if(df<=0||!is.finite(se)||se<=0)return(c(df=df,est=est,se=se,lo=NA,hi=NA,p=NA));q<-qt(1-.05/(2*m),df);c(df=df,est=est,se=se,lo=est-q*se,hi=est+q*se,p=2*pt(-abs(est/se),df)) }))\nprint(cbind(sc,p_holm=p.adjust(sc[,"p"],"holm",n=m)))';
      if(method==='distribution')code+='\nL <- '+r.low+'; U <- '+r.high+'\ndes <- update(des, G=factor(X, levels=c('+A.rs(a)+','+A.rs(b)+')), inferior=as.numeric(Y<=L), central=as.numeric(Y>L & Y<U), superior=as.numeric(Y>=U))\nsub <- subset(des, !is.na(G) & !is.na(Y))\nprint(prop.table(svytable(~Y+G, sub), 2))\ndf0 <- '+(x==='cntry'?'min(degf(subset(des,G=='+A.rs(a)+')),degf(subset(des,G=='+A.rs(b)+')))':'degf(des)')+'\n# Contrastes A − B por banda, familia preespecificada de tres; IC simultáneos Bonferroni.\nres <- t(sapply(c("inferior", "central", "superior"), function(k) { b <- svyby(reformulate(k), ~G, sub, svymean, covmat=TRUE); m <- coef(b); s <- SE(b); e <- svycontrast(b,c(1,-1)); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); if (any(m<=0 | m>=1 | s<=0) || !is.finite(se) || se<=0) return(c(est=est,se=NA,lo=NA,hi=NA,p=NA)); q <- qt(1-.05/6,df0); c(est=est,se=se,lo=est-q*se,hi=est+q*se,p=2*pt(-abs(est/se),df0)) }))\nprint(cbind(res,p_holm=p.adjust(res[,"p"],"holm",n=3)))';
      if(method==='equivGap')code+='\nDelta <- '+r.margin+'\ndes <- update(des, G=factor(X, levels=c('+A.rs(a)+','+A.rs(b)+')), Z='+ (r.proportion?'as.numeric(Y=='+A.rs(r.event)+')':'Y')+')\nby <- svyby(~Z, ~G, des, svymean, na.rm=TRUE, covmat=TRUE)\ne <- svycontrast(by,c(1,-1)); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); df <- '+(x==='cntry'?'min(degf(subset(des,G=='+A.rs(a)+')),degf(subset(des,G=='+A.rs(b)+')))':'degf(des)')+'\nif (!is.finite(se) || se<=0'+(r.proportion?' || any(coef(by)<=0 | coef(by)>=1)':'')+') { print("No estimable") } else { pL <- pt((est+Delta)/se,df,lower.tail=FALSE); pU <- pt((est-Delta)/se,df); print(c(est=est,se=se,df=df,pL=pL,pU=pU,pTOST=max(pL,pU),lo90=est-qt(.95,df)*se,hi90=est+qt(.95,df)*se,lo95=est-qt(.975,df)*se,hi95=est+qt(.975,df)*se,p_diferencia=2*pt(-abs(est/se),df))) }';
      if(method==='decomposition'){
        const cn=r.covariates.map((_,j)=>'C'+(j+1));
        code+='\n'+r.covariates.map((k,j)=>'datos$'+cn[j]+' <- '+(st.ds.byK[k].type==='cat'?'factor(datos[['+A.rs(k)+']])':'datos[['+A.rs(k)+']]')).join('\n')+'\ndatos$G <- factor(datos$X, levels=c('+A.rs(b)+','+A.rs(a)+'))\nform <- Y ~ '+cn.join(' + ')+'\nok <- complete.cases(datos[,c("Y","G",'+cn.map(A.rs).join(',')+')])\nfull <- svydesign(ids=~psu,strata=~h,weights=~anweight,nest=TRUE,data=datos)\nsub <- subset(full,ok)\nD <- droplevels(sub$variables); w <- weights(sub); A <- D$G == '+A.rs(a)+'\nX <- model.matrix(form,D); P <- cbind(X,grupo=as.numeric(A)); fit <- lm.wfit(P,D$Y,w); beta <- fit$coefficients; k <- ncol(X); bs <- beta[seq_len(k)]\nma <- colSums(X[A,,drop=FALSE]*w[A])/sum(w[A]); mb <- colSums(X[!A,,drop=FALSE]*w[!A])/sum(w[!A]); ya <- weighted.mean(D$Y[A],w[A]); yb <- weighted.mean(D$Y[!A],w[!A]); dx <- ma-mb\nest <- c(total=ya-yb,caracteristicas=sum(dx*bs)); est <- c(est,residual=est[1]-est[2])\nsg <- ifelse(A,1,-1); W <- ifelse(A,sum(w[A]),sum(w[!A])); IFd <- sg*(D$Y-ifelse(A,ya,yb))/W\nIFx <- sweep(X,2,mb,"-"); IFx[A,] <- sweep(X[A,,drop=FALSE],2,ma,"-"); IFx <- IFx*sg/W\nIFb <- (P%*%solve(crossprod(P,w*P)))[,seq_len(k),drop=FALSE]*fit$residuals\nIFc <- drop(IFx%*%bs+IFb%*%dx)\nfull$variables$iD <- full$variables$iC <- full$variables$iR <- rep(0,nrow(datos)); full$variables$iD[ok] <- IFd; full$variables$iC[ok] <- IFc; full$variables$iR[ok] <- IFd-IFc\nV <- vcov(svytotal(~iD+iC+iR,full)); df <- min(degf(subset(sub,G=='+A.rs(a)+'))-k+1,degf(subset(sub,G=='+A.rs(b)+'))-k+1,degf(sub)-k)\nse <- sqrt(diag(V)); q <- qt(.975,df); print(cbind(est,se,lo=est-q*se,hi=est+q*se)); print(V)';
      }
      const mi=A.missingInfo?A.missingInfo([y,x,z].filter(Boolean)):null;
      if(mi&&mi.notes.length)h+='<p class="hint"><b>Valores perdidos por motivo</b> ('+esc(mi.scope)+'). '+esc(mi.notes.join(' · '))+'.</p>';
      const commonRows=window.Resultado.filasAvanzadas(method,r);
      const commonResult=window.Resultado.resumen({metodo:method,n:r.n,nSeleccion:d.n,unidad:'filas',p:r.test?.p??r.p,descriptivo:!r.test&&r.p===undefined,fiabilidad:estado.fiabilidad,diseno:['holdout','cluster'].includes(method)?null:{peso:'anweight',estrato:'stratum',psu:'psu',gl:r.df??d.df,metodo:'Taylor',solitarias:'fail'},filas:commonRows,pares:r.pairs});
      commonResult.sensitivity=sensitivity;
      commonResult.publicationStatus=sensitivity.blocked?'noConfirmatorio':sensitivity.rows.length?'sinBloqueoPorSensibilidad':'noEvaluadoPorSensibilidad';
      if(method==='equivGap'||method==='claim'&&r.direction==='equiv')commonResult.equivalencia={veredicto:r.verdict,margen:r.margin,nulo:r.threshold,unidades:r.proportion?'proporción; ×100 = pp':'unidades de respuesta',pTOST:r.pTOST??null,pInferior:r.pL??null,pSuperior:r.pU??null,ic90:[r.lo,r.hi],diferencia:{estimacion:r.estimate.m,ee:r.estimate.se,ic95:[r.estimate.lo,r.estimate.hi],p:r.estimate.p}};
      last={method,x,y,a,b,z,countries:st.ctys.slice(),dataset:st.meta.id,source:st.meta.name,result:r,commonResult,estado,universo:[y,x,z,...(r.covariates||[])].filter((k,i,arr)=>k&&arr.indexOf(k)===i).map(k=>st.ds.byK[k]).filter(c=>c&&c.universe).map(c=>({variable:c.k,universo:c.universe})),perdidosPorMotivo:mi?{ambito:mi.scope,variables:mi.data}:null,scope:'respuestas válidas, no causal',referenceR:code,design:commonResult.diseno?{df:d.df,dfInferencia:r.df??d.df,weights:'anweight',lonelyPSU:'fail',variance:'Taylor'}:null,exploratory:true};
      const label=k=>st.ds.byK[k]?.l||k, cs=(method==='trend'?r.common:st.ctys).map(A.CNAME).join(', ');
      const context={fiabilidad:estado.fiabilidad,x:label(x),y:label(y),a,b,z:label(z),ess:!!st.meta.ess,countries:cs,name:A.CNAME,scope:(st.meta.ess?'Personas de 15 o más años residentes en hogares privados de '+cs+'; ESS11 (2023–24)':'Archivo importado; países '+cs+(method==='trend'?'; rondas '+r.rounds.join(', '):'')+'; universo por verificar'),source:st.meta.ess?'Fuente: European Social Survey ERIC (2026), ESS11 integrated file, edición 4.2 (trabajo de campo 2023–24), Sikt. DOI: 10.21338/ess11e04_2. Elaboración: mediaESS.':'Fuente: archivo importado '+st.meta.name+'; procedencia por verificar.'};
      context.sensitivity=sensitivity;const editorial=window.MediaESSContarlo.advanced(method,r,context);
      out.innerHTML=summaryCard(method,r,context,editorial);
      out.append(detailSections(h+'<h3>Base y alcance</h3><p><b>Base válida:</b> '+f(r.n,0)+' de '+f(d.n,0)+(commonResult.diseno?' · gl de diseño '+d.df:'')+' · '+esc(A.ctyLabel())+'.</p><p class="hint">Encuesta con pesos fijos. Ronda y tabla seleccionadas; revise las bases, comparabilidad y multiplicidad antes de citar.</p><details><summary>Referencia R (reproducibilidad)</summary><pre class="code">'+esc(code)+'</pre></details>'));
      out.querySelector('.contarlo-btn').addEventListener('click',()=>window.MediaESSContarlo.open(A,editorial));
      $('sv2-export').disabled=false;
    }catch(e){last=null;$('sv2-export').disabled=true;out.innerHTML='<p class="err">'+esc(e.message)+'</p>';}
  }
  ctl.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('details.ssel'))return;   // el radio del desplegable (selectores.js) aún no ha trasladado su valor al <select>; el <select> emite su propio change
    last=null;out.textContent='';if(e.target.id==='sv2-y'&&$('sv2-eqmargin'))$('sv2-eqmargin').value='0';if(e.target.id!=='sv2-comparable')draw();});
  ctl.addEventListener('click',e=>{
    if(e.target.id==='sv2-example'){
      const method=val('sv2-method'),ex=examples[method];if(!st.meta.ess||!ex)return;
      A.setCountries(ex.countries||['ES']);draw({...ex,method});calculate();
      if(last)out.querySelector('.sv2-headline').insertAdjacentHTML('afterend','<div class="panel d sv2-reading"><div class="overline">Cómo interpretar este ejemplo</div><p>'+esc(ex.read)+'</p><p class="hint">Ejercicio exploratorio; revise los avisos de fiabilidad antes de citar.</p></div>');
    }
    if(e.target.id==='sv2-run')calculate();
    if(e.target.id==='sv2-export'&&last){let url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='mediaESS-inferencia.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  });
  function update(){let s=JSON.stringify([st.meta&&st.meta.id,st.ctys,st.full&&st.full.n]);if(s!==signature){signature=s;last=null;out.textContent='';draw();}}
  A.EXT.after.push(update);A.EXT.onData.push(()=>{signature='';update();});A.EXT.reset.push(update);update();
})();
