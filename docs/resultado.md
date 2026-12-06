# Contrato único de estado inferencial (D3, primera fase)

`assets/js/resultado.js` (`window.Resultado`, también `require` en Node) concentra las reglas que antes se repetían en la consola principal y en el módulo avanzado.

- `decision(p, α = 0,05)` devuelve `sig`, `ns` o `noEst`. Un p no finito es no estimable, no «no significativo».
- `familia(pAjustados)` devuelve m planificados, estimables, significativos y no estimables de una familia de contrastes (Holm). Los no estimables cuentan en m.
- `fiabilidad(entrada)` devuelve `ok`, `warn` o `no`, con etiqueta y motivos (escala ordinal corta, universo restringido, base escasa, filas sin inferencia, n < 30, exploratorio, no estimable). Los umbrales `MIN_N` y `MIN_PSU` son los de `survey2.js`; una prueba comprueba que coinciden.

Uso actual: `consola.js` (`reliability`, contador de brechas), `portada.js` (contador de brechas) y `survey2-ui.js` (línea «Fiabilidad:» y recuento de la familia Holm en el módulo avanzado, sin elementos de interfaz nuevos).

Pendiente de fases siguientes: que los gráficos y los titulares lean `decision` en lugar de comparar `p < .05` en línea, y que la exportación JSON de la ficha incluya el estado.

## Fase 2

`Resultado.elige(p, sig, ns, noEst)` selecciona el texto según la decisión: un p no estimable nunca cae en la rama «no significativo» y recibe su propio texto. Se aplica a los titulares y a la redacción divulgativa de correlación, asociación, grupos y países (`contarlo.js`), al titular de brecha, a la uniformidad y a la heterogeneidad entre países (`consola.js`). La ficha JSON del módulo avanzado incluye `estado` (fiabilidad, decisión del contraste global y familia Holm). Una prueba falla si reaparece una comparación `p<.05 ? … : …` sin rama no estimable en los textos de `contarlo.js`.

Quedan comparaciones `p < .05` solo para colorear celdas de tablas (clase `s`), donde un NaN no colorea y es el comportamiento correcto.
