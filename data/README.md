# Datos de la consola mediaESS

Esta carpeta contiene los CSV que carga la consola y la documentación necesaria para citarlos y usarlos.

| Archivo | Contenido | Filas | Uso previsto |
|---|---|---|---|
| `ess11_europa.csv` | European Social Survey, ronda 11, **30 países** (archivo integrado, edición 4.2), con pesos y diseño muestral | 50.116 | Conjunto que carga la consola; **fuente de verdad** |
| `ess11_europa_diccionario.csv` | Diccionario variable a variable: variable ESS de origen, regla de recodificación, códigos que pasan a vacío según el codebook, válidos, vacíos y porcentaje | 43 | Consulta y auditoría |
| `ess11_europa_diccionario.json` | Etiquetas, bloques, niveles, puntos de corte y papel de las columnas de diseño (lo lee la consola) | — | La consola lo lee al cargar |
| `ess11_europa_vacios_por_pais.csv` | Porcentaje de vacíos por variable y país | 30 | Antes de comparar países |
| `ess11_europa_motivos.csv` | Motivo de cada celda vacía de `ess11_europa.csv` (no aplicable, rechazo, no sabe, sin respuesta), recuperado del archivo oficial ESS11 e04.2; misma ordenación por `cntry` e `idno` | 50.116 | La consola lo carga junto al CSV para desglosar los excluidos; es opcional |
| `ess11_europa_motivos_resumen.csv` | Recuento por variable y motivo | 36 | Consulta y auditoría |
| `ess11_es.csv` | Las 1.844 filas de España de `ess11_europa.csv`, con las columnas del antiguo subconjunto docente | 1.844 | Compatibilidad con guías y código de R anteriores |
| `ess11_es_diccionario.csv` / `.json` | Diccionario de `ess11_es.csv` | 38 | Consulta |

Codificación UTF-8, separador coma y punto decimal. En `ess11_europa.csv` el valor perdido es la **celda vacía**; en `ess11_es.csv`, `NA`. En R: `read.csv("data/ess11_europa.csv", na.strings = c("", "NA"))`.

## 1. `ess11_europa.csv` · European Social Survey, ronda 11 (30 países)

**Origen.** Derivado del archivo integrado oficial `ESS11e04_2` (edición 4.2, producida el 2 de julio de 2026; 50.116 personas de 15 años o más y 691 variables) con el mismo tratamiento que el conjunto `data/ess_europa/` del repositorio PenalLab, del que este archivo es una copia idéntica (SHA-256 `9b2934a2e0a89e51a5bb5f8f9a6012cd05e5269d18670e5fc1a04a0594777b67`). Países: Austria, Bélgica, Bulgaria, Suiza, Chipre, Alemania, Estonia, España, Finlandia, Francia, Reino Unido, Grecia, Croacia, Hungría, Irlanda, Israel, Islandia, Italia, Lituania, Letonia, Montenegro, Países Bajos, Noruega, Polonia, Portugal, Serbia, Suecia, Eslovenia, Eslovaquia y Ucrania (columna `cntry`, ISO 3166-1 alfa-2; la lista del archivo oficial prevalece).

**Columnas.** `cntry`, `idno` (número de entrevistado del ESS, para cotejo y enlace con otros ficheros), `id` (posición dentro del país; en España reproduce el `id` de `ess11_es.csv`), las 37 variables recodificadas de la práctica y las columnas de diseño `anweight`, `psu` y `stratum`.

**Tratamiento (exacto respecto al codebook).**

1. **Perdidos variable a variable.** Los códigos de no aplicable, rechazo, no sabe y sin respuesta (6…, 7…, 8…, 9…) tienen anchura distinta según la escala y en las escalas 0–10 los valores 6–9 son respuestas válidas, de modo que se recodifican uno a uno según el codebook (columna `codigos_a_vacio_segun_codebook` del diccionario). Sin hacerlo, la media de `agea` sería 58,97, porque 393 casos valen 999.
2. **Índices `v_*` de Schwartz.** Media de 7 − x sobre los ítems válidos, exigiendo al menos la mitad de los ítems (3 de 6, 2 de 4, 3 de 6 y 3 de 5); dos decimales. Es la regla que reproduce el subconjunto de España.
3. **`laboral`** (`mnactic`). Los códigos 5 (enfermedad o discapacidad permanente), 7 (servicio comunitario o militar) y 9 (otra) son **categorías propias**, porque el codebook no los marca como perdidos (66, 77, 88 y 99 sí). En el subconjunto anterior de España esos 54 casos pasaban a `NA`.
4. **`edad_t`.** Primer tramo 15-29, porque el universo del ESS son las personas de 15 años o más. En España nadie tiene 15 años, de modo que el tramo reúne los mismos 335 casos que el antiguo «16-29».
5. **Ítems invertidos.** Los ítems de Schwartz (`i_*`) se invierten (7 − x) para que 6 = «se parece mucho a mí»; `polintr` (5 − x) y `health` (6 − x) para que el valor alto indique más interés o mejor salud.

