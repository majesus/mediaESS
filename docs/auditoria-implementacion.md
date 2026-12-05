# Auditoría metodológica — estado de implementación

## Entrega 1: correcciones y salvaguardas

- Selección de países respetada, incluso si es un país. La clusterización exige al menos cuatro países seleccionados.
- η² usa el mismo ámbito que las medias nacionales y se rechaza una comparación que excluya países silenciosamente por falta de precisión.
- Los errores estándar nulos o con cero grados de libertad no generan falsa precisión; la regresión se detiene si no hay grados de libertad de diseño.
- IC de proporciones interiores por transformación logit y método delta; en los extremos se indica que no se puede estimar incertidumbre con este método.
- Regresión: pesos y diseño por defecto cuando están disponibles, conservación de conglomerados sin casos completos en la linealización, rechazo de resultados no convergentes, métricas logísticas ponderadas dentro de muestra y ausencia de AIC cuasi-Poisson.
- Pruebas clásicas, regresión ordinal sin diseño y clusterización ESS se identifican como exploratorias y no generan exportaciones periodísticas.
- Las estimaciones nacionales e internacionales muestran cobertura y tamaño efectivo de Kish (solo variación de pesos), y la distribución ponderada descriptiva de respuestas cuando hay como máximo 30 categorías.
- Se evita presentar una ausencia de significación como equivalencia. Las posiciones nacionales son puntuales.
- Exportación de ficha JSON con configuración, fuente, resultados, código R e historial de configuraciones de la sesión. El historial no corrige automáticamente decisiones adaptativas.

## Entrega 2: inferencia avanzada

- Módulo específico de diseño complejo: Rao–Scott F de segundo orden, correlación ponderada con incertidumbre delta/Fisher, medias por grupo y Wald, pares con p Holm e IC Bonferroni.
- Comparación de promedio de personas y promedio de países, rangos conservadores de posiciones simultáneas, brecha bruta y brecha estandarizada con países igualmente ponderados.
- Medias ajustadas por una covariable numérica con interacción y efectos fijos de país, estandarizadas sobre la distribución observada fija.
- Odds proporcionales ponderadas con un predictor numérico y contraste de igualdad de pendientes acumulativas mediante covarianza conjunta de PSU. Validación predictiva interna por PSU e índice de estabilidad exploratoria de k-means ponderado de dos variables.
- Verificador de hipótesis sobre una media respecto de un umbral/margen y equivalencia TOST. No sustituye una comprobación independiente de una afirmación periodística.
- Armonización local mediante manifiesto explícito, preservación de códigos originales, puntuación centrada completa de los 21 ítems PVQ, y análisis de evolución para CSV armonizado con países comunes y diseño por país-ronda.
- Política estricta de estratos solitarios en el nuevo módulo y pruebas independientes en R survey en CI, además de prueba de interfaz en Chromium.

## Límites aún abiertos

Las siguientes tareas no se consideran completadas por esta entrega. Requieren una implementación y validación específica:

1. Los contrastes clásicos permanecen docentes. La inferencia avanzada cubre las pruebas indicadas, pero no todas las combinaciones posibles de modelos factoriales, interacciones, resultados ordinales y proporciones raras.
2. Obtener los archivos originales ESS10/11 y revisar sus codebooks, fechas, modos y equivalencia. No es posible reconstruir los 21 ítems a partir de los índices brutos y los nueve ítems disponibles. El armonizador se ha probado con datos sintéticos, no con los originales ausentes.
3. Ampliar el módulo ordinal a modelos multivariantes; realizar validación predictiva realmente externa en otra ronda/país, estabilidad de agrupaciones multivariantes y evaluación de invariancia de medida. Las medias ajustadas actuales tratan la distribución de referencia como fija.
4. El verificador prueba hipótesis numéricas; no certifica afirmaciones causales, comparabilidad ni confirmación fuera de muestra.
5. Las pruebas contra R son referencias específicas: no certifican todo el motor o todos los resultados generados.
6. La licencia y redistribución comercial requieren aclaración del titular ESS ERIC. La aplicación no concede permisos ajenos.

