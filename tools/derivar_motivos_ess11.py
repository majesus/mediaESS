"""Recupera del archivo integrado oficial ESS11 e04.2 el motivo de cada celda vacía de data/ess11_europa.csv (D5).

ess11_europa.csv convierte en celda vacía los códigos de no aplicable, rechazo, no sabe y sin respuesta, de modo que
no distingue a quien no tenía que responder (fuera del universo de la pregunta) de quien no respondió. Este script
lee el archivo oficial (completo o un extracto con cntry, idno y las variables de origen), comprueba que cada celda
vacía del CSV de la consola corresponde exactamente a un código de perdido del oficial y escribe:

  - data/ess11_europa_motivos.csv: cntry, idno y, por variable con vacíos, una letra por fila (vacía si el valor es válido).
  - data/ess11_europa_motivos_resumen.csv: recuento por variable y motivo.

Letras: n = no aplicable (6, 66, 666, 6666 o 55 de ccnthum en el filtro), r = rechazo (7…), s = no sabe (8…),
x = sin respuesta o no disponible (9…), o = sin categoría armonizable (eisced 0 y 55), m = índice sin ítems válidos
suficientes por motivos distintos (solo v_*).

Uso: python3 tools/derivar_motivos_ess11.py RUTA/ESS11e04_2.csv
El archivo oficial no se redistribuye en este repositorio: descárguelo de https://ess.sikt.no (ESS11, edición 4.2).
"""
import csv, pathlib, sys, collections

root = pathlib.Path(__file__).resolve().parents[1]
data = root / 'data'
ETIQ = {'n': 'no_aplicable', 'r': 'rechazo', 's': 'no_sabe', 'x': 'sin_respuesta', 'o': 'sin_categoria', 'm': 'mixto'}


def codigos(texto):
    """'66, 77, 88, 99' → {'66': 'n', '77': 'r', …}; '0 y 55 sin categoría' → 'o'."""
    out = {}
    for tok in texto.replace('(', ' ').replace(')', ' ').replace(',', ' ').split():
        if tok.isdigit():
            if tok in ('0', '55'):
                out[tok] = 'o'
            else:
                out[tok] = {'6': 'n', '7': 'r', '8': 's', '9': 'x'}[tok[0]]
    return out


def main(ruta):
    with (data / 'ess11_europa.csv').open(encoding='utf-8-sig', newline='') as fh:
        rows = list(csv.DictReader(fh))
    dic = list(csv.DictReader((data / 'ess11_europa_diccionario.csv').open(encoding='utf-8-sig')))
    with open(ruta, encoding='utf-8-sig', newline='') as fh:
        off = {(r['cntry'], r['idno']): r for r in csv.DictReader(fh)}
    assert len(off) == len(rows) == 50116, (len(off), len(rows))
    if 'edition' in next(iter(off.values())):
        ed = {r['edition'] for r in off.values()}
        assert ed == {'4.2'}, ed
    keys = [(r['cntry'], r['idno']) for r in rows]
    assert all(k in off for k in keys), 'cntry + idno no coinciden con el archivo oficial'

    out_cols, resumen = [], []
    for d in dic:
        k = d['variable']
        if d['codigos_a_vacio_segun_codebook'] in ('—', '') or k in ('cntry', 'idno', 'id'):
            continue
        fuentes = [s.strip() for s in d['variable_ess_de_origen'].split('(')[0].split(',') if s.strip()]
        mapa = codigos(d['codigos_a_vacio_segun_codebook'])
        letras = []
        for r, key in zip(rows, keys):
            o = off[key]
            motivos = [mapa.get(o[s]) for s in fuentes]
            if len(fuentes) == 1:
                m = motivos[0]
                # wrclmch: el 6 del codebook es «no aplicable» (filtro ccnthum = 55, «el clima no está cambiando»)
                if r[k] == '':
                    assert m is not None, (k, key, o[fuentes[0]])
                else:
                    assert m is None, (k, key, o[fuentes[0]], r[k])
                letras.append(m or '')
            else:
                # índice de Schwartz: vacío si los ítems válidos no llegan a la mitad
                validos = sum(1 for m in motivos if m is None)
                vacio = validos < -(-len(fuentes) // 2)
                assert vacio == (r[k] == ''), (k, key, validos, r[k])
                if not vacio:
                    letras.append('')
                else:
                    tipos = {m for m in motivos if m is not None}
                    letras.append(tipos.pop() if len(tipos) == 1 else 'm')
        if not any(letras):
            continue
        out_cols.append((k, letras))
        c = collections.Counter(l for l in letras if l)
        resumen.append([k, '+'.join(fuentes), sum(c.values())] + [c.get(l, 0) for l in ETIQ])

    with (data / 'ess11_europa_motivos.csv').open('w', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh, lineterminator='\n')
        w.writerow(['cntry', 'idno'] + [k for k, _ in out_cols])
        for i, key in enumerate(keys):
            w.writerow(list(key) + [l[i] for _, l in out_cols])
    with (data / 'ess11_europa_motivos_resumen.csv').open('w', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh, lineterminator='\n')
        w.writerow(['variable', 'variable_ess_de_origen', 'n_vacios'] + list(ETIQ.values()))
        w.writerows(resumen)
    # coherencia con el diccionario: los vacíos explicados son todos los vacíos
    nv = {d['variable']: int(d['n_vacios']) for d in dic}
    for r in resumen:
        assert r[2] == nv[r[0]], (r[0], r[2], nv[r[0]])
    print('Escritas', len(out_cols), 'variables; todos los vacíos tienen motivo.')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