**España.** Las filas con `cntry == "ES"` reproducen las 1.844 filas del subconjunto anterior celda a celda, salvo los 54 casos de `laboral` descritos y la etiqueta del primer tramo de edad. `tests/stats.test.js` lo comprueba en cada despliegue.

**Motivos de los valores perdidos (D5).** `ess11_europa_motivos.csv` tiene una letra por celda vacía: `n` no aplicable (fuera del universo de la pregunta), `r` rechazo, `s` no sabe, `x` sin respuesta, `o` sin categoría armonizable (`estudios`: `eisced` 0 y 55) y `m` en los índices de Schwartz cuyos ítems no válidos tienen motivos distintos. Las celdas con valor llevan la celda vacía. `tools/derivar_motivos_ess11.py RUTA/ESS11e04_2.csv` lo regenera y comprueba que cada vacío del CSV de la consola corresponde a un código de perdido del oficial y viceversa; el archivo oficial no se redistribuye. Dos universos restringidos aparecen así: `netustm` (10.730 de 11.265 vacíos son no aplicable, personas que no usan Internet a diario o casi) y `wrclmch`/`ccrdprs` (599 personas que afirman que el clima no cambia no reciben la pregunta). Las 206 personas con el código 66 en los 21 ítems de Schwartz figuran como no aplicable en todos ellos. La consola no imputa ni recodifica a partir de estos motivos: solo los informa. En R: `motivos <- read.csv("data/ess11_europa_motivos.csv", colClasses = "character")`, alineado fila a fila con `ess11_europa.csv`.

**Ponderación y diseño muestral.** `anweight` (= `pspwght` × `pweight`) es el peso de análisis que recomienda el ESS, también para comparar o agregar países. `psu` (24.788 conglomerados) y `stratum` (1.474 estratos) son únicos entre países y no tienen vacíos. En R:

```r
library(survey)
options(survey.lonely.psu = "fail")
datos <- read.csv("data/ess11_europa.csv", na.strings = c("", "NA"))
des <- svydesign(ids = ~psu, strata = ~stratum, weights = ~anweight, nest = TRUE, data = datos)
svyby(~likrisk, ~cntry, des, svymean, na.rm = TRUE)
```

Los contrastes 01–06 de la consola suponen muestreo aleatorio simple y no ponderan; el modo «Países · con diseño muestral» sí lo hace (véase el README principal).

**Cautelas.** Reino Unido tiene alrededor de un 8,5 % de vacíos en los ítems de valores; Ucrania, un 47 % en `lrscale`; Grecia (47 %) e Israel (49 %), en ingresos (`ess11_europa_vacios_por_pais.csv`). Comparar medias entre países supone que la escala significa lo mismo en todos (equivalencia de medida), un supuesto que la consola no verifica.

**Licencia y alojamiento.** Los datos del ESS se distribuyen bajo **CC BY-NC-SA 4.0** (uso no comercial, atribución y compartir igual) y su documentación bajo **CC BY-SA 4.0**; esta copia adaptada se ofrece bajo CC BY-NC-SA 4.0. El ESS ERIC recomienda no alojar los datos en sitios externos y enlazar a su portal (<https://www.europeansocialsurvey.org/data>); el alojamiento de esta copia es decisión de la persona responsable del repositorio. El ESS ERIC y Sikt no son responsables de los análisis ni de las interpretaciones que se hagan con ella.

**Cómo citar.**

- Datos: European Social Survey European Research Infrastructure (ESS ERIC). (2026). *ESS11 integrated file, edition 4.2* [Data set]. Sikt - Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11e04_2. Datos adaptados: «Adapted from ESS11 e04.2».
- Documentación: European Social Survey European Research Infrastructure (ESS ERIC). (2024). *ESS11 Data Documentation*. Sikt - Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11-2023

**Regeneración.** `python3 tools/derivar_ess11.py` deriva de `ess11_europa.csv` el diccionario JSON de la consola y `ess11_es.csv` con su diccionario. El tratamiento de los datos no se hace en este repositorio: viene fijado en `ess11_europa.csv` y documentado en `ess11_europa_diccionario.csv`.

## 2. Cómo usar otro CSV

La consola acepta cualquier CSV (UTF-8; separador coma, punto y coma o tabulador). Detecta como numérica toda columna con ≥ 95 % de valores numéricos y como categórica el resto; las columnas llamadas `id` se ocultan. Si el archivo tiene las columnas `cntry`, `anweight`, `psu` y `stratum`, se activan el selector de país y el modo «Países · con diseño muestral». Los datos se leen en el navegador y no se envían a ningún servidor.

**Conjunto `seg.df` del libro de Chapman y Feit.** Este repositorio no lo redistribuye. Quien lo necesite puede obtenerlo del sitio del libro (<https://r-marketing.r-forge.r-project.org/data.html>, archivo `rintro-chapter5.csv`) y cargarlo con «Subir mi CSV». Cítese: Chapman, C. y Feit, E. M. (2019), *R for Marketing Research and Analytics* (2.ª ed.), Springer.
