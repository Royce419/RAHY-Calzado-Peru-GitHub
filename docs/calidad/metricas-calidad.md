# Registro y cálculo de métricas de calidad

El workflow de CI genera `reportes/metricas-calidad/metricas-calidad.md` y `metricas-calidad.json` por commit. El reporte calcula cobertura global, complejidad ciclomática, duplicación exacta de cuerpos de función, proporción de casos automatizados y pruebas inestables a partir de reportes JUnit repetidos.

## Registro de defectos

Cada defecto de producto debe incluir estos campos en `defectos_producto` del registro de defectos:

```json
{
  "id": "DEF-001",
  "severidad": "Alta",
  "faseDeteccion": "Pruebas de sistema",
  "escapoProduccion": false,
  "estado": "Cerrado",
  "caso": "CP-RP-001",
  "descripcion": "Descripción verificable del defecto"
}
```

La severidad acepta `Crítica`, `Alta`, `Media` o `Baja`. `escapoProduccion` es `true` cuando el defecto se detectó después de publicar esa versión y `false` si se encontró antes. No asignar severidad a incidencias de ambiente que no sean defectos de producto.

Fórmulas:

- **Distribución por severidad:** cantidad de defectos registrados en cada nivel. Se informa como N/D si no hay defectos o si faltan niveles.
- **Defect leakage:** defectos encontrados después de producción / total de defectos registrados × 100. Se informa como N/D si no hay defectos o falta el dato de escape en algún registro.
- **Inestabilidad de pruebas:** casos con al menos un resultado aprobado y uno fallido entre corridas / casos repetidos identificables × 100.
- **Automatización:** casos vinculados a archivos de prueba / total de casos del registro × 100. Los casos históricos y pendientes se reportan aparte para evitar ocultarlos.

El registro disponible al corte no contiene defectos de producto clasificados ni defectos detectados en producción. Por eso severidad y leakage deben quedar como N/D hasta que existan datos; no se deben reportar como 0%.
