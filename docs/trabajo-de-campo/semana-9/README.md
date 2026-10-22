# Práctica de campo de la semana 9

Se utiliza la alternativa de **plantilla estructurada local** expresamente permitida por el docente. No se creó una cuenta ni se cargaron registros a TestLink o Testomat.io.

## Entregables

- `../RAHY_Peru_Practica_de_Campo_Semana_9.docx`: informe y fichas completas.
- `registro_casos.json`: registro editable con 14 casos y campos consistentes.
- `evidencias/01_registro_api.txt`: ejecución nueva de la integración de registro sobre PGlite aislado.
- `evidencias/02_control_registro.json`: conteos, campos verificados y procedencia de las evidencias.
- `evidencias/03_integridad_sha256.txt`: huellas de los archivos de esta entrega y sus fuentes.

Cada ficha registra ID, título, prioridad, historia de usuario, nivel, precondiciones, datos, pasos, resultado esperado, criterio de aceptación, estado, resultado obtenido, evidencia y referencia de automatización. El resultado esperado y el criterio se mantienen separados del resultado efectivamente observado.

## Prioridades

- P1 Alta: registro, importes, integridad, acceso o recorrido integrado completo.
- P2 Media: selección, datos de entrega o presentación de resultados.

## Estado del registro

- 9 casos aprobados mediante la nueva ejecución de API de la semana 9.
- 3 casos aprobados con evidencia previa de Selenium de la semana 8.
- 2 casos pendientes: talla agotada en la interfaz y recorrido integrado con autenticación y persistencia reales del entorno de prueba.

Los nueve casos de registro no equivalen al contador del ejecutor: el archivo de integración ejecuta diez subcasos y una prueba contenedora, por lo que informa **11 aprobadas**. El registro selecciona los escenarios pertinentes y el caso de archivos inválidos contiene dos variantes.

## Evidencias y alcance

La integración utiliza `tests/field-practice-06.integration.mjs`, `datos/pedido-prueba.json` de semana 6 y una base PostgreSQL en memoria mediante PGlite. Sesión, catálogo, almacenamiento y notificaciones están sustituidos por datos o servicios de prueba. Para repetirla desde la raíz del proyecto:

```sh
node --import ./tests/helpers/register-ts.mjs --test tests/field-practice-06.integration.mjs
```

La evidencia anterior de interfaz está en `../semana-8/evidencias/resultado.json` y sus capturas. Selenium ejercitó la interfaz real con API local simulada; esos resultados no se presentan como autenticación o persistencia reales ni como una nueva ejecución de Selenium de la semana 9.

Los casos pendientes no se marcan aprobados porque el código contenga validaciones similares. En particular, rechazo de stock insuficiente por la API y deshabilitación de una talla agotada en pantalla son verificaciones distintas.

## Mantenimiento de la plantilla

1. Conservar el ID al modificar un caso; registrar la nueva versión del documento.
2. Ajustar datos, pasos o criterios cuando cambie un requisito.
3. Al ejecutar, registrar resultado obtenido, ambiente y evidencia; no cambiar el resultado esperado para ocultar un fallo.
4. Marcar aprobado solo cuando se cumpla su criterio; usar fallido cuando no se cumpla y pendiente si no hay ejecución suficiente.
5. Mantener los registros y las capturas sin datos personales reales.

La plantilla y el informe se guardaron en el repositorio local; no se realizó un push, despliegue ni registro en una plataforma externa.