## Fuentes

- [Guía de ponderación ESS](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_weighting_data_1_1.pdf)
- [Escala de Schwartz](https://zis.gesis.org/s/skala/openScale/253?lang=en)
- [Condiciones ESS](https://www.europeansocialsurvey.org/contact/disclaimer)
## Revisión de diciembre de 2026 (auditoría de 65292ae)

| Hallazgo | Corrección aplicada |
|---|---|
| H1 | Caché por identidad de columna (`WeakMap`), no por nombre. Se comprueba alineación y medias con ES/IT/PT y efectos fijos de país. |
| H2 | Lecturas exploratorias sin afirmar generalización o utilidad predictiva; no significación no equivale a ausencia. |
| H3 | Titular de brechas distingue magnitud absoluta y signo; una inversión se identifica como estimación puntual, no como prueba de ambas brechas por separado. |
| H4 | Una sola clave de ponderación y diseño, coherente con el modelo realmente ajustado. |
| H5 | Silueta: >0,70 fuerte; >0,50 razonable; >0,25 débil; resto sin estructura sustancial. Aviso de selección de k con el mismo índice. |
| H6 | Se retira la clasificación causal y el porcentaje de atenuación calculado con métricas incompatibles. Comparación descriptiva, contraste de interacción cuando existe. No se afirma un cambio de magnitud sin contraste directo sobre una métrica común. |
| H7 | Interpretación del contraste secuencial condicionada a la interacción y al orden de factores. |
| H8 | Gl de regresión basados en PSU con casos completos y peso positivo; la varianza conserva las PSU vacías del diseño original. |
| H9 | Política fail en estimadores y modelos de diseño, con error que indica el número de estratos solitarios. Código R actualizado. |
| H10 | Imputación simple: proporción de casos afectados por grupo sobre las variables finales y advertencia de estructura artificial. |
| H11 | Ámbito agregado rotulado como países ESS11, incluido Israel; gusto por el riesgo 0–6. |
| H12 | Recuento principal de brechas significativas tras Bonferroni. |
| H13 | Código R de términos tipificados con las constantes de centrado y escala de los casos completos efectivamente usados por la aplicación. |

## Diseño muestral por defecto en los contrastes 01–05

Con datos ESS, los contrastes χ² de independencia, *t*, ANOVA de uno y dos factores, correlación y proporción pasan a calcularse con el diseño muestral (`assets/js/disenio.js`, sobre `Survey2`): F de Rao–Scott de segundo orden, F de Wald con `regTermTest`, correlación ponderada con IC delta y proporción con IC logit y *t* de Wald. Los gl de diseño son los de todo el diseño seleccionado (`degf(des)`), salvo en el ANOVA de dos factores, que usa los gl de residuo de cada `svyglm`. La política de estratos solitarios es `fail`.

| Elemento | Verificación |
|---|---|
| χ², *t*, ANOVA, ANOVA de dos factores, correlación y proporción con diseño | `tests/disenio.test.js` y `tests/disenio-reference.R` (R survey) sobre ES y ES+PT+IT con datos reales |
| Código de R que genera la consola | Ejecutado en R y comparado con las cifras de la aplicación (χ², t, ANOVA, correlación, proporción) |
| Texto de «Cómo contarlo» | `tests/contarlo.test.js` y `tests/survey2-browser.js` |

La bondad de ajuste (F de Wald de H0: proporciones iguales) y el control por una tercera variable en *t*, ANOVA y correlación (`svyglm(Y ~ Z + X [+ X:Z])` con F de Wald por término) usan el diseño y están validados frente a R `survey`. Sin versión con diseño, y por tanto exploratorios: el control en tablas χ² (CMH), la clusterización (descriptiva, sin distribución muestral) y la regresión sin la casilla de diseño. El contraste clásico se conserva en cada resultado como referencia.
