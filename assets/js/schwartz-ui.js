(function(){
  'use strict';
  const M=window.Schwartz,A=window.__ess,$=id=>document.getElementById(id),ctl=$('pvq-controls'),out=$('pvq-result'),status=$('pvq-status'),esc=A.esc,f=A.f;
  let groups=new Map(),files=[],last=null;
  const key=r=>JSON.stringify([r.round,r.edition,r.country]);
  function option(items){return items.map(([v,l])=>'<option value="'+esc(v)+'">'+esc(l)+'</option>').join('');}
  const select=(id,label,items)=>'<div class="ctl"><span>'+esc(label)+'</span><select id="'+id+'">'+option(items)+'</select></div>';
  function draw(){
    const rounds=[...new Set([...groups.values()].map(r=>r[0].round))].sort((a,b)=>a-b);
    const countries=[...new Set([...groups.values()].map(r=>r[0].country))].sort();
    ctl.innerHTML=select('pvq-round','Ronda',[...rounds.map(r=>[String(r),'Ronda '+r]),['all','Todas las rondas importadas']])+select('pvq-country','País',countries.map(c=>[c,A.CNAME(c)]).concat([['all','Todos los países']]))+select('pvq-metric','Puntuación',[['centered','Centrada · prioridad relativa'],['raw','Bruta · identificación absoluta']])+select('pvq-filter','Subpoblación',[['all','Todos'],['m','Hombres'],['f','Mujeres'],['young','15–29 años'],['older','60–74 años']])+'<button type="button" class="btn red" id="pvq-run">Calcular perfiles</button><button type="button" class="btn" id="pvq-json" disabled>Ficha JSON</button>';
  }
  async function load(sources){
    out.textContent='';ctl.innerHTML='';groups=new Map();files=[];last=null;
    try{
      if(!sources.length)return;
      status.textContent='Leyendo archivos localmente…';
      for(const src of sources){
        const rows=M.parseCSV(await src.text()),local=new Map();
        for(const row of rows){let k=key(row);if(!local.has(k))local.set(k,[]);local.get(k).push(row);}
        for(const [k,v] of local){if(groups.has(k))throw Error('Dos archivos repiten la misma ronda, edición y país. Importe solo una versión de cada dominio.');groups.set(k,v);}
        files.push(src.name);
      }
      if(!groups.size)throw Error('No hay registros.');
      const n=[...groups.values()].reduce((s,r)=>s+r.length,0);
      status.textContent=f(n,0)+' entrevistas · '+groups.size+' combinaciones de país, ronda y edición · '+files.length+' archivo(s).';
      draw();
    }catch(error){groups=new Map();status.textContent=error.message;}
  }
  $('pvq-file').addEventListener('change',e=>{
    const selected=[...e.target.files];
    if(selected.some(f=>f.size>150000000)){out.textContent='';ctl.innerHTML='';groups=new Map();status.textContent='Use el extracto compacto (tools/extract_ess11_pvq.py); el CSV ancho es demasiado grande.';return;}
    load(selected.map(file=>({name:file.name,text:()=>file.text()})));
  });
  $('pvq-repo').addEventListener('click',()=>load([{name:'ess11_europa_pvq.csv (ESS11 e04.2)',text:async()=>{
    const r=await fetch('data/ess11_europa_pvq.csv');if(!r.ok)throw Error('No se pudo cargar data/ess11_europa_pvq.csv ('+r.status+').');return r.text();}}]));
  const table=(headers,rows)=>'<div class="datawrap"><table class="res"><thead><tr>'+headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(String(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  function bars(profile){
    const centered=profile.centered, domain=centered?[-5,5]:[1,6], X=v=>180+380*(v-domain[0])/(domain[1]-domain[0]),base=X(centered?0:1);
    let b='<svg viewBox="0 0 600 405" role="img" aria-label="Perfil de diez valores e índices superiores" style="width:100%;max-width:760px">';
    for(let i=0;i<profile.values.length;i++){
      const q=profile.values[i],y=22+i*26,x=X(q.m);
      b+='<text x="5" y="'+(y+5)+'" font-size="12">'+esc(q.label)+'</text><rect x="'+Math.min(base,x)+'" y="'+(y-8)+'" width="'+Math.abs(x-base)+'" height="16" fill="'+(i<10?'#bd2338':'#52769e')+'"/><text x="575" y="'+(y+5)+'" text-anchor="end" font-size="12">'+f(q.m,2)+'</text>';
    }
    return b+'<line x1="'+base+'" x2="'+base+'" y1="8" y2="370" stroke="#333"/><text x="180" y="397" font-size="11">'+domain[0]+'</text><text x="560" y="397" text-anchor="end" font-size="11">'+domain[1]+'</text></svg>';
  }
  function run(){
    last=null;out.textContent='';$('pvq-json').disabled=true;
    try{
      const round=$('pvq-round').value,country=$('pvq-country').value,centered=$('pvq-metric').value==='centered',filter=$('pvq-filter').value;
      const include=r=>filter==='all'||filter==='m'&&Number(r.sex)===1||filter==='f'&&Number(r.sex)===2||filter==='young'&&r.age>=15&&r.age<=29||filter==='older'&&r.age>=60&&r.age<=74;
      const subset=[...groups.values()].filter(r=>(round==='all'||r[0].round===Number(round))&&(country==='all'||r[0].country===country));
      if(subset.length>40)throw Error('Seleccione una ronda o país (máximo 40 perfiles por consulta).');
      let results=[];
      subset.sort((a,b)=>a[0].round-b[0].round||a[0].country.localeCompare(b[0].country));
      for(const rows of subset){
        const {round,edition,country}=rows[0];
        try{results.push({round,edition,country,...M.profile(rows,centered,include)});}catch(e){results.push({round,edition,country,error:e.message,total:rows.length});}
      }
      if(!results.length)throw Error('No hay datos para la selección.');
      const rows=results.flatMap(r=>r.error?[[r.round,r.edition,A.CNAME(r.country),'—','—','—','—','—',r.error]]:r.values.map(v=>[r.round,r.edition,A.CNAME(r.country),v.label,f(v.m,3),v.lo===null?'No estimable':f(v.lo,3)+' a '+f(v.hi,3),r.n+'/'+r.eligible,f(r.kish,0),r.design?'Taylor':('Descriptivo: '+r.reason)]));
      const single=results.length===1&&!results[0].error?bars(results[0]):'';
      out.innerHTML='<h3>Perfil '+(centered?'centrado':'bruto')+' · '+results.length+' dominios</h3>'+single+table(['Ronda','Edición','País','Valor','Media','IC 95%','n válido/elegible','n Kish','Diseño'],rows)+'<p class="hint">IC individuales, no simultáneos. n Kish refleja dispersión de pesos, no el efecto de conglomeración. Comparación exploratoria; no inferir diferencias por simple solapamiento de intervalos. Los ítems no aplicables y no respondidos se excluyen y reducen la cobertura. Nunca se mezclan ediciones ni se estiman PSU ausentes.</p>';
      last={files,round,country,centered,filter,scoring:'7-x; complete21; raw or MRAT-centered',weights:'anweight',source:'user-supplied local ESS CSV',results};$('pvq-json').disabled=false;
      if(results.some(r=>!r.error)){
        const scope='Dominios importados de '+[...new Set(results.map(r=>A.CNAME(r.country)))].join(', ')+'; rondas '+[...new Set(results.map(r=>r.round))].join(', ')+'; subpoblación: '+({all:'todos los casos elegibles',m:'hombres',f:'mujeres',young:'15–29 años',older:'60–74 años'}[filter])+'; universo y edición oficial por verificar';
        const context={scope,source:'Fuente: archivos ESS importados por el usuario ('+files.join(', ')+'); verificar DOI y edición de cada ronda; elaboración mediaESS.',name:A.CNAME};
        out.insertAdjacentHTML('beforeend','<div class="editorial-special"><button type="button" class="contarlo-btn" aria-haspopup="dialog">Cómo contarlo ↗</button></div>');
        out.querySelector('.contarlo-btn').addEventListener('click',()=>window.MediaESSContarlo.open(A,window.MediaESSContarlo.pvq(results,context,centered)));
      }
    }catch(e){out.textContent=e.message;}
  }
  ctl.addEventListener('change',()=>{last=null;out.textContent='';$('pvq-json').disabled=true;});
  ctl.addEventListener('click',e=>{
    if(e.target.id==='pvq-run')run();
    if(e.target.id==='pvq-json'&&last){let url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='mediaESS-Schwartz.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  });
})();
