# Importar rondas originales ESS y puntuar valores

El repositorio publicado contiene una selección reducida de ESS11, no los 21 ítems originales de Schwartz ni ESS10 completo. No se imputan los ítems ausentes ni se inventan series históricas.

1. Obtenga los archivos integrados originales de las rondas en el [portal ESS](https://ess.sikt.no/), según su autorización.
2. Conserve los codebooks y las notas de campo. Los códigos de respuesta y no respuesta son específicos de cada variable.
3. Prepare un manifiesto JSON con rutas locales y recodificaciones exhaustivas. Ejemplo ilustrativo (verificar códigos, ediciones y universo antes de ejecutar):

```json
{
  "comparability_note": "Justificación documentada: pregunta, escala, población, fechas y modo.",
  "center_pvq": false,
  "rounds": [
    {"round": 10, "file": "ESS10.csv", "edition": "edición real", "citation": "DOI real", "fieldwork_note": "fechas verificadas", "mode_note": "modos verificados"},
    {"round": 11, "file": "ESS11.csv", "edition": "edición real", "citation": "DOI real", "fieldwork_note": "fechas verificadas", "mode_note": "modos verificados"}
  ],
  "variables": {
    "ejemplo": {
      "comparability_note": "Mismo significado y categorías tras comprobar los codebooks.",
      "by_round": {
        "10": {"source": "variable_real", "codebook": "referencia real", "recode": {"1": 1, "2": 2, "7": null, "8": null, "9": null}},
        "11": {"source": "variable_real", "codebook": "referencia real", "recode": {"1": 1, "2": 2, "7": null, "8": null, "9": null}}
      }
    }
  }
}
```

```bash
python3 tools/harmonize_rounds.py manifest.json ensayos-armonizados.csv
```

La herramienta comprueba diseño, duplicados por ronda/país/id, códigos desconocidos y disponibilidad de ítems. Conserva los valores originales bajo sufijo `_raw` y genera un archivo de procedencia. No valida por sí sola la equivalencia documental o de medida. No sobrescribe archivos existentes.

Con `center_pvq=true`, exige los 21 ítems PVQ. Invierte 7−x, calcula MRAT y resta la media individual de los 21 ítems a cada uno de los diez valores básicos. Se exige respuesta válida a todos los ítems (regla conservadora de análisis; no imputación). Esta puntuación distingue prioridad relativa de respuesta absoluta. Su comparabilidad internacional y fiabilidad deben verificarse aparte.

Las rondas son cortes transversales independientes. No se deben enlazar participantes por idno entre rondas. No se deben publicar los microdatos derivados sin comprobar las condiciones de la ESS.

Importe el CSV armonizado mediante «Importar CSV» en mediaESS y abra «Inferencia avanzada». Si hay más de una ronda, se activa exclusivamente el análisis de evolución, con anidación de PSU y estratos por país-ronda, países comunes con respuestas válidas, y contrastes contra la primera ronda (IC de Bonferroni y p Holm). Verifique la comparabilidad antes de marcar la casilla.
