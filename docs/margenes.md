# Márgenes predictivos con diseño muestral

Primera funcionalidad de la fase 2 (periodismo de datos). Pestaña «Regresión», con predictor focal, modelo lineal, logístico o cuasi-Poisson y la casilla «Con diseño muestral» marcada.

## Qué se estima

Para cada valor *k* del predictor focal (cada categoría o, si es numérico, los percentiles 10, 50 y 90), el **margen predictivo** es la predicción media ponderada del modelo cuando se fija el focal en *k* para todas las personas de la muestra de estimación y el resto de covariables conserva sus valores observados:

m_k = Σ w_i · g(x_ik′β̂) / Σ w_i

donde *g* es la inversa del enlace y *w* el peso `anweight`. Es el estimador de Graubard y Korn (1999) y de `survey::svypredmeans`. En la logística, los márgenes son probabilidades y sus diferencias se expresan en puntos porcentuales; con un focal categórico, la diferencia de cada categoría con la de referencia es su **efecto marginal medio** (discreto). Con un focal numérico se contrasta el percentil 90 con el 10, el mismo contraste que usaba la consola, ahora en la escala de la respuesta.

**Percentiles del focal numérico.** P10, P50 y P90 son cuantiles **ponderados** con `anweight` de la base de estimación (casos completos del modelo), con la convención única de la consola `Stats.wquantile`: Q(p) = mín{x : F_w(x) ≥ p}, la misma de los terciles ponderados. Coincide con `survey::svyquantile(qrule = "math")` salvo cuando p < F_w(mínimo): survey 4.2.1 devuelve entonces el segundo valor ordenado (`qs()` usa `last()`, que vale 1 cuando ningún peso acumulado es ≤ p·W). Los cortes se calculan una vez y se aplican a todos los grupos del moderador; los IC los tratan como fijos. Los empates se etiquetan («P10 = P50») sin duplicar escenarios; si P10 = P90 no existe el contraste extremo y no se calculan márgenes.

**Perfil y tipo de estimando.** Cualquier covariable distinta del focal y del moderador puede fijarse en un valor (por ejemplo, «Sexo = Mujer», «Edad = 30»); las que no se fijan conservan su distribución observada entre los casos completos del modelo (**margen estandarizado**). Si se fijan todas, la cifra es la **predicción condicional de ese perfil**, no un efecto marginal poblacional, y así se rotula en la tarjeta, la tabla, el gráfico y los textos.

**Soporte.** Un valor fijado fuera del rango observado se señala como **extrapolación**. Dentro del rango marginal, la consola comprueba el soporte con recuentos sin ponderar y rangos de la base, globales y por grupo del focal o del moderador categóricos (ventana ± 0,5 DE para las numéricas, combinación de todas las variables fijadas y valores P10/P50/P90 dentro de cada grupo del moderador). Por debajo de 30 casos declara **soporte limitado**; con 0, extrapolación. Es un diagnóstico deliberadamente simple: no estima la densidad conjunta de todas las covariables. Los avisos pasan al estado de fiabilidad («Interpretar con cautela»), al titular, a «Cómo contarlo», a la imagen descargable y a la ficha JSON (`predictiveMargins.avisos`).

**Objeto común y ficha JSON.** `o.margenes` (exportado como `predictiveMargins`) reúne tipo de estimando, categoría positiva de la logística, base (países, n de la selección y analítico, peso, PSU y estratos, gl), perfil (fijadas con valor y unidad, distribución observada, focal, moderador y convención de percentiles), estimandos, contrastes con IC individual, p, p de Holm, `decision` y `motivo`, familia (Holm, m planificado), avisos y fiabilidad. Los no estimables se exportan como `null`, nunca como 0.

**Fallos.** Un punto de la curva no estimable no se dibuja (la banda o la línea se interrumpen; en un focal categórico, un margen sin IC aparece como punto hueco). Si el módulo no puede calcularse (P10 = P90, diseño sin grados de libertad, estrato con una PSU), se declara en el gráfico, la ficha, los textos y la fiabilidad, y las cifras restantes se presentan como predicciones con las demás covariables en su media, nunca como márgenes. Ya no existe la sustitución silenciosa por esa predicción. Las varianzas se convierten en EE con `Resultado.seDesdeVarianza`: |v| ≤ 10⁻⁹ · escala (suma de los valores absolutos de los términos de la varianza) se trunca a 0; una varianza materialmente negativa o no finita da EE no estimable. Con EE nulo o no estimable no se calcula t ni IC.

**Interacción.** Con moderador, los márgenes y las diferencias se calculan dentro de cada grupo del moderador (cada categoría, o −1 DE, media y +1 DE si es numérico).

**Diferencia entre grupos (11-dic-2026).** Con moderador se añade la diferencia de diferencias: el Δ de cada grupo menos el Δ del grupo de referencia, en la escala de la respuesta (puntos porcentuales en la logística), con la covarianza conjunta de los márgenes y Holm como familia propia (`f2` en el JSON, `diferenciaEntreGrupos`). Sus IC 95 % son individuales; el p se ajusta por Holm dentro de su familia, y un contraste no estimable sigue contando en ella, tanto en el panel como en el R (`p.adjust(..., n = length(p))`, con NA si el EE es nulo o no finito). En la regresión lineal con forma lineal es proporcional al coeficiente de interacción correspondiente y tiene su mismo t, pero no sustituye al contraste conjunto de la interacción cuando esta tiene varios términos. En logit y Poisson no equivale al contraste de interacción del modelo, que está en escala de log-odds o log-tasa, y la consola lo dice.

