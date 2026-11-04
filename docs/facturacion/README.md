# Facturador propio RAHY — primera etapa

Ruta: `/administrador/facturacion`. Acceso exclusivo del propietario, con enlace desde el resumen general.

La sección «Prueba con datos de ejemplo» permite simular productos genéricos (calzados, mochilas, polos o una descripción propia), cantidades y precios sin consultar ni escribir tablas de facturación. Usa precios finales con IGV incluido de 18 %, conforme a la confirmación de la empresa. El guardado real sigue limitado a pedidos existentes de RAHY.

## Alcance actual

- Busca pedidos por número exacto o entre las últimas 30 ventas.
- Prepara un borrador de boleta (`03`, cliente con DNI) o factura (`01`, cliente con RUC validado por dígito de control).
- Exige nombre/razón social, dirección y afectación tributaria. Los nuevos borradores seleccionan «Gravada · precios incluyen IGV 18%» por defecto, según confirmación de la empresa; se conserva la afectación de los borradores existentes.
- Lee los productos y precios del servidor. Importes en soles y centavos enteros; los precios de ventas gravadas incluyen IGV 18%. Se redondea la base por línea, y el IGV es la diferencia con su importe final.
- La afectación elegida se aplica a toda la venta. Exoneración e inafectación son selecciones explícitas que debe confirmar el responsable tributario.
- Rechaza ventas anuladas, precios ausentes, cantidades no enteras y totales que no coinciden con el detalle. No distribuye descuentos ni diferencias de importe entre productos.
- Mantiene un borrador por pedido, con control de versión y una copia de los productos e importes originales. Si la venta cambia desde que se abrió el formulario, obliga a recargarla. Guardar no modifica pedidos, pagos ni inventario.
- No asigna series ni correlativos fiscales. No genera PDF fiscal, XML firmado ni CDR. No realiza llamadas a SUNAT ni admite operaciones de emisión por API. Todos los registros permanecen en estado `Borrador`.

No reemplaza todavía el sistema habitual de emisión de la empresa. El historial muestra hasta 30 borradores; los anteriores se recuperan buscando su pedido.

## Preparación y migración

El esquema está en `db/billing.ts`, incorporado a `scripts/provision-database.ts`. Se incluye permiso SELECT/INSERT/UPDATE para `rahy_web_runtime`; no se concede DELETE. En instalaciones con `DATABASE_SCHEMA_MODE=provisioned`, la aplicación verifica la tabla y no ejecuta DDL.

Antes de desplegar, aplicar el flujo administrativo existente `npm run db:migrate` sobre una base de desarrollo/ensayo, verificar y luego aplicar al entorno de destino con una conexión administrativa. Esta implementación no ejecutó migraciones sobre la base remota ni publicó el sitio.

Pruebas locales:

```sh
node --import ./tests/helpers/register-ts.mjs --test tests/billing.test.mjs tests/billing.integration.mjs tests/database-runtime-role.test.mjs
npm run typecheck
```

Las pruebas de integración usan PostgreSQL local en PGlite y verifican permisos HTTP, origen, guardado, duplicados, versiones, cambios del pedido y bloqueo de emisión. No usan credenciales ni datos reales.

## Siguientes etapas para emisión real

1. Confirmar RUC, razón social, domicilio fiscal, ubigeo, establecimiento, régimen/afectación tributaria, series y numeración vigente. Determinar si corresponde envío directo o validación por OSE para el contribuyente.
2. Diseñar almacenamiento seguro de certificados y credenciales secundarias SOL, con rotación y acceso restringido. Nunca pedir claves o archivos privados por el chat ni incorporarlos al repositorio.
3. Generar XML UBL 2.1, validar esquemas/catálogos y reglas de SUNAT; incluir condiciones de contado/crédito, cuotas y operaciones especiales antes de admitirlas.
4. Implementar firma digital verificada, transporte SOAP, ZIP, procesamiento seguro del CDR, consulta de estado, persistencia de documentos y recuperación tras errores de red. Reservar correlativos en transacciones e impedir dobles emisiones/reintentos ambiguos.
5. Probar estructuras en SUNAT beta. Beta no valida toda la consistencia de datos y una respuesta de beta no otorga validez fiscal.
6. Implementar representación impresa/PDF con QR, notas de crédito/débito, bajas y resúmenes que correspondan, auditoría fiscal y conservación de documentos.
7. Habilitar producción solo después de verificar el flujo y la configuración fiscal. La anulación de pedidos no debe anular por sí sola un comprobante emitido.

La integración propia evita la suscripción a una API de terceros; alojamiento, certificado o servicio OSE cuando corresponda y mantenimiento pueden generar costos.

## Fuentes técnicas oficiales

- Sistema del contribuyente: https://cpe.sunat.gob.pe/sistema_emision/see_contribuyente
- Guías, manuales y reglas: https://cpe.sunat.gob.pe/guias-y-manuales
- Servicios web: https://orientacion.sunat.gob.pe/guias-manuales-y-servicios-web
- Límites de beta: https://cpe.sunat.gob.pe/noticias/servicio-beta-para-realizar-pruebas-ubl-21
