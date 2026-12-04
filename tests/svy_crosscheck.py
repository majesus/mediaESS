"""Contrasta el estimador de diseño de assets/js/stats.js (svyMean, svyGap, waldEqual) con dos
implementaciones independientes sobre data/ess11_europa.csv:
  1. samplics (TaylorEstimator, dominio = casos válidos, estratos de un solo conglomerado omitidos);
  2. pandas/numpy: media de razón linealizada y, para las brechas, regresión ponderada con dummy y
     residuos linealizados por conglomerado (otra derivación del mismo estimador).
Imprime los valores de referencia que fija tests/svy.test.js.
Uso: pip install pandas numpy samplics && node tests/svy_dump.js > /tmp/svy_js.json && python3 tests/svy_crosscheck.py /tmp/svy_js.json
"""
import json, sys, warnings, pathlib
import numpy as np, pandas as pd
warnings.filterwarnings('ignore')
root = pathlib.Path(__file__).resolve().parents[1]
d = pd.read_csv(root / 'data/ess11_europa.csv', keep_default_na=False, na_values=[''])
d['fuma01'] = d.fuma.map({'Sí': 1.0, 'No': 0.0})
js = json.load(open(sys.argv[1]))

def clustvar(df, z):
    t = pd.DataFrame({'h': df.stratum.values, 'c': df.psu.values, 'z': z}).groupby(['h', 'c']).z.sum().reset_index()
    k = t.groupby('h').z.transform('size'); dev = t.z - t.groupby('h').z.transform('mean')
    return float(((k / (k - 1)) * dev ** 2)[k > 1].sum())

def mean_pd(df, y):
    ok = df[y].notna().values; w = df.anweight.values; yy = df[y].fillna(0).values
    W = w[ok].sum(); m = (w[ok] * yy[ok]).sum() / W
    v = clustvar(df, np.where(ok, w * (yy - m) / W, 0.0))
    n = ok.sum(); s2 = (w[ok] * (yy[ok] - m) ** 2).sum() / W * n / (n - 1)
    return m, np.sqrt(v), v / (s2 / n)

def gap_wls(df, y, g, a, b):
    """Coeficiente de la dummy en una regresión ponderada y ~ 1 + 1{g == b}: m_b − m_a; se devuelve a − b."""
    ok = (df[y].notna() & df[g].isin([a, b])).values
    w = df.anweight.values; X = np.column_stack([np.ones(len(df)), (df[g] == b).astype(float).values]); yy = df[y].fillna(0).values
    Xo, yo, wo = X[ok], yy[ok], w[ok]
    A = (Xo * wo[:, None]).T @ Xo; beta = np.linalg.solve(A, (Xo * wo[:, None]).T @ yo)
    e = np.zeros(len(df)); e[ok] = yy[ok] - X[ok] @ beta
    U = (X * (w * e)[:, None]) @ np.linalg.inv(A)   # influencia de cada fila (filas fuera del dominio: 0)
    U[~ok] = 0
    v = clustvar(df, U[:, 1])
    return -beta[1], np.sqrt(v)

def rel(a, b): return abs(a - b) / max(abs(b), 1e-12)
worst = 0
for key, (m, se, deff) in js['means'].items():
    y, c = key.split('|'); sub = d if c == 'ALL' else d[d.cntry == c]
    r = mean_pd(sub, y); worst = max(worst, rel(m, r[0]), rel(se, r[1]), rel(deff, r[2]))
print('medias frente a pandas: error relativo máximo', worst)
from samplics.estimation import TaylorEstimator
from samplics.utils.types import PopParam, SinglePSUEst
worst = 0
for key, (m, se, deff) in js['means'].items():
    y, c = key.split('|'); sub = d if c == 'ALL' else d[d.cntry == c]
    est = TaylorEstimator(PopParam.mean)
    est.estimate(y=sub[y].fillna(1.0).to_numpy(), samp_weight=sub.anweight.to_numpy(), stratum=sub.stratum.to_numpy(), psu=sub.psu.to_numpy(),
                 domain=np.where(sub[y].notna(), 'v', 'na'), remove_nan=False, single_psu=SinglePSUEst.skip)
    worst = max(worst, rel(m, est.point_est['v']), rel(se, est.stderror['v']))
print('medias frente a samplics: error relativo máximo', worst)
worst = 0
for key, (m, se) in js['gaps'].items():
    y, g, a, b, c = key.split('|'); sub = d if c == 'ALL' else d[d.cntry == c]
    r = gap_wls(sub, y, g, a, b); worst = max(worst, rel(m, r[0]), rel(se, r[1]))
print('brechas frente a regresión ponderada linealizada: error relativo máximo', worst)
ms, ses = [], []
for c in sorted(d.cntry.unique()):
    m, se, _ = mean_pd(d[d.cntry == c], 'likrisk'); ms.append(m); ses.append(se)
ms, ses = np.array(ms), np.array(ses); w = 1 / ses ** 2; mb = (w * ms).sum() / w.sum(); x2 = (w * (ms - mb) ** 2).sum()
print('Wald likrisk: pandas', x2, '· JS', js['wald'], '· error relativo', rel(js['wald'], x2))
