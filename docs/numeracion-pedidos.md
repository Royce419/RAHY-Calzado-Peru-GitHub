# Numeración de pedidos

Los pedidos posteriores al 701289 que tengan códigos `RAHY-…` se numeran por fecha de creación ascendente (el código desempata fechas idénticas). Los números existentes se conservan. Se parte de 701290, o del siguiente al mayor número existente si ya hay números posteriores ocupados.

La actualización guarda el código anterior en `legacy_id`, sin cambiar pagos, comprobantes, fechas ni productos. Los enlaces antiguos a comprobantes y detalles siguen funcionando. El buscador admite el número nuevo y el código anterior.

La preparación automática del esquema instala la numeración al abrir el panel o registrar un pedido con la nueva versión. La migración es atómica y se ejecuta una sola vez. Un contador bloqueado dentro de la transacción asigna los nuevos números tanto en la tienda como en administración; un guardado que se revierte no consume número. Eliminar un pedido no reutiliza su número.

Para revisar previamente la base configurada en `DATABASE_URL` (o `.env.local`), con Node 22.13 o superior:

```sh
node --experimental-strip-types scripts/number-orders.mjs
node --experimental-strip-types scripts/number-orders.mjs --apply
```

Si no existe el pedido 701289, no se renumeran registros históricos: los nuevos comienzan después del mayor número existente, con un mínimo de 701290.

Las pruebas de integración usan PostgreSQL temporal mediante PGlite, sin conexión a datos reales. Instala PGlite en un directorio temporal y proporciona la URL de su módulo con `PGLITE_MODULE_URL` al ejecutar `node --experimental-strip-types --test tests/order-numbering.integration.mjs`.
