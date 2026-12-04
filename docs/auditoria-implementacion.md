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
