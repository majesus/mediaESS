"""Deriva de data/ess11_europa.csv (fuente de verdad) los archivos que usa la consola.

  - data/ess11_europa_diccionario.json: diccionario que lee la consola (etiquetas, bloques, niveles,
    puntos de corte, unidades y papel de cada columna).
  - data/ess11_es.csv y data/ess11_es_diccionario.{csv,json}: subconjunto de España con las columnas
    del antiguo subconjunto docente (compatibilidad con guías y código de R existentes).

El tratamiento de los datos (perdidos según el codebook, índices de Schwartz, laboral, edad_t,
ponderación y diseño) no se hace aquí: procede del archivo integrado ESS11 e04.2 y está documentado
variable a variable en data/ess11_europa_diccionario.csv. Este script solo selecciona y reetiqueta.
Uso: python3 tools/derivar_ess11.py
"""
import csv, json, pathlib, collections

root = pathlib.Path(__file__).resolve().parents[1]
data = root / 'data'

with (data / 'ess11_europa.csv').open(encoding='utf-8-sig', newline='') as fh:
    rows = list(csv.DictReader(fh))
assert len(rows) == 50116, len(rows)
dic = {r['variable']: r for r in csv.DictReader((data / 'ess11_europa_diccionario.csv').open(encoding='utf-8-sig'))}
tpl = json.loads((data / 'ess11_es_diccionario.json').read_text(encoding='utf-8'))
tplv = {v['k']: v for v in tpl['variables']}
countries = sorted({r['cntry'] for r in rows})
assert len(countries) == 30, countries

def levels_of(k):
    return [x.strip() for x in dic[k]['valores_o_niveles'].split('|')]

def var_entry(k):
    """Entrada del diccionario de la consola para la variable k (plantilla del subconjunto de España + reglas de Europa)."""
    d = dic[k]
    v = dict(tplv.get(k, {}))
    v['k'] = k
    v['l'] = v.get('l') or d['etiqueta']
    v['src'] = d['variable_ess_de_origen']
    v['rule'] = d['regla_de_recodificacion']
    v['na_codes'] = d['codigos_a_vacio_segun_codebook']
    if d['tipo'] == 'categórica':
        v['type'] = 'cat'
        v['levels'] = levels_of(k)
    elif d['tipo'] == 'numérica':
        v['type'] = 'num'
    if k == 'edad':
        v['range'], v['lo'] = '15-90', 15.0
    return v

out = []
out.append({'k': 'cntry', 'l': 'País', 'g': 'Observable · sociodemográfica', 'type': 'cat', 'levels': countries,
            'src': 'cntry', 'rule': 'Copia literal (ISO 3166-1 alfa-2)', 'na_codes': '—', 'country': True})
for k in ('idno', 'id'):
    out.append({'k': k, 'l': dic[k]['etiqueta'], 'g': 'Identificador', 'type': 'id', 'src': dic[k]['variable_ess_de_origen']})
for k in dic:
    if k in ('cntry', 'idno', 'id', 'anweight', 'psu', 'stratum'):
        continue
    out.append(var_entry(k))
out.append({'k': 'anweight', 'l': 'Peso de análisis (pspwght × pweight)', 'g': 'Diseño muestral', 'type': 'num', 'role': 'weight', 'src': 'anweight'})
out.append({'k': 'psu', 'l': 'Unidad primaria de muestreo', 'g': 'Diseño muestral', 'type': 'num', 'role': 'psu', 'src': 'psu'})
out.append({'k': 'stratum', 'l': 'Estrato de muestreo', 'g': 'Diseño muestral', 'type': 'num', 'role': 'stratum', 'src': 'stratum'})

meta = {
    'dataset': 'ess11_europa',
    'title': 'European Social Survey, ronda 11 · 30 países',
    'n': len(rows),
    'countries': countries,
    'n_by_country': dict(sorted(collections.Counter(r['cntry'] for r in rows).items())),
    'observable': ['cntry'] + tpl['observable'],
    'design': {'weight': 'anweight', 'psu': 'psu', 'stratum': 'stratum', 'country': 'cntry'},
    'citation': 'European Social Survey European Research Infrastructure (ESS ERIC). (2026). ESS11 integrated file, edition 4.2 [Data set]. Sikt - Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11e04_2',
    'variables': out,
}
(data / 'ess11_europa_diccionario.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

# ---- subconjunto de España con las columnas del antiguo ess11_es.csv
legacy = [v['k'] for v in tpl['variables']]
es = [r for r in rows if r['cntry'] == 'ES']
assert len(es) == 1844, len(es)
with (data / 'ess11_es.csv').open('w', encoding='utf-8', newline='') as fh:
    w = csv.writer(fh, lineterminator='\n')
    w.writerow(legacy)
    for r in es:
        w.writerow(['NA' if r[k] == '' else r[k] for k in legacy])

tpl_new = dict(tpl)
tpl_new['title'] = 'European Social Survey, ronda 11 · España (filas de ES de ess11_europa.csv)'
tpl_new['n'] = len(es)
vs = []
for v in tpl['variables']:
    v = dict(v)
    if v['k'] in dic and dic[v['k']]['tipo'] == 'categórica':
        v['levels'] = levels_of(v['k'])
    if v['k'] == 'edad':
        v['range'], v['lo'] = '15-90', 15.0
    vs.append(v)
tpl_new['variables'] = vs
(data / 'ess11_es_diccionario.json').write_text(json.dumps(tpl_new, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

old = list(csv.DictReader((data / 'ess11_es_diccionario.csv').open(encoding='utf-8-sig')))
for r in old:
    k = r['variable']
    vals = [e[k] for e in es]
    r['n_validos'] = str(sum(x != '' for x in vals))
    r['n_perdidos'] = str(sum(x == '' for x in vals))
    if k in dic and dic[k]['tipo'] == 'categórica':
        r['valores_o_niveles'] = ' | '.join(levels_of(k))
    if k == 'edad':
        r['valores_o_niveles'] = '15-90'
with (data / 'ess11_es_diccionario.csv').open('w', encoding='utf-8', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(old[0].keys()), lineterminator='\n')
    w.writeheader(); w.writerows(old)
print('ok', len(rows), 'filas;', len(es), 'de España;', len(out), 'variables en el diccionario de la consola')
