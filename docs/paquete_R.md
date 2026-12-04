# Hoja de ruta: de consola web a paquete de R

Objetivo: que cada análisis de la consola se pueda ejecutar y publicar desde R con los mismos números.

## Fases

1. **Núcleo (`mediaESS` 0.1):** datos (`ess11_europa`, diccionario) con `data/`; funciones `ess_contraste()` (t, ANOVA, χ², r, dos factores, binomial), `ess_paises()` (media, proporción y brecha con `survey`, Wald, Bonferroni por pares) y `ess_control()` (CMH, ANCOVA, correlación parcial).
2. **Multivariante (0.2):** `ess_cluster()` (k-means, `hclust` ward.D2, `dbscan::hdbscan`) con informe de NA; `ess_regresion()` (`lm`, `glm`, `MASS::polr`, `survey::svyglm`).
3. **Reglas y salida (0.3):** reglas de compatibilidad de roles (`ess_roles()`), ficha técnica y resultados como objetos `ess_ficha`, gráficos `ggplot2` con la misma estética y exportación a PNG/SVG 1600 × 900.
4. **Publicación (1.0):** documentación `roxygen2`, viñetas «datos frente a bulos», pruebas `testthat` contra los valores de `tests/*.json`, `pkgdown` y archivo en CRAN/r-universe.

## Decisiones pendientes

- Licencia de los datos (CC BY-NC-SA 4.0 impide CRAN con datos incrustados): descargar con `essurvey` o distribuir en un paquete de datos aparte.
- Nombre definitivo del paquete.

## Equivalencias ya verificadas

Cada resultado de la consola incluye su código de R; los motores de JavaScript se validan en `tests/` frente a SciPy, statsmodels y scikit-learn (HDBSCAN puede diferir de `dbscan::hdbscan` en empates del árbol).
