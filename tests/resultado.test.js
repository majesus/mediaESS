const assert=require('node:assert/strict'),R=require('../assets/js/resultado.js'),M=require('../assets/js/survey2.js');
assert.equal(R.decision(.049),'sig');assert.equal(R.decision(.05),'ns');assert.equal(R.decision(NaN),'noEst');assert.equal(R.decision(undefined),'noEst');
assert.equal(R.MIN_N,M.MIN_N);assert.equal(R.MIN_PSU,M.MIN_PSU);
const fam=R.familia([.01,NaN,.2,.049]);assert.deepEqual(fam,{metodo:'Holm',m:4,estimables:3,significativos:2,noEstimables:1});
assert.equal(R.fiabilidad({}).state,'ok');
assert.equal(R.fiabilidad({thin:['ES']}).state,'warn');assert.match(R.fiabilidad({thin:['ES']}).why[0],/en ES/);
assert.equal(R.fiabilidad({noInf:2}).state,'warn');
assert.equal(R.fiabilidad({n:12}).state,'warn');
assert.equal(R.fiabilidad({noInference:true}).state,'no');
assert.equal(R.fiabilidad({p:NaN}).state,'no');assert.equal(R.fiabilidad({p:NaN,noP:true}).state,'ok');
assert.equal(R.fiabilidad({ordinales:['Salud'],universos:[{nombre:'Tiempo',universo:'usuarios de internet'}]}).why.length,2);
console.log('Contrato de resultado (decisión, familia, fiabilidad) comprobado.');
assert.equal(R.elige(.01,'a','b','c'),'a');assert.equal(R.elige(.5,'a','b','c'),'b');assert.equal(R.elige(NaN,'a','b','c'),'c');
assert.match(R.elige(NaN,'a','b'),/no es estimable/);
// ningún texto de «no significativo» para un p no estimable en la redacción divulgativa
{const src=require('fs').readFileSync(require('path').join(__dirname,'../assets/js/contarlo.js'),'utf8');
 assert(!/r\.p<\.05\?'Se detecta/.test(src)&&!/r\.test\.p<\.05\?'Se detectan/.test(src),'contarlo usa Resultado.elige');}
console.log('Resultado.elige comprobado.');

// P0-1 · Matriz mínima de aceptación (cifras sintéticas): una única decisión por contraste, con Holm sobre la familia planificada.
{const C=(p,pH,lo,hi,m=4)=>R.contraste({estimacion:Number.isFinite(lo)?(lo+hi)/2:NaN,inferior:lo,superior:hi,p,pAjustado:pH,ajuste:'Holm',m});
 const mat=[[.003,.012,.05,.25,'sig','significativoTrasAjuste',/Significativo tras el ajuste/],
  [.030,.060,.01,.20,'ns','noConcluyenteTrasAjuste',/No concluyente tras el ajuste/],
  [.030,NaN,.01,.20,'noEst','ajusteNoEstimable',/No se puede evaluar la significación tras el ajuste/],
  [.200,.400,-.05,.20,'ns','sinEvidencia',/No significativo; no demuestra igualdad/],
  [NaN,NaN,NaN,NaN,'noEst','noEstimable',/no estimable/],
  [-.1,undefined,.01,.2,'noEst','entradaInvalida',/Entrada inválida/],
  [1.2,undefined,.01,.2,'noEst','entradaInvalida',/Entrada inválida/],
  [.01,1.2,.01,.2,'noEst','entradaInvalida',/Entrada inválida/]];
 for(const [p,pH,lo,hi,d,mo,lab] of mat){const r=C(p,pH,lo,hi);assert.equal(r.decision,d,JSON.stringify([p,pH]));assert.equal(r.motivo,mo,JSON.stringify([p,pH]));assert.match(R.etiqueta(r),lab);}
 // con Holm decide solo el p ajustado: p bruto 0,001 con p ajustado no estimable no es significativo, y el IC individual tampoco lo suple
 assert.equal(C(.001,NaN,.05,.25).decision,'noEst');assert.equal(C(.001,Infinity,.05,.25).decision,'noEst');
 // sin familia (m = 1) decide el p del contraste; sin p, no estimable aunque el IC excluya el nulo
 assert.equal(R.contraste({estimacion:.1,inferior:.05,superior:.15,p:.01,ajuste:'ninguno',m:1}).decision,'sig');
 assert.equal(R.contraste({estimacion:.1,inferior:.05,superior:.15,ajuste:'ninguno',m:1}).decision,'noEst');
 // IC de anchura cero o ausente: no estimable como intervalo (no se dibuja); la estimación puntual se conserva
 const z=R.contraste({estimacion:.1,inferior:.1,superior:.1,p:.5,ajuste:'ninguno',m:1});assert.equal(z.icEstimable,false);assert.equal(z.estimable,true);
 // descripción sin contraste: 'noTest', no es un error estadístico
 assert.equal(R.contraste({estimacion:.4,descriptivo:true}).decision,'noTest');assert.match(R.etiqueta(R.contraste({descriptivo:true})),/Descripción sin contraste/);
 // α inválido y p fuera de [0, 1] en la función básica
 for(const a of [0,1,-.1,1.5,NaN])assert.equal(R.decision(.01,a),'noEst','alfa '+a);
 for(const p of [-.1,1.2,Infinity,-Infinity,null,'0.01'])assert.equal(R.decision(p),'noEst','p '+p);
 assert.equal(R.decision(0),'sig');assert.equal(R.decision(1),'ns');
 assert.deepEqual(R.familia([.01,NaN,1.2,.2]),{metodo:'Holm',m:4,estimables:2,significativos:1,noEstimables:2});}
