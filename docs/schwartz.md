# Módulo Schwartz PVQ-21

Importa localmente CSV con columnas `essround,edition,cntry,anweight,stratum,psu,gndr,agea` y los 21 ítems originales (con o sin el sufijo «a»). La puntuación se realiza en JavaScript dentro del navegador, sin transmitir microdatos.

## Fuente alternativa aportada

[Kaggle: European Social Survey 2002–2023, rounds 1–11](https://www.kaggle.com/datasets/aashkval/european-social-survey-2002-2023-round-1-11), Oleksandr Shvydkyi, versión 1 (2025-05-09), CC BY-NC-SA 4.0. Fuente original ESS ERIC; cite la edición efectiva en el [portal ESS](https://ess.sikt.no/). No se incorpora esta copia de los microdatos al repositorio público.

Se inspeccionó el CSV completo: los 21 ítems están presentes. Rondas 1–8 sin PSU o estratos en la copia Kaggle; 9–11 con columnas de diseño. Ronda 11 edición 2.0: 40.156 personas en 24 países; 37.398 cuestionarios PVQ completos. No coincide con ESS11 e4.2 (50.116 personas, 30 países) que usa la consola principal. No se combinan ni completan filas entre ediciones.

Comprobación real: España en ronda 10 tiene 2.283 entrevistas pero ningún PVQ completo en esta copia; no puede estimarse el perfil de valores por esa ronda. En ronda 11 España tiene 1.757 PVQ completos de 1.844 entrevistas. La ausencia se conserva y no se imputa.

## ESS11 e04.2 (oficial)

`data/ess11_europa_pvq.csv` (50.116 filas, 30 países) contiene, con los códigos originales 1–6 y sin recodificar, `essround`, `edition` (4.2), `proddate`, `cntry`, `idno`, los pesos (`anweight`, `pspwght`, `pweight`, `dweight`), `stratum`, `psu`, `gndr`, `agea` y los 21 ítems con su nombre oficial. Se genera con `python tools/extract_ess11_pvq.py ESS11e04_2.csv data/ess11_europa_pvq.csv` y la consola lo carga con el botón «Cargar ESS11 e04.2». El `ess11_europa.csv` de la consola está recodificado (sin edición ni ronda, con índices `v_*` y solo nueve ítems `i_*`) y no sirve para este módulo.

## Preparación (rondas anteriores, Kaggle)

Descargue el ZIP original y ejecute en local:

```bash
python3 tools/extract_kaggle_pvq.py archivo.zip extractos
```

El script conserva 29 columnas (no idno), todos los registros, sus códigos y ediciones; normaliza los nombres PVQ. Genera un CSV compacto por ronda y procedencia JSON. Importe uno o varios CSV en la sección Schwartz de mediaESS. También puede importar un CSV oficial con las columnas necesarias y conservar su edición original.

## Cálculo

Invertir 7−x; los 21 ítems deben estar completos y dentro de 1–6. Puntuación bruta = media de ítems de cada valor. Centrada = puntuación bruta − MRAT. Los cuatro índices se calculan por media de los ítems de sus dimensiones (hedonismo se incluye en apertura). La regla completa de 21 es conservadora y transparente, no una imputación. Se mantienen los índices brutos docentes preexistentes.

Los perfiles nacionales se ponderan por anweight. Los IC se calculan por Taylor cuando el diseño está completo y hay variación; si no, se presentan exclusivamente descriptivos. Se conserva el diseño fuera de la subpoblación elegida. No se mezclan ediciones, ni se reconstruyen diseños. Las comparaciones longitudinales son exploratorias; no verifican invariancia internacional de medida.

Fuente metodológica: [ESS Human Values Scale](https://www.europeansocialsurvey.org/sites/default/files/2023-06/ESS_core_questionnaire_human_values.pdf).

## Interfaz y lectura (dic. 2026)

Al abrir la pestaña se carga `data/ess11_europa_pvq.csv` y se calcula el perfil de «Todos los países · conjunto ponderado» (un único dominio por ronda y edición, ponderado con anweight y diseño de cada país). Cada cambio de control recalcula sin botón. «Cada país por separado» compara un valor entre países con IC individuales. Los gráficos usan las primitivas de la consola (barras divergentes con IC; puntos e intervalos; líneas por tramo de edad) y se descargan en SVG o PNG con la ficha técnica.

Se eligen barras horizontales y no un radar: el radar codifica por área y por ángulo, depende del orden de los ejes, deforma visualmente las diferencias y no representa bien valores negativos ni intervalos. Las barras divergentes en torno a 0 muestran el signo de la puntuación centrada y su incertidumbre. El orden circular de Schwartz se conserva agrupando los diez valores por dimensión superior.

En puntuación centrada, un valor positivo está por encima de la media personal de los 21 ítems (prioridad) y uno negativo por debajo (menor prioridad relativa, no rechazo).

## Mujeres frente a hombres por tramo de edad

Es metodológicamente defendible como análisis descriptivo-exploratorio si se cumplen estas condiciones, que el módulo aplica:

- Puntuaciones centradas (MRAT), recomendadas para comparar prioridades entre grupos porque eliminan el estilo de respuesta. Son ipsativas: las brechas de los diez valores se compensan y no deben sumarse.
- Estimación por dominios (mujeres, hombres y tramos 15–29, 30–44, 45–59, 60–74, 75+) dentro del diseño completo: anweight, linealización de Taylor con estratos y PSU por país.
- Comparaciones múltiples: IC simultáneos de Bonferroni por familia (14 valores e índices; 5 tramos) y p de Holm; una brecha es concluyente si y solo si su p de Holm es inferior a 0,05 (criterio único para colores, titular y texto editorial; el IC de Bonferroni describe la incertidumbre y no decide); heterogeneidad de la brecha entre tramos mediante un único Wald sobre el valor elegido, sin ajuste por la elección entre los 14 valores.
- Verificación: `tests/schwartz-dump.js` y `tests/schwartz-reference.R` comparan en la CI perfiles (bruto y centrado), brechas, Holm, tramos y Wald con R survey (diferencia máxima observada < 1e-10 en ES, DE y el conjunto de 30 países). La edad 999 se trata como perdida y no entra en «75+».
- Límites declarados: la comparación de medias supone invariancia escalar del PVQ-21 entre sexos y edades (respaldada solo parcialmente); los tramos de edad confunden edad y cohorte; asociaciones, no causas.
