const assert=require('node:assert/strict'), C=require('../assets/js/contarlo.js');
const c={mode:'reg',ess:true,y:'Valoración de la inmigración',countries:'España',scope:'Residentes 15+ de España',source:'ESS11, DOI 10.21338/ess11e04_2'};
const o={test:'Regresión lineal',n:1511,p:.0001,stats:[['R² ajustado','0,036']],editorial:{model:'lm',focal:'Edad',form:'lin',controls:['Sexo','Estudios','Ingresos'],predictors:['Edad','Sexo','Estudios','Ingresos'],contrasts:[{from:24,to:75,eta:-.18,lo:-.5,hi:.14}]}};
function verify(rows){assert.equal(rows.length,4);for(const row of rows){assert.doesNotMatch(row.text,/\.{2,}|\bundefined\b|\bNaN\b|«»|(^|\s)\.(\s|$)/,row.text);}for(const i of [1,2]){assert.match(rows[i].text,/\nFuente: /);assert.equal((rows[i].text.match(/Fuente:/g)||[]).length,1);}}
let r=C.main(o,c);verify(r);assert.match(r[1].text,/los datos no permiten afirmar que exista una relación/);assert.match(r[1].text,/Sexo.*Estudios.*Ingresos/);assert.match(r[2].text,/no se detecta una asociación estadísticamente significativa/);assert.match(r[2].text,/-0,18/);assert.match(r[2].text,/p < 0,001/);assert.match(r[1].text,/España/);
o.editorial.contrasts[0].hi=-.1;r=C.main(o,c);verify(r);assert.match(r[1].text,/los datos apuntan a una relación/);assert.doesNotMatch(r[1].text,/los datos no permiten afirmar/);
o.exploratory=true;r=C.main(o,c);assert.match(r[0].text,/Entre los encuestados de España/);assert.doesNotMatch(r[1].text,/se detecta una asociación estadística/);
const an={test:'ANOVA de un factor',n:1823,noP:true,exploratory:true,p:.00001,editorialInference:{p:.00001,n:1823,controlled:false},editorialClassic:{kind:'anova',x:'Estudios',y:'Valoración de la inmigración',eta2:.096,groups:[{label:'Básicos',mean:5},{label:'Superiores',mean:7}],pairs:[{a:'Básicos',b:'Superiores',p:.001}]},stats:[['η²','0,096']]};

