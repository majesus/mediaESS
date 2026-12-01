# Prompt para construir la consola mediaESS desde cero

Prompt estructurado que describe, con el nivel de detalle necesario, la consola publicada en este repositorio. Está pensado como ejemplo didáctico de cómo especificar una aplicación: rol, contexto, objetivo, datos, funcionalidades, reglas de decisión, estilo, validación, criterios de aceptación, restricciones y formato de entrega. Hay una versión breve en [`prompt_basico.md`](prompt_basico.md). Cópielo en un asistente de programación con acceso a un repositorio vacío.

---

## 1. Rol

Actúa como ingeniero de software y estadístico aplicado. Construyes aplicaciones web estáticas, sin dependencias, con cálculo numérico verificable. Redactas en español formal, con terminología estadística precisa, y no inventas resultados: todo valor numérico debe poder contrastarse con R, SciPy o statsmodels.

## 2. Contexto

Soy docente de Planificación de Medios. Mis estudiantes ya han cursado Estadística y creen que no sirve para la comunicación comercial. Quiero mostrarles que contrastes como χ², binomial, *t*, ANOVA y correlación permiten inferir, a partir de variables sociodemográficas observables (sexo, edad, estudios), rasgos psicográficos más profundos (valores, actitudes, estilo de vida). La consola acompaña al capítulo 6 de Chapman y Feit (2019), *R for Marketing Research and Analytics*, y a una slide de mi presentación (laboratorio «Del perfil observable al perfil profundo»), cuyo diseño debe replicarse.

## 3. Objetivo

Una página estática, publicable en GitHub Pages, que calcule en el navegador (sin servidor y sin enviar datos) los contrastes del capítulo 6 sobre un CSV, interprete cada resultado en tres lecturas (evidencia, tamaño y relevancia) y genere el código de R equivalente para que el estudiante lo compruebe.

## 4. Datos y variables

- Conjunto principal: European Social Survey, ronda 11 (2023), España, subconjunto docente sin ponderar de 1.844 casos y 37 variables más un identificador. Archivo `data/ess11_es.csv` (UTF-8, coma, punto decimal, `NA` para perdidos).
- Bloques de variables: observables sociodemográficas (`sexo`, `edad`, `edad_t`, `estudios`, `ingresos`, `habitat`, `laboral`); valores de Schwartz en escala 1–6 (índices `v_ape`, `v_pro`, `v_con`, `v_tra` e ítems `i_*`); actitudes (`ppltrst`, `polintr`, `lrscale`, `rlgdgr`, `wrclmch`, `ccrdprs`, `imwbcnt`); estilo de vida y bienestar (`stflife`, `happy`, `likrisk`, `sclmeet`, `dosprt`, `health`, `fuma`); consumo de medios (`netustm`, `nwspol`, `netdia`).
- Diccionarios: `data/ess11_es_diccionario.csv` (legible por estudiantes) y `.json` (etiquetas, niveles, puntos de corte, bloques y lista de variables observables) que la consola lee al cargar.
- `data/README.md` documenta origen, licencia (CC BY-NC-SA 4.0, «Adapted from ESS Round 11»), cita con DOI 10.21338/ess11-2023 y advertencias. No incluyas ningún conjunto de datos cuya redistribución no esté clara; permite «Subir mi CSV» (detección automática de columnas numéricas con ≥ 95 % de valores numéricos; el resto, categóricas; columnas `id` ocultas; separador coma, punto y coma o tabulador).

## 5. Funcionalidades

1. **Selección del contraste.** Modo *automático* (el asistente elige la prueba) y modo *manual* (el usuario la fija). Una barra de seis pestañas muestra en rojo el contraste ejecutado: 01 Chi-cuadrado, 02 Binomial, 03 *t* de Student, 04 ANOVA, 05 Dos factores, 06 Correlación. En modo automático la barra es un indicador; en manual, un selector. Binomial y Dos factores solo en manual.
2. **Variables.** Selectores de variable observable (X) y profunda (Y); en el asistente, interruptor «Escala · medias / Categorías · %»; ejemplos rápidos (chips) y árbol de decisión de cuatro filas que resalta la prueba aplicada.
3. **Pruebas** (cada una con estadístico, valor p, tamaño del efecto y lectura):
   - χ² de independencia (con corrección de Yates opcional en 2 × 2), bondad de ajuste, residuos tipificados corregidos y V de Cramér.
   - Binomial exacta (p bilateral como R, IC de Clopper-Pearson, h de Cohen), con p₀ y alternativa elegibles.
   - *t* de Student, Welch por defecto o varianzas iguales, *d* de Cohen e IC de la diferencia.
   - ANOVA de un factor con η² y comparaciones por pares de Bonferroni (varianza común), mostradas en un modal.
   - ANOVA de dos factores con sumas de cuadrados secuenciales (tipo I), interacción opcional y η² parcial.
   - Correlación de Pearson con IC de Fisher, recta de regresión y r².
