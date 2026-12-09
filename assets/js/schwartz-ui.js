/* Valores de Schwartz (PVQ-21): carga por defecto del ESS11 e04.2, cálculo automático al cambiar la selección
   y gráficos con las primitivas y la paleta de la consola. Toda la estadística está en schwartz.js. */
(function(){
  'use strict';
  const M=window.Schwartz,A=window.__ess,$=id=>document.getElementById(id),ctl=$('pvq-controls'),out=$('pvq-result'),status=$('pvq-status'),esc=A.esc,f=A.f;
  const RED=A.RED,SLATE=A.SLATE,DARK=A.DARK,W=600,finite=Number.isFinite;
  const REPO='ess11_europa_pvq.csv (ESS11 e04.2)',ALL='*',EACH='each';
  let groups=new Map(),files=[],last=null,token=0,autoDone=false,state={};
  const key=r=>JSON.stringify([r.round,r.edition,r.country]);
  const cname=c=>c===ALL?'Todos los países':A.CNAME(c);
  const sign=v=>(Math.abs(v)<.005?'':v>0?'+':'−')+f(Math.abs(v),2);
  const FILTERS=[['all','Todas las personas'],['m','Hombres'],['f','Mujeres']].concat(M.BANDS.map((b,i)=>['b'+i,b[0]+' años']));
  const filterLabel=v=>(FILTERS.find(x=>x[0]===v)||FILTERS[0])[1].toLowerCase();
  const include=v=>r=>v==='all'||v==='m'&&Number(r.sex)===1||v==='f'&&Number(r.sex)===2||v[0]==='b'&&M.bandOf(r)===Number(v.slice(1));

  // ---------------------------------------------------------------- controles
  let num=0;
  const opt=(items,cur)=>items.map(([v,l])=>'<option value="'+esc(String(v))+'"'+(String(v)===String(cur)?' selected':'')+'>'+esc(l)+'</option>').join('');
  const sel=(id,label,items,cur)=>'<div class="ctl"><label for="'+id+'"><em>'+String(++num).padStart(2,'0')+'</em>'+esc(label)+'</label><select id="'+id+'">'+opt(items,cur)+'</select></div>';
  function draw(){
    num=0;
    const rounds=[...new Set([...groups.values()].map(r=>r[0].round))].sort((a,b)=>a-b);
    const countries=[...new Set([...groups.values()].map(r=>r[0].country))].sort((a,b)=>A.CNAME(a).localeCompare(A.CNAME(b),'es'));
    const s=state;
    if(!rounds.map(String).includes(s.round)&&s.round!=='all')s.round=String(rounds[rounds.length-1]);
    if(!countries.includes(s.country)&&s.country!==ALL&&s.country!==EACH)s.country=ALL;
    if(s.view==='sexage'&&s.country===EACH)s.country=ALL;
    let h=sel('pvq-view','Análisis',[['profile','Perfil de valores'],['sexage','Mujeres frente a hombres por edad']],s.view);
    h+=sel('pvq-country','País',[[ALL,'Todos los países · conjunto ponderado']].concat(s.view==='profile'?[[EACH,'Cada país por separado']]:[]).concat(countries.map(c=>[c,A.CNAME(c)])),s.country);
    h+=sel('pvq-round','Ronda',rounds.map(r=>[String(r),'Ronda '+r]).concat(rounds.length>1?[['all','Todas las rondas importadas']]:[]),s.round);
    h+=sel('pvq-metric','Puntuación',[['centered','Centrada · prioridad relativa'],['raw','Bruta · identificación absoluta']],s.metric);
    if(s.view==='profile')h+=sel('pvq-filter','Subpoblación',FILTERS,s.filter);
    if(s.view==='sexage'||s.country===EACH)h+=sel('pvq-value',s.view==='sexage'?'Valor por tramos de edad':'Valor que se compara',M.labels.map((l,i)=>[i,l.label]),s.value);
    ctl.innerHTML=h;
  }
  function readState(){
    const v=(id,d)=>$(id)?$(id).value:d;
    state={view:v('pvq-view',state.view||'profile'),country:v('pvq-country',state.country||ALL),round:v('pvq-round',state.round||''),metric:v('pvq-metric',state.metric||'centered'),filter:v('pvq-filter',state.filter||'all'),value:v('pvq-value',state.value||'9')};
  }
  state={view:'profile',country:ALL,round:'',metric:'centered',filter:'all',value:'9'};

  // ---------------------------------------------------------------- carga
  async function load(sources){
    const my=++token;
    out.innerHTML='';ctl.innerHTML='';last=null;
    try{
      if(!sources.length)return;
      status.textContent='Leyendo '+(sources.length>1?sources.length+' archivos':sources[0].name)+' en su navegador…';
      const next=new Map(),names=[];
      for(const src of sources){
        const rows=M.parseCSV(await src.text()),local=new Map();
        if(my!==token)return;
        for(const row of rows){let k=key(row);if(!local.has(k))local.set(k,[]);local.get(k).push(row);}
        for(const [k,v] of local){if(next.has(k))throw Error('Dos archivos repiten la misma ronda, edición y país. Importe solo una versión de cada dominio.');next.set(k,v);}
        names.push(src.name);
      }
      if(!next.size)throw Error('No hay registros.');
      groups=next;files=names;
      const n=[...groups.values()].reduce((s,r)=>s+r.length,0),cs=new Set([...groups.values()].map(r=>r[0].country));
      status.innerHTML='<b>'+esc(names.join(', '))+'</b> · '+f(n,0)+' entrevistas · '+cs.size+(cs.size===1?' país':' países');
      state.round='';draw();run();
    }catch(error){if(my!==token)return;groups=new Map();status.textContent=error.message;out.innerHTML=empty('No hay datos que representar',error.message);}
  }
  const repo=()=>load([{name:REPO,text:async()=>{const r=await fetch('data/ess11_europa_pvq.csv');if(!r.ok)throw Error('No se pudo cargar data/ess11_europa_pvq.csv ('+r.status+').');return r.text();}}]);
  $('pvq-file').addEventListener('change',e=>{
    const selected=[...e.target.files];e.target.value='';
    if(!selected.length)return;
    if(selected.some(x=>x.size>150000000)){status.textContent='Use el extracto compacto (tools/extract_ess11_pvq.py); el CSV ancho es demasiado grande.';return;}
    load(selected.map(file=>({name:file.name,text:()=>file.text()})));
  });
  $('pvq-import').addEventListener('click',()=>$('pvq-file').click());
  $('pvq-repo').addEventListener('click',repo);
  // Al abrir la pestaña por primera vez se carga el ESS11 e04.2 y se calcula el perfil europeo.
  new MutationObserver(()=>{if(!$('schwartz').hidden&&!autoDone&&!groups.size){autoDone=true;repo();}}).observe($('schwartz'),{attributes:true,attributeFilter:['hidden']});

  // ---------------------------------------------------------------- gráficos (primitivas de la consola)
  const txt=(x,y,s,o)=>A.txt(x,y,s,o);
  const line=(x,y,x2,y2,c=DARK,w=1,extra='')=>'<line x1="'+x.toFixed(1)+'" y1="'+y.toFixed(1)+'" x2="'+x2.toFixed(1)+'" y2="'+y2.toFixed(1)+'" stroke="'+c+'" stroke-width="'+w+'"'+extra+'/>';
  const grid=(x,T,b)=>line(x,T,x,b,'#1a1a1a',1,' stroke-opacity=".08"');
  function axis(vals,{zero=false,domain=null}={}){
    let v=vals.filter(finite);if(zero)v.push(0);
    let lo=domain?domain[0]:Math.min(...v),hi=domain?domain[1]:Math.max(...v);
    if(!domain){if(zero){const m=Math.max(Math.abs(lo),Math.abs(hi))*1.12||.5;lo=Math.min(lo*1.12,-m*.25);hi=Math.max(hi*1.12,m*.25);}else{const p=(hi-lo)*.1||.3;lo-=p;hi+=p;}}
    return [lo,hi];
  }
  // Barras horizontales divergentes: posición respecto a la media personal (centrada) o a la escala 1–6 (bruta).
  function bars(rows,{centered,groupsOf=null,unit}){
    const L=150,R=58,T=34,B=38,pw=W-L-R,rh=24,gh=20;
    let H=T+B,ys=[],y=T,lastG=null;
    rows.forEach((r,i)=>{const g=groupsOf?groupsOf(i):null;if(g&&g!==lastG){y+=gh;lastG=g;}ys.push(y+rh/2);y+=rh;});
    H=y+B;
    const [lo,hi]=centered?axis(rows.flatMap(r=>[r.m,r.lo,r.hi]),{zero:true}):[1,6],X=v=>L+(v-lo)/(hi-lo)*pw,base=X(centered?0:1),bot=y;
    let s='';
    for(const v of A.ticks(lo,hi,6)){s+=grid(X(v),T,bot)+txt(X(v),bot+15,A.tf(Math.abs(v)<1e-9?0:v,hi-lo).replace('-','−'),{a:'middle',s:10,op:.6});}
    // leyenda
    if(centered){s+='<rect x="'+L+'" y="8" width="10" height="10" fill="'+RED+'"/>'+txt(L+14,17,'Por encima de la media personal',{s:10.5,w:700})+'<rect x="'+(L+214)+'" y="8" width="10" height="10" fill="'+SLATE+'"/>'+txt(L+228,17,'Por debajo',{s:10.5,w:700});}
    else s+=txt(L,17,'1 = nada parecido a mí · 6 = muy parecido a mí',{s:10.5,w:700,op:.7});
    lastG=null;
    rows.forEach((r,i)=>{
      const g=groupsOf?groupsOf(i):null,cy=ys[i];
      if(g&&g!==lastG){s+=txt(8,cy-rh/2-6,g.toUpperCase(),{s:9,w:800,c:RED})+line(8,cy-rh/2-2,W-8,cy-rh/2-2,'#1a1a1a',1,' stroke-opacity=".18"');lastG=g;}
      s+=txt(L-8,cy+4,r.label,{a:'end',s:11,w:600});
      if(!finite(r.m)){s+=txt(W-5,cy+4,'—',{a:'end',s:10.5});return;}
      const up=centered?r.m>=0:r.top,c=up?RED:SLATE,x=X(r.m);
      s+='<rect x="'+Math.min(base,x).toFixed(1)+'" y="'+(cy-6).toFixed(1)+'" width="'+Math.abs(x-base).toFixed(1)+'" height="12" fill="'+c+'"'+(centered||r.top?'':' fill-opacity=".85"')+'/>';
      if(finite(r.lo)&&finite(r.hi))s+=line(X(r.lo),cy,X(r.hi),cy,DARK,1.3)+line(X(r.lo),cy-4,X(r.lo),cy+4,DARK,1.1)+line(X(r.hi),cy-4,X(r.hi),cy+4,DARK,1.1);
      s+=txt(W-5,cy+4,centered?sign(r.m):f(r.m,2),{a:'end',s:10.5,w:700,c});
    });
    s+=line(base,T-4,base,bot,DARK,1.4)+line(L,bot,L+pw,bot,DARK,1.2)+txt(L+pw/2,H-6,unit,{a:'middle',s:9.5,w:700,op:.6});
    return {svg:s,viewBox:'0 0 '+W+' '+H};
  }
  // Puntos e intervalos (mismo lenguaje que Inferencia avanzada).
  function dots(rows,{zero=false,unit,ref=null}){
    const L=150,R=58,T=16,B=38,rh=26,pw=W-L-R,bot=T+rows.length*rh,H=bot+B;
    const [lo,hi]=axis(rows.flatMap(r=>[r.m,r.lo,r.hi]).concat(finite(ref)?[ref]:[]),{zero}),X=v=>L+(v-lo)/(hi-lo)*pw;
    let s='';
    for(const v of A.ticks(lo,hi,6))s+=grid(X(v),T,bot)+txt(X(v),bot+15,A.tf(Math.abs(v)<1e-9?0:v,hi-lo).replace('-','−'),{a:'middle',s:10,op:.6});
    if(zero)s+=line(X(0),T,X(0),bot,DARK,1.3,' stroke-dasharray="4 3"');
    if(finite(ref))s+=line(X(ref),T,X(ref),bot,DARK,1.2,' stroke-dasharray="4 3"')+txt(X(ref),T-4,'conjunto '+f(ref,2),{a:'middle',s:9,op:.7});
    rows.forEach((r,i)=>{const cy=T+i*rh+rh/2,c=r.color||(zero?(r.lo>0?RED:r.hi<0?SLATE:DARK):DARK);
      if(i%2===0)s+='<rect x="0" y="'+(cy-rh/2)+'" width="'+W+'" height="'+rh+'" fill="#1a1a1a" fill-opacity=".03"/>';
      s+=txt(L-8,cy+4,r.label,{a:'end',s:11,w:600});
      if(finite(r.lo)&&finite(r.hi))s+=line(X(r.lo),cy,X(r.hi),cy,c,2,' stroke-opacity=".55"');
      if(finite(r.m))s+='<circle cx="'+X(r.m).toFixed(1)+'" cy="'+cy+'" r="5" fill="'+c+'"/>'+txt(W-5,cy+4,zero?sign(r.m):f(r.m,2),{a:'end',s:10.5,w:700,c});
      else s+=txt(W-5,cy+4,'—',{a:'end',s:10.5});
    });
    s+=line(L,bot,L+pw,bot,DARK,1.2)+txt(L+pw/2,H-6,unit,{a:'middle',s:9.5,w:700,op:.6});
    return {svg:s,viewBox:'0 0 '+W+' '+H};
  }
  // Perfiles por tramo de edad: dos series con IC (mismo estilo que el gráfico de interacción del ANOVA).
  function lines(bands,unit){
    const H=320,L=52,R=110,T=22,B=46,pw=W-L-R,ph=H-T-B,series=[['Mujeres','f',RED],['Hombres','m',SLATE]];
    const [lo,hi]=axis(bands.flatMap(b=>[b.f.m,b.f.lo,b.f.hi,b.m.m,b.m.lo,b.m.hi])),Y=v=>T+ph-(v-lo)/(hi-lo)*ph,X=(i,j)=>L+pw*.07+i/(bands.length-1)*pw*.86+(j-.5)*9;
    let s='';
    for(const v of A.ticks(lo,hi,5)){const y=Y(v);s+=line(L,y,W-R,y,'#1a1a1a',1,' stroke-opacity=".08"')+txt(L-6,y+3.5,A.tf(Math.abs(v)<1e-9?0:v,hi-lo).replace('-','−'),{a:'end',s:10,op:.6});}
    if(lo<0&&hi>0)s+=line(L,Y(0),W-R,Y(0),DARK,1,' stroke-dasharray="4 3" stroke-opacity=".6"');
    bands.forEach((b,i)=>s+=txt(X(i,.5),T+ph+16,b.label,{a:'middle',s:10.5,w:700}));
    series.forEach(([lab,k,c],j)=>{
      const pts=bands.map((b,i)=>finite(b[k].m)?{x:X(i,j),e:b[k]}:null).filter(Boolean);
      s+='<polyline fill="none" stroke="'+c+'" stroke-width="2.4" points="'+pts.map(p=>p.x.toFixed(1)+','+Y(p.e.m).toFixed(1)).join(' ')+'"/>';
      pts.forEach(p=>{if(finite(p.e.lo)&&finite(p.e.hi))s+=line(p.x,Y(p.e.lo),p.x,Y(p.e.hi),c,1.6,' stroke-opacity=".5"')+line(p.x-3,Y(p.e.lo),p.x+3,Y(p.e.lo),c,1,' stroke-opacity=".5"')+line(p.x-3,Y(p.e.hi),p.x+3,Y(p.e.hi),c,1,' stroke-opacity=".5"');s+='<circle cx="'+p.x.toFixed(1)+'" cy="'+Y(p.e.m).toFixed(1)+'" r="4.5" fill="'+c+'" stroke="#fff" stroke-width="1"/>';});
      const ly=T+8+j*19;s+=line(W-R+14,ly+5,W-R+28,ly+5,c,3)+txt(W-R+33,ly+9,lab,{s:10.5,w:700});
    });
    s+=line(L,T+ph,W-R,T+ph,DARK,1.5)+txt(L,H-8,unit,{s:9.5,w:700,op:.6});
    return {svg:s,viewBox:'0 0 '+W+' '+H};
  }

  // ---------------------------------------------------------------- piezas de la salida
  function empty(title,reason){return '<div class="chart-empty"><span class="overline">Visualización</span><b>'+esc(title)+'</b><p>'+esc(reason)+'</p></div>';}
  function card(i,g,meta){
    const box=document.createElement('figure');box.className='chart panel chartcard sv2-chart pvq-chart';
    box.innerHTML='<div class="panelhead"><span class="overline">Visualización '+String(i+1).padStart(2,'0')+'</span><span><button type="button" class="link pvq-svg">SVG ↓</button> <button type="button" class="link pvq-png">PNG ↓</button></span></div><figcaption class="cap"><span>'+esc(g.title)+'</span><span>n = '+f(meta.n,0)+'</span></figcaption><svg viewBox="'+g.viewBox+'" role="img" aria-label="'+esc(g.title)+'">'+g.svg+'</svg><p class="hint">'+esc(g.note)+'</p><p class="hint sv2-chart-status" aria-live="polite"></p>';
    const fig={title:meta.title,kicker:g.title,results:[g.note].concat(meta.results||[]),chips:meta.chips,scope:meta.scope,viewBox:g.viewBox,o:{svg:g.svg},universe:[meta.universe],sourceLine:meta.source};
    const st=t=>box.querySelector('.sv2-chart-status').textContent=t,name='mediaESS_schwartz_'+(i+1);
    box.querySelector('.pvq-svg').addEventListener('click',()=>window.__essFigura.exportFigure(fig,'svg',name,st));
    box.querySelector('.pvq-png').addEventListener('click',()=>window.__essFigura.exportFigure(fig,'png',name,st));
    return box;
  }
  const th=(t,c)=>'<th'+(c?' class="'+c+'"':'')+'>'+esc(t)+'</th>';
  const td=(t,c)=>'<td'+(c?' class="'+c+'"':'')+'>'+esc(String(t))+'</td>';
  const table=(head,rows)=>'<div class="datawrap"><table class="res pvq-table"><thead><tr>'+head.map(h=>th(h[0],h[1])).join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>td(v,head[i][1])).join('')+'</tr>').join('')+'</tbody></table></div>';
  const ci=(e,d=3)=>finite(e.lo)&&finite(e.hi)?f(e.lo,d)+' a '+f(e.hi,d):'No estimable';
  function section(n,title,html){return '<section class="rsec"><h3 class="rsec-h"><em>'+String(n).padStart(2,'0')+'</em>'+esc(title)+'</h3>'+html+'</section>';}
  function headline(kick,big,small,lead,extra,chips){
    return '<div class="headline sv2-headline"><div class="kick">'+esc(kick)+'</div><div class="big">'+esc(big)+'<small>'+esc(small)+'</small></div><p class="lead">'+esc(lead)+'</p>'+(extra?'<p>'+esc(extra)+'</p>':'')+'<div class="chips">'+chips.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div><div class="sv2-editorial"><button type="button" class="contarlo-btn" aria-haspopup="dialog">Cómo contarlo ↗</button></div></div>';
  }

  // Selección → dominios (se agrupan países solo dentro de la misma ronda y edición; nunca se mezclan ediciones).
  function domains(){
    const s=state,pick=[...groups.values()].filter(r=>(s.round==='all'||r[0].round===Number(s.round))&&(s.country===ALL||s.country===EACH||r[0].country===s.country));
    if(s.country!==ALL)return pick.sort((a,b)=>a[0].round-b[0].round||A.CNAME(a[0].country).localeCompare(A.CNAME(b[0].country),'es')).map(rows=>({round:rows[0].round,edition:rows[0].edition,country:rows[0].country,rows}));
    const by=new Map();for(const rows of pick){const k=rows[0].round+'|'+rows[0].edition;if(!by.has(k))by.set(k,{round:rows[0].round,edition:rows[0].edition,country:ALL,countries:[],rows:[]});const d=by.get(k);d.countries.push(rows[0].country);for(const r of rows)d.rows.push(r);}
    return [...by.values()].sort((a,b)=>a.round-b.round);
  }
  const scopeOf=ds=>{const cs=[...new Set(ds.flatMap(d=>d.countries||[d.country]))];return cs.length>3?cs.length+' países ('+cs.map(A.CNAME).join(', ')+')':cs.map(A.CNAME).join(', ');};
  const sourceLine=()=>files.length===1&&files[0]===REPO?'Fuente: ESS11, ed. 4.2 · DOI 10.21338/ess11e04_2 · CC BY-NC-SA 4.0 · elaboración mediaESS.':'Fuente: archivos ESS importados por el usuario ('+files.join(', ')+'); verificar DOI y edición de cada ronda; elaboración mediaESS.';
  const domainName=d=>(d.country===ALL?(d.countries.length+' países'):A.CNAME(d.country))+' · ronda '+d.round+' (ed. '+d.edition+')';

  function run(){
    last=null;out.innerHTML='';
    if(!groups.size)return;
    readState();draw();
    const s=state,centered=s.metric==='centered';
    try{
      const ds=domains();
      if(!ds.length){out.innerHTML=empty('No hay datos para esta selección','La ronda y el país elegidos no coinciden con ningún archivo importado.');return;}
      if(ds.length>40){out.innerHTML=empty('Demasiados perfiles para una consulta','Seleccione una ronda o un país: el máximo son 40 perfiles por consulta.');return;}
      if(s.view==='sexage')return runSexAge(ds,centered);
      runProfile(ds,centered);
    }catch(e){out.innerHTML=empty('No se puede calcular',e.message);}
  }

  function runProfile(ds,centered){
    const s=state,inc=include(s.filter),results=ds.map(d=>{try{return {...d,...M.profile(d.rows,centered,inc)};}catch(e){return {...d,error:e.message,total:d.rows.length};}});
    const good=results.filter(r=>!r.error);
    if(!good.length){out.innerHTML=empty('No hay perfiles estimables',results[0].error);return;}
    const unit=centered?'Puntuación centrada · diferencia respecto a la media personal de los 21 ítems':'Puntuación bruta · escala invertida 1–6';
    const ic='Barra: media ponderada (anweight). Segmento: IC 95 % individual de diseño (Taylor); no compare solapamientos como si fueran contrastes.';
    const charts=[],main=good[0],scope=scopeOf(good),pop='Subpoblación: '+filterLabel(s.filter);
    const groupOf=i=>{const d=M.high.findIndex(h=>h[2].includes(i));return M.high[d][1];};
    if(s.country===EACH){
      const j=Number(s.value),lab=M.labels[j].label,rows=good.map(r=>({...r.values[j],label:A.CNAME(r.country)+(new Set(good.map(x=>x.round)).size>1?' · '+r.round:'')})).sort((a,b)=>b.m-a.m);
      charts.push({title:lab+' por país',note:'Punto: media ponderada de cada país. Segmento: IC 95 % individual de diseño. Ordenado de mayor a menor; '+(centered?'valores por encima de 0 indican que ese valor se prioriza por encima de la media personal.':'escala 1–6.'),...dots(rows,{zero:centered,unit})});
    }else{
      const basic=main.values.slice(0,10),top=centered?null:basic.reduce((a,b)=>b.m>a.m?b:a);
      charts.push({title:'Diez valores básicos · '+domainName(main),note:ic+(centered?' 0 = media personal de cada entrevistado.':''),...bars(basic.map(v=>({...v,top:v===top})),{centered,unit,groupsOf:groupOf})});
      const up=main.values.slice(10),top2=centered?null:up.reduce((a,b)=>b.m>a.m?b:a);
      charts.push({title:'Cuatro dimensiones de orden superior',note:'Medias de los ítems de cada dimensión; hedonismo se asigna a apertura al cambio. '+ic,...bars(up.map(v=>({...v,top:v===top2})),{centered,unit})});
    }
    // titular
    const sorted=main.values.slice(0,10).filter(v=>finite(v.m)).slice().sort((a,b)=>b.m-a.m),hiV=sorted[0],loV=sorted[sorted.length-1];
    const chips=['n = '+f(main.n,0)+' de '+f(main.eligible,0),main.design?'Ponderado (anweight) · diseño muestral':'Ponderado · sin diseño estimable',centered?'Puntuación centrada (MRAT)':'Puntuación bruta 1–6'];
    let html=s.country===EACH
      ?headline('Perfiles por país · análisis exploratorio',String(good.length),'perfiles calculados','Cada país se estima por separado con su propio diseño muestral; el gráfico compara «'+M.labels[Number(s.value)].label+'».',pop+'.',['Países: '+good.length,centered?'Puntuación centrada (MRAT)':'Puntuación bruta 1–6'])
      :headline('Resultado principal · '+domainName(main),centered?sign(hiV.m):f(hiV.m,2),hiV.label,'«'+hiV.label+'» tiene la mayor estimación puntual de '+(centered?'prioridad relativa':'identificación')+' y «'+loV.label+'» la menor ('+(centered?sign(loV.m):f(loV.m,2))+').',(centered?'Un valor negativo no indica rechazo: significa que ese valor se sitúa por debajo de la media de los 21 ítems de cada persona. ':'')+pop+'.',chips);
    const host=document.createElement('div');host.className='sv2-charts';
    const totalN=s.country===EACH?good.reduce((a,r)=>a+r.n,0):main.n,meta={n:totalN,title:s.country===EACH?M.labels[Number(s.value)].label+' por país':'«'+hiV.label+'» encabeza el perfil de valores · '+domainName(main),chips:[['Muestra','n = '+f(totalN,0)+(s.country===EACH?' en '+good.length+' países':'')],['Puntuación',centered?'centrada (MRAT)':'bruta 1–6'],['Diseño',main.design?'anweight · Taylor':'anweight · descriptivo']],scope,universe:'Personas de 15 o más años residentes en hogares privados; '+pop.toLowerCase()+'; respuestas completas a los 21 ítems.',source:sourceLine(),results:s.country===EACH?[]:[interpretPlain(main,centered)]};
    charts.forEach((g,i)=>host.append(card(i,g,meta)));
    // detalle
    const multi=good.length>1,head=[['Ronda','c'],['Edición','c']].concat(multi||s.country!==ALL?[['País']]:[]).concat([['Valor'],['Media','r'],['IC 95 %','r'],['n válido / elegible','r'],['n Kish','r'],['Diseño']]);
    const rows=results.flatMap(r=>r.error?[[r.round,r.edition].concat(multi||s.country!==ALL?[cname(r.country)]:[]).concat(['—','—','—','—','—',r.error])]:r.values.map(v=>[r.round,r.edition].concat(multi||s.country!==ALL?[cname(r.country)]:[]).concat([v.label,f(v.m,3),ci(v),f(r.n,0)+' / '+f(r.eligible,0),f(r.kish,0),r.design?'Taylor':'Descriptivo: '+r.reason])));
    const det=document.createElement('div');det.className='panel d results sv2-details';
    det.innerHTML='<div class="overline">Resultados del análisis</div>'+(s.country===EACH?'':section(1,'Cómo leer el perfil',interpret(main,centered)))+section(s.country===EACH?1:2,'Tabla de estimaciones',table(head,rows)+'<p class="hint">IC individuales, no simultáneos. n Kish refleja la dispersión de los pesos, no el efecto de conglomeración. No infiera diferencias por simple solapamiento de intervalos. Los ítems no aplicables y no respondidos se excluyen y reducen la cobertura. Nunca se mezclan ediciones ni se estiman PSU ausentes.</p>')+'<div class="row pvq-actions"><button type="button" class="btn" id="pvq-json">Ficha reproducible JSON</button></div>';
    out.innerHTML=html;out.append(host,det);
    last={files,view:'profile',round:s.round,country:s.country,centered,filter:s.filter,scoring:'7-x; complete21; raw or MRAT-centered',weights:'anweight',source:sourceLine(),results:results.map(r=>{const {rows,...x}=r;return x;})};
    const context={scope:'Ámbito: '+scope+'; ronda(s) '+[...new Set(good.map(r=>r.round))].join(', ')+'; '+pop.toLowerCase(),source:sourceLine(),name:cname};
    out.querySelector('.contarlo-btn').addEventListener('click',()=>window.MediaESSContarlo.open(A,window.MediaESSContarlo.pvq(good,context,centered)));
  }
  // Lectura: prioridades (positivas) y valores relegados (negativos), con el sentido de la puntuación centrada.
  function interpretPlain(p,centered){
    const v=p.values.slice(0,10).slice().sort((a,b)=>b.m-a.m);
    return centered?'Prioridades: '+v.slice(0,3).map(x=>x.label+' '+sign(x.m)).join(', ')+'. Menor prioridad relativa: '+v.slice(-3).reverse().map(x=>x.label+' '+sign(x.m)).join(', ')+'.':'Mayor identificación: '+v.slice(0,3).map(x=>x.label+' '+f(x.m,2)).join(', ')+'.';
  }
  function interpret(p,centered){
    const v=p.values.slice(0,10).filter(x=>finite(x.m)),pos=v.filter(x=>x.m>0).sort((a,b)=>b.m-a.m),neg=v.filter(x=>x.m<0).sort((a,b)=>a.m-b.m),u=Object.fromEntries(p.values.slice(10).map((x,i)=>[M.high[i][0],x]));
    const li=(x,c)=>'<li><b class="'+c+'">'+esc(x.label)+'</b><span>'+esc(centered?sign(x.m):f(x.m,2))+(finite(x.lo)?' <i>IC '+esc(f(x.lo,2)+' a '+f(x.hi,2))+(centered&&x.lo<=0&&x.hi>=0?'; compatible con 0':'')+'</i>':'')+'</span></li>';
    if(!centered){const s=v.slice().sort((a,b)=>b.m-a.m);return '<p>Las puntuaciones brutas miden cuánto se parece cada persona a la descripción de cada valor (1 = nada, 6 = mucho). Todas son positivas por construcción y reflejan también el estilo de respuesta (tendencia a puntuar alto o bajo en todos los ítems), por lo que <b>no sirven para comparar prioridades entre grupos</b>: utilice la puntuación centrada.</p><div class="pvq-read"><div><span class="overline">Mayor identificación</span><ol>'+s.slice(0,3).map(x=>li(x,'pos')).join('')+'</ol></div><div><span class="overline">Menor identificación</span><ol>'+s.slice(-3).reverse().map(x=>li(x,'neg')).join('')+'</ol></div></div>';}
    const d1=u.self_transcendence&&u.self_enhancement?u.self_transcendence.m-u.self_enhancement.m:NaN,d2=u.openness&&u.conservation?u.openness.m-u.conservation.m:NaN;
    return '<p>Cada puntuación es la diferencia entre la media de los ítems de un valor y la <b>media personal de los 21 ítems (MRAT)</b>. El cero es el nivel medio de importancia que cada persona concede al conjunto de valores; por eso las puntuaciones de un perfil se compensan entre sí.</p>'
      +'<div class="pvq-read"><div><span class="overline">Por encima de la media personal · prioridades</span><ol>'+(pos.length?pos.map(x=>li(x,'pos')).join(''):'<li>Ninguno</li>')+'</ol></div><div><span class="overline">Por debajo de la media personal · menor prioridad relativa</span><ol>'+(neg.length?neg.map(x=>li(x,'neg')).join(''):'<li>Ninguno</li>')+'</ol></div></div>'
      +'<p><b>Qué significa un valor negativo.</b> No indica rechazo ni una valoración negativa: indica que ese valor importa <b>menos que el promedio de los demás</b> para las mismas personas. «'+esc(neg[0]?neg[0].label:'—')+'» puede seguir puntuándose como «parecido a mí» en la escala original; simplemente queda relegado frente a los valores que se priorizan.</p>'
      +(finite(d1)&&finite(d2)?'<p><b>Tensiones del modelo circular.</b> Autotrascendencia frente a autopromoción: '+esc(sign(d1))+'; apertura al cambio frente a conservación: '+esc(sign(d2))+'. Valores opuestos en el círculo rara vez se priorizan a la vez; una diferencia positiva indica que predomina el primer polo.</p>':'');
  }

  function runSexAge(ds,centered){
    const s=state,j=Number(s.value);
    if(ds.length>1){out.innerHTML=empty('Elija una sola ronda','La comparación entre mujeres y hombres se calcula para un solo dominio de ronda y edición; seleccione una ronda.');return;}
    const d=ds[0];let r;
    try{r=M.sexAge(d.rows,centered,j);}catch(e){out.innerHTML=empty('No se puede comparar a mujeres y hombres',e.message);return;}
    const unit=centered?'Puntuación centrada (MRAT)':'Puntuación bruta 1–6',gapUnit='Mujeres − hombres · '+(centered?'puntos de puntuación centrada':'puntos de la escala 1–6');
    const lab=M.labels[j].label,scope=scopeOf(ds);
    const dec=o=>({label:o.label,...o.gap,color:o.gap.sig?(o.gap.m>0?RED:SLATE):DARK});
    const g1=dots(r.overall.map(dec),{zero:true,unit:gapUnit});
    const g2=lines(r.bands,unit+' · media ponderada e IC 95 % individual de diseño');
    const g3=dots(r.bands.map(b=>({...dec(b),label:b.label+' años'})),{zero:true,unit:gapUnit});
    const charts=[{title:'Brecha mujeres − hombres · diez valores y cuatro dimensiones',note:'Punto: diferencia de medias ponderadas. Segmento: IC simultáneo de Bonferroni (95 % familiar, '+r.family.overall+' comparaciones), solo descriptivo de la incertidumbre. El color sigue la decisión con p de Holm < 0,05: rojo, mayor en mujeres; gris, mayor en hombres; negro, no concluyente.',...g1},
      {title:'«'+lab+'» por tramo de edad y sexo',note:'Media ponderada e IC 95 % individual de diseño en cada tramo. Diferencias entre tramos de edad combinan edad y generación (datos transversales).',...g2},
      {title:'Brecha en «'+lab+'» por tramo de edad',note:'IC simultáneos de Bonferroni (95 % familiar, '+r.family.bands+' tramos); el color sigue la decisión con p de Holm < 0,05. '+(r.hetero?'Heterogeneidad de la brecha entre tramos: F('+r.hetero.df1+', '+f(r.hetero.df2,0)+') = '+f(r.hetero.stat,2)+', p '+A.fp(r.hetero.p)+'.':'Heterogeneidad no estimable.'),...g3}];
    const sig=r.overall.filter(o=>o.gap.sig),fem=sig.filter(o=>o.gap.m>0).map(o=>o.label),mas=sig.filter(o=>o.gap.m<0).map(o=>o.label);
    const big=r.overall.slice(0,10).reduce((a,b)=>Math.abs(b.gap.m)>Math.abs(a.gap.m)?b:a);
    const vb=centered?'priorizan más':'se identifican más con',lead=sig.length?(fem.length?'Las mujeres '+vb+' '+fem.join(', ').toLowerCase():'')+(fem.length&&mas.length?'; los hombres, ':mas.length?'Los hombres '+vb+' ':'')+(mas.length?mas.join(', ').toLowerCase():'')+'.':'Ninguna brecha entre mujeres y hombres resulta concluyente tras ajustar por comparaciones múltiples.';
    const chips=['n = '+f(r.n,0)+' (mujeres '+f(r.nF,0)+'; hombres '+f(r.nM,0)+')',r.design?'Ponderado (anweight) · diseño muestral':'Ponderado · sin diseño estimable',unit,'IC simultáneos de Bonferroni · p de Holm'];
    out.innerHTML=headline('Mujeres frente a hombres · '+domainName(d),sign(big.gap.m),'Mayor brecha · '+big.label+(big.gap.m>0?' (más en mujeres)':' (más en hombres)'),lead,'Diferencias en puntos de '+(centered?'puntuación centrada: comparan prioridades relativas, no intensidad absoluta.':'escala bruta: incluyen diferencias de estilo de respuesta.'),chips);
    const host=document.createElement('div');host.className='sv2-charts';
    const meta={n:r.n,title:'Prioridades de valores de mujeres y hombres ('+domainName(d)+')',chips:[['Muestra','n = '+f(r.n,0)],['Puntuación',centered?'centrada (MRAT)':'bruta 1–6'],['Inferencia',r.design?'anweight · Taylor · Bonferroni':'descriptiva']],scope,universe:'Personas de 15 o más años residentes en hogares privados con sexo registrado y respuestas completas a los 21 ítems.',source:sourceLine(),results:[lead]};
    charts.forEach((g,i)=>host.append(card(i,g,meta)));
    const det=document.createElement('div');det.className='panel d results sv2-details';
    const head1=[['Valor'],['Mujeres','r'],['Hombres','r'],['Brecha M − H','r'],['IC simultáneo','r'],['p Holm','r']];
    const t1=r.overall.map(o=>[o.label,f(o.f.m,3),f(o.m.m,3),sign(o.gap.m),ci(o.gap),o.gap.pHolm==null?'—':A.fp(o.gap.pHolm)]);
    const head2=[['Tramo','c'],['n mujeres','r'],['n hombres','r'],['Mujeres','r'],['Hombres','r'],['Brecha M − H','r'],['IC simultáneo','r'],['p Holm','r']];
    const t2=r.bands.map(b=>[b.label,f(b.f.n,0),f(b.m.n,0),f(b.f.m,3),f(b.m.m,3),sign(b.gap.m),ci(b.gap),b.gap.pHolm==null?'—':A.fp(b.gap.pHolm)]);
    det.innerHTML='<div class="overline">Resultados del análisis</div>'+section(1,'Por qué esta comparación es válida y con qué límites',method(r,centered))+section(2,'Brechas en los diez valores y cuatro dimensiones',table(head1,t1))+section(3,'«'+lab+'» por tramo de edad',table(head2,t2))+'<div class="row pvq-actions"><button type="button" class="btn" id="pvq-json">Ficha reproducible JSON</button></div>';
    out.append(host,det);
    last={files,view:'sexage',round:d.round,edition:d.edition,country:s.country,centered,value:M.labels[j].key,weights:'anweight',variance:'Taylor (estratos y PSU por país), dominios dentro del diseño completo',multiplicity:'IC simultáneos de Bonferroni por familia; p de Holm',source:sourceLine(),result:r};
    const context={scope:'Ámbito: '+scope+'; ronda '+d.round,source:sourceLine(),name:cname};
    out.querySelector('.contarlo-btn').addEventListener('click',()=>window.MediaESSContarlo.open(A,window.MediaESSContarlo.pvqGap(r,context)));
  }
  function method(r,centered){
    return '<p><b>Puntuación.</b> '+(centered?'Se comparan puntuaciones centradas (MRAT), como recomienda Schwartz para contrastar prioridades entre grupos: eliminan las diferencias de estilo de respuesta, que varían con la edad y el sexo. Al ser ipsativas, una brecha positiva en un valor se compensa con brechas negativas en otros; no las sume.':'Las puntuaciones brutas incluyen el estilo de respuesta, que difiere por edad y sexo; para comparar prioridades utilice la puntuación centrada.')+'</p>'
      +'<p><b>Ponderación e incertidumbre.</b> Medias ponderadas con anweight; varianza por linealización de Taylor con estratos y PSU de cada país, estimando mujeres, hombres y tramos como <b>dominios</b> dentro del diseño completo (no se recorta la muestra). '+(r.design?'Grados de libertad de diseño: '+f(r.df,0)+'.':'Sin diseño estimable ('+esc(r.reason)+'): solo estimaciones puntuales.')+'</p>'
      +'<p><b>Comparaciones múltiples.</b> Cada familia (los '+r.family.overall+' valores e índices; los '+r.family.bands+' tramos de edad) usa IC simultáneos de Bonferroni y p ajustados por Holm; una brecha se declara concluyente solo si su p de Holm es inferior a 0,05 (criterio único para el color, el titular y la redacción). La heterogeneidad de la brecha entre tramos se contrasta con un único test de Wald sobre el valor elegido; no se ajusta por la elección entre los '+r.family.overall+' valores, por lo que, si se exploran varios, debe leerse como exploratoria.</p>'
      +'<p><b>Límites.</b> Comparar medias exige invariancia de medida escalar del PVQ-21 entre sexos y edades, que la literatura solo respalda de forma parcial para algunos valores; tómelo como análisis exploratorio. Los tramos de edad mezclan efectos de edad y de generación. Las brechas describen asociaciones, no causas. '+(r.n?'Se excluyen las personas sin edad registrada en los tramos.':'')+'</p>';
  }

  // Solo reacciona el <select> nativo: el radio del desplegable (selectores.js) también burbujea 'change'
  // antes de que el <select> reciba su valor; recalcular entonces lo devolvía a la opción anterior.
  ctl.addEventListener('change',e=>{if(e.target.tagName==='SELECT')run();});
  out.addEventListener('click',e=>{
    if(e.target.id==='pvq-json'&&last){let url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='mediaESS-Schwartz.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  });
})();
