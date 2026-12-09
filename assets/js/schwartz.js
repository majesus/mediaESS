/* PVQ-21 scoring. No imputation; raw values 1=very much like me, 6=not at all. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./survey2.js'),require('./ml.js'));
  else root.Schwartz=factory(root.Survey2,root.ML);
})(typeof self!=='undefined'?self:this,function(S,ML){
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
        records.push({round:r,edition:get('edition'),country:get('cntry'),weight:present(get('anweight'))?Number(get('anweight')):NaN,psu:get('psu'),stratum:get('stratum'),sex:get('gndr'),age:present(get('agea'))&&Number(get('agea'))>=15&&Number(get('agea'))<=120?Number(get('agea')):NaN,raw});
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
  // Mujeres frente a hombres: estimación de dominios dentro del diseño completo (no se recorta la muestra),
  // anweight y linealización de Taylor. Familias de comparaciones con IC simultáneos de Bonferroni y p de Holm.
  const BANDS=[['15–29',15,29],['30–44',30,44],['45–59',45,59],['60–74',60,74],['75+',75,120]];
  const sexOf=r=>Number(r.sex)===2?'F':Number(r.sex)===1?'M':null;
  const bandOf=r=>Number.isFinite(r.age)?BANDS.findIndex(b=>r.age>=b[1]&&r.age<=b[2]):-1;
  function sexAge(rows,centered,focus){
    if(!rows.length)throw Error('Sin registros.');
    if(!(focus>=0&&focus<labels.length))throw Error('Valor no válido.');
    const scored=rows.map(r=>score(r.raw,centered));
    const ok=rows.map((r,i)=>!!scored[i]&&Number.isFinite(r.weight)&&r.weight>0&&!!sexOf(r));
    const n=ok.filter(Boolean).length,col=j=>scored.map((s,i)=>ok[i]?s.values[j]:null);
    const isF=rows.map((r,i)=>ok[i]&&sexOf(r)==='F'),isM=rows.map((r,i)=>ok[i]&&sexOf(r)==='M');
    const inBand=b=>rows.map(r=>bandOf(r)===b);
    const K=labels.length,values=[],domains=[];
    for(let j=0;j<K;j++){const c=col(j);values.push(c,c);domains.push(isF,isM);}
    const fc=col(focus);
    for(let b=0;b<BANDS.length;b++){const ib=inBand(b);values.push(fc,fc);domains.push(isF.map((v,i)=>v&&ib[i]),isM.map((v,i)=>v&&ib[i]));}
    const counts=domains.map(d=>d.filter(Boolean).length);
    if(counts.slice(0,2).some(c=>c<2))throw Error('Se necesitan respuestas completas de mujeres y de hombres.');
    let r=null,reason='';
    try{const d=S.design(rows.map(x=>x.weight),rows.map(x=>x.stratum),rows.map(x=>x.psu),rows.map(x=>x.country));r=S.means(d,values,domains);}catch(e){reason=e.message;}
    const w=rows.map(x=>x.weight),wm=k=>{let a=0,b=0;for(let i=0;i<rows.length;i++)if(domains[k][i]){a+=w[i]*values[k][i];b+=w[i];}return b>0?a/b:NaN;};
    const m=r?r.m:domains.map((_,k)=>wm(k)),df=r?r.df:NaN;
    const none={se:null,lo:null,hi:null,p:null};
    const one=k=>{if(!r||counts[k]<2)return {m:counts[k]?m[k]:NaN,n:counts[k],...none};try{return {...S.estimate(m[k],Math.sqrt(r.V[k][k]),df),n:counts[k]};}catch(e){return {m:m[k],n:counts[k],...none};}};
    const gap=(a,b,family)=>{const g=m[a]-m[b];if(!r||counts[a]<2||counts[b]<2)return {m:g,...none};const L=Array(values.length).fill(0);L[a]=1;L[b]=-1;try{const e=S.contrast(r,L,.05/family),p=S.contrast(r,L).p;return {m:g,se:e.se,lo:e.lo,hi:e.hi,p};}catch(e){return {m:g,...none};}};
    const holm=list=>{const p=list.map(x=>x.gap.p??NaN),h=S.holm(p);list.forEach((x,i)=>{x.gap.pHolm=Number.isFinite(h[i])?h[i]:null;x.gap.sig=Number.isFinite(h[i])&&h[i]<.05;});};
    const overall=labels.map((l,j)=>({...l,f:one(2*j),m:one(2*j+1),gap:gap(2*j,2*j+1,K)}));holm(overall);
    const base=2*K,bands=BANDS.map((b,i)=>({label:b[0],f:one(base+2*i),m:one(base+2*i+1),gap:gap(base+2*i,base+2*i+1,BANDS.length)}));holm(bands);
    // Heterogeneidad de la brecha por edad: H0 = brecha igual en todos los tramos (Wald con gl de diseño).
    let hetero=null;
    const usable=bands.map((b,i)=>i).filter(i=>counts[base+2*i]>=2&&counts[base+2*i+1]>=2);
    if(r&&usable.length>=2&&ML){
      const Ls=usable.slice(1).map(i=>{const L=Array(values.length).fill(0),i0=usable[0];L[base+2*i]=1;L[base+2*i+1]=-1;L[base+2*i0]-=1;L[base+2*i0+1]+=1;return L;});
      const est=Ls.map(L=>L.reduce((s,v,k)=>s+v*m[k],0)),V=Ls.map(A=>Ls.map(B=>A.reduce((s,a,i)=>a?s+a*B.reduce((t,b,j)=>b?t+b*r.V[i][j]:t,0):s,0)));
      const t=ML.wald(est,V,est.map((_,i)=>i),df);if(!t.error&&Number.isFinite(t.p))hetero={stat:t.stat,df1:t.q,df2:df,p:t.p};
    }
    return {n,nF:counts[0],nM:counts[1],centered,design:!!r,reason,df,focus:labels[focus],overall,bands,hetero,family:{overall:K,bands:BANDS.length}};
  }
  return {defs,high,items,labels,score,parseCSV,profile,sexAge,BANDS,bandOf};
});
