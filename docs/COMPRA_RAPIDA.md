# Compra rápida para clientes

Ruta pública: `/compra-rapida`.

- Busca modelos por nombre o código con el catálogo publicado y los precios validados por el servidor.
- Selecciona color, talla y cantidad (hasta 10 pares de un modelo por pedido).
- Solicita destinatario, DNI, celular y agencia/dirección Shalom. El selector incluye el directorio y mapa existentes; permite escribir una agencia manualmente.
- Separa con un adelanto de hasta S/ 50 por Yape y adjunta una imagen del comprobante, igual que la tienda. La confirmación de pago sigue siendo manual.
- No requiere crear cuenta. No vincula identidades no verificadas a cuentas existentes, aunque el comprador esté autenticado en otra pestaña.

`POST /api/orders/quick` reutiliza el registro de pedidos de la tienda con validación adicional de variantes desde el catálogo. Guarda en `rahy_orders`, usa la misma transacción de existencias, almacenamiento privado de comprobantes y notificación al propietario. El historial identifica «Compra rápida». Los pedidos aparecen en el panel existente; no hay una segunda base ni tablas nuevas.

La API mantiene la tienda `/api/orders` con sesión obligatoria. El endpoint rápido comprueba origen, limita intentos antes de leer comprobantes, limita tamaño a 6 MB y valida imagen de hasta 5 MB. Su clave de reintento es un UUID aleatorio combinado con datos del destinatario mediante SHA-256; no expone los datos personales en esa clave. La interfaz bloquea doble envío y conserva la clave cuando se reintenta una respuesta incierta.

La confirmación entrega el código del pedido, un botón «Descargar mi orden en PDF» y un acceso a WhatsApp para coordinar. El PDF se genera en el navegador con una copia de los datos enviados al registrar el pedido; no abre una consulta pública ni envía mensajes automáticos. Indica pago por verificar, adelanto por verificar y saldo previsto. La descarga permanece disponible mientras se conserve esa pantalla; no persiste los datos al recargar. El seguimiento por DNI sigue requiriendo una cuenta. La nueva ruta `/consulta-pedido` permite consultar un único pedido sin cuenta mediante el botón «Ver mi pedido» y su DNI. El botón lleva una credencial privada de 128 bits en el fragmento del enlace, sin mostrar una clave larga al comprador. El PDF incluye también un enlace clicable. No se ha abierto consulta pública por DNI. Los datos del destinatario y el comprobante permanecen en memoria de la pantalla, sin guardarse en almacenamiento local.

Analytics recoge la visita y los eventos de inicio de compra y pedido registrado con `purchase_flow: quick`, sin datos del destinatario ni agencia. El envío no está incluido en el precio del calzado.

Verificación: pruebas unitarias del catálogo y pruebas con PostgreSQL aislado (PGlite), comprobantes y notificaciones simulados. Las pruebas no registran pedidos en producción.

## Presentación de productos

Las tarjetas comparten altura y encuadre mediante `CatalogShoeImage`: sus medidas revisadas excluyen los márgenes de las fotos y conservan las proporciones. La entrada de resultados es escalonada; la selección, cambio de color y avance de pasos tienen transiciones visibles. Solo el calzado elegido flota de forma continua. Todas las animaciones y los desplazamientos suaves respetan `prefers-reduced-motion`.


## Consulta privada sin cuenta

`POST /api/orders/guest` exige número de pedido, credencial privada y DNI coincidente en el cuerpo de la solicitud. El cliente abre su enlace guardado y solo escribe su DNI; no existe búsqueda pública por DNI. La clave se deriva mediante SHA-256 con separación de dominio a partir del número y la clave de idempotencia aleatoria de compra rápida, y se compara en tiempo constante. El número de pedido solo no permite obtenerla. Los reintentos de la misma compra reciben la misma clave. No se requieren nuevas columnas, secretos ni servicios de mensajería.

La consulta usa el índice primario del pedido, acepta solo compras sin cuenta con clave `q-…` válida, respeta el archivo de seguimiento y no devuelve comprobantes, notas internas, claves de idempotencia ni pedidos relacionados. El código de recojo solo se muestra si el saldo está confirmado y el pedido no está anulado. Las respuestas usan `private, no-store`; la credencial solo viaja en el fragmento del enlace (`#`), no en parámetros de consulta, y se retira de la barra de direcciones al abrir la pantalla. No se envía en el referente HTTP ni se guarda en Analytics o almacenamiento del navegador. El enlace privado permite localizar el pedido, pero la API exige además el DNI coincidente. Se limita a cinco consultas por IP antes del bloqueo temporal mediante el control existente.

La pantalla muestra estado, importes y agencia actuales, y permite descargar nuevamente el PDF. Un pedido anulado se identifica también en el documento. Las compras anteriores a la publicación de esta función no recibieron una clave: deben atenderse con RAHY por el canal habitual. Si el cliente pierde el enlace y el PDF, no se ofrece recuperación pública por DNI o teléfono.

Pruebas: PostgreSQL aislado (PGlite) para consulta autorizada, clave incorrecta, pedido distinto, pedido asociado a cuenta, pedido archivado, saldo confirmado, anulación, origen cruzado, límite de consultas y reintento de registro. No se modifican pedidos reales durante las pruebas.

Las claves emitidas anteriormente siguen utilizándose en la opción «Tengo una clave de una compra anterior», junto con el DNI. Un PDF anterior con clave impresa permite usar esa opción. No hace falta modificar pedidos existentes.


## Confirmación de agencia Shalom

Al elegir una agencia oficial, el selector muestra debajo del campo una ficha con nombre, dirección completa, ubicación, horario publicado por Shalom y «Cómo llegar» en Google Maps. La ficha también reconoce la versión abreviada del campo usada por Compra rápida. Si el cliente escribe una agencia manual o modifica el texto sin coincidencia exacta, no se atribuyen datos de otra oficina.

El botón de indicaciones usa las coordenadas del directorio y, si no están disponibles, la dirección. Dentro del buscador, el horario y las indicaciones permanecen visibles en celular. La ficha no modifica pedidos ya registrados ni solicita acceso a la ubicación del cliente.
