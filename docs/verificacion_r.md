# Verificación automática JavaScript–R

El trabajo `r-exportado` de la integración continua ejecuta con Rscript el código R que exporta la propia consola y lo compara con lo que muestra la interfaz.

`tests/r-crosscheck.js` (modo Países, tres países, dos medias y una brecha): estimación, error típico, grados de libertad, IC, F de Wald y su p, p frente a la referencia y p de Holm.

`tests/r-crosscheck2.js`:
- ANOVA con diseño de la consola principal: medias, p de Wald, diferencia, p y p de Holm de cada par. El código R exportado incluye ahora los pares con los gl de diseño y `p.adjust(…, "holm")` (antes solo exportaba el contraste global y las medias; los pares del ANOVA con diseño no eran reproducibles desde el R exportado).
- Módulo avanzado «grupos» (ES, PT y FR, estratos país × estrato): medias, EE, F de Wald y p, y los pares con p de Holm. La ficha JSON exportada aporta el resultado y el R de referencia.
- Regresión con diseño, lineal y logística: coeficientes, EE, p e IC. La logística es iterativa y se compara con tolerancia 1e-5; la lineal, con 1e-8.

Tolerancias: 1e-8 en estimaciones y errores típicos, 1e-6 en p de Wald; los pares del módulo avanzado se comparan a 1e-4 porque el R exportado redondea su tabla a 4 decimales.

`tests/r-crosscheck3.js`:
- Correlación ponderada con diseño: r, EE, p (t con los gl de diseño) e IC delta en escala de Fisher. El R exportado reproduce ahora también p e IC (antes solo r y su EE).
- χ² con diseño: F de Rao–Scott de segundo orden, gl del numerador y del denominador y p (`svychisq`).
- Dos factores con diseño y con interacción: F, gl, gl del denominador y p de cada término (B tras A, A tras B, B sola, interacción).
- Tendencia entre rondas (módulo avanzado, CSV de dos rondas por tres países generado con semilla fija): media y EE por dominio país-ronda, cambio, EE, IC simultáneo de Bonferroni, p y p de Holm.

Resultado: las cuatro familias coinciden con R a las tolerancias indicadas; la verificación no reveló discrepancias en el motor. La consola expone ahora `o.raw` (cifras sin formatear) en correlación, χ² y dos factores con diseño para poder comprobarlas sin parsear texto.

`tests/r-crosscheck4.js` (contrastes clásicos sin diseño; el código R exportado es base R):
- Binomial exacta con `binom.test`, bilateral y unilaterales (`greater`, `less`): éxitos, n, proporción, p exacto e IC de Clopper-Pearson.
- t de dos grupos con `t.test`, Welch y varianzas iguales, y una segunda variable con dos países: medias de grupo, t, gl, p e IC de la diferencia (media del primer nivel menos media del segundo, como R).
- Correlación de Pearson con `cor.test` en dos pares de variables: r, t, gl, p, IC de Fisher, y la recta de mínimos cuadrados (`lm`).
- La consola expone `o.rawClassic` (cifras del contraste clásico sin formatear) en estas tres pruebas; el cruce desactiva el diseño solo en la prueba para que el R exportado sea el clásico. Coinciden 53 valores con tolerancias 1e-8 a 1e-7 y 1e-12 en los recuentos; no hubo discrepancias en el motor.

`tests/r-crosscheck5.js` (márgenes predictivos con diseño en la regresión; véase docs/margenes.md):
- Márgenes, EE como `svypredmeans`, EE de la linealización conjunta, IC, diferencias con la referencia, p y p de Holm frente a la función `margenes()` del R exportado (svyglm + `svyrecvar`), en cuatro configuraciones (focal categórico y numérico, efectos fijos de país, interacción, perfil fijado y predicción condicional).
- Con focal categórico sin moderador ni perfil, además frente a `survey::svypredmeans`.
- Hallazgos corregidos al exportar: con forma polinómica, `poly()` fallaba en R si el focal tenía NA (ahora se seleccionan los casos completos dentro del diseño), y `anova()` con Rao-Scott podía fallar en la aproximación de punto de silla (ahora usa `method = "Wald"`, como el panel).

Fuera de la verificación: módulos avanzados distintos de «grupos» y «tendencia» (cruce, correlación, brecha, ajustada, ordinal, validación y estabilidad); sus cálculos tienen pruebas unitarias propias, pero no cruce con R.
