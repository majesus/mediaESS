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
