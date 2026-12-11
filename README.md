# mediaESS · Consola de contrastes estadísticos en el navegador

**Explorar Europa con datos, no con intuiciones.** mediaESS permite a periodistas, equipos de verificación, divulgadores, docentes, estudiantes e investigadores examinar las actitudes y valores de la población de los países participantes en ESS11 sin programar. Convierte preguntas sobre inmigración, confianza, bienestar o valores en estimaciones, comparaciones y gráficos documentados, con acceso al código de R y a la ficha reproducible cuando el método lo permite.

[Abrir mediaESS](https://majesus.github.io/mediaESS/) · [Diccionario y procedencia](data/README.md) · [Auditoría metodológica](docs/auditoria-implementacion.md)

### Cómo utilizarla con rigor

1. Seleccione los países y una pregunta de ejemplo; cambie variables si necesita otra pregunta.
2. Para afirmaciones sobre la población ESS, utilice los módulos con diseño muestral y compruebe el universo, la ponderación, el tamaño válido y los intervalos.
3. Distinga evidencia estadística de relevancia práctica: un valor p pequeño no implica una diferencia importante, y un resultado no significativo no prueba igualdad.
4. Consulte las comparaciones ajustadas y la ficha técnica. Descargue la imagen editorial con fuente y ámbito y conserve la ficha reproducible completa junto al artículo.

**Cómo contarlo:** el botón de la tarjeta principal (o al pie del resultado en Inferencia avanzada y Schwartz) abre un modal con titular, texto divulgativo, redacción académica y límites de interpretación. Las frases se construyen mediante reglas deterministas a partir de las estimaciones actuales; cada texto puede copiarse por separado. El titular comunica una estimación, una dirección o la falta de evidencia: solo identifica grupos concretos cuando el contraste correspondiente lo respalda, y selecciona por magnitud entre pares con ajuste de multiplicidad. En métodos clásicos limita expresamente el titular a los datos observados. Es un borrador editorial, no una certificación de la conclusión: conserve la ficha técnica y compruebe fuente, universo, hipótesis y multiplicidad antes de publicar.

**Descriptivos según nivel de medida:** identificadores y variables técnicas no participan en los análisis. Las categorías nominales se describen con frecuencias y porcentajes; las ordinales, con su distribución y mediana/cuartiles como categorías, sin presuponer distancias iguales. Las medidas cuantitativas y los índices compuestos (aproximación métrica explícita) añaden media, DE descriptiva, MAD sin normalizar y rango intercuartílico. Se usa la inversa de la distribución empírica ponderada (o de pesos iguales) para cuantiles y MAD; puede diferir de la interpolación de `quantile()` o de la normalización por defecto de `mad()` en R. Los números de un CSV importado no se consideran cantidades automáticamente: declare el nivel de medida en «Tipos de variables importadas» antes de utilizar columnas numéricas no documentadas. La declaración debe apoyarse en el diccionario del archivo, no en la apariencia de los códigos.

### Integridad académica y editorial

La herramienta facilita la exploración, no certifica conclusiones ni sustituye la revisión estadística. Declare todas las decisiones de selección y recodificación; evite buscar únicamente resultados favorables; identifique análisis exploratorios y valide hipótesis en datos independientes. No interprete asociaciones como causas ni generalice a otros grupos, periodos o países. Los intervalos no capturan errores de medición, falta de equivalencia cultural, cobertura o sesgos de no respuesta. Una clasificación puntual no establece por sí sola el orden de las poblaciones. Consulte la pregunta original, el cuestionario, el diseño y las condiciones de uso antes de publicar, especialmente en medios comerciales.

## Aviso legal y condiciones de uso de los datos ESS

mediaESS es un proyecto independiente que aloja una **versión derivada, no oficial** de datos de la European Social Survey (ESS). ESS ERIC recomienda enlazar al [portal oficial](https://ess.sikt.no/) en lugar de distribuir copias externas; no se implica autorización, respaldo ni afiliación con ESS ERIC o su Core Scientific Team. ESS ERIC no responde de las copias externas ni de las interpretaciones de este proyecto.

- Datos: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). La reutilización amparada por la licencia requiere finalidad no comercial, atribución, enlace a la licencia e identificación de cambios; las adaptaciones distribuidas se comparten bajo la misma licencia. Para usos comerciales que requieran autorización, consulte a ESS ERIC; la licencia no limita las excepciones legales aplicables.
- Documentación ESS: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). El código de mediaESS tiene licencia MIT, distinta de la de los datos.

