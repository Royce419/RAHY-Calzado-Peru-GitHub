# Costos reales de los servicios

Sección del propietario: `/administrador#renovaciones`. API privada: `/api/owner/service-renewals`.

El panel separa dos cifras que no deben confundirse:

- **Monto previsto:** valor opcional del próximo cobro, útil para el calendario y el presupuesto.
- **Pago confirmado:** total final que aparece en la factura o en el movimiento del proveedor, con fecha, moneda y referencia. Solo estos pagos forman los totales exactos del mes.

Los pagos en USD y PEN se suman por separado. El sistema no aplica un tipo de cambio supuesto. Al confirmar un pago, conserva el historial y calcula la próxima fecha según la frecuencia del servicio. Un pago registrado se puede corregir sin alterar nuevamente esa fecha.

La migración crea `rahy_service_payments`; `npm run db:migrate` debe ejecutarse con la conexión administrativa antes de publicar el código cuando producción usa `DATABASE_SCHEMA_MODE=provisioned`.

El cálculo de `/administrador#consumo-neon` sigue siendo una estimación operativa. No sustituye el pago confirmado: para que un cargo de Neon, Cloudflare, almacenamiento, dominio u otro proveedor figure como gasto real, se debe registrar el total final de su factura en esta sección.

Cloudflare expone historial de facturación y suscripciones mediante una API con permiso `Billing Read`, pero el sistema no solicita ese acceso adicional. Neon expone consumo alineado con facturación para planes y claves compatibles, no una factura final con impuestos, descuentos y pagos. Por eso el registro confirmado es la fuente contable del panel y no una proyección calculada por la aplicación.