4. **Tercera variable (control e interacción).** Panel plegable que añade Z y, opcionalmente, X × Z: ANOVA de dos factores o ANCOVA para *t* y ANOVA; correlación parcial, correlación por grupos y pendientes simples (−1 DE, media, +1 DE) para la correlación; Cochran-Mantel-Haenszel, χ² por estrato, razón de odds común de Mantel-Haenszel con IC y prueba de Breslow-Day para χ². Clasifica el cambio: persiste, se atenúa, desaparece (confusión), aflora (supresión) o moderación.
5. **Salidas.** Gráfico SVG propio por prueba (medias con IC, barras apiladas con ▲/▼, distribución binomial, dispersión, líneas de interacción con IC, rectas por grupo), panel «Contraste aplicado», lectura en tres pasos, «Para el planificador» y código de R equivalente en un panel plegado por defecto («vista previa»), con botón Copiar. Vista previa de datos plegable y descarga del CSV.
6. **Modales** en el mismo estilo: comparaciones de Bonferroni, residuo tipificado, créditos y este prompt.

## 6. Reglas de decisión del asistente

- X categórica (2 niveles) · Y numérica → *t* de Welch. X categórica (≥ 3) · Y numérica → ANOVA con Bonferroni. **No se discretiza ninguna variable numérica** salvo que el usuario pida tratar Y como categorías.
- X categórica · Y categórica → χ² (Yates en 2 × 2). X numérica · Y numérica → *r* de Pearson.
- X numérica · Y categórica (o numérica agrupada) → se compara la media de X entre las categorías de Y (*t* o ANOVA).
- Se excluyen los casos con valores perdidos en las variables implicadas y se informa del *n* efectivo. Si la combinación no es calculable, se muestra un mensaje claro en lugar de un error.

## 7. Visualización y estilo

Replica la slide de referencia: fondo crema, rojo `#C8102E`, tipografía Bebas Neue para títulos y Inter para texto, rejilla de tres columnas (250 px | 1fr | 330 px), cabecera «PM.», barra de pestañas de seis celdas. Diseño sobrio, sin sobrecarga; el cuadro del gráfico se adapta al número de grupos. Accesible: foco visible, `aria-modal` en los modales, cierre con Esc y clic fuera. Adaptable a móvil.

## 8. Modales y textos

- Bonferroni: tabla triangular de diferencias Δ y p corregida, con escala de color por significación.
- Residuo tipificado: definición, fórmula, ejemplo con la celda de mayor |z|, lectura de ▲/▼, umbral de Bonferroni, advertencia de que no es un error estándar.
- Créditos y prompt: tipografía pequeña, sobria.
- Todo el texto, en español formal; números con coma decimal; p < 0,001 cuando corresponda.

## 9. Validación numérica

Implementa el motor estadístico en un archivo propio sin dependencias (`assets/js/stats.js`: funciones gamma/beta incompletas, t, F, χ², binomial, mínimos cuadrados secuenciales por Gram-Schmidt, correlación parcial, CMH y Breslow-Day). Escribe `tests/stats.test.js` con valores de referencia calculados con SciPy y statsmodels sobre `data/ess11_es.csv` (χ², Yates, binomial exacta, Welch, ANOVA, ANOVA de dos factores con interacción, correlación, CMH, Breslow-Day, correlación parcial, mínimos cuadrados e IC de Wilson). Debe ejecutarse con `node tests/stats.test.js`.

## 10. Criterios de aceptación

- Todas las pruebas numéricas pasan y el flujo de GitHub Actions las ejecuta antes de desplegar.
- Cada contraste coincide con el código de R que la consola genera.
- Cambiar de pestaña, de modo, de variables o de conjunto de datos no produce errores en la consola del navegador.
- El modo automático resalta en rojo la pestaña del contraste realmente ejecutado.
- La subida de un CSV propio funciona y los datos no salen del navegador.
- Los modales se abren, se cierran con Esc y devuelven el foco.

## 11. Restricciones

Sin servidor, sin bibliotecas externas de estadística ni de gráficos, sin *frameworks*. No inventes datos, cifras ni capacidades; marca como no verificado todo dato del ESS que no hayas contrastado con la fuente. Código bajo licencia MIT; datos con las condiciones de su fuente. No cites nombres de modelos en archivos del repositorio.

## 12. Formato de entrega

Repositorio con `index.html`, `assets/css/consola.css`, `assets/js/stats.js`, `assets/js/consola.js`, `data/` (CSV, diccionarios y README), `tests/`, `practicas/` (guía con resultados esperados), `docs/`, `.github/workflows/pages.yml` (despliegue en GitHub Pages), `.nojekyll`, `LICENSE` y un `README.md` que explique qué hace, cómo usarlo en clase, cómo verificarlo y cómo activar Pages (Settings → Pages → Source: GitHub Actions). Trabaja por etapas: motor y pruebas, interfaz, gráficos, modales, documentación; comprueba cada etapa antes de seguir.
