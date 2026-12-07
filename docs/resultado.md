# Contrato único de estado inferencial (D3, primera fase)

`assets/js/resultado.js` (`window.Resultado`, también `require` en Node) concentra las reglas que antes se repetían en la consola principal y en el módulo avanzado.

- `decision(p, α = 0,05)` devuelve `sig`, `ns` o `noEst`. Solo un p finito en [0, 1] con α en (0, 1) permite decidir; un p ausente, infinito, NaN, negativo o mayor que 1 es no estimable, no «no significativo».
- `contraste({estimacion, inferior, superior, p, pAjustado, ajuste, m, alpha, descriptivo})` devuelve la decisión de un contraste (`sig`, `ns`, `noEst` o `noTest` para una descripción sin contraste) con su `motivo` (`significativoTrasAjuste`, `noConcluyenteTrasAjuste`, `ajusteNoEstimable`, `sinEvidencia`, `noEstimable`, `entradaInvalida`, `descriptivo`…). Con Holm y m > 1 decide solo el p ajustado. `etiqueta(d)` da el rótulo común. El motor la calcula una vez por contraste (márgenes predictivos) y textos, tabla y JSON la leen.
- `seDesdeVarianza(v, escala)` convierte una varianza en EE con estado (`ok`, `nula`, `negativa`, `noEst`), con tolerancia relativa `TOL_VAR = 1e-9` sobre la escala de la varianza.
- `familia(pAjustados)` devuelve m planificados, estimables, significativos y no estimables de una familia de contrastes (Holm). Los no estimables cuentan en m.
- `fiabilidad(entrada)` devuelve `ok`, `warn` o `no`, con etiqueta y motivos (escala ordinal corta, universo restringido, base escasa, filas sin inferencia, n < 30, exploratorio, avisos del motor como la extrapolación o el soporte limitado de un perfil de márgenes, no estimable). Los umbrales `MIN_N` y `MIN_PSU` son los de `survey2.js`; una prueba comprueba que coinciden.

Uso actual: `consola.js` (`reliability`, contador de brechas), `portada.js` (contador de brechas) y `survey2-ui.js` (línea «Fiabilidad:» y recuento de la familia Holm en el módulo avanzado, sin elementos de interfaz nuevos).

Pendiente de fases siguientes: que los gráficos y los titulares lean `decision` en lugar de comparar `p < .05` en línea, y que la exportación JSON de la ficha incluya el estado.

## Fase 2

`Resultado.elige(p, sig, ns, noEst)` selecciona el texto según la decisión: un p no estimable nunca cae en la rama «no significativo» y recibe su propio texto. Se aplica a los titulares y a la redacción divulgativa de correlación, asociación, grupos y países (`contarlo.js`), al titular de brecha, a la uniformidad y a la heterogeneidad entre países (`consola.js`). La ficha JSON del módulo avanzado incluye `estado` (fiabilidad, decisión del contraste global y familia Holm). Una prueba falla si reaparece una comparación `p<.05 ? … : …` sin rama no estimable en los textos de `contarlo.js`.

Quedan comparaciones `p < .05` solo para colorear celdas de tablas (clase `s`), donde un NaN no colorea y es el comportamiento correcto.

## Cierre incremental B/C: sensibilidad del soporte

La referencia de diseño completo se conserva para reproducibilidad. Para medias, diferencias y familias con dominio explícito, se añade una sensibilidad con los gl de las PSU que aportan respuestas válidas menos los estratos que aportan respuestas, limitados por los gl de referencia. En una comparación se usa el mínimo de los dominios. La matriz Taylor conserva todas las PSU originales, incluidas las que tienen influencia cero. Los IC simultáneos usan el mismo Bonferroni y los p conservadores se ajustan por Holm sobre la familia completa, incluidos los no estimables.

No se cambia un estimando ni se declara validez universal. Si un contraste deja de estar respaldado, los gl de soporte son cero, o el orden simultáneo cambia, la regla editorial exige cautela y no ofrece un titular concluyente. Los valores de referencia permanecen disponibles y se distinguen de la sensibilidad. El objeto `commonResult.sensitivity` contiene ambos estados y la alternativa conservadora; `filasAvanzadas` y `filasConsola` adaptan valores agregados directamente del motor, sin reconstruir cifras de textos formateados. Los márgenes estructurados también se incorporan al contrato.

Simulación adicional (semilla 61207, 2.000 réplicas por escenario, tres dominios, seis estratos y ocho PSU por estrato): FWER nula con dominios solapados 5,0% de referencia y 2,35% conservadora; sin solapamiento 6,2% y 1,4%. Potencia de detectar al menos una diferencia bajo desplazamiento de 0,5: 61,5% frente a 49,65% con solapamiento; 17,65% frente a 5,65% sin él. El contraste global también se recalcula con el mínimo de gl. Es un criterio prudencial y tiene coste de potencia; no es una corrección exacta universal.

La verificación R independiente comprueba soporte, EE, IC, p y Holm en un fixture con concentración. Los modelos ajustados y procedimientos multivariantes con inferencia conjunta conservan su política de gl residual específica; esta prueba no autoriza trasladar automáticamente la regla de medias a modelos complejos. El manifiesto de procedencia importada continúa fuera de alcance.

## Rutas especializadas

El contrato agrega los perfiles por grupo y los diagnósticos internos de clusterización (sin identificadores ni asignaciones de personas) y los contrastes antes/después de controlar una tercera variable, con el n de la comparación, métrica, diseño y decisión explícita. El control no afirma que una asociación se mantenga solo por resultar significativa después del ajuste. Estas extensiones preservan los cálculos y las reglas de exportación existentes.

En la batería independiente R se verifica además la disyunción de PSU entre entrenamiento y prueba sobre el fixture sintético, se reajusta la regresión WLS y se recalculan RMSE, RMSE de referencia y relación. El índice Rand ajustado se verifica independientemente a partir de las 12 tablas de contingencia agregadas de las réplicas y se comprueban mediana y extremos. Estos controles comprueban implementación y reproducibilidad, no acreditan validez poblacional ni rendimiento predictivo externo.