// Contrastes con diseño muestral (ESS): titular en la población, sin «análisis exploratorio» y con la cautela del diseño.
{const dn={test:'ANOVA de un factor · Wald con diseño (ESS)',n:1823,p:.00001,editorialInference:{p:.00001,n:1823,controlled:false,design:true},editorialClassic:{kind:'anova',x:'Estudios',y:'Valoración de la inmigración',eta2:.096,groups:[{label:'Básicos',mean:5},{label:'Superiores',mean:7}],pairs:[{a:'Básicos',b:'Superiores',p:.001}]},stats:[['F Wald (2; 410)','46,96']]};
const dr=C.main(dn,{...c,mode:'manual'});verify(dr);
assert.doesNotMatch(dr[0].text,/Entre los encuestados|exploratorio/);assert.match(dr[0].text,/^En España, /);
assert.match(dr[1].text,/diseño muestral del ESS/);assert.match(dr[1].text,/no establece causas/);assert.doesNotMatch(dr[1].text,/exploratorio|sin ajuste por diseño/);
assert.match(dr[2].text,/F Wald \(2; 410\) = 46,96; p < 0,001 \(contraste con el diseño muestral\)/);assert.match(dr[2].text,/La media observada más baja es 5,00/);assert.match(dr[3].text,/bajo el diseño muestral/);
const dc=C.main({test:'χ² con diseño',n:900,p:.2,editorialInference:{p:.2,n:900,controlled:false,design:true},editorialClassic:{kind:'chi',x:'Sexo',y:'Fuma',v:.04,low:0,cells:4}},{...c,mode:'manual'});verify(dc);
assert.match(dc[0].text,/^En España, /);assert.match(dc[1].text,/no detecta una asociación estadísticamente significativa/);}
const ac={...c,mode:'auto'};
r=C.main(an,ac);verify(r);assert.match(r[1].text,/Se observan diferencias estadísticamente significativas/);assert.match(r[1].text,/9,6 %/);assert.match(r[1].text,/p < 0,001, sin ajuste por diseño/);assert.match(r[1].text,/Holm/);assert.match(r[1].text,/no incorpora la ponderación y el diseño/);
assert.match(r[0].text,/Superiores|superiores/);assert.match(r[0].text,/más alta/);assert.doesNotMatch(r[0].text,/ANOVA|análisis exploratorio|Diferencias de medias en la muestra/);
const fun={...an,editorialClassic:{kind:'anova',x:'Edad (tramos)',y:'Buscar diversión y placer',eta2:.096,groups:[{label:'15-29',mean:4.65},{label:'60-74',mean:3.77},{label:'75+',mean:3.20}],pairs:[{a:'15-29',b:'75+',p:.001},{a:'15-29',b:'60-74',p:.01}]}};
r=C.main(fun,ac);assert.equal(r[0].text,'Entre los encuestados de España, las personas de 15 a 29 años se identifican más con la búsqueda de diversión y placer que las de 75 años o más');
fun.editorialClassic.pairs[0].p=.3;r=C.main(fun,ac);assert.match(r[0].text,/60 a 74 años/);assert.doesNotMatch(r[0].text,/75 años/);
fun.editorialClassic.pairs[1].p=.4;r=C.main(fun,ac);assert.match(r[0].text,/no se ha identificado qué grupos difieren/);assert.doesNotMatch(r[0].text,/15 a 29 años/);
an.editorialInference.p=.4;r=C.main(an,ac);verify(r);assert.match(r[0].text,/no se aprecian diferencias claras/);assert.match(r[1].text,/no detecta diferencias estadísticamente significativas/);assert.doesNotMatch(r[1].text,/presentan diferencias estadísticamente significativas/);
an.editorialInference={p:.00001,n:1823,controlled:true};an.n=1500;r=C.main(an,ac);assert.match(r[1].text,/contraste inicial, antes del control/);assert.match(r[1].text,/1823 casos válidos/);
an.editorialInference.p=null;r=C.main(an,ac);assert.match(r[1].text,/No se dispone de un contraste estimable/);assert.doesNotMatch(r[1].text,/p < 0,001/);
const nc={...c,mode:'cty',count:1,scope:'España. Respuestas válidas.',source:'Fuente: ESS11, ed. 4.2; DOI 10.21338/ess11e04_2.'};r=C.main({n:1809,test:'Estimación nacional',noP:true,head:{big:'5,88',chips:['IC 95 % 5,77 a 6,00']},stats:[]},nc);verify(r);assert.match(r[1].text,/no una prueba de si la cifra difiere/);assert.match(r[2].text,/5,77 a 6,00/);
const e={m:1.2,lo:.3,hi:2.1}, ctx={...c,x:'Edad',a:'A',b:'B',z:'Z'};
const cases={corr:{...e,p:.01},cross:{F:2,df1:1,df2:20,p:.2,v:.1},groups:{test:{p:.1,stat:2},rows:[{label:'A',...e}]},countries:{population:e,equal:e},gap:{raw:e,equal:e},adjusted:{gap:e},ordinal:{diagnostic:{p:.01},oddsRatio:2,orLo:1,orHi:3},holdout:{rmse:1,baselineRMSE:2,train:30,test:10},cluster:{median:.5,min:.3,max:.7,k:2,replicates:12},trend:{pairs:[{...e,country:'ES',from:10,to:11,pHolm:.02}]},claim:{verdict:'No concluyente',estimate:e,threshold:1,margin:.1,lo:.9,hi:1.5,level:95}};
for(const [method,result] of Object.entries(cases)){let rows=C.advanced(method,result,ctx);verify(rows);assert(rows.every(r=>r.text&&!r.text.includes('undefined')),method);}
r=C.advanced('groups',{test:{p:.001},rows:[{label:'15-29',m:4},{label:'60-74',m:3},{label:'75+',m:2}],pairs:[{a:'15-29',b:'75+',pHolm:.2},{a:'15-29',b:'60-74',pHolm:.01}]},{...ctx,x:'Edad (tramos)',y:'Buscar diversión y placer'});assert.match(r[0].text,/60 a 74 años/);assert.doesNotMatch(r[0].text,/75 años/);
r=C.main({n:4900,test:'Media por país',p:.001,head:{big:'6,21'},stats:[],editorialCountry:{gap:false,cat:false,groups:[{label:'Islandia',mean:6.95},{label:'Finlandia',mean:5.98},{label:'Suecia',mean:6.28}],pairs:[{a:'Islandia',b:'Finlandia',p:.4},{a:'Islandia',b:'Suecia',p:.001}]}},{...nc,count:3,countries:'Islandia, Finlandia, Suecia'});assert.match(r[0].text,/Islandia.*Suecia/);assert.doesNotMatch(r[0].text,/Finlandia/);
let gapO={n:100,test:'Brecha',p:.001,head:{big:'-0,5'},stats:[],editorialCountry:{gap:true,cat:false,x:'Sexo',a:'Mujer',b:'Hombre',groups:[{label:'Suecia',mean:-.1},{label:'Italia',mean:-.9}],pairs:[{a:'Suecia',b:'Italia',p:.001}]}};
r=C.main(gapO,{...nc,count:2,countries:'Suecia, Italia',gap:true,a:'Mujer',b:'Hombre'});assert.match(r[0].text,/brecha estimada.*mayor, en valor absoluto, en Italia que en Suecia/);
gapO.editorialCountry.groups[0].mean=.1;r=C.main(gapO,{...nc,count:2,countries:'Suecia, Italia',gap:true,a:'Mujer',b:'Hombre'});assert.match(r[0].text,/cambia de signo.*más en Suecia.*menos en Italia/);
r=C.advanced('ordinal',cases.ordinal,ctx);assert.doesNotMatch(r[2].text,/OR por una DE/);assert.match(r[2].text,/No interpretar la OR común/);
r=C.pvq([{round:11,edition:'4.2',country:'ES',n:10,eligible:12,design:false,values:[{label:'Autodirección',m:.5,lo:null,hi:null}]}],{...ctx,name:k=>k},true);verify(r);assert.match(r[1].text,/No ha sido posible calcular la incertidumbre/);assert.match(r[2].text,/mayor estimación puntual/);
verify(C.main({test:'Método.',n:2,stats:[],noP:true,exploratory:true},{mode:'auto',ess:true,scope:'Ámbito.',source:'Fuente: ESS11.',y:'Variable'}));
console.log('Cómo contarlo: inferencia, alcance y redacción de los módulos comprobados.');

