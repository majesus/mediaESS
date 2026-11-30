# Guía de práctica · Capítulo 6 con la consola mediaESS

Objetivo: reproducir en el navegador los contrastes del módulo `Chapter6-ChapmanFeit.html` sobre `seg.df` y comprobar cada resultado con el código de R que la consola genera. Para cada prueba, redacte las tres lecturas del capítulo: **evidencia** (¿es compatible con el azar?), **tamaño** (¿cuánto difiere?) y **relevancia** (¿qué decisión?).

Seleccione el conjunto de datos `seg.df` y utilice las pestañas de la consola. La pestaña **00 Asistente** elige el contraste según el tipo de las variables (categórica × numérica: *t* o ANOVA, sin agrupar la numérica); las demás pestañas fijan la prueba.

| Pestaña | Configuración | Resultado esperado |
|---|---|---|
| 01 Chi-cuadrado | Filas `Segment`, columnas `subscribe` | X² = 9,32; gl = 3; p = 0,025 |
| 01 Chi-cuadrado | Filas `Segment`, columnas `ownHome` (ejercicio 1) | X² = 45,5; gl = 3; p < 0,001 |
| 01 Chi-cuadrado | Filas `ownHome`, columnas `subscribe`, con y sin Yates | Compare ambos valores de X² |
| 02 Binomial | `subscribe`, nivel `subYes`, p₀ = 0,10 | 40/300; p = 0,066; IC 9,7 %–17,7 % |
| 02 Binomial | Cambie p₀ a 0,12 y a 0,15 | ¿Cuándo deja de rechazarse H₀? |
| 03 t | `income` según `ownHome` | t = −3,27; gl = 285; p = 0,0012 |
| 04 ANOVA | `income` según `Segment` | F = 81,8; 5 de 6 pares significativos |
| 05 Dos factores | `income`; A = `Segment`; B = `ownHome` | `ownHome` tras `Segment`: F = 0,31; p = 0,58 |
| 05 Dos factores | Active la interacción | `Segment:ownHome`: p = 0,76 |
| 06 Correlación | `age` × `income` | r = 0,51; p < 0,001 |

## Ejercicios

1. Con `kids` (numérica con pocos valores) como factor, ¿difiere el ingreso entre clientes con hijos y sin hijos? Después, controle `Segment`: ¿se mantiene el efecto?
2. ¿Difiere la proporción de propietarios entre segmentos? Relacione el resultado con el espejismo del módulo 06.
3. Repita el análisis de la pestaña 03 en el conjunto ESS (`likrisk` según `sexo`) y comente el tamaño del efecto (d de Cohen).
4. En ESS, ¿qué variable observable (sexo, edad, estudios, ingresos) discrimina mejor la «apertura al cambio» (`v_ape`)? Justifique con η² y con las comparaciones por pares.
5. Cargue su propio CSV con «Subir mi CSV» y aplique el contraste que corresponda al tipo de sus variables.

Compruebe siempre el resultado en R con el código que ofrece la consola (botón **Copiar**).
