"""Contrasta la pestaña «Regresión» (curvas de efectos, bandas de confianza y contrastes de forma e interacción)
con implementaciones independientes sobre data/ess11_europa.csv (España):
  · statsmodels: OLS, GLM (binomial, Poisson con escala de Pearson) y OrderedModel; Wald (F o χ²) por bloque de columnas;
  · numpy: base de spline cúbico restringido de Harrell escrita desde la fórmula, y estimador de diseño (linealización de Taylor)
    para la regresión lineal ponderada;
  · patsy: base `cr()` (spline cúbico natural) como segunda vía para las curvas con RCS.
Uso: node tests/reg_effects_dump.js > /tmp/reg_js.json && python3 tests/reg_effects_crosscheck.py /tmp/reg_js.json
Sale con código 1 si alguna diferencia supera la tolerancia."""
import json, sys, warnings, pathlib
import numpy as np, pandas as pd, patsy
import statsmodels.api as sm
from statsmodels.miscmodels.ordinal_model import OrderedModel
from scipy import stats
warnings.filterwarnings('ignore')
root = pathlib.Path(__file__).resolve().parents[1]
D = pd.read_csv(root / 'data/ess11_europa.csv', keep_default_na=False, na_values=['']); D = D[D.cntry == 'ES'].reset_index(drop=True)
js = json.load(open(sys.argv[1])); assert not js['errs'], js['errs']
HARRELL = {3: [.10, .50, .90], 4: [.05, .35, .65, .95], 5: [.05, .275, .50, .725, .95]}
bad = []

def rel(a, b): return abs(a - b) / max(abs(b), 1e-9)
def chk(name, a, b, tol):
    e = rel(a, b) if abs(b) > 1e-3 else abs(a - b)
    if not (e <= tol): bad.append((name, a, b, e))
    return e

def rcs_basis(x, k):
    K = len(k); cols = [x]; p3 = lambda u: np.maximum(u, 0) ** 3
    for j in range(K - 2):
        cols.append((p3(x - k[j]) - p3(x - k[K - 2]) * (k[K - 1] - k[j]) / (k[K - 1] - k[K - 2]) + p3(x - k[K - 1]) * (k[K - 2] - k[j]) / (k[K - 1] - k[K - 2])) / (k[K - 1] - k[0]) ** 2)
    return np.column_stack(cols)

def clustvar_cov(X, w, e, strata, psu):
    """Matriz de covarianzas de diseño del WLS (linealización de Taylor; estratos de un solo conglomerado omitidos)."""
    A = (X * w[:, None]).T @ X; Ai = np.linalg.inv(A); U = X * (w * e)[:, None]
    t = pd.DataFrame(U); t['h'] = strata; t['c'] = psu
    obs = t.groupby(['h', 'c']).size(); full = D[['stratum', 'psu']].drop_duplicates().rename(columns={'stratum': 'h', 'psu': 'c'})
    tot = full.merge(t.groupby(['h', 'c']).sum().reset_index(), on=['h', 'c'], how='left').fillna(0.0); M = np.zeros((X.shape[1], X.shape[1]))
    for h, g in tot.groupby('h'):
        n = len(g)
        if n < 2: continue
        Z = g.drop(columns=['h', 'c']).to_numpy(); Z = Z - Z.mean(0); M += n / (n - 1) * Z.T @ Z
    return Ai @ M @ Ai, (int(len(obs)), int(obs.reset_index().h.nunique()))