// Regresión sin predictor focal: titular, texto divulgativo y académico recorren todos los predictores.
{const ra={test:'Regresión lineal (MCO)',n:1511,p:.0001,stats:[['R² ajustado','0,036']],editorial:{design:false,model:'lm',focal:'',form:'lin',controls:['Edad','Sexo'],predictors:['Edad','Sexo'],contrasts:[],focalTest:null,items:[{label:'Edad',name:'Edad (+1 DE)',est:'−0,06',ci:'−0,18 a 0,05',p:'p = 0,267',sig:false,dir:-1},{label:'Estudios',name:'Estudios: «Superiores» frente a «Básicos»',est:'+0,97',ci:'0,67 a 1,28',p:'p < 0,001',sig:true,dir:1}]}};
const rr=C.main(ra,c);verify(rr);assert.match(rr[0].text,/se asocia con «Estudios»/);assert.match(rr[0].text,/no se aprecia asociación clara con «Edad»/);
assert.match(rr[1].text,/se aprecia asociación con «Estudios»; no se aprecia con «Edad»/);assert.match(rr[1].text,/sin ajuste por diseño/);
assert.match(rr[2].text,/Edad \(\+1 DE\): −0,06 \(IC 95 % −0,18 a 0,05; p = 0,267\)/);assert.match(rr[2].text,/Estudios: «Superiores» frente a «Básicos»: \+0,97/);
ra.editorial.design=true;assert.match(C.main(ra,c)[1].text,/diseño muestral del ESS/);
ra.editorial.items[1].sig=false;assert.match(C.main(ra,c)[0].text,/ningún predictor muestra una asociación estadística clara/);}