- **Adapted from ESS Round 11, version 4.2.** Archivo integrado oficial: [DOI 10.21338/ess11e04_2](https://doi.org/10.21338/ess11e04_2). El subconjunto europeo contiene 50.116 entrevistas en 30 países. Se seleccionaron variables, recodificaron valores perdidos conforme al diccionario, tradujeron etiquetas, agruparon categorías e invirtieron ítems y construyeron indicadores; véase [procedencia y transformaciones](data/README.md). La fecha exacta de descarga original no consta de forma verificable. Los archivos históricos importados para Schwartz son independientes y no se redistribuyen aquí.

La publicación de estadísticas agregadas e interpretaciones originales no queda automáticamente sometida a la licencia de los microdatos. Cítese la ESS, su edición y la metodología empleada. La reutilización, extracción o redistribución de la base de datos debe respetar las condiciones aplicables; la gratuidad de mediaESS no determina por sí sola el carácter comercial o no comercial de esa reutilización. Véase la [FAQ de Creative Commons sobre datos y bases de datos](https://creativecommons.org/faq/).

**Citación:** European Social Survey European Research Infrastructure (ESS ERIC). (2026). *ESS11 integrated file, edition 4.2* [Data set]. Sikt – Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11e04_2. Indique además que el análisis se elaboró con mediaESS, la fecha, la selección y la configuración.

Los datos originales están disponibles gratuitamente en el [ESS Data Portal](https://ess.sikt.no/). Consulte también el [aviso oficial de ESS ERIC](https://www.europeansocialsurvey.org/contact/disclaimer). Este aviso no sustituye los términos originales ni otorga permisos adicionales.

**Actualización metodológica:** consulte [el estado de implementación de la auditoría](docs/auditoria-implementacion.md). Con los datos ESS, los contrastes 02–07 (χ² de independencia y bondad de ajuste, proporción, *t*, ANOVA de uno y dos factores y correlación) se calculan **con el diseño muestral** (`anweight`, `stratum`, `psu`), y el control por una tercera variable también, salvo en tablas χ². El control en tablas χ², la clusterización de personas, la regresión ordinal de la pestaña 10 y la regresión sin la casilla de diseño no ponderan y describen la muestra. La tabla [«Ponderación, diseño e inferencia por módulo»](#ponderación-diseño-e-inferencia-por-módulo) detalla cada ruta. No se amplía silenciosamente la selección de países. El módulo de diseño permite estimación nacional o comparación de los países seleccionados.

**Inferencia avanzada:** Rao–Scott F, Pearson ponderado con IC delta, Wald para diferencias entre grupos, comparaciones Holm y Bonferroni, rangos simultáneos de países, media de países con peso igual, brechas estandarizadas, medias ajustadas y verificación de hipótesis numéricas. Para datos de varias rondas, consulte [el protocolo de armonización](docs/armonizacion.md).

**Schwartz PVQ-21:** módulo de importación local de CSV, cálculo en navegador de diez valores e índices superiores, puntuaciones brutas y centradas, perfiles por país, ronda, sexo y edad. Véase [fuentes y uso](docs/schwartz.md).

Consola interactiva (HTML, CSS y JavaScript, sin servidor ni dependencias) para calcular los contrastes del **capítulo 6 de Chapman y Feit (2019)** —chi-cuadrado, binomial exacta, *t* de Student, ANOVA, ANOVA de dos factores y correlación— sobre un CSV y para **comparar los países de la European Social Survey (ronda 11)** que el usuario selecciona, con la ponderación y el diseño muestral de la encuesta. Su diseño y su comportamiento reproducen la slide 132 (paneles de variables, gráfico y «Contraste aplicado», árbol de decisión, ejemplos rápidos y modal de comparaciones por pares de Bonferroni) de *Planificación de medios* (laboratorio ESS «Del perfil observable al perfil profundo»).

**Sitio publicado:** <https://majesus.github.io/mediaESS/>

## Novedades: portada, selección de países, clusterización y regresión

- **Regresión:** predictores categóricos como indicadoras con categoría de referencia elegible, contraste conjunto de Wald por variable (F con los gl del modelo o del diseño; χ² en logística y ordinal), validado frente a statsmodels y a una implementación independiente en numpy.
- **Preguntas con datos:** nueve tarjetas con preguntas neutras sobre temas del debate público (inmigración, dinero, religiosidad, clima, confianza, género, medios). Cada una calcula la cifra con la ponderación del ESS y la deja que confirme o refute la idea; abre el análisis completo con su ficha técnica y su código de R.
- **Selección de países:** desplegable con casillas, buscador y agrupaciones de referencia (nórdicos, bálticos, mediterráneos, continental, anglosajones, centro-este, Balcanes, UE). Los contrastes 02–07 usan la muestra conjunta de los países marcados con el diseño muestral del ESS y el modo con diseño compara los países elegidos.
- **Modo «Clusterización»:** k-means (k-means++, 25 reinicios), Ward y HDBSCAN sobre países (medias ponderadas) o personas, con tipificación, limpieza de NA explicada (eliminación por lista o imputación, umbral de NA por variable), elección de k por silueta, perfil de cada grupo y botón para usar un grupo de países como selección.
- **Modo «Regresión»:** MCO, logística binaria, Poisson (cuasi-Poisson) y ordinal de odds proporcionales; predictores numéricos y categóricos, efectos fijos de país y, opcionalmente, errores de linealización con `psu` y `stratum` (como `survey::svyglm`).
- **Reglas de compatibilidad:** una variable no puede ocupar dos roles ni acompañarse de otra que contenga la misma información (edad y tramos, un índice de Schwartz y sus ítems); una variable observable no puede ser la profunda. Las opciones incompatibles aparecen desactivadas con el motivo.
- **Variable control o interacción** (04): siempre desplegada, con la misma etiqueta que las anteriores.
- **Ficha técnica desplegable y resultados bajo cada gráfico**, con descarga editorial en **SVG** y **PNG** (1600 px de ancho, altura adaptada al contenido), ficha JSON y texto sugerido para X.
- **Matriz de pares entre países** (p ajustado por Holm, tonos de rojo) en el modo con diseño muestral.

Validación: `node tests/ml.test.js` compara k-means, silueta, Calinski-Harabasz, Davies-Bouldin, PCA, Ward, HDBSCAN, MCO, logística, Poisson, ordinal y el sándwich de diseño con scikit-learn, SciPy y statsmodels (`python3 tests/ml_crosscheck.py` regenera las referencias). Hoja de ruta del paquete de R: `docs/paquete_R.md`.

## Qué hace

La consola tiene tres modos:

| Modo | Qué hace | Datos que usa |
|---|---|---|
| **Automática** | El asistente elige el contraste según el tipo y el nivel de medida de las dos variables; la barra de pestañas indica en rojo el que se ejecuta | Países marcados en «Ámbito» (España por defecto): uno, varios o todos |
| **Manual** | El usuario fija la prueba. En ANOVA puede elegir un segundo factor y activar la interacción. | Igual que el modo automático |
| **Países · con diseño muestral** | Media, proporción o brecha entre dos grupos en cada país, ponderada con `anweight` y con errores típicos de diseño (`psu`, `stratum`), contraste de igualdad entre países y comparación con un país de referencia | Cada país marcado en «Ámbito» y su conjunto |

El selector **«Ámbito»** filtra los contrastes 01–07: con un país, la consola estima para la población de ese país; con varios países o con todos, analiza la muestra conjunta con `anweight`, que incluye la corrección por el tamaño de población de cada país (`pweight`). En ese caso `cntry` aparece como variable observable, de modo que el ANOVA o el χ² por país son posibles; para comparar países con rangos y contrastes por pares, use el modo con diseño. Todos los contrastes 02–07 tienen versión con diseño, incluida la bondad de ajuste (F de Wald de proporciones iguales); qué estima cada selección se explica en [«Qué representa una selección de países»](#qué-representa-una-selección-de-países).

La consola carga un CSV de `data/` (o el que suba el estudiante), pide las variables y aplica el contraste que corresponde. Para cada prueba entrega el estadístico, el valor p, el tamaño del efecto, las tres lecturas del capítulo (evidencia, tamaño y relevancia), un gráfico y el **código de R** que reproduce el cálculo: con datos ESS, con `survey`; en el contraste clásico de referencia o con archivos sin diseño, con `chisq.test()`, `binom.test()`, `t.test()`, `aov()`/`anova()` o `cor.test()`. Las excepciones en que el R exportado no contrasta exactamente la misma hipótesis que el panel se señalan en el propio código y en este documento.

| Pestaña | Equivalente en R | Módulo del capítulo 6 |
|---|---|---|
| 01 Asistente | Elige el contraste según el tipo y el nivel de medida de las dos variables (categórica × cuantitativa → *t* o ANOVA; categórica × categórica → χ²; cuantitativa × cuantitativa → *r*). Con una Y ordinal parte de la distribución por categorías con nombre (Rao–Scott); las medias solo se calculan si se elige expresamente «Escala · medias». **No agrupa ninguna variable cuantitativa** salvo que se pida tratar Y como categorías | 02–07 |
| 02 Chi-cuadrado | Con diseño: F de Rao–Scott (`svychisq`) y F de Wald para la bondad de ajuste; en modo docente, `chisq.test()` (independencia, bondad de ajuste, Yates) | 02 |
| 03 Binomial | Con diseño: proporción ponderada, t de Wald e IC logit (`svyciprop`); en modo docente, `binom.test()` (p exacto e IC de Clopper-Pearson) | 03 |
| 04 Prueba *t* | Wald con diseño (`svyglm`, `regTermTest`); en modo docente, `t.test()` (Welch o varianzas iguales) | 04 |
| 05 ANOVA | Wald con diseño, p de Holm e IC simultáneos de Bonferroni; en modo docente, `aov()` | 05 |
| 06 Dos factores | `svyglm()` y `regTermTest()` con diseño, o `aov()` en la versión clásica | 06 |
| 07 Correlación | Con diseño: r ponderada con IC delta (escala de Fisher); en modo docente, `cor.test()` y `lm()` | — |

En **ANOVA**, seleccionar una Z categórica activa el modelo de dos factores. La tabla de detalle muestra cada factor por separado, cada factor ajustado por el otro y, si se solicita, la interacción. Si Z se trata como escala, funciona como covariable.

## Tercera variable: control e interacción

En los contrastes que lo admiten (Asistente, χ², *t*, ANOVA y correlación) un panel plegable, **«Tercera variable · control e interacción»**, permite añadir una variable de control Z y, opcionalmente, la interacción X × Z. La consola compara descriptivamente la asociación inicial y condicionada y presenta el contraste de interacción cuando procede. El cambio de significación no prueba un cambio de efecto; las métricas inicial y ajustada pueden no ser comparables. No infiere confusión, mediación ni causalidad.

Hay dos rutas, y cada una contrasta hipótesis distintas:

- **Con diseño (datos ESS, contrastes *t*, ANOVA y correlación).** La consola ajusta `svyglm(Y ~ Z + X)` y presenta el F de Wald de «X sola», de Z y de **«X tras Z»** en el modelo aditivo, que es la fila clave. Si se pide la interacción, se contrasta en un modelo aparte, `svyglm(Y ~ Z * X)`, con el F de Wald conjunto de todos los términos X:Z; en ese modelo el coeficiente de X es su asociación cuando Z vale 0 (o en su categoría de referencia), no el efecto «tras Z». Los gráficos de este panel dibujan la muestra sin ponderar.
- **Clásica (sin diseño, o como referencia).** Las técnicas de la tabla siguiente, sin ponderar.

| Contraste base | Z categórica | Z numérica |
|---|---|---|
| *t* o ANOVA (Y cuantitativa, X categórica) | ANOVA de dos factores secuencial (Z entra primero) con interacción; líneas de medias con IC 95 % por nivel de Z | ANCOVA secuencial con interacción (homogeneidad de pendientes); rectas por grupo |
| Correlación (X, Y cuantitativas) | Correlación dentro de cada nivel de Z, prueba de interacción; rectas por nivel | Correlación parcial (`ppcor`) y, con interacción, pendientes simples a −1 DE, media y +1 DE de Z |
| χ² (X, Y categóricas) | Cochran-Mantel-Haenszel (CMH), χ² por estrato y, en 2 × 2, razón de odds común con IC y prueba de Breslow-Day (homogeneidad); líneas de % con IC de Wilson | Z se agrupa en categorías (cortes del diccionario o terciles) |

En las tablas χ² **no hay ruta con diseño para la tercera variable**: el CMH, el χ² por estrato y Breslow-Day se calculan siempre sobre la muestra sin ponderar y son exploratorios. La binomial exacta no admite tercera variable.

## Comparación entre países con diseño muestral

El modo **«Países · con diseño muestral»** responde a la pregunta que un planificador europeo se hace después de la slide 132: ¿el perfil profundo que se infiere en España vale en otros mercados? Para una variable Y elegida (y, si es categórica, una de sus categorías), la consola calcula en cada país marcado en «Ámbito» y en el conjunto de esos países:

| Elemento | Cálculo | Equivalente en R (`survey`) |
|---|---|---|
| Estimación | Media (o proporción) ponderada con `anweight` | `svymean(~y, subset(des, cntry == p), na.rm = TRUE)` |
| Error típico | Linealización de Taylor de último conglomerado: varianza «with replacement» entre conglomerados (`psu`) dentro de estratos (`stratum`); los estratos con un solo conglomerado bloquean la inferencia | `svydesign(ids = ~psu, strata = ~stratum, weights = ~anweight, nest = TRUE)` con `options(survey.lonely.psu = "fail")` |
| IC 95 % | *t* con gl = conglomerados − estratos del país | `qt(0.975, degf(d))` |
| Efecto de diseño | Varianza de diseño / varianza de muestreo aleatorio simple | `deff = "replace"` |
| Igualdad entre países | F de Welch (1951) para K medias independientes con varianzas estimadas: Wald χ² (suma ponderada por 1/EE² de las desviaciones a la media común) corregido con los gl de diseño de cada país; χ² solo si falta algún gl. Las muestras nacionales son independientes porque sus estratos son disjuntos | `tests/sim_gl.js` (error tipo I del F de Welch frente al χ²) |
| País de referencia | Diferencia con cada país (t de dos muestras independientes con el menor gl de diseño de los dos países) y ajuste de Holm sobre la familia de países | `pt()` |
| Tamaño | η² entre países: varianza ponderada de las medias nacionales sobre la varianza total | — |

Con la opción **«Brecha entre dos grupos»** la estimación de cada país es la diferencia ponderada entre dos categorías de una variable observable (por ejemplo, mujeres − hombres en gusto por el riesgo), con su error típico de diseño (`svyby()` y `svycontrast()`), su contraste frente a cero y un Wald de homogeneidad de la brecha entre países: indica si la capacidad de una variable observable para anticipar un rasgo profundo se mantiene de un mercado a otro.

El gráfico ordena los países, marca el de referencia y la estimación del conjunto seleccionado de países ESS (ponderada por población, véase la sección siguiente) y rellena los que difieren de la referencia tras el ajuste de Holm; una tabla da n, estimación, IC, error típico, efecto de diseño y comparación con la referencia, y el código de R reproduce todos los números. Las filas con Y perdida siguen definiendo conglomerados y estratos, como hace `survey` con `na.rm = TRUE`.

## Qué representa una selección de países

La consola respeta los países marcados en «Ámbito»; no amplía la selección por su cuenta. Con datos ESS existen tres estimandos distintos, y conviene nombrar el que se publica:

| Estimando | Dónde aparece | Qué describe |
|---|---|---|
| **Dentro de un país** | Contrastes 02–07 con un solo país marcado; cada fila del modo 08 | La población objetivo de ese país |
| **Conjunto de personas de los países seleccionados** | Contrastes 02–07 con varios países; fila «Conjunto» del modo 08; «Personas ponderadas» en Inferencia avanzada | Las personas de esos países tomadas como una sola población: `anweight` incluye `pweight`, de modo que cada país pesa según su población de 15 o más años |
| **Promedio de países con el mismo peso** | «Países con peso igual» y brecha estandarizada en Inferencia avanzada (11) | La media de las estimaciones nacionales, cada país con el mismo peso, con independencia de su población |

Ejemplo ilustrativo, con cifras hipotéticas: si en Alemania el 40 % y en Chipre el 60 % responden «sí», el conjunto ponderado por población queda muy cerca del 40 %, porque la población alemana es decenas de veces mayor, mientras que el promedio con el mismo peso por país es del 50 %. Ninguna de las dos cifras es «la de Europa»: la primera describe a las personas de los dos países y la segunda resume dos países. Tampoco la selección completa representa automáticamente a toda Europa: el archivo contiene 30 de los países participantes en la ronda 11, entre ellos Israel, y no incluye a todos los Estados europeos. La [guía de ponderación del ESS](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_weighting_data_1_1.pdf) recomienda `anweight` para cualquier análisis, de uno o de varios países, y señala que incorpora las diferencias de tamaño de población entre países.

## Ponderación, diseño e inferencia por módulo

«Diseño» significa ponderación con `anweight` y errores típicos por linealización de Taylor con `stratum` y `psu`; «ponderado descriptivo», estimación con `anweight` sin inferencia de diseño; «sin ponderar», cálculo sobre la muestra. Las rutas con diseño solo existen con datos ESS que contienen `cntry`, `anweight`, `stratum` y `psu`.

| Módulo y entrada | Estimación | Gráfico | Inferencia |
|---|---|---|---|
| 01 Asistente | La de la ruta que elige (02–07) | Igual que esa ruta | Igual que esa ruta |
| 02 χ² de independencia | Porcentajes ponderados | Ponderado | Diseño: F de Rao–Scott. Los residuos tipificados solo se listan en la ruta clásica, sin ponderar; con diseño se sustituyen por la tabla ponderada |
| 02 χ² · bondad de ajuste | Proporciones ponderadas | Ponderado | Diseño: F de Wald de proporciones iguales |
| 03 Binomial | Proporción ponderada | Ponderado | Diseño: t de Wald e IC logit |
| 04 Prueba *t*, 05 ANOVA, 06 Dos factores | Medias ponderadas | Ponderado | Diseño: F de Wald (`svyglm`, `regTermTest`); en ANOVA, Holm e IC simultáneos de Bonferroni |
| 07 Correlación | r ponderada | Casos sin ponderar con la recta ponderada | Diseño: IC delta en escala de Fisher |
| Tercera variable en 04, 05 y 07 | Modelo `svyglm(Y ~ Z + X)` | Sin ponderar | Diseño: F de Wald por término |
| Tercera variable en 02 (CMH) | Tablas sin ponderar | Sin ponderar | Sin diseño: CMH, χ² por estrato y Breslow-Day, exploratorios |
| 08 Países · diseño muestral | Medias, proporciones o brechas ponderadas | Ponderado | Diseño por país y para el conjunto |
| 09 Clusterización · países | Medias nacionales ponderadas | — | Ninguna: agrupación descriptiva |
| 09 Clusterización · personas | Sin ponderar | Sin ponderar | Ninguna: describe la muestra, no la población |
| 10 Regresión lineal, logística y cuasi-Poisson | Con la casilla «Con diseño muestral» (activada por defecto con datos ESS), ponderada; sin ella, sin ponderar | Igual que la estimación | Con la casilla, Taylor (`svyglm`); sin ella, EE del modelo |
| 10 Regresión ordinal | Sin ponderar (`polr`) | Sin ponderar | EE del modelo; la casilla de diseño no está disponible |
| 11 Inferencia avanzada · regresión ordinal | Ponderada (`svyolr`) | Ponderado | Diseño, con diagnóstico de pendientes iguales. Es una ruta distinta de la ordinal de la pestaña 10 |
| 11 Inferencia avanzada · estabilidad de segmentos | K-means ponderado | — | Exploratoria: remuestreo de PSU dentro de estrato; el índice de Rand ajustado es descriptivo y no ponderado |
| 11 Inferencia avanzada · predicción con validación por PSU | Modelo ponderado en PSU de entrenamiento | — | Comparación ponderada del error en PSU de prueba frente a una referencia sencilla; exploratoria |
| 11 Inferencia avanzada · resto de métodos | Ponderada | Ponderado | Diseño |
| 12 Schwartz | Medias ponderadas | Ponderado | Diseño si los archivos importados permiten estimarlo; si no, solo descriptivos ponderados («sin diseño estimable») |
| Archivo importado sin columnas de diseño | Sin ponderar | Sin ponderar | Fórmulas de muestreo aleatorio simple |

Dos advertencias. Que un CSV no incluya columnas de diseño no acredita que proceda de un muestreo aleatorio simple: solo significa que la consola no puede tener en cuenta el diseño real, y el error estándar resultante puede ser mayor o menor que el correcto. Y disponer del diseño no sustituye comprobar, antes de publicar, la cobertura, la base válida, la calidad de la medida y los supuestos de cada contraste.

**Reglas de la auditoría del 10-dic-2026.** (1) El Asistente decide el estimando por la escala de medida: con una variable ordinal parte de la distribución por categorías con nombre (Rao–Scott); «Escala · medias» solo por elección expresa, con la aproximación métrica registrada en la lectura y en la ficha. (2) Con alternativa unilateral, el p es unilateral y el intervalo dual es el límite unilateral del 95 %; el IC bilateral no se usa para verificar ese contraste. (3) Si la variabilidad dentro de los grupos es nula, la prueba *t* describe la diferencia y declara t, EE, IC, d y p no estimables. (4) Las medias ajustadas exigen soporte común de la covariable (rangos solapados y al menos la mitad de la población de referencia en el rango común) y documentan rangos y masa por grupo. (5) El ANOVA excluye antes de ajustar los grupos de un solo caso, y el R exportado aplica la misma exclusión. (6) El R exportado de un CSV importado reproduce la lectura de la consola (delimitador, texto, nombres originales, ausencias, conversión numérica). (7) La partición por PSU depende solo de la semilla y de la identidad país × estrato × PSU, informa la fracción real retenida y una huella; la estabilidad de segmentos no se emite si el remuestreo no varía. (8) Los p exactos de la binomial se calculan sumando directamente cada cola.

**Límites.** Los contrastes 02–06 con datos ESS usan el diseño muestral: F de Rao–Scott de segundo orden para el χ², F de Wald de `svyglm` con `regTermTest` para *t*, ANOVA y ANOVA de dos factores, correlación ponderada con IC delta (escala de Fisher) y *t* de Wald con IC logit para la proporción; los errores son de linealización de Taylor con política `fail` ante estratos de una sola PSU, y las magnitudes del efecto (V, d, η², r) son ponderadas y descriptivas. El contraste clásico, sin diseño, se conserva en cada resultado como referencia (el efecto de diseño mediano muestra cuánto subestima la varianza). La bondad de ajuste (F de Wald de proporciones iguales) y el control por una tercera variable (`svyglm(Y ~ Z + X)`, F de Wald por término) también usan el diseño; el χ² estratificado de CMH y los residuos tipificados (que con diseño no se listan) son de la muestra sin ponderar; los gráficos del resultado principal muestran las mismas estimaciones ponderadas que el titular (los diagramas de dispersión dibujan los casos de la muestra con la recta ponderada), y los del panel de tercera variable dibujan la muestra sin ponderar. Véase la tabla [«Ponderación, diseño e inferencia por módulo»](#ponderación-diseño-e-inferencia-por-módulo). En archivos importados sin columnas de diseño, el contraste se calcula sin ponderar y con fórmulas de muestreo aleatorio simple; eso no acredita que el archivo proceda de ese tipo de muestreo. Comparar medias entre países supone equivalencia de medida, que la consola no verifica. Antes de comparar, consulte los vacíos por país (`data/ess11_europa_vacios_por_pais.csv`). En las tablas de χ² hay un modal, **«¿Qué es un residuo tipificado?»**, que explica el estadístico, cómo leer ▲/▼, el umbral de Bonferroni para varias celdas y por qué no es un error estándar. La validación frente a SciPy/statsmodels incluye CMH (2 × 2 × K y generalizada), Breslow-Day, razón de odds de Mantel-Haenszel, correlación parcial, mínimos cuadrados y el IC de Wilson.

## Datos

| Archivo | Descripción |
|---|---|
| `data/ess11_europa.csv` | European Social Survey, ronda 11, archivo integrado edición 4.2: **30 países, 50.116 personas**, 37 variables recodificadas según el codebook, `cntry`, `idno` y las columnas de diseño `anweight`, `psu` y `stratum` |
| `data/ess11_europa_motivos.csv` | Motivo de cada celda vacía (no aplicable, rechazo, no sabe, sin respuesta), recuperado del archivo oficial; la consola lo usa para informar de los excluidos |
| `data/ess11_europa_diccionario.csv` | Diccionario variable a variable: origen, regla de recodificación, códigos que pasan a vacío según el codebook y recuento de vacíos |
| `data/ess11_europa_vacios_por_pais.csv` | Porcentaje de vacíos por variable y país |
| `data/ess11_es.csv` | Las 1.844 filas de España, con las columnas del antiguo subconjunto (compatibilidad) |
| `data/*_diccionario.json` | Diccionarios que lee la consola |
| `data/README.md` | **Origen, licencia, citación y valores de control** |

El conjunto `seg.df` de Chapman y Feit **no** se distribuye en este repositorio; el estudiante lo obtiene del libro o de su sitio web (<https://r-marketing.r-forge.r-project.org/data.html>) y puede cargarlo con «Subir mi CSV».

## El conjunto de datos ESS: qué es y por qué lo usamos

### Qué es la European Social Survey

La **European Social Survey (ESS)** es una encuesta transnacional de orientación académica fundada en 2001, que se realiza en Europa cada dos años con muestras transversales nuevas en cada ronda y que ha sido administrada hasta la fecha en **40 países**. La coordina el **ESS ERIC** (consorcio de infraestructura de investigación europea, constituido legalmente como ERIC desde la ronda 7, con sede central en City St George's, University of London; responsable: Rory Fitzgerald) y los datos los distribuye Sikt, la agencia noruega de servicios compartidos en educación e investigación. Su objetivo es medir **actitudes, creencias y pautas de comportamiento** de poblaciones diversas, con un cuestionario y unos procedimientos de muestreo comparables entre países y a lo largo del tiempo. España participa a través del Centro de Investigaciones Sociológicas (CIS) y ha estado presente en todas las rondas hasta la fecha.

### Qué datos tiene este repositorio

El archivo `data/ess11_europa.csv` contiene las **50.116 personas de los 30 países de la ronda 11** del archivo integrado oficial (edición 4.2, DOI 10.21338/ess11e04_2), con 37 variables recodificadas para docencia, el país (`cntry`), el número de entrevistado (`idno`) y las columnas de **ponderación y diseño** (`anweight`, `psu`, `stratum`). La ficha del estudio cita 31 países en la ronda; el archivo integrado 4.2 contiene 30, y la lista del archivo prevalece. Es una copia idéntica del conjunto `data/ess_europa/` del repositorio PenalLab, construido con el mismo tratamiento: perdidos recodificados variable a variable según el codebook, índices de Schwartz con al menos la mitad de los ítems válidos, `laboral` con los códigos 5, 7 y 9 como categorías propias y `edad_t` desde los 15 años (detalle en `data/README.md` y en `data/ess11_europa_diccionario.csv`). Las filas de España reproducen las **1.844** del subconjunto anterior celda a celda, salvo 54 casos de `laboral` que antes pasaban a vacío y la etiqueta del primer tramo de edad (15-29). Es un **subconjunto docente** de 37 de las 691 variables; los datos originales, con su documentación completa, se descargan gratuitamente del portal de datos del ESS (<https://www.europeansocialsurvey.org/data>) tras un registro breve.

### Diseño de la encuesta (por qué los resultados son interpretables)

Según las [directrices de muestreo de la ronda 11](https://www.europeansocialsurvey.org/sites/default/files/2023-06/Round-11-ESS-sampling-guidelines_0.pdf), la población objetivo son **las personas de 15 años o más, sin límite superior de edad, que residen en viviendas privadas** del país, con independencia de su nacionalidad, ciudadanía o lengua; quedan fuera las personas que viven en instituciones. La selección debe hacerse por **métodos probabilísticos estrictos en todas las etapas**. Cada país debe alcanzar un tamaño de muestra efectivo mínimo de 1.500 casos (800 en países con menos de dos millones de habitantes), una vez descontado el efecto de diseño. Para corregir las probabilidades de selección desiguales y ajustar por edad, sexo, educación y región, el ESS proporciona ponderaciones (`dweight`, `pspwght`, `anweight`); el peso de análisis recomendado es `anweight` (= `pspwght` × `pweight`), que además pondera cada país por su población de 15 o más años. Con datos ESS, la consola pondera con `anweight` y usa los estratos y conglomerados para los errores típicos en los módulos y entradas que se indican en [«Ponderación, diseño e inferencia por módulo»](#ponderación-diseño-e-inferencia-por-módulo); las rutas sin ponderar describen la muestra y **no deben generalizarse mecánicamente a la población**. Según la ficha oficial de la ronda 11, la recogida de datos se basa en una **entrevista presencial de aproximadamente una hora**, con una única excepción mencionada: Chequia, que aplicó un cuestionario autocumplimentado. En España, la [empresa que realizó el trabajo de campo por encargo del CIS](https://www.veriangroup.com/es/case-studies/trabajo-de-campo-para-la-encuesta-social-europea-ola-11) (Verian) declara entrevistas presenciales asistidas por ordenador (CAPI) y un trabajo de campo general del 8 de febrero al 1 de junio de 2024. La ronda 11 incluye los temas centrales repetidos y dos módulos propios: «Gender in Contemporary Europe: Rethinking Equality and the Backlash» y «Social Inequalities in Health and their Determinants».

### Qué variables se emplean y por qué

La lógica de la práctica es la de la slide 132 de *Planificación de medios*: un planificador solo puede **observar** el perfil sociodemográfico de una audiencia, pero decide sobre rasgos que **no observa** (valores, actitudes, estilo de vida y consumo de medios). La pregunta es cuánto del perfil profundo se puede **inferir** del observable, y con qué fuerza. El diccionario agrupa las 37 variables en consecuencia:

| Bloque | Variables | Papel en la práctica |
|---|---|---|
| **Perfil observable** (7) | `sexo`, `edad`, `edad_t`, `estudios`, `ingresos`, `habitat`, `laboral` | Variable X (grupos o predictor): lo que el planificador ve |
| **Valores humanos de Schwartz** (13) | Cuatro índices de orden superior (`v_ape`, `v_pro`, `v_con`, `v_tra`) y nueve ítems (`i_fun`, `i_adv`, `i_nov`, `i_cre`, `i_env`, `i_tra`, `i_seg`, `i_ric`, `i_exi`) | Variable Y (escala 1–6): el perfil profundo motivacional |
| **Actitudes** (7) | `ppltrst`, `polintr`, `lrscale`, `rlgdgr`, `wrclmch`, `ccrdprs`, `imwbcnt` | Variable Y: confianza, política, religiosidad, clima, inmigración |
| **Estilo de vida y bienestar** (7) | `stflife`, `happy`, `likrisk`, `sclmeet`, `dosprt`, `health`, `fuma` | Variable Y: bienestar, riesgo, vida social, deporte, salud, tabaco |
| **Consumo de medios** (3) | `netustm`, `nwspol`, `netdia` | Variable Y: uso de Internet y noticias, directamente relevante para planificar soportes |

Los valores de Schwartz proceden de la escala de **21 ítems** (Portrait Values Questionnaire) que el ESS incluye en todas las rondas desde la primera. En el archivo se han invertido para que **6 signifique «se parece mucho a mí»**, de modo que valores altos indican mayor identificación con el valor. Un valor, a diferencia de un dato sociodemográfico, expresa lo que una persona considera deseable, por lo que ofrece una base de segmentación más estable que la edad o el sexo y más próxima a la motivación hacia el consumo y a la receptividad a un mensaje.

### Cómo se enlaza con la práctica de contrastes

La consola elige el contraste según el **tipo y el nivel de medida** de las dos variables, el criterio de la slide 132 y del capítulo 6 de Chapman y Feit, con una salvedad: los ítems ordinales de pocas categorías (`likrisk`, 0–6; los ítems de Schwartz, 1–6) se tratan como categorías con nombre, no como escalas métricas. Con datos ESS, cada contraste se calcula con el diseño muestral:

| X (observable) | Y (profunda) | Contraste con diseño | Pregunta que responde |
|---|---|---|---|
| Categórica (`sexo`) | Ordinal (`likrisk`) | F de Rao–Scott sobre la distribución por categorías con nombre | ¿Difiere entre hombres y mujeres el porcentaje en cada grado de gusto por el riesgo? |
| Categórica de ≥ 3 grupos (`edad_t`) | Ordinal (`i_fun`) | F de Rao–Scott sobre la distribución por categorías con nombre | ¿Difiere entre tramos de edad el porcentaje que se identifica con buscar diversión y placer? |
| Categórica (`estudios`) | Cuantitativa (`nwspol`, minutos diarios de noticias) | ANOVA (F de Wald) + pares con Holm | ¿Difiere el tiempo medio dedicado a noticias según los estudios? |
| Categórica (`sexo`) | Categórica (`fuma`) | F de Rao–Scott | ¿Está asociado el perfil con el hábito? |
| Cuantitativa (`edad`) | Cuantitativa (`netustm`, minutos diarios en Internet) | *r* ponderada con IC delta | ¿Cuánto varía el tiempo en Internet con la edad entre quienes lo usan a diario o casi a diario? |

La media de un ítem ordinal solo se obtiene si se elige expresamente «Escala · medias»: es una aproximación que supone distancias iguales entre categorías, y la consola la registra como tal en la lectura y en la ficha. La población válida de `netustm` no es toda la población: el ESS solo pregunta los minutos a quienes usan Internet a diario o la mayoría de los días, y el resto queda fuera del cálculo como «no aplicable».

Cada resultado se lee en tres pasos: **evidencia** (valor p del contraste, bajo sus supuestos), **tamaño** (¿cuánto difiere? *d* de Cohen, η², V de Cramér o *r*) y **relevancia** (¿qué decisión de planificación permite?). Con muestras grandes, diferencias pequeñas pueden ser estadísticamente detectables; que lo sean depende también de la variabilidad de la variable y de la precisión que permite el diseño (efecto de diseño, número de conglomerados). Por eso el tamaño del efecto y el intervalo deciden la relevancia: una diferencia real pero pequeña convierte a la variable observable en un *proxy* débil que conviene combinar con otros datos.

### Qué está verificado y qué no

**Confirmado en la ficha oficial del estudio** (portal de datos del ESS, *ESS round 11 – 2023. Social inequalities in health, Gender in contemporary Europe*, DOI <https://doi.org/10.21338/ess11-2023>; texto proporcionado por el autor del repositorio el 30 de noviembre de 2026): encuesta académica transnacional fundada en 2001 y administrada en 40 países hasta la fecha; ronda 11 con **31 países**; muestreo probabilístico aleatorio estricto, con el objetivo de una tasa de respuesta alta y protocolos rigurosos de traducción; entrevista presencial de aproximadamente una hora, con Chequia como encuesta autocumplimentada; módulos propios de la ronda; constitución como ERIC desde la ronda 7; responsable Rory Fitzgerald (ESS ERIC Headquarters); distribución a cargo de Sikt; España representada por el Centro de Investigaciones Sociológicas (CIS) con Pablo Oñate Rubalcaba como coordinador nacional.

**Confirmado en la documentación metodológica del ESS** (páginas de metodología y de España, consultadas en la misma fecha; parte de su contenido se leyó solo en forma resumida): población objetivo de 15 años o más, tamaño efectivo mínimo de 1.500 casos (800 en países de menos de dos millones de habitantes), existencia de pesos de diseño y de análisis, escala de valores de 21 ítems en todas las rondas y participación de España en todas las rondas.

**Contrastado con el archivo integrado oficial (edición 4.2):** la recodificación de cada variable, su variable ESS de origen y los códigos que pasan a vacío (`data/ess11_europa_diccionario.csv`), los 1.844 casos de España, los 30 países y las columnas de diseño. **Decisión docente, no oficial:** los puntos de corte de las categorías agrupadas (`edad_t`, `estudios`, `ingresos`, `habitat`, `fuma`, `netdia`) y los de las variables numéricas que la consola agrupa.

**Confirmado por la empresa de trabajo de campo** ([Verian, caso de la ola 11](https://www.veriangroup.com/es/case-studies/trabajo-de-campo-para-la-encuesta-social-europea-ola-11), consultado el 11 de diciembre de 2026): en España, trabajo de campo general del 8 de febrero al 1 de junio de 2024, mediante entrevista presencial asistida por ordenador (CAPI), contratado por el CIS. No es una fuente del ESS; para citar estas cifras, contrástelas con la documentación por país del ESS.

**Sigue sin confirmarse:** la tasa de respuesta de España (la ficha de España en el portal de Sikt no pudo leerse de forma verificable en esta revisión), etiquetas literales de la escala de respuesta de los valores (6 = «se parece mucho a mí» procede de la slide y del diccionario) y la equivalencia de medida de las escalas entre países. Antes de citar cualquiera de estas cifras en un trabajo, compruébela en la ficha del estudio (<https://ess.sikt.no/en/study/412db4fe-c77a-4e98-8ea4-6c19007f551b/>) y en la documentación por país.

**Cita y licencia.** Datos: European Social Survey European Research Infrastructure (ESS ERIC). (2026). *ESS11 integrated file, edition 4.2* [Data set]. Sikt - Norwegian Agency for Shared Services in Education and Research. <https://doi.org/10.21338/ess11e04_2>. Datos adaptados: «Adapted from ESS11 e04.2». Documentación: ESS ERIC (2024), *ESS11 Data Documentation*, Sikt, <https://doi.org/10.21338/ess11-2023>. Licencia de los datos **CC BY-NC-SA 4.0** (uso no comercial, con atribución y compartir igual); la documentación del ESS es CC BY-SA 4.0. El ESS ERIC recomienda no alojar los datos en sitios externos y enlazar a su portal; el alojamiento de esta copia es decisión de la persona responsable del repositorio. El ESS ERIC y Sikt no son responsables de los análisis ni de las interpretaciones aquí presentados. Condiciones completas en <https://www.europeansocialsurvey.org/contact/disclaimer>.

## Prompt para construir la consola

Los prompts con los que se encargó la primera versión de la consola se conservan como **documentos históricos**; no se muestran en la consola ni describen el método actual (consulte las secciones anteriores y `docs/`). El detallado, en doce secciones (rol, contexto, objetivo, datos, funcionalidades, reglas de decisión, estilo, modales, validación, criterios de aceptación, restricciones y entrega), está en [`docs/prompt.md`](docs/prompt.md). El básico, en bloques marcados (rol, contexto, tarea, datos, reglas, restricciones, formato de salida y verificación), está en [`docs/prompt_basico.md`](docs/prompt_basico.md).

## Uso en clase

1. Abra el sitio publicado (el conjunto ESS de 30 países se carga filtrado a España) y siga la [guía de práctica](practicas/guia_capitulo6.md).
2. Copie el código de R y ejecútelo en R/RStudio desde la raíz del repositorio: empieza por `read.csv("data/ess11_europa.csv", na.strings = c("", "NA"))` y, si hay un país elegido, lo filtra con `subset()`. El modo con diseño usa el paquete `survey`. Los resultados deben coincidir.
3. Cambie el país en el selector para repetir un contraste en otro mercado y pase al modo «Países · con diseño muestral» para compararlos con rigor.
4. Para trabajar en local: `python -m http.server` en la raíz del repositorio y abra <http://localhost:8000>. Abrir `index.html` con doble clic no permite leer los CSV por restricciones del navegador; en ese caso use «Subir mi CSV».

## Verificación

- `node tests/stats.test.js` compara el motor estadístico (`assets/js/stats.js`) con los valores de R/SciPy/statsmodels sobre las 1.844 filas de España de `ess11_europa.csv` (χ², binomial, Welch, ANOVA de uno y dos factores, interacción, Yates, correlación, CMH, Breslow-Day, correlación parcial y mínimos cuadrados) y comprueba que España tiene 1.844 filas.
- `node tests/svy.test.js` comprueba el estimador de diseño (medias, proporciones, brechas, efecto de diseño y Wald entre países) frente a valores de referencia que coinciden con **samplics** (`TaylorEstimator`) y con dos implementaciones independientes en pandas, una de ellas por regresión ponderada linealizada, con error relativo inferior a 1e-12 (`tests/svy_crosscheck.py`).
- El flujo de GitHub Actions ejecuta ambas pruebas antes de cada despliegue.
- El código de R con `survey` que genera la consola no se ha ejecutado en el entorno de desarrollo (no había R disponible); su equivalencia se apoya en que samplics implementa el mismo estimador.

## Despliegue en GitHub Pages

El flujo `.github/workflows/pages.yml` publica el sitio estático en cada *push* a `main`. Requiere activar una sola vez **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Licencias

Código: MIT (`LICENSE`). Datos: condiciones propias en `data/README.md` (los datos ESS son CC BY-NC-SA 4.0, uso no comercial; su documentación, CC BY-SA 4.0).

## Referencias

- ESS ERIC. [*Guide to Using Weights and Sample Design*](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_weighting_data_1_1.pdf) y [*Round 11 Sampling Guidelines*](https://www.europeansocialsurvey.org/sites/default/files/2023-06/Round-11-ESS-sampling-guidelines_0.pdf). Fuentes primarias sobre población objetivo, pesos y diseño.
- Lohr, S. L. (2022). [*Sampling: Design and Analysis* (3.ª ed.)](https://www.routledge.com/Sampling-Design-and-Analysis/Lohr/p/book/9780367279509). Chapman & Hall/CRC. Muestreo e inferencia para encuestas complejas.
- Lumley, T. (2010). [*Complex Surveys: A Guide to Analysis Using R*](https://doi.org/10.1002/9780470580066). Wiley. Implementación de análisis de encuestas en R.
- Agresti, A. (2018). [*An Introduction to Categorical Data Analysis* (3.ª ed.)](https://www.wiley.com/en-us/an-introduction-to-categorical-data-analysis-3rd-edition-p-9781119405283). Wiley. Tablas y regresión para variables categóricas.
- Wasserstein, R. L. y Lazar, N. A. (2016). [The ASA Statement on p-Values: Context, Process, and Purpose](https://doi.org/10.1080/00031305.2016.1154108). *The American Statistician*, 70(2), 129–133. Interpretación de valores p, magnitud y relevancia.
- James, G., Witten, D., Hastie, T. y Tibshirani, R. (2021). [*An Introduction to Statistical Learning, with Applications in R* (2.ª ed.)](https://www.statlearning.com/). Springer. Regresión, validación predictiva y agrupación; acceso gratuito.
- Chapman, C. y Feit, E. M. (2019). *R for Marketing Research and Analytics* (2.ª ed.). Springer.
- European Social Survey European Research Infrastructure (ESS ERIC). (2026). *ESS11 integrated file, edition 4.2* [Data set]. Sikt - Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11e04_2
- European Social Survey European Research Infrastructure (ESS ERIC). (2024). *ESS11 Data Documentation*. Sikt - Norwegian Agency for Shared Services in Education and Research. https://doi.org/10.21338/ess11-2023
- Lumley, T. (2004). Analysis of complex survey samples. *Journal of Statistical Software*, 9(8), 1–19. https://doi.org/10.18637/jss.v009.i08


## Regresión: gráficos de efectos y forma funcional

La pestaña «Regresión» dibuja por defecto el **valor previsto** de la variable resultado según un predictor focal (nube de puntos observados o medias por tramos, curva ajustada y banda de confianza al 95 % por el método delta, con el resto de predictores en su media). Formas disponibles: lineal, polinomio de grado 2 o 3, recta segmentada (spline lineal) y spline cúbico restringido (nudos de Harrell, como `rms::rcs`). Con un moderador se estima la interacción y se dibuja una curva por grupo (−1 DE, media y +1 DE si es numérico). Se informan los contrastes de Wald de no linealidad y de interacción.

**Interacciones: qué cifra es cada una.** Con interacción, los coeficientes del focal y del moderador son condicionales: el del focal mide su asociación con el moderador en su media (o en su categoría de referencia), no un efecto general. Si el focal entra de forma lineal, la pendiente condicional (coeficiente del focal más el de la interacción por el valor del moderador) está en la **escala del modelo**: unidades de Y en la lineal, log-odds en la logística, log-odds acumuladas en la ordinal y log-tasa en la cuasi-Poisson. Una diferencia entre probabilidades o recuentos previstos en los percentiles 90 y 10 del focal es otra magnitud, en la escala de la respuesta, y no equivale a esa pendiente. El contraste conjunto de una variable con interacción incluye su término principal y el de interacción.

**Márgenes predictivos.** Con diseño muestral (modelos lineal, logístico y cuasi-Poisson), el gráfico y la tabla muestran márgenes predictivos: la predicción media sobre la muestra con el focal fijado en cada valor y el resto de covariables en sus valores observados o en un perfil elegido (p. ej., «mujer de 30 años con estudios superiores»), con diferencias en la escala de la respuesta (puntos porcentuales cuando se comparan probabilidades en la logística; unidades de Y en la lineal; recuentos esperados en la cuasi-Poisson), IC de diseño como `survey::svypredmeans` y Holm. Detalles y validación frente a R en [docs/margenes.md](docs/margenes.md).

Validación: `node tests/reg_effects_dump.js > /tmp/reg_js.json && python3 tests/reg_effects_crosscheck.py /tmp/reg_js.json` compara 16 escenarios (lineal, logística, Poisson, ordinal y regresión lineal con diseño muestral) con statsmodels, numpy y patsy (`cr`). Diferencias máximas: ~1e-12 en lineal y Poisson, ~1e-8 en logística, ~1e-6 en ordinal. El caso con diseño muestral se contrasta con una implementación propia en numpy de la linealización de Taylor, no con R `survey`.

**Exportación a R: límites de equivalencia.** El código de R exportado reproduce la especificación del panel, pero no siempre el mismo contraste conjunto. En la regresión ordinal de la pestaña 10 (`MASS::polr`, sin diseño), el R exporta `car::Anova(type = "II", test.statistic = "Wald")`; con interacción, el contraste de tipo II del efecto principal se calcula sin el término de interacción y no contrasta la misma hipótesis que el bloque «principal + interacción» del panel. El propio código exportado lo advierte. Con moderador, en los modelos lineal, logístico y cuasi-Poisson el contraste conjunto exportado (`regTermTest`) incluye el término principal y el de interacción, como el panel. Compare siempre la cifra de R con la de la consola antes de publicar.
