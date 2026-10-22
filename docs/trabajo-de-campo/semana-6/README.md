# Práctica de campo de la semana 6

Caso de uso CU-01: registrar un pedido de calzado en RAHY Perú.

## Contenido

- `../RAHY_Peru_Practica_de_Campo_Semana_6.docx`: informe académico.
- `datos/pedido-prueba.json`: cliente, producto, pedido y resultados esperados sintéticos.
- `evidencias/00_entorno.json`: versiones, fecha y commit base; se indica que existen cambios locales.
- `evidencias/01_registro_completo.txt`: salida de la prueba de integración del registro.
- `evidencias/02_pruebas_generales.txt`: salida de la suite general.
- `evidencias/03_typescript.txt`: comprobación de tipos.
- `evidencias/04_lint_practica.txt`: análisis estático del nuevo archivo de pruebas.
- `evidencias/05_integridad_sha256.txt`: huellas de archivos relevantes en el momento de la ejecución.
- `../../../tests/field-practice-06.integration.mjs`: prueba reproducible del endpoint real.

## Preparar y ejecutar

Desde la raíz del repositorio, usar Node.js compatible con `package.json` (mínimo 22.13.0). Si faltan las dependencias, ejecutar `npm ci`. La ejecución documentada usó Node.js 24.19.0.

```sh
node --import ./tests/helpers/register-ts.mjs --test tests/field-practice-06.integration.mjs
npm test
npm run typecheck
npx eslint tests/field-practice-06.integration.mjs
```

La prueba crea una nueva base PostgreSQL en memoria mediante PGlite, prepara las tablas y los datos y la cierra al finalizar. No necesita `.env.local`, `DATABASE_URL`, cuentas reales, pagos ni tokens válidos. Asigna una cadena ficticia al token de almacenamiento durante la prueba y restaura su valor anterior al finalizar; las operaciones de almacenamiento están simuladas.

El endpoint `app/api/orders/route.ts` conserva sus validaciones reales de origen, formulario, archivo, productos, precios y stock y ejecuta SQL en PGlite. Se sustituyen las consultas de sesión y catálogo y los servicios externos de archivos y notificaciones. El PNG de un píxel es un archivo de prueba, no un comprobante de pago auténtico.

## Datos y comprobaciones

Cliente `Cliente Sintético Semana Seis`, DNI ficticio `00000000`; modelo ficticio `TEST-S06`, color Negro, talla 40, dos pares a S/100. Stock inicial 5. Se espera total S/200, adelanto registrado S/50, saldo S/150, estado de pago Debe, estado de envío Empacado y stock final 3.

La prueba tiene diez subcasos funcionales. El ejecutor de Node.js cuenta además la prueba contenedora: el resumen específico informa 11 aprobadas. El mensaje `order_save_failed` del último caso es esperado: se provoca intencionalmente un fallo de almacenamiento para verificar que no se guarde otro pedido ni se descuente stock.

## Alcance de la evidencia

El caso de uso completo está implementado en el programa existente. Esta entrega añade su prueba de integración aislada y los datos y registros necesarios para reproducirla. No se ejecutaron compras reales, pruebas manuales de navegador ni validaciones contra Yape o Vercel Blob reales. Las capturas de navegación y el recorrido manual de extremo a extremo siguen pendientes; no deben declararse aprobados a partir de estas pruebas de API.

No se modificó ni publicó código funcional de la tienda como parte de esta práctica. Los archivos nuevos permanecen en el repositorio local y deben incluirse en un commit al preparar la entrega versionada. El commit base de `00_entorno.json` no contiene por sí solo estos cambios locales.
