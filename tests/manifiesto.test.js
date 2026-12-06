const assert=require('node:assert/strict'),M=require('../assets/js/manifiesto.js');
const col=(k,type,measure,v,extra)=>Object.assign({k,l:k,type,measure,v,nuniq:new Set(v.filter(x=>x!==null)).size,numericCandidate:type==='num'},extra||{});
const cols=[col('cntry','cat','nominal',['ES','ES']),col('anweight','num','design',[1,1],{role:'anweight'}),col('psu','num','design',[1,2],{role:'psu'}),col('stratum','num','design',[1,1],{role:'stratum'}),
  col('x','cat','unknown',['1',null],{numericCandidate:true}),col('y','num','quantitative',[2.5,7])];
const ds={n:2,cols,byK:Object.fromEntries(cols.map(c=>[c.k,c])),delim:';',decComma:true};
let m=M.construir({ds,nombre:'a.csv',bytes:10,sha256:'ab',declaradas:{y:'quantitative'},valoresPerdidos:['','NA'],problemaDiseno:'',fecha:'2026-12-06'});
assert.equal(m.formato,M.FORMATO);assert.deepEqual([m.archivo.filas,m.archivo.columnas,m.archivo.separador,m.archivo.decimalComa],[2,6,';',true]);
assert.equal(m.diseno.completo,true);assert.equal(m.variables.find(v=>v.nombre==='y').min,2.5);assert.equal(m.variables.find(v=>v.nombre==='x').perdidos,1);
assert.equal(m.variables.find(v=>v.nombre==='x').excluidaDelAnalisis,true);assert(m.avisos.some(a=>/sin declarar.*x/i.test(a)));
// sin columna de diseño: lo declara y no inventa
delete ds.byK.psu;m=M.construir({ds,nombre:'a.csv'});assert.equal(m.diseno.completo,false);assert(m.avisos.some(a=>/faltan psu/.test(a)));assert.equal(m.archivo.sha256,null);
console.log('Manifiesto de encuestas importadas comprobado.');
