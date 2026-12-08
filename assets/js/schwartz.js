/* PVQ-21 scoring. No imputation; raw values 1=very much like me, 6=not at all. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./survey2.js'));
  else root.Schwartz=factory(root.Survey2);
})(typeof self!=='undefined'?self:this,function(S){
  'use strict';
  const defs=[
    ['self_direction','Autodirección',['ipcrtiv','impfree']],
    ['stimulation','Estimulación',['impdiff','ipadvnt']],
    ['hedonism','Hedonismo',['ipgdtim','impfun']],
    ['achievement','Logro',['ipshabt','ipsuces']],
    ['power','Poder',['imprich','iprspot']],
    ['security','Seguridad',['impsafe','ipstrgv']],
    ['conformity','Conformidad',['ipfrule','ipbhprp']],
    ['tradition','Tradición',['ipmodst','imptrad']],
    ['benevolence','Benevolencia',['iphlppl','iplylfr']],
    ['universalism','Universalismo',['ipeqopt','ipudrst','impenv']]
  ];
  const high=[
    ['openness','Apertura al cambio',[0,1,2]],
    ['self_enhancement','Autopromoción',[3,4]],
    ['conservation','Conservación',[5,6,7]],
    ['self_transcendence','Autotrascendencia',[8,9]]
  ];
  const items=defs.flatMap(d=>d[2]),labels=defs.concat(high).map(d=>({key:d[0],label:d[1]}));
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const present=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
  function score(raw,centered=true){
    if(!Array.isArray(raw)||raw.length!==21)return null;
    const r=raw.map(x=>present(x)?Number(x):NaN);
    if(r.some(x=>!Number.isInteger(x)||x<1||x>6))return null;
    const rev=r.map(x=>7-x),mrat=mean(rev),offset=centered?mrat:0;
    const basic=defs.map(d=>mean(d[2].map(k=>rev[items.indexOf(k)]))-offset);
    const upper=high.map(d=>mean(d[2].flatMap(i=>defs[i][2]).map(k=>rev[items.indexOf(k)]))-offset);
    return {basic,upper,mrat,values:basic.concat(upper)};
  }
  // CSV parser with quotes, escaped quotes, CRLF and BOM. Processes a row at a time.
  function parseCSV(text){
    text=text.replace(/^\uFEFF/,'');let head=null,row=[],cell='',quoted=false,records=[],idx={},line=0;
    function finish(){
      row.push(cell);cell='';line++;
      if(!head){
        head=row.map(x=>x.trim());idx=Object.fromEntries(head.map((k,i)=>[k,i]));
        const missing=['essround','edition','cntry','anweight'].filter(k=>!(k in idx)).concat(items.filter(k=>!(k in idx||k+'a' in idx)));
        if(missing.length)throw Error('Faltan columnas: '+missing.join(', ')+'. '+('i_fun' in idx&&'v_ape' in idx?'Este es el CSV recodificado de la consola (ess11_europa.csv), que no conserva los códigos originales de los 21 ítems; use data/ess11_europa_pvq.csv o el botón «Cargar ESS11 e04.2».':'Se requieren edición, ronda, país, peso y los 21 ítems originales.'));
      }else if(row.some(present)){
        if(row.length!==head.length)throw Error('CSV irregular en línea '+line);
        const get=k=>row[idx[k]]||'',r=Number(get('essround'));
        if(!Number.isInteger(r)||r<1||r>99||!get('cntry')||!get('edition'))throw Error('Identificación de ronda, edición o país incompleta.');
        const raw=items.map(k=>{
          const a=get(k),b=get(k+'a');
          if(present(a)&&present(b)&&Number(a)!==Number(b))throw Error('Dos versiones contradictorias del ítem '+k+' en línea '+line);
          return r===11&&present(b)?b:present(a)?a:b;
        });
        records.push({round:r,edition:get('edition'),country:get('cntry'),weight:present(get('anweight'))?Number(get('anweight')):NaN,psu:get('psu'),stratum:get('stratum'),sex:get('gndr'),age:present(get('agea'))?Number(get('agea')):NaN,raw});
      }
      row=[];
    }
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(c===','&&!quoted){row.push(cell);cell='';}
      else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;finish();}
      else cell+=c;
    }
    if(quoted)throw Error('CSV con comillas sin cerrar.');
    if(cell||row.length)finish();
    return records;
  }
  function profile(rows,centered,filter=()=>true){
    if(!rows.length)throw Error('Sin registros.');
    const scored=rows.map(r=>filter(r)?score(r.raw,centered):null),eligible=rows.filter(filter).length;
    const valid=rows.map((r,i)=>!!scored[i]&&Number.isFinite(r.weight)&&r.weight>0);
    const n=valid.filter(Boolean).length;
    if(n===0)throw Error('No hay respuestas completas con peso válido.');
    const columns=labels.map((_,j)=>scored.map((r,i)=>valid[i]?r.values[j]:null));
    const w=rows.map(r=>r.weight),sw=w.reduce((s,v,i)=>s+(valid[i]?v:0),0),kish=sw*sw/w.reduce((s,v,i)=>s+(valid[i]?v*v:0),0);
    const means=columns.map(x=>x.reduce((s,v,i)=>s+(valid[i]?v*w[i]:0),0)/sw);
    let inference=null,reason='';
    try{
      const d=S.design(w,rows.map(r=>r.stratum),rows.map(r=>r.psu),rows.map(r=>r.country));
      const m=S.means(d,columns);
      inference=m.m.map((v,i)=>{try{return S.estimate(v,Math.sqrt(m.V[i][i]),m.df);}catch(e){return null;}});
    }catch(e){reason=e.message;}
    return {n,eligible,total:rows.length,kish,centered,design:!!inference,reason,values:labels.map((l,i)=>({...l,m:means[i],se:inference?.[i]?.se??null,lo:inference?.[i]?.lo??null,hi:inference?.[i]?.hi??null}))};
  }
  return {defs,high,items,labels,score,parseCSV,profile};
});
