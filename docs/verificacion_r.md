# Verificación automática JavaScript–R

El trabajo `r-exportado` de la integración continua ejecuta con Rscript el código R que exporta la propia consola y lo compara con lo que muestra la interfaz.

`tests/r-crosscheck.js` (modo Países, tres países, dos medias y una brecha): estimación, error típico, grados de libertad, IC, F de Wald y su p, p frente a la referencia y p de Holm.

`tests/r-crosscheck2.js`:
- ANOVA con diseño de la consola principal: medias, p de Wald, diferencia, p y p de Holm de cada par. El código R exportado incluye ahora los pares con los gl de diseño y `p.adjust(…, "holm")` (antes solo exportaba el contraste global y las medias; los pares del ANOVA con diseño no eran reproducibles desde el R exportado).
- Módulo avanzado «grupos» (ES, PT y FR, estratos país × estrato): medias, EE, F de Wald y p, y los pares con p de Holm. La ficha JSON exportada aporta el resultado y el R de referencia.
- Regresión con diseño, lineal y logística: coeficientes, EE, p e IC. La logística es iterativa y se compara con tolerancia 1e-5; la lineal, con 1e-8.

Tolerancias: 1e-8 en estimaciones y errores típicos, 1e-6 en p de Wald; los pares del módulo avanzado se comparan a 1e-4 porque el R exportado redondea su tabla a 4 decimales.

Fuera de la verificación: tendencia entre rondas (aún no cubierta), correlación, χ², dos factores y el resto de módulos avanzados.
