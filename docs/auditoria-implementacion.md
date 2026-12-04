# Auditoría metodológica — estado de implementación

## Entrega 1: correcciones y salvaguardas

- Selección de países respetada, incluso si es un país. La clusterización exige al menos cuatro países seleccionados.
- η² usa el mismo ámbito que las medias nacionales y se rechaza una comparación que excluya países silenciosamente por falta de precisión.
- Los errores estándar nulos o con cero grados de libertad no generan falsa precisión; la regresión se detiene si no hay grados de libertad de diseño.
- IC de proporciones interiores por transformación logit y método delta; en los extremos se indica que no se puede estimar incertidumbre con este método.
- Regresión: pesos y diseño por defecto cuando están disponibles, conservación de conglomerados sin casos completos en la linealización, rechazo de resultados no convergentes, métricas logísticas ponderadas dentro de muestra y ausencia de AIC cuasi-Poisson.
- Pruebas clásicas, regresión ordinal sin diseño y clusterización ESS se identifican como exploratorias y no generan exportaciones periodísticas.
- Las estimaciones nacionales e internacionales muestran cobertura y tamaño efectivo de Kish (solo variación de pesos), y la distribución ponderada descriptiva de respuestas cuando hay como máximo 30 categorías.
- Se evita presentar una ausencia de significación como equivalencia. Las posiciones nacionales son puntuales.
- Exportación de ficha JSON con configuración, fuente, resultados, código R e historial de configuraciones de la sesión. El historial no corrige automáticamente decisiones adaptativas.

## Límites aún abiertos y requisitos para completar la hoja de ruta

Las siguientes tareas no se consideran completadas por esta entrega. Requieren una implementación y validación específica:

1. Sustituir los contrastes clásicos por Rao-Scott, correlación de encuesta, modelos de encuesta para múltiples grupos e interacciones; mantener el modo docente.
2. Incorporar estimandos alternativos para conjuntos de países, brechas estandarizadas, rangos simultáneos de posiciones y pruebas de equivalencia; validar incertidumbre de proporciones raras y estratos solitarios.
3. Obtener los ítems originales de los 21 valores de Schwartz para calcular puntuaciones centradas; no es posible reconstruirlos a partir de los índices brutos y los nueve ítems disponibles. Preservar códigos originales de no respuesta, armonizar metadatos y comprobar invariancia.
4. Incorporar diagnósticos y estimación ordinal con diseño, predicciones marginales, validación predictiva externa, estabilidad y sensibilidad de agrupaciones.
5. Añadir rondas armonizadas, fechas de campo, comparabilidad por país y modo de recogida. No inferir tendencias a partir de la sola ronda 11.
6. Desarrollar un verificador formal de afirmaciones con hipótesis, criterios de relevancia y confirmación independiente; mejorar la transparencia de comparaciones múltiples.
7. Ejecutar validaciones en R survey y contrastar el código generado. Los resultados de JS no quedan certificados por los tests actuales.
8. Aclarar con ESS ERIC la redistribución y el uso de resultados en medios comerciales. La licencia de los datos es CC BY-NC-SA 4.0; la aplicación no concede permisos ajenos a dicha licencia.

## Fuentes

- [Guía de ponderación ESS](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_weighting_data_1_1.pdf)
- [Escala de Schwartz](https://zis.gesis.org/s/skala/openScale/253?lang=en)
- [Condiciones ESS](https://www.europeansocialsurvey.org/contact/disclaimer)
