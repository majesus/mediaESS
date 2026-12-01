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

## Tercera variable: control e interacción

En los contrastes que lo admiten (Asistente, χ², *t*, ANOVA y correlación) un panel plegable, **«Tercera variable · control e interacción»**, permite añadir una variable de control Z y, opcionalmente, la interacción X × Z. La consola compara la asociación bivariada con la asociación una vez controlada Z y la clasifica como **persiste**, **se atenúa**, **desaparece** (posible confusión), **aflora** (supresión: Z la enmascaraba) o **moderación** (la relación depende de Z), y dibuja el gráfico de interacción correspondiente.

| Contraste base | Z categórica | Z numérica |
|---|---|---|
| *t* o ANOVA (Y numérica, X categórica) | ANOVA de dos factores secuencial (Z entra primero) con interacción; líneas de medias con IC 95 % por nivel de Z | ANCOVA con interacción (homogeneidad de pendientes); rectas por grupo |
| Correlación (X, Y numéricas) | Correlación dentro de cada nivel de Z, prueba de interacción; rectas por nivel | Correlación parcial (`ppcor`) y, con interacción, pendientes simples a −1 DE, media y +1 DE de Z |
| χ² (X, Y categóricas) | Cochran-Mantel-Haenszel (CMH), χ² por estrato y, en 2 × 2, razón de odds común con IC y prueba de Breslow-Day (homogeneidad); líneas de % con IC de Wilson | Z se agrupa en categorías (cortes del diccionario o terciles) |

La binomial exacta no admite tercera variable. En las tablas de χ² hay un modal, **«¿Qué es un residuo tipificado?»**, que explica el estadístico, cómo leer ▲/▼, el umbral de Bonferroni para varias celdas y por qué no es un error estándar. La validación frente a SciPy/statsmodels incluye CMH (2 × 2 × K y generalizada), Breslow-Day, razón de odds de Mantel-Haenszel, correlación parcial, mínimos cuadrados y el IC de Wilson.

## Datos

| Archivo | Descripción |
|---|---|
| `data/ess11_es.csv` | European Social Survey, ronda 11, España (1.844 casos, subconjunto docente; véase la presentación más abajo) |
| `data/*_diccionario.*` | Diccionarios de variables |
| `data/README.md` | **Origen, licencia, citación y valores de control** |

