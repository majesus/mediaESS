// Vuelca perfiles PVQ y brechas por sexo y edad del motor de JavaScript para contrastarlos con R survey (tests/schwartz-reference.R).
const M=require('../assets/js/schwartz.js'),fs=require('fs');
const rows=M.parseCSV(fs.readFileSync(require('path').join(__dirname,'..','data','ess11_europa_pvq.csv'),'utf8'));
const out={};
for(const c of ['ES','DE']){
  const rr=c==='ALL'?rows:rows.filter(r=>r.country===c);
  for(const cen of [true,false]){
    const p=M.profile(rr,cen);
    out[c+'|'+cen+'|profile']=p.values.map(v=>[v.m,v.se,v.lo,v.hi]).concat([[p.n,p.kish]]);
  }
  const s=M.sexAge(rr,true,6);
  out[c+'|sexage']={overall:s.overall.map(o=>[o.f.m,o.m.m,o.gap.m,o.gap.se,o.gap.lo,o.gap.hi,o.gap.p,o.gap.pHolm]),bands:s.bands.map(o=>[o.f.m,o.f.se,o.m.m,o.m.se,o.gap.m,o.gap.se,o.gap.lo,o.gap.hi,o.gap.p,o.gap.pHolm]),hetero:s.hetero,df:s.df,n:s.n};
}
fs.writeFileSync(process.argv[2]||'schwartz-js.json',JSON.stringify(out));
