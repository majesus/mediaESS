# Módulo Schwartz PVQ-21

Importa localmente CSV con columnas `essround,edition,cntry,anweight,stratum,psu,gndr,agea` y los 21 ítems originales (con o sin el sufijo «a»). La puntuación se realiza en JavaScript dentro del navegador, sin transmitir microdatos.

## Fuente alternativa aportada

[Kaggle: European Social Survey 2002–2023, rounds 1–11](https://www.kaggle.com/datasets/aashkval/european-social-survey-2002-2023-round-1-11), Oleksandr Shvydkyi, versión 1 (2025-05-09), CC BY-NC-SA 4.0. Fuente original ESS ERIC; cite la edición efectiva en el [portal ESS](https://ess.sikt.no/). No se incorpora esta copia de los microdatos al repositorio público.

Se inspeccionó el CSV completo: los 21 ítems están presentes. Rondas 1–8 sin PSU o estratos en la copia Kaggle; 9–11 con columnas de diseño. Ronda 11 edición 2.0: 40.156 personas en 24 países; 37.398 cuestionarios PVQ completos. No coincide con ESS11 e4.2 (50.116 personas, 30 países) que usa la consola principal. No se combinan ni completan filas entre ediciones.

Comprobación real: España en ronda 10 tiene 2.283 entrevistas pero ningún PVQ completo en esta copia; no puede estimarse el perfil de valores por esa ronda. En ronda 11 España tiene 1.757 PVQ completos de 1.844 entrevistas. La ausencia se conserva y no se imputa.

## ESS11 e04.2 (oficial)

`data/ess11_europa_pvq.csv` (50.116 filas, 30 países) contiene, con los códigos originales 1–6 y sin recodificar, `essround`, `edition` (4.2), `proddate`, `cntry`, `idno`, los pesos (`anweight`, `pspwght`, `pweight`, `dweight`), `stratum`, `psu`, `gndr`, `agea` y los 21 ítems con su nombre oficial. Se genera con `python tools/extract_ess11_pvq.py ESS11e04_2.csv data/ess11_europa_pvq.csv` y la consola lo carga con el botón «Cargar ESS11 e04.2». El `ess11_europa.csv` de la consola está recodificado (sin edición ni ronda, con índices `v_*` y solo nueve ítems `i_*`) y no sirve para este módulo.

## Preparación (rondas anteriores, Kaggle)

Descargue el ZIP original y ejecute en local:

```bash
python3 tools/extract_kaggle_pvq.py archivo.zip extractos
```

El script conserva 29 columnas (no idno), todos los registros, sus códigos y ediciones; normaliza los nombres PVQ. Genera un CSV compacto por ronda y procedencia JSON. Importe uno o varios CSV en la sección Schwartz de mediaESS. También puede importar un CSV oficial con las columnas necesarias y conservar su edición original.

## Cálculo

Invertir 7−x; los 21 ítems deben estar completos y dentro de 1–6. Puntuación bruta = media de ítems de cada valor. Centrada = puntuación bruta − MRAT. Los cuatro índices se calculan por media de los ítems de sus dimensiones (hedonismo se incluye en apertura). La regla completa de 21 es conservadora y transparente, no una imputación. Se mantienen los índices brutos docentes preexistentes.

Los perfiles nacionales se ponderan por anweight. Los IC se calculan por Taylor cuando el diseño está completo y hay variación; si no, se presentan exclusivamente descriptivos. Se conserva el diseño fuera de la subpoblación elegida. No se mezclan ediciones, ni se reconstruyen diseños. Las comparaciones longitudinales son exploratorias; no verifican invariancia internacional de medida.

Fuente metodológica: [ESS Human Values Scale](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_core_questionnaire_human_values.pdf).
