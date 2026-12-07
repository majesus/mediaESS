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
