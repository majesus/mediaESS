// D5: motivos de los valores perdidos. Comprueba el módulo puro y la coherencia de los archivos de datos.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const P = require('../assets/js/perdidos.js');
const root = path.join(__dirname, '..');

function csv(text) { return text.replace(/\r/g, '').split('\n').filter(Boolean).map(l => l.split(',')); }
let ok = 0;
function t(name, fn) { fn(); ok++; console.log('ok', name); }

t('adjuntar y desglosar un caso mínimo', () => {
  const ds = { n: 4, byK: { cntry: { v: ['ES', 'ES', 'FR', 'FR'] }, idno: { v: [1, 2, 3, 4] }, y: { l: 'Y', v: [1, null, null, null] } } };
  const r = P.adjuntar([['cntry', 'idno', 'y'], ['ES', '1', ''], ['ES', '2', 'n'], ['FR', '3', 's'], ['FR', '4', 'r']], ds);
  assert.ok(r.ok, r.error);
  const d = P.desglose(ds.byK.y);
  assert.deepStrictEqual([d.vacios, d.n, d.s, d.r, d.x, d.noRespuesta], [3, 1, 1, 1, 0, 2]);
  assert.strictEqual(P.texto('Y', d), '«Y»: 1 fuera del universo de la pregunta (no aplicable); 2 sin respuesta válida (1 no sabe, 1 rechazo)');
  assert.deepStrictEqual(P.json('y', 'Y', d), { variable: 'y', etiqueta: 'Y', vacios: 3, noAplicable: 1, noSabe: 1, rechazo: 1, sinRespuesta: 0, sinCategoria: 0, mixto: 0 });
});

t('rechaza motivos desalineados o incoherentes', () => {
  const mk = () => ({ n: 2, byK: { cntry: { v: ['ES', 'ES'] }, idno: { v: [1, 2] }, y: { v: [1, null] } } });
  assert.ok(!P.adjuntar([['cntry', 'idno', 'y'], ['ES', '2', ''], ['ES', '1', 'n']], mk()).ok, 'orden de filas');
  assert.ok(!P.adjuntar([['cntry', 'idno', 'y'], ['ES', '1', 's'], ['ES', '2', 'n']], mk()).ok, 'motivo en un valor válido');
  assert.ok(!P.adjuntar([['cntry', 'idno', 'y'], ['ES', '1', ''], ['ES', '2', '']], mk()).ok, 'vacío sin motivo');
  assert.ok(!P.adjuntar([['cntry', 'idno', 'y'], ['ES', '1', ''], ['ES', '2', 'q']], mk()).ok, 'letra desconocida');
  const ds = mk(); P.adjuntar([['cntry', 'idno', 'y'], ['ES', '1', 's'], ['ES', '2', 'n']], ds);
  assert.strictEqual(ds.byK.y.why, undefined, 'un fallo no deja motivos a medias');
});

t('data/ess11_europa_motivos.csv explica todos los vacíos de ess11_europa.csv, fila a fila', () => {
  const datos = csv(fs.readFileSync(path.join(root, 'data/ess11_europa.csv'), 'utf8').replace(/^﻿/, ''));
  const mot = csv(fs.readFileSync(path.join(root, 'data/ess11_europa_motivos.csv'), 'utf8'));
  const h = datos[0], ds = { n: datos.length - 1, byK: {} };
  h.forEach((k, j) => { ds.byK[k] = { l: k, v: datos.slice(1).map(r => r[j] === '' ? null : r[j]) }; });
  const r = P.adjuntar(mot, ds);
  assert.ok(r.ok, r.error);
  // toda columna con vacíos tiene motivos (salvo identificadores y diseño, que no tienen vacíos)
  h.forEach(k => { const c = ds.byK[k]; if (c.v.some(x => x === null)) assert.ok(c.why, 'sin motivos: ' + k); });
  const res = csv(fs.readFileSync(path.join(root, 'data/ess11_europa_motivos_resumen.csv'), 'utf8'));
  const idx = Object.fromEntries(res[0].map((k, j) => [k, j]));
  res.slice(1).forEach(row => {
    const d = P.desglose(ds.byK[row[0]]);
    assert.deepStrictEqual([d.vacios, d.n, d.r, d.s, d.x, d.o, d.m], ['n_vacios', 'no_aplicable', 'rechazo', 'no_sabe', 'sin_respuesta', 'sin_categoria', 'mixto'].map(k => Number(row[idx[k]])), row[0]);
  });
  // valores de referencia del archivo oficial ESS11 e04.2
  const lr = P.desglose(ds.byK.lrscale), nt = P.desglose(ds.byK.netustm), wr = P.desglose(ds.byK.wrclmch);
  assert.deepStrictEqual([lr.r, lr.s, lr.x, lr.n], [2031, 5426, 32, 0]);
  assert.deepStrictEqual([nt.n, nt.r, nt.s, nt.x], [10730, 43, 443, 49]);
  assert.strictEqual(wr.n, 599);
});

console.log(ok + ' pruebas de motivos de perdidos superadas');