// Orden periodístico en todos los módulos: diferencia observada → evidencia → relevancia
{const order=(t,...res)=>{const ix=res.map(x=>t.search(x));assert(ix.every(i=>i>=0),t+' :: '+ix.join(','));for(let i=1;i<ix.length;i++)assert(ix[i-1]<ix[i],'orden '+res.join(' < ')+' en: '+t);};
 const base={mode:'manual',ess:true,y:'Opinión',countries:'España',scope:'Residentes 15+ de España',source:'ESS11, DOI 10.21338/ess11e04_2'};
 let rr=C.main({test:'χ² de independencia',n:500,p:.001,exploratory:true,stats:[['V de Cramér','0,21']],editorialClassic:{kind:'chi',x:'Estudios',y:'Opinión',v:.21,low:0,cells:6,top:{row:'Superiores',col:'De acuerdo',rowPct:.62,allPct:.45}}},base);
 order(rr[1].text,/mayor desviación observada/,/asociación estadísticamente significativa/,/intensidad de la asociación/);
 rr=C.main({test:'Binomial exacta',n:500,p:.003,exploratory:true,editorialClassic:{kind:'bin',y:'Fuma',level:'Sí',reference:.25,alternative:'two.sided',estimate:.31,ci:[.27,.35]}},base);
 order(rr[1].text,/representa el 31,0 %/,/estadísticamente distinta de la referencia/,/no equivale a importancia práctica/);
 rr=C.advanced('groups',{test:{p:.001},rows:[{label:'A',m:4},{label:'B',m:3}],pairs:[]},{...base,x:'Edad',y:'Valor'});
 order(rr[1].text,/media estimada más baja/,/diferencias estadísticamente significativas/,/no equivale a importancia práctica/);
 rr=C.advanced('groups',{test:{p:NaN},rows:[{label:'A',m:4},{label:'B',m:3}],pairs:[]},{...base,x:'Edad',y:'Valor'});
 assert.match(rr[1].text,/no es estimable/);assert.doesNotMatch(rr[1].text,/No se detectan diferencias/);
 console.log('Orden diferencia → evidencia → relevancia comprobado en chi, binomial y grupos.');}