El conjunto `seg.df` de Chapman y Feit **no** se distribuye en este repositorio; el estudiante lo obtiene del libro o de su sitio web (<https://r-marketing.r-forge.r-project.org/data.html>) y puede cargarlo con «Subir mi CSV».

## El conjunto de datos ESS: qué es y por qué lo usamos

### Qué es la European Social Survey

La **European Social Survey (ESS)** es una encuesta transnacional de orientación académica fundada en 2001, que se realiza en Europa cada dos años con muestras transversales nuevas en cada ronda y que ha sido administrada hasta la fecha en **40 países**. La coordina el **ESS ERIC** (consorcio de infraestructura de investigación europea, constituido legalmente como ERIC desde la ronda 7, con sede central en City St George's, University of London; responsable: Rory Fitzgerald) y los datos los distribuye Sikt, la agencia noruega de servicios compartidos en educación e investigación. Su objetivo es medir **actitudes, creencias y pautas de comportamiento** de poblaciones diversas, con un cuestionario y unos procedimientos de muestreo comparables entre países y a lo largo del tiempo. España participa a través del Centro de Investigaciones Sociológicas (CIS) y ha estado presente en todas las rondas hasta la fecha.

### Qué datos tiene este repositorio

El archivo `data/ess11_es.csv` contiene **1.844 casos de España de la ronda 11 (2023)**, con 37 variables recodificadas para docencia (véase `data/ess11_es_diccionario.csv`). Se trata de un **subconjunto docente**, no del archivo oficial: conserva solo las variables necesarias para la práctica, agrupa algunas categorías y **no incluye los pesos de análisis** (`anweight`). Los datos originales, con su documentación completa, se descargan gratuitamente del portal de datos del ESS (<https://www.europeansocialsurvey.org/data>) tras un registro breve.

### Diseño de la encuesta (por qué los resultados son interpretables)

Según la documentación metodológica del ESS, las muestras deben representar a **todas las personas de 15 años o más** residentes en el país, sin límite superior de edad, y la selección debe hacerse por **métodos probabilísticos estrictos en todas las etapas**. Cada país debe alcanzar un tamaño de muestra efectivo mínimo de 1.500 casos (800 en países con menos de dos millones de habitantes), una vez descontado el efecto de diseño. Para corregir las probabilidades de selección desiguales y ajustar por edad, sexo, educación y región, el ESS proporciona ponderaciones (`dweight`, `pspwght`, `anweight`); en esta práctica se trabaja **sin ponderar**, de modo que los contrastes describen la muestra y **no deben generalizarse mecánicamente a la población española**. Según la ficha oficial de la ronda 11, la recogida de datos se basa en una **entrevista presencial de aproximadamente una hora**, con una única excepción mencionada: Chequia, que aplicó un cuestionario autocumplimentado. Como la ficha no cita a España entre las excepciones, cabe **inferir** que se aplicó de forma presencial, aunque la ficha no lo dice expresamente para España. La ronda 11 incluye los temas centrales repetidos y dos módulos propios: «Gender in Contemporary Europe: Rethinking Equality and the Backlash» y «Social Inequalities in Health and their Determinants».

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

La consola elige el contraste según el **tipo** de las dos variables, el mismo criterio de la slide 132 y del capítulo 6 de Chapman y Feit:

| X (observable) | Y (profunda) | Contraste | Pregunta que responde |
|---|---|---|---|
| Categórica de 2 grupos (`sexo`) | Escala (`likrisk`) | *t* de Student (Welch) | ¿Difiere la media entre hombres y mujeres? |
| Categórica de ≥ 3 grupos (`edad_t`) | Escala (`i_fun`) | ANOVA + Bonferroni | ¿Algún grupo de edad difiere y cuáles, por pares? |
| Categórica (`sexo`) | Categórica (`fuma`) | χ² de independencia | ¿Está asociado el perfil con el hábito? |
| Numérica (`edad`) | Escala (`netustm`) | *r* de Pearson | ¿Cuánto crece o decrece el uso de Internet con la edad? |

Cada resultado se lee en tres pasos: **evidencia** (¿es compatible con el azar? valor p), **tamaño** (¿cuánto difiere? *d* de Cohen, η², V de Cramér o *r*) y **relevancia** (¿qué decisión de planificación permite?). Con 1.844 casos casi cualquier diferencia es estadísticamente significativa, por lo que el tamaño del efecto es el criterio decisivo: una diferencia real pero pequeña convierte a la variable observable en un *proxy* débil que conviene combinar con otros datos.

### Qué está verificado y qué no

**Confirmado en la ficha oficial del estudio** (portal de datos del ESS, *ESS round 11 – 2023. Social inequalities in health, Gender in contemporary Europe*, DOI <https://doi.org/10.21338/ess11-2023>; texto proporcionado por el autor del repositorio el 30 de noviembre de 2026): encuesta académica transnacional fundada en 2001 y administrada en 40 países hasta la fecha; ronda 11 con **31 países**; muestreo probabilístico aleatorio estricto, con el objetivo de una tasa de respuesta alta y protocolos rigurosos de traducción; entrevista presencial de aproximadamente una hora, con Chequia como encuesta autocumplimentada; módulos propios de la ronda; constitución como ERIC desde la ronda 7; responsable Rory Fitzgerald (ESS ERIC Headquarters); distribución a cargo de Sikt; España representada por el Centro de Investigaciones Sociológicas (CIS) con Pablo Oñate Rubalcaba como coordinador nacional.

**Confirmado en la documentación metodológica del ESS** (páginas de metodología y de España, consultadas en la misma fecha; parte de su contenido se leyó solo en forma resumida): población objetivo de 15 años o más, tamaño efectivo mínimo de 1.500 casos (800 en países de menos de dos millones de habitantes), existencia de pesos de diseño y de análisis, escala de valores de 21 ítems en todas las rondas y participación de España en todas las rondas.

**Procedente de este repositorio y no contrastado con el archivo original:** que el subconjunto tenga 1.844 casos (es el recuento del CSV, no una cifra oficial), la recodificación de cada variable y su correspondencia con los nombres originales del ESS (indicada como inferida en `data/README.md`) y los puntos de corte de las categorías.

**Sigue sin confirmarse:** fechas del trabajo de campo en España, tasa de respuesta de España, modo de aplicación en España (solo inferido, véase arriba), etiquetas literales de la escala de respuesta de los valores (6 = «se parece mucho a mí» procede de la slide y del diccionario) y la **edición** del archivo integrado de la que procede el subconjunto: la página de citación consultada indicó la edición 4.1, mientras que otra información recibida apunta a la 4.2, y ninguna de las dos consta en el texto de la ficha reproducido aquí. Antes de citar cualquiera de estas cifras en un trabajo, compruébela en la ficha del estudio (<https://ess.sikt.no/en/study/412db4fe-c77a-4e98-8ea4-6c19007f551b/>) y en la documentación por país.

**Cita y licencia.** European Social Survey European Research Infrastructure (ESS ERIC) (2025). *ESS round 11 – 2023* [Data set]. Sikt – Norwegian Agency for Shared Services in Education and Research. <https://doi.org/10.21338/ess11-2023> (edición del archivo integrado por confirmar). Datos adaptados: «Adapted from ESS Round 11» (indíquese la edición una vez confirmada). Licencia **CC BY-NC-SA 4.0** (uso no comercial, con atribución y compartir igual); la documentación del ESS es CC BY-SA 4.0. El ESS ERIC y Sikt no son responsables de los análisis ni de las interpretaciones aquí presentados. Condiciones completas en <https://www.europeansocialsurvey.org/contact/disclaimer>.

## Prompt para construir la consola

El pie de la consola ofrece los modales **Créditos**, **Prompt detallado** y **Prompt básico**. El detallado, en doce secciones (rol, contexto, objetivo, datos, funcionalidades, reglas de decisión, estilo, modales, validación, criterios de aceptación, restricciones y entrega), está en [`docs/prompt.md`](docs/prompt.md). El básico, en bloques marcados (rol, contexto, tarea, datos, reglas, restricciones, formato de salida y verificación), está en [`docs/prompt_basico.md`](docs/prompt_basico.md). Los modales leen una copia incrustada (`assets/js/prompts.js`), de modo que funcionan también con el HTML abierto como archivo local; tras editar los `.md` ejecute `node tools/embed-prompts.js`.

## Uso en clase

1. Abra el sitio publicado, el conjunto ESS (cargado por defecto) y siga la [guía de práctica](practicas/guia_capitulo6.md).
2. Copie el código de R y ejecútelo tras `read.csv("data/ess11_es.csv")` en R/RStudio: los resultados deben coincidir.
3. Para trabajar en local: `python -m http.server` en la raíz del repositorio y abra <http://localhost:8000>. Abrir `index.html` con doble clic no permite leer los CSV por restricciones del navegador; en ese caso use «Subir mi CSV».

## Verificación

`node tests/stats.test.js` compara el motor estadístico (`assets/js/stats.js`) con los valores de R/SciPy/statsmodels sobre `ess11_es.csv` (χ², binomial, Welch, ANOVA de uno y dos factores, interacción, Yates, correlación, CMH, Breslow-Day, correlación parcial y mínimos cuadrados). El flujo de GitHub Actions ejecuta esta prueba antes de cada despliegue.

## Despliegue en GitHub Pages

El flujo `.github/workflows/pages.yml` publica el sitio estático en cada *push* a `main`. Requiere activar una sola vez **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Licencias

Código: MIT (`LICENSE`). Datos: condiciones propias en `data/README.md` (el subconjunto ESS es CC BY-NC-SA 4.0, uso no comercial).

## Referencias

- Chapman, C. y Feit, E. M. (2019). *R for Marketing Research and Analytics* (2.ª ed.). Springer.
- European Social Survey European Research Infrastructure (ESS ERIC) (2025). *ESS round 11 – 2023* [Data set]. Sikt. https://doi.org/10.21338/ess11-2023
