# Manifiesto de encuestas importadas (D9)

Al importar un CSV propio, el panel existente «Tipos de variables importadas» incluye el botón «Descargar manifiesto (JSON)». No se añade ningún otro elemento de interfaz.

`assets/js/manifiesto.js` (`window.Manifiesto.construir`) genera un documento `mediaESS-manifiesto-1` con:

- **archivo**: nombre, tamaño, huella SHA-256 del contenido, filas, columnas, separador y si el decimal es coma.
- **valoresPerdidos**: las cadenas que se leen como perdido.
- **diseno**: presencia de `cntry`, `anweight`, `psu` y `stratum` (`columnas`, `columnasPresentes`), si el diseño es válido (`valido`, `completo`) y, si no lo es, el motivo (`problema`). La presencia de las cuatro columnas no acredita el diseño: `Manifiesto.validarDiseno` exige peso numérico, positivo y finito en todas las filas, país, estrato y PSU en todas las filas, al menos dos PSU por estrato (dentro de cada país) y al menos un grado de libertad. `completo` y `valido` solo son verdaderos si las columnas existen **y** superan esa validación. El manifiesto la aplica por sí mismo, aunque la consola no le pase el motivo, y la consola usa la misma función para decidir si ofrece inferencia con diseño (política única, equivalente a `Survey2.design`).
- **variables**: por columna, medida (`quantitative`, `ordinal`, `nominal`, `unknown`, `id`, `design`), tipo, rol, si queda excluida del análisis, el tipo declarado por la persona usuaria, válidos, perdidos, valores distintos y mínimo y máximo si es numérica.
- **avisos**: columnas numéricas sin declarar (excluidas) y ausencia o invalidez del diseño.

El manifiesto refleja el estado en el momento de la descarga, incluidas las declaraciones de tipo ya hechas. No altera ningún cálculo. Sirve para que otra persona pueda comprobar que parte del mismo archivo con la misma interpretación (la huella identifica el archivo, no su contenido semántico).

Pruebas: `tests/manifiesto.test.js` (función pura: pesos negativos, nulos, cero, NaN e infinitos, peso no numérico, identificadores vacíos y estratos con una PSU, con y sin motivo suministrado por la consola) y dos bloques en `tests/survey2-browser.js`: uno importa un CSV, declara un tipo, descarga el manifiesto y comprueba huella, diseño y columnas; otro importa archivos con un peso negativo y con un peso cero y comprueba que la consola no ofrece diseño y que el manifiesto declara `completo: false`.
