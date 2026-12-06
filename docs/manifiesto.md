# Manifiesto de encuestas importadas (D9)

Al importar un CSV propio, el panel existente «Tipos de variables importadas» incluye el botón «Descargar manifiesto (JSON)». No se añade ningún otro elemento de interfaz.

`assets/js/manifiesto.js` (`window.Manifiesto.construir`) genera un documento `mediaESS-manifiesto-1` con:

- **archivo**: nombre, tamaño, huella SHA-256 del contenido, filas, columnas, separador y si el decimal es coma.
- **valoresPerdidos**: las cadenas que se leen como perdido.
- **diseno**: presencia de `cntry`, `anweight`, `psu` y `stratum`, si el diseño es completo y, si no lo es, el motivo.
- **variables**: por columna, medida (`quantitative`, `ordinal`, `nominal`, `unknown`, `id`, `design`), tipo, rol, si queda excluida del análisis, el tipo declarado por la persona usuaria, válidos, perdidos, valores distintos y mínimo y máximo si es numérica.
- **avisos**: columnas numéricas sin declarar (excluidas) y ausencia o invalidez del diseño.

El manifiesto refleja el estado en el momento de la descarga, incluidas las declaraciones de tipo ya hechas. No altera ningún cálculo. Sirve para que otra persona pueda comprobar que parte del mismo archivo con la misma interpretación (la huella identifica el archivo, no su contenido semántico).

Pruebas: `tests/manifiesto.test.js` (función pura) y un bloque en `tests/survey2-browser.js` que importa un CSV, declara un tipo, descarga el manifiesto y comprueba huella, diseño y columnas.