def run(sc):
    sel, eff, lev = sc['sel'], sc['eff'], sc['levels']; xs = sel['xs']; focal = eff['focal']; form = eff['form']; modk = sel['mod'] if sel['mod'] else ''
    std = bool(sel['std']); design = bool(sel.get('design')); model = sel['model']; y = sel['y']
    need = [y] + xs; df = D.dropna(subset=need).copy()
    if design: df = df[df.anweight > 0]
    df = df.reset_index(drop=True); n = len(df); assert n == sc['n'], (sc['id'], n, sc['n'])
    w = df.anweight.to_numpy() if design else np.ones(n)
    wm = lambda v: float((w * v).sum() / w.sum())
    isnum = lambda k: k not in lev
    # respuesta
    if model == 'logit': yv = (df[y] == sel['lv']).astype(float).to_numpy()
    else: yv = df[y].to_numpy(float)
    # columnas: bloques con su papel
    cols, names, role = [], [], []   # role: 'base' | 'focal' | 'mod'
    def cat_cols(k):
        present = [l for l in lev[k] if (df[k] == l).any()]; ref = sel['refs'][k]; oth = [l for l in present if l != ref]
        return oth, present
    meta = {}
    for k in xs:
        if isnum(k):
            v = df[k].to_numpy(float); m = v.mean(); sd = v.std(ddof=1); meta[k] = (m, sd)
        else: meta[k] = cat_cols(k)
    # función de base del predictor focal
    knots = None
    if isnum(focal):
        m, sd = meta[focal]; xv = df[focal].to_numpy(float)
        if form in ('poly2', 'poly3'):
            dg = 2 if form == 'poly2' else 3; bf = lambda x: np.column_stack([((x - m) / sd) ** d for d in range(1, dg + 1)])
        elif form == 'lspline':
            nk = int(sel['knots'] or 1); knots = [float(np.quantile(xv, q / (nk + 1))) for q in range(1, nk + 1)]
            bf = lambda x: np.column_stack([(x - m) / sd] + [np.maximum(x - t, 0) / sd for t in knots])
        elif form == 'rcs':
            nk = int(sel['knots'] or 4); knots = [float(np.quantile(xv, q)) for q in HARRELL[nk]]; bf = lambda x: rcs_basis(x, knots)
        else: bf = lambda x: ((x - m) / sd if std else x).reshape(-1, 1)
        if knots is not None:
            for a, b2 in zip(knots, eff['knots']): chk(sc['id'] + ' nudo', b2, a, 1e-9)
    else:
        oth, present = meta[focal]; bf = lambda lv: np.array([[1.0 if lv == l else 0.0 for l in oth]])
    nf = bf(df[focal].to_numpy(float)).shape[1] if isnum(focal) else len(meta[focal][0])
    if modk:
        if isnum(modk): mm, ms = meta[modk]; mf = lambda v: np.array([[(v - mm) / ms]])
        else: moth, _ = meta[modk]; mf = lambda lv: np.array([[1.0 if lv == l else 0.0 for l in moth]])
    def design_row(means, fx, mv):
        """Fila completa: medias de las columnas base y las de focal, moderador e interacción para (x, grupo)."""
        base = [means[k] for k in means]
        fcol = bf(np.array([fx], float))[0] if isnum(focal) else bf(fx)[0]
        parts = base + [fcol]
        if modk:
            mcol = mf(mv)[0]; parts += [mcol, np.outer(fcol, mcol).ravel()]
        return np.concatenate([np.atleast_1d(p) for p in parts])
    # columnas de entrenamiento y medias de las columnas base
    def build_matrix(bfun):
        blocks, means, base_names = [], {}, []
        for k in xs:
            if k == focal or k == modk: continue
            if isnum(k):
                m, sd = meta[k]; c = ((df[k].to_numpy(float) - m) / sd) if std else df[k].to_numpy(float); blocks.append(c.reshape(-1, 1)); means[k] = np.array([wm(c)])
            else:
                oth, _ = meta[k]; c = np.column_stack([(df[k] == l).astype(float) for l in oth]); blocks.append(c); means[k] = np.array([wm(c[:, i]) for i in range(c.shape[1])])
        fb = bfun(df[focal].to_numpy(float)) if isnum(focal) else np.column_stack([(df[focal] == l).astype(float) for l in meta[focal][0]])
        blocks.append(fb); mb = None
        if modk:
            mb = ((df[modk].to_numpy(float) - meta[modk][0]) / meta[modk][1]).reshape(-1, 1) if isnum(modk) else np.column_stack([(df[modk] == l).astype(float) for l in meta[modk][0]])
            blocks.append(mb); blocks.append(np.column_stack([fb[:, i] * mb[:, j] for i in range(fb.shape[1]) for j in range(mb.shape[1])]))
        return np.column_stack(blocks), means, fb.shape[1], (mb.shape[1] if mb is not None else 0)
    X, means, nf, nm = build_matrix(bf)
    nbase = sum(len(v) for v in means.values()); fpos = list(range(nbase, nbase + nf)); mpos = list(range(nbase + nf, nbase + nf + nm)); ipos = list(range(nbase + nf + nm, X.shape[1]))
    p = X.shape[1]
    # ajuste
    if model == 'ord':
        # puntuaciones y niveles
        lv = sorted(df[y].unique()); score = np.array(lv, float); code = df[y].map({v: i for i, v in enumerate(lv)}).to_numpy()
        res = OrderedModel(code, X, distr='logit').fit(method='bfgs', disp=0, maxiter=2000, gtol=1e-9)
        b = res.params[:p]; V = res.cov_params()[:p, :p] if hasattr(res.cov_params(), 'shape') and not hasattr(res.cov_params(), 'iloc') else res.cov_params().iloc[:p, :p].to_numpy()
        Vfull = np.asarray(res.cov_params()); K = len(lv); dfres = np.inf
        def ordE(par, row):
            eta = row @ par[:p]; th = np.concatenate([[par[p]], par[p] + np.cumsum(np.exp(par[p + 1:]))]); cum = np.concatenate([1 / (1 + np.exp(-(th - eta))), [1.0]]); pr = np.diff(np.concatenate([[0], cum])); return float(pr @ score)
        def predict(row):
            par = np.asarray(res.params); m0 = ordE(par, row); g = np.zeros(len(par))
            for i in range(len(par)):
                h = 1e-6 * max(1, abs(par[i])); pp, pm = par.copy(), par.copy(); pp[i] += h; pm[i] -= h; g[i] = (ordE(pp, row) - ordE(pm, row)) / (2 * h)
            se = np.sqrt(g @ Vfull @ g); return m0, max(score[0], m0 - 1.959963984540054 * se), min(score[-1], m0 + 1.959963984540054 * se)
        tol = 5e-4; kind = 'chi2'
    else:
        Xc = sm.add_constant(X, prepend=True, has_constant='add')
        if design:
            wls = sm.WLS(yv, Xc, weights=w).fit(); e = yv - Xc @ wls.params
            strata, psu = df.stratum.to_numpy(), df.psu.to_numpy(); Vd, (npsu, nstr) = clustvar_cov(Xc, w, e, strata, psu)
            b, V = np.asarray(wls.params), Vd; dfres = npsu - nstr - p; kind = 'F'
        elif model == 'lm':
            r = sm.OLS(yv, Xc).fit(); b, V, dfres = np.asarray(r.params), np.asarray(r.cov_params()), r.df_resid; kind = 'F'
        elif model == 'logit':
            r = sm.GLM(yv, Xc, family=sm.families.Binomial()).fit(tol=1e-13, maxiter=500); b, V, dfres = np.asarray(r.params), np.asarray(r.cov_params()), np.inf; kind = 'chi2'
        else:
            r = sm.GLM(yv, Xc, family=sm.families.Poisson()).fit(scale='X2', tol=1e-13, maxiter=500); b, V, dfres = np.asarray(r.params), np.asarray(r.cov_params()), r.df_resid; kind = 'F'
        q = stats.t.ppf(.975, dfres) if np.isfinite(dfres) else 1.959963984540054
        def predict(row):
            rr = np.concatenate([[1.0], row]); eta = rr @ b; se = np.sqrt(rr @ V @ rr); a, c = eta - q * se, eta + q * se
            if model == 'lm': return eta, a, c
            if model == 'logit': L = lambda z: 1 / (1 + np.exp(-z)); return L(eta), L(a), L(c)
            return np.exp(eta), np.exp(a), np.exp(c)
        tol = 1e-7
    # curvas
    maxe = 0
    for gi, g in enumerate(eff['groups']):
        for pt in eff['curves'][gi]:
            if isnum(focal): fx = pt['x']
            else: fx = eff['levels'][int(pt['x'])]['label']
            mv = None
            if modk: mv = g['v'] if isnum(modk) else g['label']
            row = design_row(means, fx, mv); m0, lo, hi = predict(row)
            for nmq, a, c in (('m', pt['m'], m0), ('lo', pt['lo'], lo), ('hi', pt['hi'], hi)): maxe = max(maxe, chk(f"{sc['id']} curva {nmq} g{gi} x={fx}", a, c, tol))
    # contrastes por bloque
    maxw = 0
    def wald(idx):
        idx = [i + (0 if model == 'ord' else 1) for i in idx]; bb = np.asarray(b)[idx]; Vg = np.asarray(V)[np.ix_(idx, idx)]; W = float(bb @ np.linalg.solve(Vg, bb)); q_ = len(idx)
        if kind == 'F': return q_, W / q_, stats.f.sf(W / q_, q_, dfres), dfres
        return q_, W, stats.chi2.sf(W, q_), np.inf
    offs = {}; pos = 0
    for k in xs:
        if k == focal or k == modk: continue
        ln = len(means[k]); offs[k] = list(range(pos, pos + ln)); pos += ln
    for j in eff['joint']:
        k, tag = j['k'], j['tag']
        if tag == 'int': idx = ipos
        elif tag == 'nl': idx = fpos[1:] + [ipos[t] for t in range(len(ipos)) if t // max(1, nm) >= 1]
        elif tag == 'focal': idx = fpos + ipos
        elif tag == 'mod': idx = mpos + ipos
        else: idx = offs[k]
        q_, st, pv, d2 = wald(idx); w_ = j['w']
        assert w_['q'] == q_, (sc['id'], j['name'], w_['q'], q_)
        maxw = max(maxw, chk(f"{sc['id']} Wald {j['name']} estadístico", w_['stat'], st, 1e-6 if model != 'ord' else 5e-3), chk(f"{sc['id']} Wald {j['name']} p", w_['p'], pv, 1e-5 if model != 'ord' else 5e-3))
        if kind == 'F': chk(f"{sc['id']} gl {j['name']}", w_['df'], d2, 1e-12)
    extra = ''
    # segunda vía para el RCS: base natural de patsy (cr) con las mismas posiciones de nudos
    if form == 'rcs' and model in ('lm', 'logit') and not design:
        xv = df[focal].to_numpy(float); kk = knots; kw = dict(knots=kk[1:-1], lower_bound=kk[0], upper_bound=kk[-1])
        dm = patsy.dmatrix('cr(x, knots=kn, lower_bound=lo, upper_bound=hi, constraints="center")', {'x': xv, 'kn': kw['knots'], 'lo': kw['lower_bound'], 'hi': kw['upper_bound']})
        di = dm.design_info
        def bfp(x): return np.asarray(patsy.build_design_matrices([di], {'x': x, 'kn': kw['knots'], 'lo': kw['lower_bound'], 'hi': kw['upper_bound']})[0])[:, 1:]
        X2, means2, nf2, nm2 = build_matrix(bfp); X2c = sm.add_constant(X2, prepend=True, has_constant='add')
        r2 = (sm.OLS(yv, X2c).fit() if model == 'lm' else sm.GLM(yv, X2c, family=sm.families.Binomial()).fit(tol=1e-13, maxiter=500)); b2, V2 = np.asarray(r2.params), np.asarray(r2.cov_params())
        q2 = stats.t.ppf(.975, r2.df_resid) if model == 'lm' else 1.959963984540054; me2 = 0
        for gi, g in enumerate(eff['groups']):
            for pt in eff['curves'][gi]:
                fx = pt['x']; fcol = bfp(np.array([fx], float))[0]; parts = [means2[k] for k in means2] + [fcol]
                if modk:
                    mcol = mf(g['v'] if isnum(modk) else g['label'])[0]; parts += [mcol, np.outer(fcol, mcol).ravel()]
                rr = np.concatenate([[1.0]] + [np.atleast_1d(t) for t in parts]); eta = rr @ b2; se = np.sqrt(rr @ V2 @ rr); a, c = eta - q2 * se, eta + q2 * se
                L = (lambda z: z) if model == 'lm' else (lambda z: 1 / (1 + np.exp(-z)))
                for nm_, v1, v2 in (('m', pt['m'], L(eta)), ('lo', pt['lo'], L(a)), ('hi', pt['hi'], L(c))): me2 = max(me2, chk(f"{sc['id']} patsy-cr {nm_} x={fx}", v1, v2, 1e-6))
        extra = f' · vía patsy cr: máx. error rel. {me2:.1e}'
    print(f"{sc['id']:<24} n={n:<5} p={p:<3} curvas: máx. error rel. {maxe:.1e} · contrastes: {maxw:.1e}{extra}")

for sc in js['scenarios']:
    assert sc['eff'], sc
    run(sc)
print('\nDIFERENCIAS FUERA DE TOLERANCIA:' if bad else '\nTodas las comparaciones dentro de tolerancia.')
for t in bad[:25]: print('  ', t)
sys.exit(1 if bad else 0)
