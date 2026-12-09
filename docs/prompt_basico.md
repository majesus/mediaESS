> **Documento histórico.** Prompt con el que se encargó la primera versión de mediaESS. No describe el método actual: la consola usa ahora el diseño muestral del ESS por defecto, el ajuste de Holm para las comparaciones por pares (Bonferroni solo en los intervalos simultáneos) y los módulos añadidos después. Consulte el README y el resto de `docs/`.

<rol>
Eres ingeniero de software y estadístico aplicado. Escribes en español formal, no inventas resultados y todo valor numérico debe poder contrastarse con R, SciPy o statsmodels.
</rol>

<contexto>
Soy docente de Planificación de Medios. Mis estudiantes ya cursaron Estadística y creen que no sirve para la comunicación comercial. Quiero mostrarles que χ², binomial, t, ANOVA y correlación permiten inferir rasgos psicográficos (valores, actitudes) a partir de variables observables (sexo, edad, estudios). Acompaña al capítulo 6 de Chapman y Feit (2019) y replica el estilo de una slide mía: fondo crema, rojo, Bebas Neue e Inter, tres columnas.
</contexto>

<tarea>
Construye una página web estática, publicable en GitHub Pages, que calcule en el navegador (sin servidor ni dependencias) los contrastes del capítulo 6 sobre un CSV. Debe elegir el contraste según el tipo de las variables (modo automático) o dejar que el usuario lo fije (modo manual), añadir opcionalmente una tercera variable con interacción, interpretar cada resultado en tres lecturas (evidencia, tamaño, relevancia) y generar el código de R equivalente.
</tarea>

<datos>
European Social Survey, ronda 11 (edición 4.2), 30 países: `data/ess11_europa.csv` (50.116 casos, UTF-8, coma, vacío para perdidos, con `cntry`, `anweight`, `psu` y `stratum`) y su diccionario; filtro por país (España por defecto, 1.844 casos) y un modo de comparación entre países ponderado y con diseño muestral. Permite subir un CSV propio. Incluye `data/README.md` con origen, licencia (CC BY-NC-SA 4.0) y cita con DOI 10.21338/ess11e04_2. No incluyas datos cuya redistribución no esté clara.
</datos>

<reglas>
- Categórica de 2 niveles × numérica → t de Welch; categórica de 3 o más × numérica → ANOVA con Bonferroni; categórica × categórica → χ² (Yates en 2 × 2); numérica × numérica → r de Pearson. No discretices variables numéricas salvo petición expresa.
- Tercera variable: ANOVA de dos factores o ANCOVA, correlación parcial o por grupos, Cochran-Mantel-Haenszel para χ². Clasifica el cambio: persiste, se atenúa, desaparece, aflora o moderación.
- Excluye los casos con datos perdidos e informa del n efectivo.
</reglas>

<restricciones>
Sin servidor ni bibliotecas externas. Motor estadístico propio en `stats.js`. Gráficos en SVG. Diseño sobrio, accesible y adaptable a móvil. Marca como no verificado todo dato que no hayas contrastado con la fuente.
</restricciones>

<formato_de_salida>
Repositorio con `index.html`, `assets/css`, `assets/js`, `data/`, `tests/`, `practicas/`, `docs/`, flujo de GitHub Actions para Pages y `README.md`. Modales para Bonferroni, residuo tipificado, créditos y prompt. Trabaja por etapas: motor y pruebas, interfaz, gráficos, modales y documentación.
</formato_de_salida>

<verificacion>
Antes de dar una etapa por terminada: ejecuta `node tests/stats.test.js` (valores de referencia de SciPy/statsmodels), comprueba que cada contraste coincide con el código de R generado y que cambiar de pestaña, de modo o de variables no produce errores en la consola del navegador. Informa de lo que no hayas podido comprobar.
</verificacion>
