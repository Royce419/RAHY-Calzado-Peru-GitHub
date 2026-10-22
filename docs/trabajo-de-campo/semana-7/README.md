# Práctica de campo de la semana 7

Pruebas unitarias de tres funciones puras de RAHY Perú: `isValidShoeSize`, `registrationItemsKey` y `availableForRegistration`. Las pruebas no necesitan base de datos, navegador ni credenciales.

## Archivos

- Informe: `../RAHY_Peru_Practica_de_Campo_Semana_7.docx`.
- Implementación de pruebas: `../../../tests/field-practice-07.test.mjs`.
- Corrección local: `../../../lib/shoe-size.ts`, rechazo explícito de tipos distintos de número y texto antes de convertir el valor.
- Evidencias: `00_entorno.json`, `01_unitarias_y_cobertura.txt`, `02_pruebas_generales.txt`, `03_lint_unitarias.txt`, `04_typescript.txt`, `05_antes_de_corregir.txt`, `06_regresion_integracion.txt` y `07_integridad_sha256.txt`.

## Reproducir

Desde la raíz del repositorio con las dependencias instaladas y Node.js compatible con `package.json`:

```sh
node --experimental-test-coverage --test-coverage-include='lib/shoe-size.ts' --test-coverage-include='lib/order-registration.ts' --import ./tests/helpers/register-ts.mjs --test tests/field-practice-07.test.mjs
npm test
npx eslint tests/field-practice-07.test.mjs lib/shoe-size.ts
npm run typecheck
node --import ./tests/helpers/register-ts.mjs --test tests/field-practice-06.integration.mjs
```

La última orden usa la integración aislada preparada en la semana 6. Las primeras 38 pruebas son unitarias, con entradas y salidas directas; no emplean mocks de una base de datos ni efectúan llamadas de red.

## Hallazgo y corrección

Antes de la corrección, 35 casos pasaron y tres fallaron: `[40]` y un objeto con `valueOf` que devolvía 40 eran aceptados como talla; un símbolo lanzaba una excepción. Esos casos contradecían el dominio de la utilidad: una talla debe ser un número o texto numérico de 30 a 50, con pasos de 0,5. Se incorporó una comprobación de tipo previa a `Number`. El registro anterior a la corrección se conserva como evidencia histórica y no es un fallo de la versión final.

Después de corregir, los 38 casos específicos pasan. La cobertura medida por Node.js es del 100 % de líneas, ramas y funciones únicamente en los dos archivos seleccionados. No se extrapola ese porcentaje al sistema completo, a la seguridad del endpoint ni a todos los tipos y combinaciones posibles de JavaScript. El endpoint puede realizar conversiones previas: probar esta utilidad no acredita por sí solo el rechazo de esos tipos en todos sus consumidores.

La firma de productos sirve para comparar borradores y no reemplaza la validación comercial del catálogo o de tallas. La disponibilidad recibe stock y cantidades previamente validados: se comprueban variantes, acumulación, agotamiento y ausencia de mutaciones, sin atribuirle validaciones de entrada que no son su responsabilidad.

## Uso de IA y revisión del estudiante

Este material fue preparado con asistencia de IA. La IA sugirió casos borde y apoyó la organización de la cobertura esperada. Los resultados esperados se contrastaron con el rango de tallas y las reglas de identidad y disponibilidad, y se verificaron mediante ejecución automatizada. La ejecución y el análisis del código no sustituyen el criterio técnico del estudiante.

Antes de entregar, el estudiante debe revisar cada aserción, justificar el rechazo de tipos inesperados y las equivalencias de pedidos, reproducir los comandos y validar que las expectativas coinciden con los requisitos acordados. Esa validación personal permanece pendiente y no se presenta como ya realizada.

Los cambios están en el repositorio local; no se hizo un despliegue ni un push durante esta práctica.
