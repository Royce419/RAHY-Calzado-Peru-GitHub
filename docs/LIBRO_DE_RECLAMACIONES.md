# Libro de Reclamaciones

Acceso público al final de la tienda: `/libro-de-reclamaciones`.
Consulta privada para propietarios: `/administrador/reclamaciones`, enlazada desde el resumen.

El formulario registra reclamos y quejas en PostgreSQL (`rahy_complaints`), con número correlativo, fecha, datos del consumidor y copia de los datos del proveedor. La tabla se crea en el primer uso. No requiere una cuenta de cliente ni número de pedido. Incluye datos del representante para menores. La clave de envío evita duplicar una solicitud cuando se reintenta por pérdida de conexión.

El consumidor puede descargar una constancia de texto o imprimir/guardar como PDF la hoja completa después del registro. El propietario debe consultar las solicitudes y responder por correo; no se envían notificaciones automáticas ni respuestas desde este módulo.

## Datos pendientes del negocio

Configurar en el servidor con información real del titular antes de presentar el libro como completo:

- `BUSINESS_LEGAL_NAME`: razón social o nombre legal del proveedor.
- `BUSINESS_RUC`: RUC.
- `BUSINESS_ADDRESS`: domicilio del proveedor.
- `COMPLAINTS_EMAIL`: correo de atención.

Hasta recibir esos datos, la página muestra únicamente el nombre comercial RAHY Perú. No se han inventado identificadores ni direcciones.

Referencia consultada: [Libro de Reclamaciones de Indecopi](https://consumidor.gob.pe/libro-de-reclamaciones/). Plazo de respuesta: 15 días hábiles. Esta implementación no calcula vencimientos por feriados ni reemplaza la atención de las solicitudes.

Validación: `node --experimental-strip-types --test tests/complaints.test.mjs`.
