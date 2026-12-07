# Márgenes predictivos con diseño muestral

Primera funcionalidad de la fase 2 (periodismo de datos). Pestaña «Regresión», con predictor focal, modelo lineal, logístico o cuasi-Poisson y la casilla «Con diseño muestral» marcada.

## Qué se estima

Para cada valor *k* del predictor focal (cada categoría o, si es numérico, los percentiles 10, 50 y 90), el **margen predictivo** es la predicción media ponderada del modelo cuando se fija el focal en *k* para todas las personas de la muestra de estimación y el resto de covariables conserva sus valores observados:

m_k = Σ w_i · g(x_ik′β̂) / Σ w_i

donde *g* es la inversa del enlace y *w* el peso `anweight`. Es el estimador de Graubard y Korn (1999) y de `survey::svypredmeans`. En la logística, los márgenes son probabilidades y sus diferencias se expresan en puntos porcentuales; con un focal categórico, la diferencia de cada categoría con la de referencia es su **efecto marginal medio** (discreto). Con un focal numérico se contrasta el percentil 90 con el 10, el mismo contraste que usaba la consola, ahora en la escala de la respuesta.

**Perfil.** Cualquier covariable distinta del focal y del moderador puede fijarse en un valor (por ejemplo, «Sexo = Mujer», «Edad = 30»); las que no se fijan conservan la composición observada. Si se fijan todas, el margen es la predicción condicional de ese perfil. Un valor fuera del rango observado se señala como extrapolación.

**Interacción.** Con moderador, los márgenes y las diferencias se calculan dentro de cada grupo del moderador (cada categoría, o −1 DE, media y +1 DE si es numérico).

## Incertidumbre

- **EE principal (como `svypredmeans`)**: V = D V_β D′ + V_comp, donde D_k = Σ w_i g′(η_ik) x_ik / Σ w_i (método delta sobre la matriz de covarianzas de diseño de β) y V_comp es la varianza de diseño de la media ponderada de las predicciones (linealización de último conglomerado, `survey.lonely.psu = "fail"`). Incluye la covarianza entre márgenes, de modo que las diferencias usan c′Vc.
- **Sensibilidad (linealización conjunta)**: V_full = Var_diseño(z), con z_ik = w_i (g_ik − m_k)/W + D_k′ A⁻¹ u_i, que añade la covarianza entre la estimación de β y la composición de la muestra (robusta a una especificación incorrecta del modelo). La ficha técnica indica la mayor diferencia relativa entre ambos EE; en los ejemplos de la prueba es inferior al 1 %.
- **Grados de libertad**: PSU − estratos con casos válidos (`degf` del diseño de la muestra de estimación).
- **IC**: del margen, en escala logit (logística) o logarítmica (Poisson), y lineal en MCO; de las diferencias, simétrico con t de diseño.
- **Multiplicidad**: Holm sobre las comparaciones con la referencia (una por categoría y grupo del moderador).

## Dónde aparece cada dato (sin duplicados)

- **Tarjeta negra**: una frase en orden diferencia → evidencia → relevancia con la diferencia de mayor magnitud (o P90 − P10), su IC 95 % y p (de Holm si hay varias comparaciones), sin lenguaje causal.
- **Gráfico principal** (tipo `margins` en `graficos.js`): márgenes con IC de diseño; la curva de un focal numérico se calcula con los mismos márgenes en 41 puntos.
- **Columna derecha, 03 tablas**: «Márgenes predictivos con diseño muestral» con cada margen, su IC, la diferencia con la referencia, su IC y p de Holm.
- **Ficha técnica**: método, gl, escala de los IC, familia de Holm y sensibilidad de los EE.
- **Código R**: función `margenes()` (svyglm + `svyrecvar`) que reproduce todas las cifras y, cuando el focal es categórico sin moderador ni perfil, la comprobación con `svypredmeans`.

Sin diseño muestral, o en la regresión ordinal, la consola mantiene el gráfico de efectos con el resto de predictores en su media.

## Validación

- `tests/margins.test.js` (CI, trabajo `test`): la varianza de diseño de la influencia de β reproduce la matriz sándwich de `glm`; la vía rápida coincide con la general; V = V_modelo + V_composición; en MCO sin interacción la diferencia de márgenes es el coeficiente y su EE; un perfil completo da la predicción condicional con EE delta (132 comprobaciones).
- `tests/r-crosscheck5.js` (CI, trabajo `r-exportado`): conduce la consola en Chromium, ejecuta el R exportado y compara márgenes, EE, EE conjunta, IC, diferencias, p y p de Holm en cuatro configuraciones: lineal con focal categórico; logística con focal categórico y efectos fijos de país; logística con spline cúbico, interacción con sexo y perfil fijado; lineal con polinomio, moderador numérico y todas las covariables fijadas. En las dos primeras compara además con `svypredmeans`, implementación independiente. Tolerancias: 1e-8 (lineal) y 1e-6 (logística, con `glm.control(epsilon = 1e-12)` en R para que la convergencia de R no limite la comparación).

- Ampliación tras la auditoría del PR 52. `tests/margins.test.js` añade Poisson (sándwich, margen = media ponderada de exp(xβ), Δ en recuentos y no razón de tasas, perfil completo con EE μ·EE(η)), perfiles extremos en la logística (±6 y ±40 DE: márgenes en (0, 1), varianza finita y EE delta p(1 − p)·EE(η)) y contrastes múltiples (Δ₃ = Δ₂ − Δ₁ con la covarianza entre contrastes; Holm igual que `p.adjust(method = "holm")`), hasta 199 comprobaciones. `tests/r-crosscheck5.js` añade cinco configuraciones frente al R exportado: lineal con focal categórico × moderador categórico (familia de Holm de 4 contrastes); logística con un perfil fuera del rango observado (edad = 110); y tres Poisson sobre un archivo importado de recuentos (focal categórico, también frente a `svypredmeans`; focal numérico con interacción; perfil extremo con todas las covariables fijadas). En total coinciden 372 valores.

## Comunicación («Cómo contarlo»)

Los textos del modal leen **los mismos contrastes y la misma decisión** que la tarjeta:

- **Unidades.** Las diferencias de márgenes ya están en la escala de la respuesta: en la logística se comunican en **puntos porcentuales** con su IC (por ejemplo, «diferencia de probabilidad = 15,0 puntos porcentuales (IC 95 %: 5,0 a 25,0 puntos porcentuales)»), en la Poisson como diferencia de recuentos esperados y en la lineal en las unidades de Y. Nunca se aplica exp() a una diferencia de márgenes; las razones de odds y de tasas quedan en la tabla de coeficientes.
- **Decisión inferencial.** Con más de un contraste (focal categórico de más de dos categorías o moderador), la significación de cada contraste se decide con el **p ajustado por Holm** sobre la familia, como en la tarjeta. Los IC se declaran individuales; si un IC individual excluye el cero pero el p de Holm es ≥ 0,05, el texto lo presenta como **no concluyente** tras el ajuste. El titular describe el contraste de mayor magnitud, el mismo que resume la tarjeta.
- El moderador no figura entre las covariables «de composición», porque define los grupos de la comparación.

## Interpretación

Un margen es una **estandarización estadística**: «a igual composición en las demás variables». No es el efecto de intervenir sobre el focal ni la probabilidad de la «persona media». La consola no usa expresiones causales en los textos de los márgenes.

## Referencias

- Graubard, B. I. y Korn, E. L. (1999). Predictive margins with survey data. *Biometrics*, 55(2), 652–659.
- Lumley, T. (2010). *Complex Surveys: A Guide to Analysis Using R*. Wiley.