// Auditoría del PR 52 (márgenes predictivos con diseño): unidades y decisión inferencial únicas.
{const mc={...c,mode:'reg',level:'Sí',y:'Fuma actualmente'}, base=(contrasts,model='logit',extra={})=>({test:'Regresión logística binaria',n:1535,p:.0001,stats:[],editorial:{design:true,model,focal:'Edad (años)',form:'lin',moderator:'',controls:['Sexo'],predictors:['Edad (años)','Sexo'],contrasts,margins:{df:374,k:contrasts[0].k,unit:''},...extra},editorialInference:{p:.0001,n:1535,controlled:false,design:true}});
 // (1) una diferencia de probabilidades de 0,15 (IC 0,05 a 0,25) se comunica en puntos porcentuales, nunca como razón de odds exp(0,15) = 1,16
 let r=C.main(base([{from:24,to:75,group:'',eta:.15,lo:.05,hi:.25,p:.003,pHolm:.003,k:1,scale:'respuesta'}]),mc);verify(r);
 for(const i of [1,2]){assert.match(r[i].text,/15,0 puntos porcentuales/);assert.match(r[i].text,/5,0 a 25,0 puntos porcentuales/);assert.doesNotMatch(r[i].text,/razón de (odds|posibilidades)|1,16|1,05|1,28/);}
 assert.match(r[2].text,/diferencia de probabilidad = 15,0 puntos porcentuales/);assert.match(r[0].text,/es mayor a los 75 años que a los 24/);assert.match(r[3].text,/no son razones de odds/);
 // Poisson: diferencia de recuentos esperados en su escala, sin exp()
 r=C.main(base([{from:0,to:2,fromLabel:'Básicos',toLabel:'Superiores',group:'',eta:.48,lo:.15,hi:.81,p:.004,pHolm:.004,k:1,scale:'respuesta'}],'pois'),{...mc,y:'Días con deporte'});verify(r);
 assert.match(r[2].text,/diferencia de recuento esperado = 0,48 \(IC 95 %: 0,15 a 0,81; p = 0,004\)/);assert.doesNotMatch(r[2].text,/razón de tasas|1,62/);assert.match(r[0].text,/recuento esperado .* es mayor para «Superiores» que para «Básicos»/);
 // (2) p sin ajustar 0,030, p de Holm 0,060: IC individual que excluye el 0, pero la decisión es «no concluyente» en todos los componentes
 const two=[{from:24,to:75,group:'Hombre',eta:.12,lo:.012,hi:.228,p:.03,pHolm:.06,k:2,scale:'respuesta'},{from:24,to:75,group:'Mujer',eta:.05,lo:-.02,hi:.12,p:.16,pHolm:.16,k:2,scale:'respuesta'}];
 r=C.main(base(two,'logit',{moderator:'Sexo'}),mc);verify(r);
 assert.match(r[0].text,/no se aprecia una diferencia clara/);assert.match(r[0].text,/ajustar por comparaciones múltiples/);assert.doesNotMatch(r[0].text,/es mayor/);
 assert.match(r[1].text,/se hicieron 2 comparaciones, el resultado no es concluyente/);assert.doesNotMatch(r[1].text,/estadísticamente detectable/);
 assert.match(r[2].text,/p ajustado por Holm = 0,060 sobre 2 comparaciones/);assert.match(r[2].text,/IC 95 % individual/);assert.match(r[2].text,/tras el ajuste de Holm por 2 comparaciones el resultado no es concluyente/);assert.doesNotMatch(r[2].text,/Contraste estadísticamente significativo/);
 assert.match(r[2].text,/el mismo criterio de la tarjeta/);
 // con Holm < 0,05 la decisión es significativa también en el titular
 two[0].pHolm=.02;r=C.main(base(two,'logit',{moderator:'Sexo'}),mc);assert.match(r[0].text,/^En España, con «Sexo» = «Hombre», la probabilidad estimada .* es mayor a los 75 años que a los 24/);assert.match(r[1].text,/también después de tener en cuenta que se hicieron 2 comparaciones/);
 // archivo importado con diseño: classic() no afirma «sin ajuste por diseño»
 const up={mode:'reg',ess:false,y:'conteo',scope:'Archivo',source:'Archivo propio'};r=C.main({...base([{from:0,to:2,fromLabel:'Básicos',toLabel:'Superiores',group:'',eta:.48,lo:.15,hi:.81,p:.004,pHolm:.004,k:1,scale:'respuesta'}],'pois'),exploratory:false},up);
 verify(r);assert.doesNotMatch(r[1].text+r[2].text,/sin ajuste por diseño/);assert.match(r[2].text,/contraste con el diseño muestral/);}
console.log('Márgenes predictivos: puntos porcentuales, sin exp(), y una sola decisión inferencial (Holm) en todos los textos.');

