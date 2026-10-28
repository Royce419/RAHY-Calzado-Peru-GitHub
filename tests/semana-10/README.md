# Práctica de campo 10

Informe: `Informe_Practica_Campo_10.docx`.

Avance del paper: `Avance_Paper_RAHY_Peru_Semana_10.docx`. Incluye resumen, problema y objetivos, fundamentos técnicos, metodología, resultados preliminares, limitaciones, conclusiones y referencias. Conserva el alcance de las pruebas aisladas y el bloqueo del caso integrado CP09-14.

## Código Selenium

`codigo/field_practice_10_selenium.py` automatiza la interfaz real con API local simulada.
`datos/` contiene el escenario y el archivo ficticio.
`evidencias/ejecucion_2026-10-24/` contiene la ejecución comprobada, capturas y resultados.
Las ejecuciones posteriores se guardan en `evidencias/ultima_ejecucion/`.

Desde la raíz del repositorio, con Chrome y Python disponibles:

```sh
python -m pip install -r tests/semana-10/codigo/requirements.txt
npm run start -- --hostname 127.0.0.1 --port 3108
```

En otra terminal:

```sh
python tests/semana-10/codigo/field_practice_10_selenium.py
```

El servidor requiere una compilación válida de RAHY. Para indicar Chrome manualmente se puede añadir `--chrome-binary` y su ruta. Los scripts se ejecutan dentro de este repositorio, no como una aplicación independiente.

## Integración de API y reporte de ejecución

`codigo/prueba_api.integration.mjs` comprueba el registro en PGlite aislado, con servicios externos sustituidos. Utiliza los helpers compartidos de `tests/helpers/` y el código de RAHY.

Desde la raíz:

```sh
node --import ./tests/helpers/register-ts.mjs --test tests/semana-10/codigo/prueba_api.integration.mjs
```

`reportes/` conserva la exportación de ejecución JSON CSV HTML y las incidencias. Corresponde a la ejecución histórica indicada en el informe; el nuevo resultado Selenium del 24 de octubre se conserva por separado en `evidencias/`. No equivale a una repetición de todos los casos de API ni resuelve el bloqueo CP09-14.

## Material anterior

`anexos_originales/` conserva el soporte histórico y sus rutas originales. El informe Word mantiene sus referencias a `docs/trabajo-de-campo/`, que sigue disponible; aquí se reúne una copia del material para la entrega. Las rutas actuales para ejecutar el código son las de esta guía. Los archivos originales de `tests/functional/` y las pruebas compartidas se conservan para mantener compatibilidad.