// Holm sobre la familia planificada: los no estimables cuentan en m; un p inválido no entra en el ajuste
{const S=require('../assets/js/stats.js');const h=S.holmAdjust([.03,NaN]);assert(Math.abs(h[0]-.06)<1e-15);assert(Number.isNaN(h[1]));
 const g=S.holmAdjust([-.1,.02]);assert(Number.isNaN(g[0]));assert(Math.abs(g[1]-.04)<1e-15);}
// P0-3 · Varianzas: truncamiento a cero solo dentro de la tolerancia relativa a la escala; nunca EE 0 por una varianza materialmente negativa
{const v=R.seDesdeVarianza;assert.deepEqual(v(4,4),{se:2,estado:'ok'});assert.deepEqual(v(0,1),{se:0,estado:'nula'});
 assert.deepEqual(v(1e-10,1),{se:1e-5,estado:'ok'});
 assert.deepEqual(v(-1e-12,1e-2),{se:0,estado:'nula'});assert.equal(v(-1e-6,1e-2).estado,'negativa');assert(Number.isNaN(v(-1e-6,1e-2).se));
 assert.equal(v(-1e-20).estado,'negativa');assert.equal(v(NaN,1).estado,'noEst');assert.equal(v(Infinity,1).estado,'noEst');}
// los avisos del motor (perfil extrapolado o con soporte limitado) pasan al estado de fiabilidad
{const f=R.fiabilidad({avisos:['«Edad» = 110 queda fuera del rango observado']});assert.equal(f.state,'warn');assert.match(f.why[0],/fuera del rango/);}
console.log('Matriz de aceptación de la decisión inferencial (Holm, no estimables, entradas inválidas) y estados de la varianza comprobados.');
{const cluster={groups:[{label:'Grupo 1',n:12,means:[{variable:'x',value:3.2}]}]};assert.deepEqual(R.filasConsola({clusterAggregates:cluster}),[{label:'Grupo 1 · x',m:3.2,n:12}]);assert.equal(R.filasAvanzadas('holdout',{rmse:1,baselineRMSE:2,relativeRMSE:.5}).length,3);}
{const e={m:1,p:.01,pHolm:.02,sensitivity:{m:1,p:.04,pHolm:.08,df:4,se:.4,lo:-.1,hi:2.1}};assert.equal(R.sensibilidadPublicacion({pairs:[e]}).blocked,true);assert.equal(R.sensibilidadPublicacion({pairs:[{...e,sensitivity:{...e.sensitivity,pHolm:.03}}]}).blocked,false);assert.equal(R.sensibilidadPublicacion({rows:[{label:'A',sensitivity:{df:0,noInference:true}}]}).blocked,true);assert.equal(R.filasAvanzadas('corr',{m:.2,se:.1}).length,1);assert.equal(R.filasConsola({dsg:{est:.5,ci:[.4,.6],se:.05}})[0].m,.5);}
{const e={a:'A',b:'B',m:1,pHolm:.047,sensitivity:{pHolm:.053,df:109,lo:-.01,hi:2}},q={...e,a:'A',b:'C',pHolm:.003,sensitivity:{...e.sensitivity,pHolm:.004,lo:.2}};const s=R.sensibilidadPublicacion({kind:'groups',pairs:[e,q],test:{p:.002},conservativeTest:{p:.003,df:109}});assert(!s.blocked&&s.partial);assert.equal(s.rows[0].status,'fragil');assert.equal(s.rows[1].status,'robusto');assert.equal(s.rows[2].status,'robusto');assert(R.sensibilidadPublicacion({kind:'groups',pairs:[e,q],test:{p:.047},conservativeTest:{p:.053,df:109}}).blocked);}
{const e={band:'Extremo inferior',m:.1,pHolm:.049,sensitivity:{pHolm:.052,df:20}},q={...e,band:'Extremo superior',pHolm:.001,sensitivity:{pHolm:.002,df:20}};const s=R.sensibilidadPublicacion({pairs:[e,q]},'distribution');assert(s.partial&&!s.blocked);assert.deepEqual(s.rows.map(v=>v.status),['fragil','robusto']);assert.equal(s.rows[1].label,'Extremo superior');}
{const c=R.resumen({metodo:'grupos',n:42,nSeleccion:50,p:.01,filas:[{label:'A',m:1,n:20,psu:5,se:.1,lo:.8,hi:1.2}],pares:[{a:'A',b:'B',m:.1,p:.01,pHolm:NaN,se:NaN},{a:'A',b:'C',m:.2,p:.01,pHolm:.02,se:.1}]});assert.equal(c.pruebaGlobal.decision,'sig');assert.equal(c.contrastes[0].decision,'noEst');assert.equal(c.contrastes[0].pAjustado,null);assert.equal(c.contrastes[1].decision,'sig');assert.equal(c.familia.noEstimables,1);assert.equal(c.base.nAnalitico,42);}
