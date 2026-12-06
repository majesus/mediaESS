# Validación por simulación de las aproximaciones de grados de libertad

`tests/sim_gl.js` genera muestras con estratos y conglomerados bajo hipótesis nula conocida (semilla fija, efecto aleatorio de PSU con correlación intraclase 0,25, pesos U(0,5; 1,5)) y mide, con el motor real (`Stats.svyMean`, `diffIndep`, `waldEqual`, `holmAdjust`), la cobertura y el error tipo I de cada aproximación. Se ejecuta en CI (unos 10 s).

| Aproximación | Resultado | Decisión |
|---|---|---|
| IC 95 % con t(gl = PSU − estratos), gl 4 / 16 / 30 | cobertura 94,7 / 95,0 / 95,3 % (la normal: 87,7 / 93,5 / 94,3 %) | Correcta; la normal subestima con pocos gl |
| Diferencia entre dos países, t con el menor gl (4 y 20) | error tipo I 2,5 % (z: 9,4 %) | Válida pero conservadora; se mantiene como criterio prudente |
| Igualdad entre K países, F(K−1, Σ gl) | error tipo I 6,7 % (K = 3) a 12,5 % (K = 8) con 8 gl por país | **Liberal: corregida** |
| Igualdad entre K países, F de Welch (nueva) | 4,6 a 6,3 % | Adoptada |
| Igualdad entre K países, χ² asintótico | 8,5 a 15,3 % | Solo sin gl de diseño |
| FWER de Holm sobre 6 pares de 4 países (t con el menor gl) | 1,7 % | Conservador, válido |
| IC de un subdominio concentrado en 2 de 5 PSU por estrato con los gl del diseño completo | cobertura 91,9 % (con los gl de las PSU con datos: 96,6 %) | **Limitación medida, sin cambiar** |

## Corrección aplicada

El contraste de igualdad de K medias nacionales usaba un Wald F con gl del denominador igual a la suma de los gl de los países. Con pocos gl por país las varianzas estimadas añaden ruido que esa aproximación ignora, y el contraste rechazaba la hipótesis nula con más frecuencia de la nominal. Ahora se usa el F de Welch (1951) para K medias independientes con varianzas estimadas: F = [X²/(K−1)] / [1 + 2(K−2)/(K²−1)·Λ], con gl del denominador (K²−1)/(3Λ) y Λ = Σ (1 − wᵢ/W)²/glᵢ, siendo wᵢ = 1/EEᵢ². Con K = 2 equivale a la t de Welch–Satterthwaite. El código R exportado reproduce la misma fórmula y la prueba JS–R (`tests/r-crosscheck.js`) coincide con él.

## Limitación medida: subdominios concentrados en pocas PSU

Un subdominio cuyas personas están en pocas PSU (por ejemplo, una región) tiene menos gl efectivos que el diseño completo. Con los gl del diseño completo, que es lo que hace R survey con `degf(des)`, la cobertura del IC 95 % baja al 92 % en la simulación. No se ha cambiado porque exigiría decidir el gl de cada contraste entre subdominios y exportarlo a R de forma equivalente. Los dominios habituales de la consola (sexo, tramo de edad, estudios) abarcan todas las PSU y no se ven afectados; el aviso de base escasa (menos de 2 PSU con datos) cubre los casos extremos. Decisión pendiente del titular: mantener el comportamiento actual o usar PSU con datos − estratos con datos para los subdominios.