// P0-1 · Matriz de aceptación en los textos: titular, texto divulgativo, redacción académica y cautelas dicen lo mismo que la tarjeta.
{const mc={...c,mode:'reg',level:'Sí',y:'Fuma actualmente'};
 const mk=(r0,extra={})=>({test:'Regresión logística binaria',n:1535,p:.0001,stats:[],editorial:{design:true,model:'logit',focal:'Sexo',form:'lin',moderator:'',controls:['Edad'],predictors:['Sexo','Edad'],contrasts:[{from:0,to:1,fromLabel:'Hombre',toLabel:'Mujer',group:'',scale:'respuesta',k:2,...r0},{from:0,to:1,fromLabel:'Hombre',toLabel:'Mujer',group:'',scale:'respuesta',k:2,eta:.01,lo:-.05,hi:.07,p:.7,pHolm:.7}],margins:{estado:'ok',df:374,k:2,unit:'',tipo:'margen_estandarizado',perfil:[],observadas:['Edad'],avisos:[],categoriaPositiva:'Sí',n:1535},...extra},editorialInference:{p:.0001,n:1535,controlled:false,design:true}});
 const all=r=>r.map(x=>x.text).join('\n');
 // (1) p 0,003 · Holm 0,012 · IC 0,05 a 0,25 → significativo tras el ajuste
 let r=C.main(mk({eta:.15,lo:.05,hi:.25,p:.003,pHolm:.012}),mc);verify(r);assert.match(r[0].text,/es mayor para «Mujer» que para «Hombre»/);assert.match(r[2].text,/significativo tras el ajuste de Holm/);
 // (2) p 0,030 · Holm 0,060 · IC 0,01 a 0,20 → no concluyente tras el ajuste; se conservan ambos (IC individual y p ajustado)
 r=C.main(mk({eta:.105,lo:.01,hi:.20,p:.03,pHolm:.06}),mc);verify(r);assert.match(r[0].text,/no se aprecia una diferencia clara/);assert.match(r[2].text,/IC 95 % individual: 1,0 a 20,0 puntos porcentuales; p ajustado por Holm = 0,060/);assert.match(r[2].text,/no es concluyente/);assert.doesNotMatch(all(r),/simultáne[oa]s? (?!no)/);
 // (3) p 0,030 · Holm no estimable · IC 0,01 a 0,20 → contraste ajustado no estimable: cifras conservadas, sin afirmar diferencia ni igualdad
 r=C.main(mk({eta:.105,lo:.01,hi:.20,p:.03,pHolm:NaN}),mc);verify(r);
 assert.match(r[0].text,/no se puede evaluar si .* difiere .* tras el ajuste por comparaciones múltiples/);assert.doesNotMatch(r[0].text,/es mayor|no se aprecia/);
 assert.match(r[2].text,/p ajustado por Holm no estimable sobre 2 comparaciones/);assert.match(r[2].text,/No se puede evaluar la significación tras el ajuste por comparaciones múltiples/);assert.match(r[2].text,/1,0 a 20,0 puntos porcentuales/);
 assert.match(r[1].text,/No se puede evaluar la significación tras el ajuste por comparaciones múltiples/);const first=t=>t.split(/(?=Al comparar «Mujer»)/)[1];assert.doesNotMatch(first(r[1].text)+first(r[2].text),/estadísticamente detectable|estadísticamente significativ|no demuestra que la diferencia sea nula/);
 // (4) p 0,200 · Holm 0,400 · IC −0,05 a 0,20 → no significativo; no demuestra igualdad
 r=C.main(mk({eta:.075,lo:-.05,hi:.20,p:.2,pHolm:.4}),mc);verify(r);assert.match(r[0].text,/no se aprecia una diferencia clara/);assert.match(r[1].text,/no demuestra que la diferencia sea nula/);
 // (5) p y Holm no estimables, IC no disponible → no estimable, sin intervalo ficticio ni «NaN»
 r=C.main(mk({eta:.1,lo:NaN,hi:NaN,p:NaN,pHolm:NaN}),mc);
 for(const row of r)assert.doesNotMatch(row.text,/NaN|undefined/);assert.match(r[0].text,/no se puede evaluar si/);assert.match(r[2].text,/IC 95 % no estimable/);assert.match(r[1].text,/No ha sido posible calcular su intervalo de confianza/);assert.doesNotMatch(first(r[1].text),/no demuestra que la diferencia sea nula|estadísticamente detectable/);
 // (6) entrada inválida (p fuera de [0, 1]) → no permite decisión
 r=C.main(mk({eta:.1,lo:.01,hi:.2,p:-.1,pHolm:1.2}),mc);assert.match(r[0].text,/no se puede evaluar si/);assert.doesNotMatch(first(r[1].text),/estadísticamente detectable/);
 // la decisión del motor (dec) prevalece: los textos no la recalculan
 r=C.main(mk({eta:.15,lo:.05,hi:.25,p:.003,pHolm:.012,dec:{decision:'noEst',motivo:'ajusteNoEstimable'}}),mc);assert.match(r[0].text,/no se puede evaluar si/);

 // P0-2 · Perfil, tipo de estimando, categoría positiva y cautelas en titular, texto y cautelas (no solo en la tabla)
 const prof={estado:'ok',df:374,k:2,unit:'',tipo:'prediccion_condicional',perfil:[{label:'Edad (años)',val:'110'}],observadas:[],avisos:[{tipo:'extrapolacion',texto:'«Edad (años)» = 110 queda fuera del rango observado en la base de estimación (16,0 a 90,0): es una extrapolación del modelo'}],categoriaPositiva:'Sí',n:1535};
 r=C.main(mk({eta:.15,lo:.05,hi:.25,p:.003,pHolm:.012},{margins:prof,controls:['Edad (años)']}),mc);verify(r);
 assert.match(r[0].text,/para el perfil «Edad \(años\)» = «110» \(predicción condicional\)/);assert.match(r[0].text,/\(extrapolación del modelo\)$/);
 assert.match(r[1].text,/predicción condicional de ese perfil, no un efecto marginal poblacional/);assert.doesNotMatch(r[1].text,/en promedio/);assert.match(r[1].text,/probabilidad de responder «Sí»/);
 assert.match(r[1].text,/Cautela sobre el perfil: «Edad \(años\)» = 110 queda fuera del rango observado/);assert.match(r[2].text,/Predicción condicional de un perfil/);assert.match(r[2].text,/Categoría modelizada: «Sí»/);
 assert.match(r[3].text,/No generalizar el perfil fijado/);
 for(const row of r)assert.doesNotMatch(row.text,/todos los residentes|a todos los/i);assert.match(r[2].text,/no se extiende a toda la población residente/);assert.match(r[2].text,/casos completos del modelo/);
 // margen estandarizado con perfil parcial: distribución observada del resto entre los casos completos; soporte limitado en el titular
 const part={...prof,tipo:'margen_estandarizado',observadas:['Sexo'],avisos:[{tipo:'soporteLimitado',texto:'soporte limitado para «Edad (años)» = 85 en el grupo «Nivel de estudios» = «Superiores»: 15 casos'}]};
 r=C.main(mk({eta:.15,lo:.05,hi:.25,p:.003,pHolm:.012},{margins:part}),mc);verify(r);assert.match(r[0].text,/\(soporte limitado en los datos\)$/);assert.match(r[1].text,/manteniendo la distribución observada de «Sexo» entre los casos completos del modelo/);assert.match(r[1].text,/en promedio/);
 // márgenes no calculados: se declara y las cifras se presentan como predicciones en las medias, no como márgenes
 const nm={test:'Regresión logística binaria',n:900,p:.001,stats:[],editorial:{design:true,model:'logit',focal:'Edad',form:'lin',moderator:'',controls:['Sexo'],predictors:['Edad','Sexo'],contrasts:[{from:20,to:70,eta:.4,lo:.1,hi:.7}],margins:{estado:'noCalculado',motivo:'los percentiles 10 y 90 ponderados de «Edad» coinciden'}},editorialInference:{p:.001,n:900,controlled:false,design:true}};
 r=C.main(nm,mc);verify(r);assert.match(r[1].text+r[2].text,/No se han calculado márgenes predictivos \(los percentiles 10 y 90/);assert.doesNotMatch(r[0].text,/márgenes/);}
console.log('Matriz de aceptación (Holm, no estimables, entradas inválidas) y perfil de los márgenes comprobados en todos los textos.');
{const e={m:0,lo:NaN,hi:NaN,p:NaN,noInference:true},ctx={y:'Satisfacción',x:'Sexo',a:'Mujer',b:'Hombre',ess:true,countries:'España',scope:'España',source:'ESS11',fiabilidad:{state:'warn',label:'Interpretar con cautela',why:['dominio concentrado']}},t=C.advanced('gap',{raw:e,equal:e,n:100},ctx);assert.match(t[0].text,/no es estimable/i);assert.match(t[1].text,/incertidumbre.*no es estimable/i);assert.doesNotMatch(t[2].text,/intervalo excluye cero/);assert.match(t[2].text,/dominio concentrado/);}

// Un predictor frente a varios: sin «los demás» cuando no hay otros factores (lineal, logística, Poisson y ordinal).
{const mk=(model,items,extra)=>({test:'Regresión',n:1500,p:.001,stats:[['R² ajustado','0,008']],editorialInference:{p:.001,n:1500,design:true},editorial:{design:true,model,focal:'',form:'lin',moderator:'',controls:[],predictors:items.map(v=>v.label),nPred:items.length,fe:false,contrasts:[],items,...extra}});
 const it=(label,sig)=>({label,name:label+' (+1 DE)',est:'−0,21',ci:'−0,32 a −0,10',p:'p < 0,001',sig,dir:-1});
 const rc={...c,mode:'reg',y:'La inmigración mejora el país'}, JUNTO=/los demás|las demás|resto de (los )?(predictores|covariables)|1 de 1|1 predictores/i;
 for(const model of ['lm','logit','pois','ord']){
  const un=C.main(mk(model,[it('Edad (años)',true)]),rc), tx=un.map(r=>r.text).join('\n');
  assert.doesNotMatch(tx,JUNTO,model+' k=1: '+(tx.match(JUNTO)||''));assert.match(un[0].text,/se asocia con «Edad \(años\)»/);assert.doesNotMatch(un[0].text,/tras tener en cuenta/);
  assert.match(un[1].text,/Sin otros predictores en el modelo/);assert.match(un[3].text,/asociación es simple/);assert.match(un[3].text,/explica poca variabilidad/);
  const ns=C.main(mk(model,[it('Edad (años)',false)]),rc);assert.match(ns[0].text,/el predictor no muestra una asociación estadística clara/);assert.doesNotMatch(ns.map(r=>r.text).join('\n'),JUNTO);
  const va=C.main(mk(model,[it('Edad (años)',true),it('Sexo',false),it('Estudios',true)]),rc);
  assert.match(va[0].text,/tras tener en cuenta los demás factores/);assert.match(va[1].text,/Tras tener en cuenta las demás/);assert.match(va[3].text,/condicionadas al resto/);}
 // un predictor con efectos fijos de país: el único ajuste es por país
 const fe=C.main(mk('lm',[it('Edad (años)',true)],{fe:true,predictors:['Edad (años)','País (efectos fijos)'],controls:['País (efectos fijos)']}),{...rc,countries:'varios países'});
 assert.match(fe[0].text,/se asocia con «Edad \(años\)» tras tener en cuenta el país \(efectos fijos\)/);assert.doesNotMatch(fe.map(r=>r.text).join('\n'),/los demás|las demás/);
 // focal explícito: sin controles no hay «tras tener en cuenta»; con controles se conserva
 const ct=[{from:-1,to:1,eta:-.2,lo:-.3,hi:-.1,p:.001,group:''}];
 const f1=C.main(mk('lm',[it('Edad (años)',true)],{focal:'Edad (años)',contrasts:ct,focalTest:{p:.001}}),rc);assert.doesNotMatch(f1.map(r=>r.text).join('\n'),JUNTO);assert.match(f1[1].text,/Sin otros predictores en el modelo/);
 const fk=C.main(mk('lm',[it('Edad (años)',true),it('Sexo',true)],{focal:'Edad (años)',contrasts:ct,controls:['Sexo'],predictors:['Edad (años)','Sexo'],focalTest:{p:.001}}),rc);assert.match(fk[0].text,/tras tener en cuenta los demás factores/);assert.match(fk[1].text,/Sexo/);}
