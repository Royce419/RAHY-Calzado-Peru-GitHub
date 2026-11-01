# Compra rápida para clientes

Ruta pública: `/compra-rapida`.

- Busca modelos por nombre o código con el catálogo publicado y los precios validados por el servidor.
- Selecciona color, talla y cantidad (hasta 10 pares de un modelo por pedido).
- Solicita destinatario, DNI, celular y agencia/dirección Shalom. El selector incluye el directorio y mapa existentes; permite escribir una agencia manualmente.
- Separa con un adelanto de hasta S/ 50 por Yape y adjunta una imagen del comprobante, igual que la tienda. La confirmación de pago sigue siendo manual.
- No requiere crear cuenta. No vincula identidades no verificadas a cuentas existentes, aunque el comprador esté autenticado en otra pestaña.

`POST /api/orders/quick` reutiliza el registro de pedidos de la tienda con validación adicional de variantes desde el catálogo. Guarda en `rahy_orders`, usa la misma transacción de existencias, almacenamiento privado de comprobantes y notificación al propietario. El historial identifica «Compra rápida». Los pedidos aparecen en el panel existente; no hay una segunda base ni tablas nuevas.

La API mantiene la tienda `/api/orders` con sesión obligatoria. El endpoint rápido comprueba origen, limita intentos antes de leer comprobantes, limita tamaño a 6 MB y valida imagen de hasta 5 MB. Su clave de reintento es un UUID aleatorio combinado con datos del destinatario mediante SHA-256; no expone los datos personales en esa clave. La interfaz bloquea doble envío y conserva la clave cuando se reintenta una respuesta incierta.

La confirmación entrega el código del pedido, un botón «Descargar mi orden en PDF» y un acceso a WhatsApp para coordinar. El PDF se genera en el navegador con una copia de los datos enviados al registrar el pedido; no abre una consulta pública ni envía mensajes automáticos. Indica pago por verificar, adelanto por verificar y saldo previsto. La descarga permanece disponible mientras se conserve esa pantalla; no persiste los datos al recargar. El seguimiento privado existente sigue requiriendo una cuenta; no se ha abierto consulta pública por DNI. Los datos del destinatario y el comprobante permanecen en memoria de la pantalla, sin guardarse en almacenamiento local.

Analytics recoge la visita y los eventos de inicio de compra y pedido registrado con `purchase_flow: quick`, sin datos del destinatario ni agencia. El envío no está incluido en el precio del calzado.

Verificación: pruebas unitarias del catálogo y pruebas con PostgreSQL aislado (PGlite), comprobantes y notificaciones simulados. Las pruebas no registran pedidos en producción.

## Presentación de productos

Las tarjetas comparten altura y encuadre mediante `CatalogShoeImage`: sus medidas revisadas excluyen los márgenes de las fotos y conservan las proporciones. La entrada de resultados es escalonada; la selección, cambio de color y avance de pasos tienen transiciones visibles. Solo el calzado elegido flota de forma continua. Todas las animaciones y los desplazamientos suaves respetan `prefers-reduced-motion`.
