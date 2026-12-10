// A07 y A10 (auditoría del 10-dic-2026): el R exportado para un CSV importado se ejecuta SIN modificarlo (solo se coloca el archivo en
// data/ de un directorio temporal) y debe leer los mismos datos y analizar el mismo dominio que la pantalla.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.csv':'text/csv','.json':'application/json','.md':'text/markdown'};
const close=(a,b,tol,msg)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),msg+': JS '+a+' R '+b);
const rscript=(code,csv)=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mediaess-r7-'));fs.mkdirSync(path.join(dir,'data'));fs.writeFileSync(path.join(dir,'data','c.csv'),csv);fs.writeFileSync(path.join(dir,'s.R'),code);
  const run=cp.spawnSync('Rscript',['s.R'],{cwd:dir,env:{...process.env,LC_ALL:'C.UTF-8'},encoding:'utf8'});assert.equal(run.status,0,run.stderr);return run.stdout;};
(async()=>{const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});try{
  const page=await b.newPage();await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost')return r.abort();const p=path.join(ROOT,decodeURIComponent(u.pathname));return fs.existsSync(p)?r.fulfill({status:200,contentType:types[path.extname(p)]||'text/plain',body:fs.readFileSync(p)}):r.fulfill({status:404,body:'missing'});});
  const load=async(csv,declared)=>{await page.goto('http://localhost/index.html');await page.waitForFunction(()=>window.__ess?.st?.full);await page.setInputFiles('#file',{name:'c.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.waitForFunction(()=>window.__ess.st.meta.id==='up');for(const [k,v] of Object.entries(declared)){await page.selectOption('select[data-measure="'+k+'"]',v);await page.waitForTimeout(150);}};
  const run=sel=>page.evaluate(sel=>{const A=window.__ess,st=A.st;st.mode='manual';st.tab=sel.tab;A.setDefaults();Object.assign(st.sel,sel.s);A.renderAll();const o=window.__mediaESS.result;return {err:o.error,code:o.code,raw:o.rawClassic,stats:o.stats,n:o.n};},sel);
  // A07: «;», coma decimal, nombre con espacio y código «01»; Welch.
  const rows=[];for(let i=0;i<30;i++){rows.push(['01',(10+i*.5)]);rows.push(['02',(11+i*.5+(i%3))]);}
  const csv='grupo;nivel salarial\n'+rows.map(r=>r[0]+';'+String(r[1]).replace('.',',')).join('\n')+'\n';
  await load(csv,{'nivel salarial':'quantitative'});let r=await run({tab:'t',s:{y:'nivel salarial',x:'grupo',l1:'01',l2:'02',welch:true}});assert(!r.err,r.err);
  let out=rscript(r.code,csv),m=/t = (-?[\d.]+), df = ([\d.]+), p-value = ([\d.e-]+)/.exec(out);assert(m,out);
  close(r.raw.t,Number(m[1]),1e-4,'t');close(r.raw.df,Number(m[2]),1e-4,'df');close(r.raw.p,Number(m[3]),1e-3,'p');
  // A10: A = B = (0,1,2), C = (20): el R exportado excluye C, como la pantalla (n = 6, F(1; 4) = 0, p = 1).
  const csv2='grupo,y\nA,0\nA,1\nA,2\nB,0\nB,1\nB,2\nC,20\n';
  await load(csv2,{y:'quantitative'});r=await run({tab:'anova',s:{y:'y',x:'grupo'}});assert(!r.err,r.err);assert.equal(r.n,6);
  out=rscript(r.code,csv2);m=/grupo\s+(\d+)\s+\S+\s+\S+\s+(\S+)\s+(\S+)/.exec(out);assert(m,out);assert.equal(Number(m[1]),1);close(Number(m[2]),0,1e-9,'F');close(Number(m[3]),1,1e-9,'p');
  assert(/Residuals\s+4\b/.test(out),'gl residuales 4: '+out);
  console.log('R exportado de un CSV importado: lectura (A07) y dominio del ANOVA (A10) idénticos a la pantalla.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
