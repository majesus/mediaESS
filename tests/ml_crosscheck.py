"""Genera tests/ml_fixture.json: referencias de scikit-learn, SciPy y statsmodels para validar assets/js/ml.js.
Uso: python3 tests/ml_crosscheck.py  (requiere numpy, scipy, scikit-learn, statsmodels y pandas)."""
import csv, json, os, numpy as np
from sklearn.cluster import KMeans, HDBSCAN
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score, calinski_harabasz_score, davies_bouldin_score
from scipy.cluster.hierarchy import ward, fcluster
import statsmodels.api as sm
from statsmodels.miscmodels.ordinal_model import OrderedModel

here = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.DictReader(open(os.path.join(here, '../data/ess11_europa.csv'))))
es = [r for r in rows if r['cntry'] == 'ES']
rng = np.random.default_rng(11)
out = {}

def num(r, k):
    return float(r[k]) if r[k] != '' else None

# ---- clusterización de personas (España, valores de Schwartz, casos completos)
items = ['i_fun', 'i_adv', 'i_nov', 'i_cre', 'i_env', 'i_tra', 'i_seg', 'i_ric', 'i_exi']
comp = [[num(r, k) for k in items] for r in es]
comp = np.array([c for c in comp if None not in c])[:600]
Z = (comp - comp.mean(0)) / comp.std(0, ddof=1)
out['items'] = comp.tolist()
km = KMeans(n_clusters=4, n_init=30, random_state=0).fit(Z)
out['kmeans'] = {'k': 4, 'inertia': float(km.inertia_), 'labels': km.labels_.tolist(),
                 'sil': float(silhouette_score(Z, km.labels_)), 'ch': float(calinski_harabasz_score(Z, km.labels_)), 'db': float(davies_bouldin_score(Z, km.labels_))}
pc = PCA(n_components=3).fit(Z)
out['pca'] = {'explained': pc.explained_variance_ratio_.tolist(), 'loadings_abs': np.abs(pc.components_).tolist()}

# ---- Ward (SciPy) sobre 40 puntos en 4 dimensiones con estructura
P = np.vstack([rng.normal(m, .6, (14, 4)) for m in (0, 3, 6)])[:40]
out['ward'] = {'X': P.tolist(), 'cut3': (fcluster(ward(P), 3, 'maxclust') - 1).tolist(), 'cut4': (fcluster(ward(P), 4, 'maxclust') - 1).tolist()}

# ---- HDBSCAN (scikit-learn): tres grupos y ruido
B = np.vstack([rng.normal((0, 0), .5, (90, 2)), rng.normal((5, 5), .6, (80, 2)), rng.normal((0, 6), .4, (70, 2)), rng.uniform(-2, 8, (25, 2))])
for name, mcs in (('hdb_a', 15), ('hdb_b', 8)):
    h = HDBSCAN(min_cluster_size=mcs).fit(B)
    out[name] = {'mcs': mcs, 'X': B.tolist(), 'labels': h.labels_.tolist()}
Zs = Z[:300]
h = HDBSCAN(min_cluster_size=12).fit(Zs)
out['hdb_ess'] = {'mcs': 12, 'X': Zs.tolist(), 'labels': h.labels_.tolist()}

# ---- regresiones (España): likrisk ~ mujer + edad(z) + estudios; fuma ~ ...; dosprt (Poisson)
def col(k): return [num(r, k) if k not in ('sexo', 'estudios', 'fuma') else r[k] for r in es]
d = []
for r in es:
    if r['likrisk'] == '' or r['edad'] == '' or r['estudios'] == '' or r['dosprt'] == '' or r['fuma'] == '' or r['sexo'] == '': continue
    d.append(dict(y=float(r['likrisk']), edad=float(r['edad']), mujer=1.0 if r['sexo'] == 'Mujer' else 0.0, med=1.0 if r['estudios'] == 'Medios' else 0.0, sup=1.0 if r['estudios'] == 'Superiores' else 0.0,
                  dos=float(r['dosprt']), fuma=1.0 if r['fuma'] == 'Sí' else 0.0, w=float(r['anweight']), psu=r['psu'], st=r['stratum']))
