# Guía de práctica · Contrastes del capítulo 6 con la consola mediaESS

Objetivo: reproducir en el navegador, con el conjunto de datos **ESS ronda 11 · 30 países** filtrado a **España** (valor por defecto del selector «País»), los contrastes del módulo `Chapter6-ChapmanFeit.html` (Chapman y Feit, 2019) y comprobar cada resultado con el código de R que la consola genera. Para cada prueba, redacte las tres lecturas del capítulo: **evidencia** (¿es compatible con el azar?), **tamaño** (¿cuánto difiere?) y **relevancia** (¿qué decisión?).

La consola abre por defecto el conjunto ESS. La pestaña **Automática** elige el contraste según el tipo de las variables (categórica × numérica: *t* o ANOVA, sin agrupar la numérica); en modo **Manual** las pestañas fijan la prueba.

| Pestaña | Configuración | Resultado esperado |
|---|---|---|
| 01 Chi-cuadrado | Filas `fuma`, columnas `edad_t` | X² = 46,48; gl = 4; p < 0,001 |
| 01 Chi-cuadrado | Filas `sexo`, columnas `fuma`, con y sin Yates | X² = 23,66 sin corrección y 23,12 con Yates; p < 0,001 |
| 02 Binomial | `fuma`, nivel `Sí`, p₀ = 0,25 | 408/1.843 (22,1 %); p = 0,0043; IC 20,3 %–24,1 % |
| 02 Binomial | Cambie p₀ a 0,20 y a 0,22 | p = 0,023 y p = 0,89: ¿en qué valor deja de rechazarse H₀? |
| 03 t | `likrisk` según `sexo` (Welch) | t = −5,85; gl = 1.801; p < 0,001; d de Cohen ≈ −0,27 |
| 04 ANOVA | `i_fun` según `edad_t` | F = 48,4; η² ≈ 0,096; 9 de 10 pares significativos (Bonferroni) |
| 05 Dos factores | `i_fun`; A = `edad_t`; B = `sexo` | `edad_t`: F = 48,4; `sexo` tras `edad_t`: F = 0,03; p = 0,87 |
| 05 Dos factores | Active la interacción | `edad_t:sexo`: p = 0,45 |
| 06 Correlación | `edad` × `netustm` | r = −0,39; p < 0,001; n = 1.480 |

## Tercera variable: control e interacción

Abra el panel plegable **«Tercera variable · control e interacción»** de la columna izquierda, elija Z y deje activada la interacción. La consola compara la asociación bivariada con la asociación tras controlar Z y la clasifica (persiste, se atenúa, desaparece, aflora o moderación).

| Configuración | Qué observar |
|---|---|
| Asistente: `edad_t` × `i_fun`; Z = `sexo` | `edad_t` tras `sexo`: F = 48,37; p < 0,001; interacción p = 0,45. **Persiste** |
| Asistente: `laboral` × `i_nov`; Z = `edad` (escala) | Sin controlar F = 18,0 (p < 0,001); ajustando por edad F = 2,56 (p = 0,018). **Se atenúa** un 85 %: buena parte de la asociación se debía a la edad (confusión parcial). Con el subconjunto anterior, que descartaba las categorías 5, 7 y 9 de `mnactic`, la asociación desaparecía; compare ambos resultados como ejemplo de cómo el tratamiento de los perdidos cambia una conclusión |
| Asistente: `sexo` × `i_fun`; Z = `estudios` | Sin efecto de `sexo` en bruto (p = 0,91) pero interacción p < 0,001: **moderación**; observe las líneas que se cruzan |
| Manual, 06 Correlación: `edad` × `netustm`; Z = `stflife` (escala) | r = −0,386; r parcial = −0,386: **persiste**. Active y desactive la interacción y compare los dos gráficos |
| Manual, 01 χ²: `sexo` × `fuma`; Z = `edad_t` | CMH: χ² = 25,7 (p < 0,001); OR común = 0,55 (IC 0,44–0,70); Breslow-Day p = 0,35: el odds ratio es homogéneo |
| Manual, 01 χ²: `sexo` × `fuma`; Z = `estudios` | CMH: χ² = 18,4 (p < 0,001); Breslow-Day p < 0,001: el odds ratio **varía** con el nivel de estudios |

