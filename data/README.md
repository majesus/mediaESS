# Datos de la consola mediaESS

Esta carpeta contiene los CSV que carga la consola y la documentación necesaria para citarlos y usarlos.

| Archivo | Contenido | Filas | Uso previsto |
|---|---|---|---|
| `ess11_es.csv` | European Social Survey, ronda 11, España (subconjunto recodificado) | 1.844 | Laboratorio de contrastes de la slide 132 |
| `ess11_es_diccionario.csv` | Diccionario de variables de `ess11_es.csv` (legible en Excel/R) | 38 | Consulta de los estudiantes |
| `ess11_es_diccionario.json` | Mismo diccionario con puntos de corte y niveles (lo lee la consola) | — | La consola lo lee al cargar |

Codificación UTF-8, separador coma, punto decimal, `NA` para valores perdidos.

## 1. `ess11_es.csv` · European Social Survey, ronda 11 (España)

**Origen.** Subconjunto de los casos de España del *ESS round 11 – 2023* (DOI 10.21338/ess11-2023; edición del archivo integrado por confirmar), sin ponderar, con las variables recodificadas que se describen en `ess11_es_diccionario.csv` (columna `variable_ess_de_origen`). Las variables originales de Schwartz (`impfun`, `imptrad`…) se invirtieron para que 6 = «se parece mucho a mí»; las variables de edad, estudios, ingresos, hábitat y situación laboral se agruparon en las categorías indicadas. La numeración de filas (`id`) es correlativa y **no** corresponde al identificador original (`idno`).

**Licencia.** Los datos del ESS se distribuyen bajo **CC BY-NC-SA 4.0**: uso no comercial, con atribución y compartiendo con la misma licencia. Esta copia modificada se ofrece, por tanto, bajo **CC BY-NC-SA 4.0**. El ESS ERIC recomienda no alojar los conjuntos de datos en sitios externos y enlazar al portal de datos; por ello este archivo es solo un subconjunto docente y no sustituye a la fuente oficial.

**Cómo citar.** European Social Survey European Research Infrastructure (ESS ERIC) (2025). *ESS round 11 – 2023* [Data set]. Sikt – Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11-2023 (indíquese la edición del archivo integrado una vez confirmada). Datos adaptados: «Adapted from ESS Round 11». Datos originales y documentación: <https://www.europeansocialsurvey.org/data>. El ESS ERIC y Sikt no son responsables del análisis ni de la interpretación que se haga aquí.

**Procedencia de la recodificación.** El subconjunto procede de los datos ya incrustados en la slide 132 de la presentación de Planificación de Medios; los nombres de las variables ESS de origen de la columna `variable_ess_de_origen` se infieren de los códigos estándar del ESS y la recodificación exacta no se ha contrastado con el archivo original, de modo que debe verificarse antes de usar este CSV en una publicación.

**Advertencias.** Muestra sin ponderar (no representativa de la población sin los pesos del diseño); `ingresos` tiene 297 perdidos y `netustm` 360 (solo usuarios de Internet). Los contrastes son bilaterales con α = 0,05 y asociación no implica causalidad.

## 2. Cómo usar otro CSV

La consola acepta cualquier CSV (UTF-8; separador coma, punto y coma o tabulador). Detecta como numérica toda columna con ≥ 95 % de valores numéricos y como categórica el resto; las columnas llamadas `id` se ocultan. Los datos se leen en el navegador y no se envían a ningún servidor.

**Conjunto `seg.df` del libro de Chapman y Feit.** Este repositorio no lo redistribuye. Quien lo necesite puede obtenerlo del sitio del libro (<https://r-marketing.r-forge.r-project.org/data.html>, archivo `rintro-chapter5.csv`) y cargarlo con «Subir mi CSV». Cítese: Chapman, C. y Feit, E. M. (2019), *R for Marketing Research and Analytics* (2.ª ed.), Springer.