d = d[:1500]
ed = np.array([x['edad'] for x in d]); edz = (ed - ed.mean()) / ed.std(ddof=1)
X = np.column_stack([np.ones(len(d)), [x['mujer'] for x in d], edz, [x['med'] for x in d], [x['sup'] for x in d]])
def tab(res): return {'b': res.params.tolist(), 'se': res.bse.tolist(), 'p': res.pvalues.tolist()}
y = np.array([x['y'] for x in d]); ols = sm.OLS(y, X).fit()
out['reg'] = {'X': X.tolist(), 'y': y.tolist(), 'ols': {**tab(ols), 'r2': float(ols.rsquared), 'r2adj': float(ols.rsquared_adj), 'aic': float(ols.aic)}}
yf = np.array([x['fuma'] for x in d]); lg = sm.GLM(yf, X, family=sm.families.Binomial()).fit()
out['reg']['yf'] = yf.tolist(); out['reg']['logit'] = {**tab(lg), 'dev': float(lg.deviance), 'null': float(lg.null_deviance), 'aic': float(lg.aic)}
yd = np.array([x['dos'] for x in d]); po = sm.GLM(yd, X, family=sm.families.Poisson()).fit()
out['reg']['yd'] = yd.tolist(); out['reg']['pois'] = {**tab(po), 'dev': float(po.deviance), 'aic': float(po.aic)}
# MCO ponderado con diseño: sándwich de linealización con estratos y conglomerados (implementación independiente en numpy)
w = np.array([x['w'] for x in d]); key = [(x['st'], x['psu']) for x in d]
wls = sm.WLS(y, X, weights=w).fit(); beta = wls.params; res = y - X @ beta
A = (X * w[:, None]).T @ X; Ai = np.linalg.inv(A); U = X * (w * res)[:, None]
strata = {}
for i, (s, c) in enumerate(key): strata.setdefault(s, {}).setdefault(c, np.zeros(X.shape[1])); strata[s][c] += U[i]
Bm = np.zeros((X.shape[1],) * 2); npsu = nstr = 0
for s, cs in strata.items():
    m = len(cs)
    if m < 2: continue
    npsu += m; nstr += 1; M = np.array(list(cs.values())); Mb = M.mean(0); D = M - Mb; Bm += m / (m - 1) * D.T @ D
V = Ai @ Bm @ Ai
out['reg']['wls_design'] = {'w': w.tolist(), 'strata': [k[0] for k in key], 'psu': [k[1] for k in key], 'b': beta.tolist(), 'se': np.sqrt(np.diag(V)).tolist(), 'df': npsu - nstr - X.shape[1] + 1}
# ordinal: dosprt (0–7) agrupada en 0,1,2,3+
yo = np.minimum(yd, 3).astype(int)
om = OrderedModel(yo, X[:, 1:], distr='logit').fit(method='bfgs', disp=False, maxiter=500)
out['reg']['yo'] = yo.tolist(); out['reg']['ord'] = {'b': om.params[:4].tolist(), 'th': [float(om.params[4]), float(om.params[4] + np.exp(om.params[5])), float(om.params[4] + np.exp(om.params[5]) + np.exp(om.params[6]))], 'se': om.bse[:4].tolist(), 'll': float(om.llf)}
# ---- contrastes conjuntos de Wald por variable (sexo = columna 1, edad = 2, estudios = columnas 3 y 4)
from scipy import stats as sps
GR = {'sexo': [1], 'edad': [2], 'estudios': [3, 4]}
def rmat(idx, n):
    Rm = np.zeros((len(idx), n))
    for r, i in enumerate(idx): Rm[r, i] = 1
    return Rm
wal = {'groups': GR, 'ols': {}, 'logit': {}, 'design': {}, 'ord': {}}
for g, idx in GR.items():
    q = len(idx); keep = [j for j in range(X.shape[1]) if j not in idx]
    rss_r = sm.OLS(y, X[:, keep]).fit().ssr; F = ((rss_r - ols.ssr) / q) / (ols.ssr / ols.df_resid)          # F parcial de modelos anidados (= tipo II)
    wt = ols.wald_test(rmat(idx, X.shape[1]), use_f=True, scalar=True)
    wal['ols'][g] = {'F': float(F), 'p': float(sps.f.sf(F, q, ols.df_resid)), 'F_sm': float(wt.statistic), 'p_sm': float(wt.pvalue)}
    wl = lg.wald_test(rmat(idx, X.shape[1]), use_f=False, scalar=True)
    wal['logit'][g] = {'chi2': float(wl.statistic), 'p': float(wl.pvalue)}
    bg = beta[idx]; Wd = float(bg @ np.linalg.inv(V[np.ix_(idx, idx)]) @ bg); dfd = npsu - nstr - X.shape[1] + 1
    wal['design'][g] = {'F': Wd / q, 'p': float(sps.f.sf(Wd / q, q, dfd)), 'df': int(dfd)}
    wo = om.wald_test(rmat([i - 1 for i in idx], len(om.params)), use_f=False, scalar=True)
    wal['ord'][g] = {'chi2': float(wo.statistic), 'p': float(wo.pvalue)}
out['reg']['wald'] = wal
json.dump(out, open(os.path.join(here, 'ml_fixture.json'), 'w'))
print('ml_fixture.json escrito', os.path.getsize(os.path.join(here, 'ml_fixture.json')) // 1024, 'KB')
