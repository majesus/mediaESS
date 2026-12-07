(function(){
  'use strict';
  const A=window.__ess, M=window.Survey2, st=A.st, esc=A.esc, f=A.f, $=id=>document.getElementById(id);
  const ctl=$('sv2-controls'),out=$('sv2-result');
  let signature='',last=null;
  const methods=[['cross','Asociación categórica · Rao–Scott'],['corr','Correlación ponderada'],['groups','Medias por grupos · Wald y pares'],['countries','Países · promedio y rangos'],['gap','Brecha bruta y estandarizada'],['adjusted','Medias ajustadas · interacción'],['ordinal','Regresión ordinal · diagnóstico'],['holdout','Predicción · validación por PSU'],['cluster','Estabilidad de segmentos · remuestreo'],['claim','Comprobar afirmación sobre una media']];
  methods.push(['decomposition','Brechas · descomposición Oaxaca–Blinder']);
  const opt=(items,current)=>items.map(([v,l])=>'<option value="'+esc(String(v))+'"'+(String(v)===String(current)?' selected':'')+'>'+esc(String(l))+'</option>').join('');
  const sel=(id,label,items,current)=>'<div class="ctl"><span>'+esc(label)+'</span><select id="'+id+'">'+opt(items,current)+'</select></div>';
  const inp=(id,label,v)=>'<div class="ctl"><span>'+esc(label)+'</span><input id="'+id+'" type="number" step="any" value="'+v+'"></div>';
  const val=(id,fallback)=>$(id)?$(id).value:fallback;
  const reserved=c=>['id','idno','anweight','stratum','psu','essround','cntry','mode','fieldwork'].includes(c.k)||c.k.endsWith('_raw');
  const numeric=()=>st.ds.cols.filter(c=>!c.hidden&&c.type==='num'&&c.nuniq>1&&!reserved(c));
  const categorical=()=>st.ds.cols.filter(c=>!c.hidden&&c.type==='cat'&&c.nuniq>1&&c.nuniq<=12&&!reserved(c));
  const multiRound=()=>st.full&&st.full.byK.essround&&st.full.byK.essround.nuniq>1;
  // H12: ordinales declaradas como texto con orden explícito en el diccionario (3–11 niveles presentes) se codifican 1..m según ese orden.
  const ordText=c=>{if(c.measure!=='ordinal'||c.numericCandidate||!c.dicLevels)return null;const present=new Set(c.v.filter(v=>v!==null)),lv=c.dicLevels.filter(l=>present.has(l));return lv.length>=3&&lv.length<=11&&lv.length===present.size?lv:null;};
  const ordCodes=c=>{const lv=ordText(c);return lv?c.v.map(v=>v===null?null:lv.indexOf(v)+1):c.v.map(v=>v===null?null:Number(v));};
  const vars=cs=>cs.map(c=>[c.k,c.l||c.k]);
  function draw(){
    if(!st.ds||!A.hasDesign()){ctl.innerHTML='<p class="hint">Se necesitan país, anweight, stratum y psu válidos.</p>';out.textContent='';last=null;return;}
    let m=val('sv2-method','cross'),x=val('sv2-x','sexo'),y=val('sv2-y','fuma'),a=val('sv2-a',''),b=val('sv2-b',''),z=val('sv2-z','edad');
    let t=val('sv2-threshold','5'),margin=val('sv2-margin','0'),dir=val('sv2-dir','gt');
    const continuous=['corr','ordinal','holdout','cluster'];
    let X=continuous.includes(m)?numeric():categorical(),Y=m==='cross'?categorical():m==='ordinal'?st.ds.cols.filter(c=>!c.hidden&&!reserved(c)&&c.nuniq>=3&&c.nuniq<=11&&(c.type==='num'||c.measure==='ordinal'&&(c.numericCandidate||ordText(c)))):numeric();
    if(m==='decomposition')Y=st.meta.ess?Y.filter(c=>['scale','quantitative'].includes(c.measure)):[];
    if(!X.some(c=>c.k===x))x=X[0]?.k||'';
    if(!Y.some(c=>c.k===y)||(['cross',...continuous].includes(m)&&x===y))y=Y.find(c=>c.k!==x)?.k||'';
    if(multiRound()){m='trend';Y=numeric();if(!Y.some(c=>c.k===y))y=Y[0]?.k||'';}
    else if(m==='trend')m='cross';
    let h=sel('sv2-method','Método',multiRound()?[['trend','Evolución por país y ronda']]:methods,m);
    if(!['countries','claim','trend'].includes(m))h+=sel('sv2-x',continuous.includes(m)?'Variable X':'Grupo / variable X',vars(X),x);
    h+=sel('sv2-y','Variable resultado Y',vars(Y.filter(c=>!['cross',...continuous].includes(m)||c.k!==x)),y);
    if(m==='cluster')h+=sel('sv2-k','Grupos k (preespecificado)',[2,3,4,5,6].map(k=>[k,k]),val('sv2-k','3'));
    if(m==='gap'||m==='adjusted'||m==='decomposition'){
      const levels=[...new Set((st.ds.byK[x]?.v||[]).filter(v=>v!=null))].sort().map(v=>[v,v]);
      if(!levels.some(l=>l[0]===a))a=levels[0]?.[0]||'';
      if(!levels.some(l=>l[0]===b)||a===b)b=levels.find(l=>l[0]!==a)?.[0]||'';
      h+=sel('sv2-a','Grupo A',levels,a)+sel('sv2-b','Grupo B',levels.filter(l=>l[0]!==a),b);
    }
    if(m==='adjusted'){const Z=numeric().filter(c=>c.k!==y);if(!Z.some(c=>c.k===z))z=Z[0]?.k||'';h+=sel('sv2-z','Covariable numérica',vars(Z),z);}
    if(m==='decomposition'){
      const Z=numeric().filter(c=>['scale','quantitative'].includes(c.measure)).concat(categorical()).filter(c=>c.k!==x&&c.k!==y),choices=[['','Sin covariable']].concat(vars(Z));
      for(let j=1;j<=3;j++)h+=sel('sv2-c'+j,'Característica '+j,choices,val('sv2-c'+j,''));
      h+='<p class="hint">Selecciona de una a tres características antes de explorar. El análisis es asociativo, no causal.</p>';
    }
    if(m==='claim')h+=sel('sv2-dir','Afirmación', [['gt','Media mayor que umbral + margen'],['lt','Media menor que umbral − margen'],['equiv','Equivalencia con margen (TOST)']],dir)+inp('sv2-threshold','Umbral',Number(t)||0)+inp('sv2-margin','Margen sustantivo',Number(margin)||0);
    if(m==='trend')h+='<label><input id="sv2-comparable" type="checkbox"> He verificado comparabilidad de pregunta, escala, universo, fechas y modo con los codebooks.</label>';
    ctl.innerHTML=h+'<button type="button" class="btn red" id="sv2-run">Calcular</button><button type="button" class="btn" id="sv2-export" disabled>Ficha JSON</button>';
  }
  const table=(headers,rows)=>'<div class="datawrap"><table class="res"><thead><tr>'+headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const ci=r=>isFinite(r.lo)&&isFinite(r.hi)?f(r.lo,3)+' a '+f(r.hi,3):'—',eRow=(name,e)=>[name+(e.thin?' ⚠':''),f(e.m,3),f(e.se,3),e.noInference?'no estimable':ci(e)];
  function refR(method,x,y,a,b,z){
    const header=['library(survey)','options(survey.lonely.psu="fail")','# Cargue la misma tabla CSV y ajuste los países aquí.','datos <- read.csv("data/ess11_europa.csv", na.strings=c("", "NA"))','datos <- subset(datos, cntry %in% '+A.rv(st.ctys)+')','datos$h <- interaction(datos$cntry, datos$stratum, drop=TRUE)','des <- svydesign(ids=~psu, strata=~h, weights=~anweight, nest=TRUE, data=datos)'];
    // Code uses synthetic column names, never interpolates untrusted identifiers as R code.
    const X='datos[['+A.rs(x)+']]',Y='datos[['+A.rs(y)+']]';
    header.splice(4,0,'# Si se importó otro CSV, sustituya la ruta anterior.');
    header.splice(header.length-1,0,'datos$Y <- '+Y,...(x?['datos$X <- '+X]:[]));
    if(method==='cross')header.push('svychisq(~X+Y, des, statistic="F")');
    if(method==='corr')header.push('des <- update(des, XX=X^2, YY=Y^2, XY=X*Y)','m <- svymean(~X+Y+XX+YY+XY, des, na.rm=TRUE)','svycontrast(m, quote((XY-X*Y)/sqrt((XX-X^2)*(YY-Y^2))))');
    if(method==='groups')header.push('des <- update(des, G=factor(X))','fit <- svyglm(Y~G, des)','regTermTest(fit, ~G, df=degf(des))','# Medias por dominio y covarianza:','by <- svyby(~Y, ~G, des, svymean, na.rm=TRUE, covmat=TRUE)','# Todos los pares: IC simultáneo Bonferroni y p ajustado de Holm (gl = degf(des)).','k <- length(coef(by)); pr <- combn(k, 2); m <- ncol(pr)','res <- t(apply(pr, 2, function(i) { cc <- rep(0, k); cc[i[1]] <- 1; cc[i[2]] <- -1; e <- svycontrast(by, cc); est <- as.numeric(coef(e)); se <- as.numeric(SE(e)); q <- qt(1-.05/(2*m), degf(des)); c(est=est, se=se, lo=est-q*se, hi=est+q*se, p=2*pt(-abs(est/se), degf(des))) }))','cbind(par=apply(pr, 2, paste, collapse="-"), round(res, 4), p_holm=round(p.adjust(res[, "p"], "holm"), 4))');
    if(method==='countries')header.push('by <- svyby(~Y, ~cntry, des, svymean, na.rm=TRUE, covmat=TRUE)','svycontrast(by, rep(1/length(coef(by)), length(coef(by))))','svymean(~Y, des, na.rm=TRUE)','# Posición posible: un país mejora si su diferencia con otro es significativa con Bonferroni (95% familiar).','k <- length(coef(by)); m <- k*(k-1)/2; df0 <- degf(des)','sig <- matrix(0, k, k); for (i in 1:(k-1)) for (j in (i+1):k) { cc <- rep(0, k); cc[i] <- 1; cc[j] <- -1; e <- svycontrast(by, cc); q <- qt(1-.05/(2*m), df0); lo <- coef(e)-q*SE(e); hi <- coef(e)+q*SE(e); if (lo > 0) sig[i,j] <- 1 else if (hi < 0) sig[j,i] <- 1 }','data.frame(cntry=by$cntry, mejor_que=rowSums(sig), peor_que=colSums(sig))','# Nota: la consola usa como gl el mínimo de los gl de los dos países de cada par; aquí degf(des) para el conjunto.');
    if(method==='gap')header.push('des <- update(des, G=factor(X, levels=c('+A.rs(a)+','+A.rs(b)+')))','sub <- subset(des, !is.na(G))','by <- svyby(~Y, ~cntry+G, sub, svymean, na.rm=TRUE, covmat=TRUE)','# Brecha por país (A − B) y brecha estandarizada con países de igual peso:','K <- length(unique(by$cntry))','cc <- ifelse(as.character(by$G) == '+A.rs(a)+', 1, -1)','for (cn in unique(by$cntry)) print(svycontrast(by, ifelse(by$cntry == cn, cc, 0)))','svycontrast(by, cc / K)','# Brecha bruta poblacional:','raw <- svyby(~Y, ~G, sub, svymean, na.rm=TRUE, covmat=TRUE)','svycontrast(raw, ifelse(as.character(raw$G) == '+A.rs(a)+', 1, -1))');
    if(method==='claim')header.push('e <- svymean(~Y, des, na.rm=TRUE)','confint(e, df=degf(des))','# Para equivalencia (TOST), compare el IC 90% con los márgenes preespecificados.','confint(e, level=.90, df=degf(des))');
    if(method==='trend'){
      const hi=header.findIndex(s=>s.startsWith('datos$h'));
      header.splice(hi,1,'# Filtro efectivo: solo países con al menos una respuesta válida de Y en todas las rondas.','ok <- tapply(!is.na(datos[['+A.rs(y)+']]), list(datos$cntry, datos$essround), any)','comunes <- rownames(ok)[apply(ok, 1, function(v) all(!is.na(v) & v))]','datos <- subset(datos, cntry %in% comunes)','datos$h <- interaction(datos$essround, datos$cntry, datos$stratum, drop=TRUE)');
      header.push('# Rondas independientes; gl por dominio país-ronda y, en cada cambio, el menor de los dos.','by <- svyby(~Y, ~cntry+essround, des, svymean, na.rm=TRUE, covmat=TRUE)','dfd <- sapply(seq_len(nrow(by)), function(i) degf(subset(des, cntry == by$cntry[i] & essround == by$essround[i])))','res <- NULL','for (cn in unique(by$cntry)) { i <- which(by$cntry == cn); for (j in i[-1]) { cc <- rep(0, nrow(by)); cc[j] <- 1; cc[i[1]] <- -1; e <- svycontrast(by, cc); res <- rbind(res, data.frame(cntry = cn, desde = by$essround[i[1]], hasta = by$essround[j], est = as.numeric(coef(e)), se = as.numeric(SE(e)), gl = min(dfd[i[1]], dfd[j]))) } }','m <- nrow(res); q <- qt(1 - .05 / (2 * m), res$gl)   # IC simultáneo Bonferroni sobre todos los cambios','res$lo <- res$est - q * res$se; res$hi <- res$est + q * res$se','res$p <- 2 * pt(-abs(res$est / res$se), res$gl); res$p_holm <- p.adjust(res$p, "holm")','print(res)');}
    if(method==='adjusted')header.push('des <- update(des, G=factor(X, levels=c('+A.rs(b)+','+A.rs(a)+')), Z=datos[['+A.rs(z)+']])','sub <- subset(des, !is.na(G) & !is.na(Y) & !is.na(Z))','fit <- svyglm(Y~G*Z'+(st.ctys.length>1?'+factor(cntry)':'')+', sub)','summary(fit)','# Promedie las predicciones bajo A y B con los pesos del mismo conjunto de casos completos.');
    if(method==='ordinal')header.push('sub <- subset(des, !is.na(X) & !is.na(Y))','x <- sub$variables$X; w <- weights(sub); mu <- weighted.mean(x,w); sd <- sqrt(weighted.mean((x-mu)^2,w))','sub <- update(sub, Yo=ordered(Y'+(ordText(st.ds.byK[y])?', levels=' + A.rv(ordText(st.ds.byK[y])):'')+'), Xz=(X-mu)/sd)','fit <- svyolr(Yo~Xz, sub)','summary(fit)','# El diagnóstico implementado contrasta pendientes de logits acumulativos con covarianza conjunta por PSU.');
    if(method==='holdout'||method==='cluster')return '# Reproducción exacta: motor JavaScript Survey2 con semilla fija; la referencia R de este procedimiento no se ha implementado.';
    return header.join('\n');
  }
  function calculate(){
    last=null;out.textContent='';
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
        r=M.countries(d,col(y));h='<h3>Dos estimandos distintos</h3>'+table(['Estimando','Media','EE','IC 95%'],[eRow('Personas ponderadas',r.population),eRow('Países con peso igual',r.equal)])+table(['País','Media','EE','IC 95%','Posición posible (95% familiar)','n'],r.rows.map(e=>[...eRow(A.CNAME(e.label),e),e.best+'–'+e.worst,e.n]))+'<p class="hint">Rangos conservadores de posiciones: se cuentan diferencias simultáneas en todos los pares (Bonferroni). No son un ranking exacto.</p>';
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
      }else if(method==='decomposition'){
        if(!st.meta.ess)throw Error('Esta primera versión requiere el diccionario ESS integrado.');
        const keys=[1,2,3].map(j=>val('sv2-c'+j,'')).filter(Boolean);if(new Set(keys).size!==keys.length)throw Error('No repita características.');
        r=M.decomposition(d,col(y),col(x),a,b,keys.map(k=>({name:k,v:col(k),categorical:st.ds.byK[k].type==='cat'})));r.covariates=keys;
        const names={total:'Brecha total A − B',caracteristicas:'Asociada a características observadas',residual:'Residual de la descomposición'};
        h='<h3>Descomposición de la brecha · '+esc(a)+' − '+esc(b)+'</h3>'+table(['Componente','Estimación','EE','IC 95% individual'],r.components.map(e=>eRow(names[e.component],e)))+table(['Grupo','Media ponderada (casos completos)','n completo / seleccionado','PSU'],r.rows.map(e=>[e.label,f(e.mean,3),e.n+'/'+e.nSelected,e.psu]))+'<p class="hint">Referencia: regresión lineal conjunta con indicador de grupo, excluido del vector común. La brecha total y ambos componentes se calculan sobre la misma base de casos completos. Los IC incorporan la covarianza conjunta mediante Taylor; gl mínimos residuales de los tres ajustes. El residual no mide discriminación ni causas, y la selección de características y la forma funcional pueden modificar los componentes.</p>'+(r.warnings.length?'<p class="hint">'+esc(r.warnings.join(' '))+'</p>':'');
      }else{
        let m=M.means(d,[col(y)]),e=M.contrast(m,[1]),threshold=Number(val('sv2-threshold')),margin=Number(val('sv2-margin')),direction=val('sv2-dir');r={...M.claim(e,threshold,margin,direction),estimate:e,n:m.n[0],threshold,margin,direction};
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
      {const R=window.Resultado,cols=[y,x,z,...(r.covariates||[])].filter((k,i,arr)=>k&&arr.indexOf(k)===i).map(k=>st.ds.byK[k]).filter(Boolean),rs2=[...(r.rows||[]),...(r.pairs||[]),...(r.components||[])],
        fi=R.fiabilidad({thin:rs2.filter(e=>e.thin).length,noInf:rs2.filter(e=>e.noInference).length,noInference:!!(r.test&&r.test.noInference&&!rs2.some(e=>!e.noInference)),n:r.n,avisos:r.warnings||[],
          ordinales:cols.filter(c=>c.type==='num'&&c.measure==='ordinal').map(c=>c.l),universos:cols.filter(c=>c.universe).map(c=>({nombre:c.l,universo:c.universe.replace(/\s*\(.*$/,'')}))});
        h+='<p class="hint"><b>Fiabilidad: '+esc(fi.label.toLowerCase())+'</b>'+(fi.why.length?' · '+esc(fi.why.join('; '))+'.':'.')+'</p>';
        let fam;
        if(r.pairs&&r.pairs.some(e=>e.pHolm!==undefined)){fam=R.familia(r.pairs.map(e=>e.pHolm));h+='<p class="hint">Familia de '+fam.m+' comparaciones (Holm): '+fam.significativos+' significativas'+(fam.noEstimables?', '+fam.noEstimables+' no estimables (no se cuentan como no significativas)':'')+'.</p>';}
        estado={fiabilidad:fi,decision:r.test&&r.test.p!==undefined?R.decision(r.test.p):undefined,familia:fam};}
      let code=refR(method,x,y,a,b,z);
      if(method==='decomposition'){
        const cn=r.covariates.map((_,j)=>'C'+(j+1));
        code+='\n'+r.covariates.map((k,j)=>'datos$'+cn[j]+' <- '+(st.ds.byK[k].type==='cat'?'factor(datos[['+A.rs(k)+']])':'datos[['+A.rs(k)+']]')).join('\n')+'\ndatos$G <- factor(datos$X, levels=c('+A.rs(b)+','+A.rs(a)+'))\nform <- Y ~ '+cn.join(' + ')+'\nok <- complete.cases(datos[,c("Y","G",'+cn.map(A.rs).join(',')+')])\nfull <- svydesign(ids=~psu,strata=~h,weights=~anweight,nest=TRUE,data=datos)\nsub <- subset(full,ok)\nD <- droplevels(sub$variables); w <- weights(sub); A <- D$G == '+A.rs(a)+'\nX <- model.matrix(form,D); P <- cbind(X,grupo=as.numeric(A)); fit <- lm.wfit(P,D$Y,w); beta <- fit$coefficients; k <- ncol(X); bs <- beta[seq_len(k)]\nma <- colSums(X[A,,drop=FALSE]*w[A])/sum(w[A]); mb <- colSums(X[!A,,drop=FALSE]*w[!A])/sum(w[!A]); ya <- weighted.mean(D$Y[A],w[A]); yb <- weighted.mean(D$Y[!A],w[!A]); dx <- ma-mb\nest <- c(total=ya-yb,caracteristicas=sum(dx*bs)); est <- c(est,residual=est[1]-est[2])\nsg <- ifelse(A,1,-1); W <- ifelse(A,sum(w[A]),sum(w[!A])); IFd <- sg*(D$Y-ifelse(A,ya,yb))/W\nIFx <- sweep(X,2,mb,"-"); IFx[A,] <- sweep(X[A,,drop=FALSE],2,ma,"-"); IFx <- IFx*sg/W\nIFb <- (P%*%solve(crossprod(P,w*P)))[,seq_len(k),drop=FALSE]*fit$residuals\nIFc <- drop(IFx%*%bs+IFb%*%dx)\nfull$variables$iD <- full$variables$iC <- full$variables$iR <- rep(0,nrow(datos)); full$variables$iD[ok] <- IFd; full$variables$iC[ok] <- IFc; full$variables$iR[ok] <- IFd-IFc\nV <- vcov(svytotal(~iD+iC+iR,full)); df <- min(degf(subset(sub,G=='+A.rs(a)+'))-k+1,degf(subset(sub,G=='+A.rs(b)+'))-k+1,degf(sub)-k)\nse <- sqrt(diag(V)); q <- qt(.975,df); print(cbind(est,se,lo=est-q*se,hi=est+q*se)); print(V)';
      }
      const mi=A.missingInfo?A.missingInfo([y,x,z].filter(Boolean)):null;
      if(mi&&mi.notes.length)h+='<p class="hint"><b>Valores perdidos por motivo</b> ('+esc(mi.scope)+'). '+esc(mi.notes.join(' · '))+'.</p>';
      last={method,x,y,a,b,z,countries:st.ctys.slice(),dataset:st.meta.id,source:st.meta.name,result:r,estado,universo:[y,x,z].filter((k,i,arr)=>k&&arr.indexOf(k)===i).map(k=>st.ds.byK[k]).filter(c=>c&&c.universe).map(c=>({variable:c.k,universo:c.universe})),perdidosPorMotivo:mi?{ambito:mi.scope,variables:mi.data}:null,scope:'respuestas válidas, no causal',referenceR:code,design:{df:d.df,weights:'anweight',lonelyPSU:'fail',variance:'Taylor'},exploratory:true};
      out.innerHTML=h+'<p><b>Base válida:</b> '+f(r.n,0)+' de '+f(d.n,0)+' · gl de diseño '+d.df+' · '+esc(A.ctyLabel())+'.</p><p class="hint">Inferencia de muestra compleja con pesos fijos. Ronda y tabla seleccionadas; no se generaliza a no participantes. Revise las bases, comparabilidad y multiplicidad antes de citar.</p><details><summary>Referencia R (reproducibilidad)</summary><pre class="code">'+esc(code)+'</pre></details>';
      const label=k=>st.ds.byK[k]?.l||k, cs=(method==='trend'?r.common:st.ctys).map(A.CNAME).join(', ');
      const context={x:label(x),y:label(y),a,b,z:label(z),ess:!!st.meta.ess,countries:cs,name:A.CNAME,scope:(st.meta.ess?'Personas de 15 o más años residentes en hogares privados de '+cs+'; ESS11 (2023–24)':'Archivo importado; países '+cs+(method==='trend'?'; rondas '+r.rounds.join(', '):'')+'; universo por verificar'),source:st.meta.ess?'Fuente: European Social Survey ERIC (2026), ESS11 integrated file, edición 4.2 (trabajo de campo 2023–24), Sikt. DOI: 10.21338/ess11e04_2. Elaboración: mediaESS.':'Fuente: archivo importado '+st.meta.name+'; procedencia por verificar.'};
      out.insertAdjacentHTML('beforeend','<div class="editorial-special"><button type="button" class="contarlo-btn" aria-haspopup="dialog">Cómo contarlo ↗</button></div>');
      out.querySelector('.contarlo-btn').addEventListener('click',()=>window.MediaESSContarlo.open(A,window.MediaESSContarlo.advanced(method,r,context)));
      $('sv2-export').disabled=false;
    }catch(e){out.innerHTML='<p class="err">'+esc(e.message)+'</p>';}
  }
  ctl.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('details.ssel'))return;   // el radio del desplegable (selectores.js) aún no ha trasladado su valor al <select>; el <select> emite su propio change
    last=null;out.textContent='';if(e.target.id!=='sv2-comparable')draw();});
  ctl.addEventListener('click',e=>{
    if(e.target.id==='sv2-run')calculate();
    if(e.target.id==='sv2-export'&&last){let url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='mediaESS-inferencia.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  });
  function update(){let s=JSON.stringify([st.meta&&st.meta.id,st.ctys,st.full&&st.full.n]);if(s!==signature){signature=s;last=null;out.textContent='';draw();}}
  A.EXT.after.push(update);A.EXT.onData.push(()=>{signature='';update();});A.EXT.reset.push(update);update();
})();
