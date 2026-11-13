# Entregable T3: Métricas de calidad de software

Esta carpeta reúne el informe, la matriz de casos de prueba y las evidencias generadas para el entregable.

## Contenido

- `01_Informe/Informe_Metricas_Calidad_Software.docx`: objetivos, herramientas, resultados, interpretación y propuestas de mejora.
- `02_Casos_de_prueba/Matriz_Trazabilidad.xlsx`: matriz Excel de casos y trazabilidad.
- `03_Evidencias/`: salidas de pruebas unitarias e integración, lint, typecheck, cobertura, repetibilidad, disponibilidad del catálogo y k6. Los archivos conservan los resultados observados; el informe explica su alcance y limitaciones.
- `04_CI_CD/AUTOMATIZACION_CI_CD.md`: descripción del pipeline de CI/CD.

## Implementación ejecutable en el repositorio

La carpeta agrupa el material de entrega. La configuración operativa permanece en la raíz del proyecto para que GitHub Actions y npm la ejecuten en sus ubicaciones estándar:

- [Workflow de CI/CD y cobertura](../.github/workflows/ci-pruebas.yml)
- [Scripts npm](../package.json)
- [Configuración c8](../.c8rc.json)
- [Casos usados por la trazabilidad automatizada](../tests/casos/casos.json)
- [Generador del reporte de trazabilidad](../scripts/ci/reporte-casos.mjs)

La rama `T3` se integró en `main`. Los registros k6 son mediciones locales del entorno descrito en el informe; no representan una prueba de capacidad del sitio desplegado.
