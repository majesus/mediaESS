# Validación inicial de cobertura de márgenes predictivos

`node tests/sim_margins.js` ejecuta 2.000 réplicas por combinación de familia (gaussiana/binomial) y diseño (6 estratos con 4 o 12 PSU, 16 personas por PSU). Semilla 20261207. Covariables binarias independientes con interacción, pesos positivos independientes y dependencia intraclúster. La población generadora define la media de la predicción para A=0 y A=1 y su diferencia. Se comparan los IC nominales 95% con gl de diseño y dos estimadores de varianza (el actual tipo svypredmeans y la influencia conjunta). Los IC de probabilidades usan escala logit; los de diferencias, escala natural.

Resultados locales (cobertura %, orden A=0 / A=1 / diferencia):

| Familia | PSU/estrato | Actual | Conjunta |
|---|---:|---|---|
| Gaussiana | 4 | 94,25 / 95,20 / 94,10 | 94,35 / 94,85 / 94,25 |
| Gaussiana | 12 | 95,35 / 95,05 / 95,15 | 95,70 / 95,00 / 95,05 |
| Binomial | 4 | 94,90 / 95,20 / 94,75 | 94,85 / 95,25 / 94,65 |
| Binomial | 12 | 94,70 / 95,80 / 94,95 | 94,65 / 95,75 / 94,95 |

Las 8.000 réplicas fueron estimables; error Monte Carlo típico ~0,5 puntos porcentuales. No se justifica cambiar el método principal por estos escenarios solos. No se ha certificado cobertura universal: quedan diseños informativos, dominios concentrados, no respuesta, especificación incorrecta y otros tamaños. Los resultados de `sim_gl.js` para dominios concentrados siguen siendo una limitación; se añaden alertas de concentración, sin modificar silenciosamente los gl de diseño ni los IC. La mitad de PSU es una alerta editorial transparente, no una frontera de validez inferencial.

Se añadieron 8.000 réplicas donde se omite una interacción presente en el proceso generador. La independencia de A y X y las ecuaciones de calibración del modelo con indicador de grupo permiten conocer la verdad marginal del modelo proyectado; no se exige que el modelo recupere las probabilidades condicionales verdaderas. Todas las réplicas fueron estimables. Cobertura actual / conjunta (%):

| Familia | PSU/estrato | Actual | Conjunta |
|---|---:|---|---|
| Gaussiana | 4 | 94,40 / 94,30 / 93,95 | 94,50 / 94,40 / 93,95 |
| Gaussiana | 12 | 94,85 / 94,90 / 95,50 | 94,90 / 94,90 / 95,50 |
| Binomial | 4 | 94,50 / 95,45 / 94,65 | 94,35 / 95,35 / 94,65 |
| Binomial | 12 | 95,40 / 95,70 / 95,10 | 95,25 / 95,80 / 95,10 |

Este caso de especificación incorrecta es limitado (no prueba robustez ante confusión, omisión arbitraria de covariables o soporte deficiente).

## Dominios: 24.000 réplicas adicionales

`node tests/sim_domains.js` compara el IC de Taylor con los gl del diseño y con los gl de PSU contribuyentes menos estratos contribuyentes. Se conserva exactamente la misma varianza. 3.000 réplicas por escenario, semilla 76261207, 12 personas por PSU. Los pesos informativos en el quinto escenario dependen de una covariable binaria; su media ponderada poblacional es conocida (0,75 en vez de 0,50).

| Estratos × PSU; PSU por dominio | IC gl completo (%) | IC gl dominio (%) |
|---|---:|---:|
| 4 × 5; 2 | 90,93 | 96,27 |
| 4 × 8; 3 | 92,30 | 95,10 |
| 10 × 4; 2 | 94,40 | 96,03 |
| 6 × 6; 1 | 87,73 | No estimable (gl=0) |
| 6 × 6; 3, pesos informativos | 93,50 | 95,03 |
| 6 × 6; 4, heterogeneidad | 94,60 | 95,40 |
| 6 × 6; 3 PSU en mitad de estratos, ninguna en el resto | 91,03 | 95,17 |
| 6 × 6; alternando 1 y 3 PSU | 91,30 | 95,70 |

La evidencia apoya estudiar gl conservadores por dominio. No autoriza extrapolar a todos los contrastes o declarar cobertura garantizada. En particular, gl de dominio cero requiere no ofrecer una afirmación inferencial sin una alternativa validada. La prueba bilateral de la media bajo la nula tiene error tipo I igual a uno menos la cobertura. La potencia para un desplazamiento de 0,3 unidades disminuye, por ejemplo, de 16,83% a 7,80% con 2 de 5 PSU por estrato: menor error tipo I tiene un coste. Falta comparar diferencias entre estimandos y familias de contrastes. No se modifica la regla inferencial existente en este PR; se documenta la limitación y se mantiene la alerta de concentración.

## Descomposición Oaxaca–Blinder: simulación inicial

`node tests/sim_decomposition.js`: 4.000 réplicas (2.000 por diseño), población de dos grupos, diferencias de composición de una covariable binaria y pendientes específicas; pesos independientes, efectos de conglomerado. Brecha verdadera 1,03; componente de características 0,38; residual 0,65. No se trata de un modelo causal.

| PSU por estrato | Brecha | Características | Residual |
|---:|---:|---:|---:|
| 4 | 95,00% | 95,40% | 94,60% |
| 12 | 94,75% | 94,50% | 94,55% |

Sin fallos de estimabilidad en estos escenarios. Error Monte Carlo ~0,5 puntos porcentuales. La validación no cubre todavía colinealidad severa, dominios concentrados, pesos complejos informativos, modelos mal especificados ni múltiples covariables; no certifica cobertura universal.
