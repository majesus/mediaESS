# Redacción periodística homogénea

El texto divulgativo de todos los módulos sigue el mismo orden: primero la diferencia observada, después la evidencia estadística y por último la relevancia (magnitud, con la advertencia de que la significación no equivale a importancia práctica). Un contraste no estimable recibe su propio texto (`Resultado.elige`), nunca el de «no significativo».

Estado por módulo:

| Módulo | Diferencia observada primero | Relevancia |
|---|---|---|
| ANOVA, t, correlación (consola) | medias, diferencia o r | tamaño del efecto |
| χ² | mayor desviación observada de la tabla (porcentaje de fila frente al de columna) | V de Cramér |
| Binomial | proporción observada con su IC | distancia a la referencia en puntos porcentuales |
| Grupos con diseño | medias estimadas y diferencia entre la más baja y la más alta | no equivale a importancia práctica |
| Correlación y brecha con diseño | estimación con IC | no equivale a importancia práctica |
| Tendencia | mayor cambio estimado entre rondas | recuento Holm |
| Dos factores, regresión, países | sin cambio: no hay una cifra observada única que anteponer | magnitud o ajuste |

Las cifras de la frase inicial del χ² se calculan de la propia tabla (`editorialClassic.top`); no se estiman ni se inventan.
