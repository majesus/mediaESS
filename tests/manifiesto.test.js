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
// Auditoría del PR 52: las cuatro columnas no acreditan el diseño. El manifiesto valida por sí mismo (sin depender de que
// la consola le pase problemaDiseno) y nunca declara completo un diseño con pesos o identificadores inválidos.
{const mk=(w,psu,stratum,cntry)=>{const cs=[col('cntry','cat','nominal',cntry||w.map(()=>'ES')),col('anweight','num','design',w,{role:'anweight'}),col('psu','num','design',psu||w.map((_,i)=>i%2+1),{role:'psu'}),col('stratum','num','design',stratum||w.map(()=>1),{role:'stratum'})];return {n:w.length,cols:cs,byK:Object.fromEntries(cs.map(c=>[c.k,c]))};};
 const bad=[[[1,-2,1,1],/sin peso positivo y finito/],[[1,0,1,1],/sin peso positivo y finito/],[[1,NaN,1,1],/sin peso positivo y finito/],[[1,Infinity,1,1],/sin peso positivo y finito/],[[1,null,1,1],/sin peso positivo y finito/]];
 for(const [w,re] of bad){const d=mk(w);assert.match(M.validarDiseno(d),re);
   for(const pd of [undefined,'']){const m2=M.construir({ds:d,nombre:'p.csv',problemaDiseno:pd});assert.equal(m2.diseno.completo,false,String(w));assert.equal(m2.diseno.valido,false);assert.equal(m2.diseno.columnasPresentes,true);assert.match(m2.diseno.problema,re);assert(m2.avisos.some(a=>/Diseño muestral no válido/.test(a)));}}
 // peso no numérico, identificadores vacíos, estrato con una sola PSU
 {const d=mk([1,1,1,1]);d.byK.anweight.type='cat';assert.match(M.validarDiseno(d),/no es numérico/);assert.equal(M.construir({ds:d,nombre:'p'}).diseno.completo,false);}
 {const d=mk([1,1,1,1],[1,null,1,2]);assert.match(M.validarDiseno(d),/sin país, estrato o PSU/);assert.equal(M.construir({ds:d,nombre:'p'}).diseno.completo,false);}
 {const d=mk([1,1,1,1],[1,2,3,3],[1,1,2,2]);assert.match(M.validarDiseno(d),/1 estratos con una única PSU/);assert.equal(M.construir({ds:d,nombre:'p'}).diseno.completo,false);}
 // el mismo estrato en dos países son estratos distintos (anidados en el país)
 {const d=mk([1,1,1,1],[1,2,1,1],[1,1,1,1],['ES','ES','PT','PT']);assert.match(M.validarDiseno(d),/única PSU/);}
 // válido: completo, valido y sin problema
 {const d=mk([.5,1.2,2,.8]);assert.equal(M.validarDiseno(d),'');const m3=M.construir({ds:d,nombre:'p'});assert.deepEqual([m3.diseno.completo,m3.diseno.valido,m3.diseno.problema],[true,true,'']);}}
console.log('Manifiesto de encuestas importadas comprobado.');