Pulse **«¿qué es?»** junto a los residuos tipificados de la pestaña χ² para abrir su explicación.

## Ejercicios

1. En la pestaña 01, ¿difiere la proporción de fumadores entre niveles de estudios? Compare el resultado con el obtenido por edad y comente el tamaño del efecto (V de Cramér).
2. En la pestaña 02, ¿para qué valores de p₀ no se rechaza que la proporción de fumadores sea la poblacional? Relacione la amplitud del IC con el tamaño muestral.
3. En la pestaña 03, repita el contraste con `sexo` y `v_ape` (apertura al cambio): ¿qué concluye? Justifique con evidencia, tamaño y relevancia.
4. En la pestaña 04, ¿qué variable observable (sexo, edad, estudios, ingresos) discrimina mejor la «apertura al cambio» (`v_ape`)? Justifique con η² y con las comparaciones por pares de Bonferroni.
5. En la pestaña 05, ¿sigue importando `sexo` para `i_fun` una vez controlada la edad? Relacione la respuesta con el espejismo del módulo 06.
6. Cargue su propio CSV con «Subir mi CSV» (por ejemplo, el conjunto `seg.df` que acompaña al libro de Chapman y Feit, que puede obtener del sitio del libro) y aplique el contraste que corresponda al tipo de sus variables.


7. Con el panel de tercera variable, busque un par (X, Y) cuya asociación **desaparezca** al controlar `edad`. ¿Qué mecanismo lo explica? Redacte la lectura de relevancia para un planificador.
8. Para `sexo` × `i_fun`, compare el resultado sin controlar con el que obtiene al añadir `estudios` con interacción. ¿Por qué el efecto principal no basta para describir la relación?
9. En la pestaña χ², localice la celda con mayor residuo tipificado y calcúlelo a mano con la fórmula del modal. ¿Supera el umbral de Bonferroni?

Compruebe siempre el resultado en R con el código que ofrece la consola (botón **Copiar**). El código empieza por `read.csv("data/ess11_europa.csv", na.strings = c("", "NA"))` y, si hay un país elegido, `subset(datos, cntry == "ES")`; el archivo `data/ess11_es.csv` contiene exactamente esas 1.844 filas con las columnas del antiguo subconjunto.

## Comparación entre países con diseño muestral

El botón **«Países · con diseño muestral»** compara los 30 países a la vez con la ponderación `anweight` y los errores típicos de diseño (estratos `stratum` y conglomerados `psu`, linealización de Taylor), como `survey::svydesign()`. Las pestañas 01–06 no se usan en este modo y el selector «País» solo fija el país de referencia.

| Configuración | Resultado esperado |
|---|---|
| Y = `likrisk` (media por país) | Europa 2,66; España 2,10 (IC 2,00–2,19), puesto 28 de 30; Wald χ² = 1.589,4 (gl 29), p < 0,001; η² entre países = 0,050 (pequeño) |
| Y = `fuma`, categoría `Sí` | Europa 22,66 %; España 22,16 % (IC 20,18–24,13 %); η² = 0,022 |
| Y = `imwbcnt` | Europa 5,26; España 5,88, puesto 7 de 30; η² = 0,075 (moderado) |
| Y = `likrisk`; brecha `sexo`: Mujer − Hombre | Europa −0,60; España −0,51 (IC −0,67 a −0,34); brecha distinta de cero en los 30 países; Wald de homogeneidad χ² = 107,4 (gl 29), p < 0,001 |
| Y = `i_fun`; brecha `edad_t`: 15-29 − 60-74 | Europa 0,82; España 0,92 (IC 0,74–1,09) |

10. Con `likrisk`, ¿cuántos países difieren de España tras la corrección de Bonferroni? ¿Por qué un η² «pequeño» es compatible con un Wald enorme?
11. Compare el error típico de España en este modo con el de la *t* de la pestaña 03 para la misma variable. ¿Qué indica el efecto de diseño (deff) y por qué los contrastes 01–06 son optimistas?
12. Con la brecha por sexo en `likrisk`, ¿se puede trasladar a Bulgaria la segmentación que funciona en España? Argumente con el intervalo de cada país y con el contraste de homogeneidad.
