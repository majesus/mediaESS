# mediaESS · Consola de contrastes estadísticos en el navegador

Consola interactiva (HTML, CSS y JavaScript, sin servidor ni dependencias) para calcular los contrastes del **capítulo 6 de Chapman y Feit (2019)** —chi-cuadrado, binomial exacta, *t* de Student, ANOVA, ANOVA de dos factores y correlación— sobre un CSV. Su diseño y su comportamiento reproducen la slide 132 (paneles de variables, gráfico y «Contraste aplicado», árbol de decisión, ejemplos rápidos y modal de comparaciones por pares de Bonferroni) de *Planificación de medios* (laboratorio ESS «Del perfil observable al perfil profundo»).

**Sitio publicado:** <https://majesus.github.io/mediaESS/>

## Qué hace

La barra de seis pestañas **indica el contraste que se está ejecutando** (en rojo). En modo **automático** el asistente lo elige según el tipo de las dos variables y la barra es solo un indicador; en modo **manual** el usuario fija la prueba (único modo con Binomial y Dos factores) y las pestañas son selectores.

La consola carga un CSV de `data/` (o el que suba el estudiante), pide las variables y aplica el contraste que corresponde. Para cada prueba entrega el estadístico, el valor p, el tamaño del efecto, las tres lecturas del capítulo (evidencia, tamaño y relevancia), un gráfico y el **código de R equivalente**, de modo que el estudiante pueda comprobarlo con `chisq.test()`, `binom.test()`, `t.test()`, `aov()`/`anova()` o `cor.test()`.

| Pestaña | Equivalente en R | Módulo del capítulo 6 |
|---|---|---|
| Modo automático | Elige el contraste según el tipo de las dos variables (categórica × numérica → *t* o ANOVA; categórica × categórica → χ²; numérica × numérica → *r*). **No agrupa ninguna variable numérica** salvo que se pida tratar Y como categorías | 02–06 |
| 01 Chi-cuadrado | `chisq.test()` (independencia, bondad de ajuste, Yates) | 02 |
| 02 Binomial | `binom.test()` (p exacto e IC de Clopper-Pearson) | 03 |
| 03 *t* de Student | `t.test()` (Welch o varianzas iguales) | 04 |
| 04 ANOVA | `aov()`, `anova()`, `pairwise.t.test()` con Bonferroni | 05 |
| 05 Dos factores | `anova(aov(y ~ A + B + A:B))` (sumas de cuadrados secuenciales) | 06 |
| 06 Correlación | `cor.test()`, `lm()` | — |

## Datos

| Archivo | Descripción |
|---|---|
| `data/seg_df.csv` | `seg.df` (300 clientes) del capítulo 5-6 de Chapman y Feit |
| `data/ess11_es.csv` | European Social Survey, ronda 11, España (1.844 casos, subconjunto docente) |
| `data/*_diccionario.*` | Diccionarios de variables |
| `data/README.md` | **Origen, licencia, citación y valores de control** |

## Uso en clase

1. Abra el sitio publicado, elija `seg.df` y siga la [guía de práctica](practicas/guia_capitulo6.md).
2. Copie el código de R y ejecútelo tras `read.csv("data/seg_df.csv")` en R/RStudio: los resultados deben coincidir.
3. Para trabajar en local: `python -m http.server` en la raíz del repositorio y abra <http://localhost:8000>. Abrir `index.html` con doble clic no permite leer los CSV por restricciones del navegador; en ese caso use «Subir mi CSV».

## Verificación

`node tests/stats.test.js` compara el motor estadístico (`assets/js/stats.js`) con los valores de R/SciPy/statsmodels sobre `seg.df` (χ², binomial, Welch, ANOVA de uno y dos factores, interacción, Yates y correlación). El flujo de GitHub Actions ejecuta esta prueba antes de cada despliegue.

## Despliegue en GitHub Pages

El flujo `.github/workflows/pages.yml` publica el sitio estático en cada *push* a `main`. Requiere activar una sola vez **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Licencias

Código: MIT (`LICENSE`). Datos: condiciones propias en `data/README.md` (el subconjunto ESS es CC BY-NC-SA 4.0, uso no comercial; `seg.df` es material docente del libro de Chapman y Feit).

## Referencias

- Chapman, C. y Feit, E. M. (2019). *R for Marketing Research and Analytics* (2.ª ed.). Springer.
- European Social Survey European Research Infrastructure (ESS ERIC) (2025). *ESS11 – integrated file, edition 4.1* [Data set]. Sikt.
