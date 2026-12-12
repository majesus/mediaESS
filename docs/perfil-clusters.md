# Perfil de los grupos de una clusterización

En la pestaña 08 (unidad «Personas»), bajo el epígrafe «Perfil sociodemográfico (variables observables, no usadas para formar los grupos)», el botón **Ver perfil, gráficos y contrastes de los grupos** abre un modal con:

1. **¿Son útiles estos grupos?** Separación interna (silueta media) y validez externa (cuántas variables externas difieren tras Holm y con qué magnitud).
2. **Perfil de cada grupo** en texto estructurado: lo que lo define en las variables de agrupación (media tipificada, |z| ≥ 0,3 DE) y quiénes son (categoría más sobrerrepresentada, en puntos porcentuales sobre el total, solo en variables que difieren tras Holm).
3. **Gráficos**: barras divergentes del centroide tipificado por grupo; barras apiladas al 100 % por grupo y total para cada variable externa categórica; medias con IC 95 % para la edad.
4. **Contrastes** grupo × variable externa con p de Holm y tamaño del efecto, y descarga de una ficha JSON con agregados.

## Método

- **Circularidad.** Las variables de agrupación solo se describen: el algoritmo maximiza la separación en ellas y cualquier contraste daría p ≈ 0 por construcción.
- **Con diseño ESS** (anweight, estratos anidados en país, PSU; linealización de Taylor; los grupos son dominios del diseño completo): χ² de independencia con la F de Rao–Scott de segundo orden (`svychisq(statistic = "F")`) y V de Cramér ponderada; para la edad, F de Wald de `svyglm(edad ~ grupo)` con `df = degf(des)` y η² ponderada. Porcentajes y medias de los gráficos ponderados.
- **Sin diseño** (archivo importado): χ² de Pearson y ANOVA de Welch (`oneway.test(var.equal = FALSE)`).
- **Comparaciones por pares** (con tres grupos o más), para saber *entre qué grupos* difiere cada variable. Procedimiento jerárquico: primero Holm sobre la familia de variables externas; solo las variables cuyo contraste global difiere tras Holm admiten la lectura de sus pares, y dentro de cada una se aplica Holm sobre sus k(k − 1)/2 pares (un par no estimable cuenta en m).
  - *Numéricas (edad)*: matriz con Δ = fila − columna, t con EE y gl de diseño (t de Welch sin diseño).
  - *Categóricas*: cada par contrasta la homogeneidad de la distribución en una tabla 2 × C: F de Rao–Scott de 2.º orden con los gl del diseño, con el resto de grupos como dominio excluido (equivale a `svychisq` sobre el diseño completo con los demás grupos como NA), y χ² de Pearson sin diseño. La celda muestra la V de Cramér del par (no tiene signo) y el p de Holm; bajo la matriz, para cada par significativo, la categoría con mayor diferencia de porcentaje.
  - Se calculan al pulsar «Ver comparaciones por pares» (cada par recorre el diseño completo); la ficha JSON incluye los de todas las variables que superan el filtro.
  - Casos no posibles: celdas con menos de 5 casos en un par, gl insuficientes o grupos sin datos dejan el par «no estimable» (sin p, y contado en m); con dos grupos el único par es el contraste global y no se muestra matriz.
- **Holm** sobre la familia planificada (todas las variables externas contrastadas; los contrastes no estimables cuentan en m): `p.adjust(p, "holm", n = m)`. La edad en tramos solo se dibuja: la edad se contrasta una vez, como numérica.
- **Categorías escasas.** Regla fija previa al contraste: las categorías con menos de 5 casos en algún grupo se agrupan en «Otras categorías (agrupadas)» solo para el contraste (con una sola escasa se le une «Otra» o la menos frecuente). Se informa en el gráfico, en la tabla, en la ficha y en el código R.
- **Ruido** de HDBSCAN fuera; con submuestra (Ward, HDBSCAN) el perfil se refiere a las personas agrupadas. La imputación afecta solo a las variables de agrupación.
- Los contrastes tratan la pertenencia como fija e ignoran la incertidumbre de la agrupación: validación exploratoria.

## Verificación

`tests/perfil-clusters.test.js` (unitaria; con `--dump`, fixture para R), `tests/perfil-clusters-reference.R` (R survey: F de Rao–Scott, F de Wald, V y η² ponderadas, medias e IC, χ², Welch, pares de grupos de numéricas y categóricas y Holm, tolerancia 1e-7, con grupos de un k-means real en ES y ES+PT+IT) y `tests/perfil-clusters-browser.js` (modal, ficha JSON, receta R y móvil a 360 px).