**Coeficientes con interacción.** El focal y el moderador numéricos se centran en la media ponderada de la base de estimación (la de los escenarios «Media»), también cuando no se tipifica. La tabla, la ficha y el JSON (`interaction`) indican que sus coeficientes son efectos condicionales: el de cada variable en la media, o en la categoría de referencia, de la otra. Prueba: `tests/r-crosscheck8.js`.

**Alcance de la paridad con R (r-crosscheck8).** Compara estadístico, gl y p de «X tras Z» y de la interacción (Z numérica y categórica). Compara también los bloques «principal + interacción» por nombre en lm, logit y cuasi-Poisson, con y sin diseño. Para los márgenes, compara los coeficientes por término, el centro ponderado y la diferencia de diferencias (estimación, EE, IC, p y p de Holm) con moderadores de 2 y 3 categorías y numérico, y Poisson. También comprueba Holm con un contraste no estimable. Ejecuta el R exportado sin editar, salvo el VIF, el AUC y el gráfico de efectos (car, pROC y effects no se instalan en la CI). Excepción declarada: en el modelo ordinal, el R usa `car::Anova` tipo II, que con interacción contrasta otra hipótesis que el bloque del panel, y el script lo indica. El script completo, con car, pROC, effects y ggeffects, se ejecutó sin errores en local (11-dic) en lm, logit, ordinal y spline con moderador, y en el control por tercera variable. ppcor (correlación parcial clásica) no pudo instalarse en el entorno de prueba.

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

- Entrega A tras el PR 53. `tests/resultado.test.js` recorre la matriz mínima de aceptación (p 0,003/Holm 0,012 → significativo; 0,030/0,060 → no concluyente; 0,030/NaN → ajustado no estimable; 0,200/0,400 → no significativo; NaN/NaN → no estimable; −0,1 o 1,2 → entrada inválida) y los estados de la varianza. `tests/contarlo.test.js` comprueba esa matriz en titular, texto divulgativo, redacción académica y cautelas, el perfil y el tipo de estimando. `tests/margins.test.js` añade escenarios idénticos, covarianza singular, varianza negativa, redondeo y separación logística. `tests/cuantiles.test.js` y `tests/cuantiles-reference.R` (CI, trabajo `test`) comparan los cuantiles ponderados con una implementación R independiente de la misma convención y con `svyquantile(qrule = "math")` fuera del borde descrito. `tests/margenes-browser.js` (CI, trabajo `browser`) conduce la consola: edad = 110, perfil completo con moderador numérico, soporte limitado por grupo, moderador categórico con percentiles ponderados comunes, categoría de referencia invertida (p(No) = 1 − p(Sí), Δ con signo opuesto) y un focal casi constante sin márgenes; verifica tarjeta, tabla, «Cómo contarlo», imagen y la ficha JSON realmente descargada.

## Comunicación («Cómo contarlo»)

Los textos del modal leen **los mismos contrastes y la misma decisión** que la tarjeta:

- **Unidades.** Las diferencias de márgenes ya están en la escala de la respuesta: en la logística se comunican en **puntos porcentuales** con su IC (por ejemplo, «diferencia de probabilidad = 15,0 puntos porcentuales (IC 95 %: 5,0 a 25,0 puntos porcentuales)»), en la Poisson como diferencia de recuentos esperados y en la lineal en las unidades de Y. Nunca se aplica exp() a una diferencia de márgenes; las razones de odds y de tasas quedan en la tabla de coeficientes.
- **Decisión inferencial.** El motor fija una vez la decisión de cada contraste con `Resultado.contraste` y todas las salidas la leen. Con más de un contraste (focal categórico de más de dos categorías o moderador), decide exclusivamente el **p ajustado por Holm** sobre la familia planificada (m incluye los no estimables). Los IC se declaran individuales, no simultáneos; si un IC individual excluye el cero pero el p de Holm es ≥ 0,05, el texto lo presenta como **no concluyente** tras el ajuste. Si el p de Holm no es estimable, se conservan la estimación y su IC y se declara «No se puede evaluar la significación tras el ajuste por comparaciones múltiples»: nunca se suple con el p sin ajustar ni con el IC. El titular describe el contraste de mayor magnitud, el mismo que resume la tarjeta, e incluye el perfil fijado y la etiqueta «extrapolación del modelo» o «soporte limitado en los datos» cuando corresponde.
- El moderador no figura entre las covariables «de composición», porque define los grupos de la comparación.

## Interpretación

Un margen es una **estandarización estadística**: «a igual composición en las demás variables». No es el efecto de intervenir sobre el focal ni la probabilidad de la «persona media». La consola no usa expresiones causales en los textos de los márgenes.

## Referencias

- Graubard, B. I. y Korn, E. L. (1999). Predictive margins with survey data. *Biometrics*, 55(2), 652–659.
- Lumley, T. (2010). *Complex Surveys: A Guide to Analysis Using R*. Wiley.
