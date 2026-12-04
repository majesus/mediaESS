// Vuelca los resultados de la pestaña «Regresión» (curvas de efectos y contrastes de forma e interacción) para
// contrastarlos con tests/reg_effects_crosscheck.py (statsmodels / numpy / patsy).
// Uso: node tests/reg_effects_dump.js > /tmp/reg_js.json   (requiere playwright y Chromium)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.csv': 'text/csv', '.json': 'application/json', '.md': 'text/markdown' };
const X4 = ['sexo', 'edad', 'estudios', 'ingresos'];
const SCEN = [
  { id: 'lm_poly2', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'poly2', mod: '' } },
  { id: 'lm_poly3_nostd', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'poly3', mod: '', std: false } },
  { id: 'lm_rcs4_sexo', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'rcs', knots: '4', mod: 'sexo' } },
  { id: 'lm_rcs5', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'rcs', knots: '5', mod: '' } },
  { id: 'lm_rcs3_estudios', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'rcs', knots: '3', mod: 'estudios' } },
  { id: 'lm_lspline2_estudios', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'edad', form: 'lspline', knots: '2', mod: 'estudios' } },
  { id: 'lm_lin_lrscale', sel: { y: 'imwbcnt', model: 'lm', xs: ['sexo', 'edad', 'estudios', 'lrscale'], focal: 'edad', form: 'lin', mod: 'lrscale' } },
  { id: 'lm_catfocal_sexo', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'estudios', form: 'lin', mod: 'sexo' } },
  { id: 'lm_catfocal_ref', sel: { y: 'imwbcnt', model: 'lm', xs: X4, focal: 'estudios', form: 'lin', mod: '', refs: { estudios: 'Superiores', sexo: 'Mujer' } } },
  { id: 'logit_rcs_sexo', sel: { y: 'fuma', model: 'logit', lv: 'Sí', xs: X4, focal: 'edad', form: 'rcs', knots: '4', mod: 'sexo' } },
  { id: 'logit_poly3', sel: { y: 'fuma', model: 'logit', lv: 'Sí', xs: X4, focal: 'edad', form: 'poly3', mod: '' } },
  { id: 'pois_poly2', sel: { y: 'dosprt', model: 'pois', xs: X4, focal: 'edad', form: 'poly2', mod: 'sexo' } },
  { id: 'ord_poly2_sexo', sel: { y: 'rlgdgr', model: 'ord', xs: ['sexo', 'edad', 'estudios'], focal: 'edad', form: 'poly2', mod: 'sexo' } },
  { id: 'ord_rcs', sel: { y: 'rlgdgr', model: 'ord', xs: ['sexo', 'edad', 'estudios'], focal: 'edad', form: 'rcs', knots: '4', mod: '' } },
  { id: 'lm_design_rcs_sexo', sel: { y: 'imwbcnt', model: 'lm', xs: ['sexo', 'edad', 'estudios'], focal: 'edad', form: 'rcs', knots: '4', mod: 'sexo', design: true } },
  { id: 'lm_design_lin', sel: { y: 'imwbcnt', model: 'lm', xs: ['sexo', 'edad', 'estudios'], focal: 'edad', form: 'lin', mod: '', design: true } },
];
(async () => {
  const b = await chromium.launch(process.env.MEDIAESS_CHROMIUM ? { executablePath: process.env.MEDIAESS_CHROMIUM } : {}), pg = await (await b.newContext({ viewport: { width: 1500, height: 1000 } })).newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'localhost') return r.abort(); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'no' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await pg.goto('http://localhost/index.html'); await pg.waitForSelector('#svg *', { state: 'attached', timeout: 20000 });
  await pg.click('#mtabs button[data-i="9"]'); await pg.waitForTimeout(1200);
  const out = [];
  for (const sc of SCEN) {
    const r = await pg.evaluate(sel => {
      const A = window.__ess; Object.assign(A.st.sel, { std: true, fe: false, design: false, knots: '', refs: {} }, sel); A.renderAll();
      const res = window.__mediaESS.result, s = A.st.sel, lv = {};
      s.xs.concat([s.y]).forEach(k => { const c = A.st.ds.byK[k]; if (c && c.type === 'cat') lv[k] = A.factorOf(c).levels; });
      return { sel: JSON.parse(JSON.stringify(s)), eff: res.eff || null, test: res.test, err: res.error || res.msg || null, levels: lv, n: res.n };
    }, sc.sel);
    out.push(Object.assign({ id: sc.id }, r));
  }
  console.log(JSON.stringify({ scenarios: out, errs })); await b.close();
})();
