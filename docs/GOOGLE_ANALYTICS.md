# Google Analytics 4

La integración se carga únicamente en la tienda `/` y en `/compra-rapida`. Sin un ID válido no carga scripts ni envía eventos.

Cuenta: RAHY Perú (`413120212`). Propiedad: RAHY Perú - Tienda web (`560360983`). Flujo: RAHY Perú - Web (`16185211904`). ID de medición: `G-SC6K0626H4`.

## Activación

1. Crear o seleccionar la propiedad GA4 de RAHY y su flujo web `https://rahy-peru.com`.
2. En el flujo, desactivar Medición mejorada: esta integración envía los eventos explícitamente y evita la captura automática de formularios, búsquedas y URLs privadas. No habilitar la recopilación de datos proporcionados por usuarios.
3. Configurar `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX` en `.env.local` y en el entorno de compilación de producción. Next.js incorpora esta variable durante el build: volver a compilar y desplegar.
4. Verificar en Tiempo real o Tag Assistant: visita, producto, talla, agregar al carrito, iniciar pedido y WhatsApp. Probar el pedido en un entorno de pruebas.

## Eventos

- `page_view`: entrada a la tienda. Se envía la ruta pública sin consultas ni referencia externa.
- `view_item`: apertura de producto, incluidas entradas por enlace directo.
- `select_size`: selección explícita de talla.
- `add_to_cart`: una unidad añadida después de verificar disponibilidad.
- `begin_checkout`: apertura del formulario para un cliente autenticado.
- `contact_whatsapp`: clic en un enlace al WhatsApp de RAHY; no incluye el mensaje ni el enlace.
- `order_submitted`: pedido registrado por la API, con código, artículos e importe en PEN. No representa un pago validado. Puede marcarse como evento clave para medir solicitudes de pedido.

No se envía `purchase`: los pedidos se registran pendientes de validar el pago. Un futuro evento de venta debe salir de la confirmación de pago y deduplicarse por pedido. Los eventos del navegador pueden perderse por bloqueadores o problemas de red y no sustituyen la base de pedidos.

No se envían datos de clientes ni se instala Analytics en administración o seguimiento. La atribución automática por URL/referente está limitada deliberadamente para evitar incluir datos personales. Para atribución de campañas se puede añadir posteriormente una lista permitida de códigos UTM públicos.

Referencia de eventos: https://developers.google.com/analytics/devguides/collection/ga4/ecommerce

## Diagnóstico del proceso de pedido

- `checkout_auth_required`: intento de continuar desde la bolsa sin sesión; permite medir la fricción del registro obligatorio.
- `remove_from_cart`: eliminación de una línea completa, con su cantidad e importe.
- `add_shipping_info`: datos de envío validados al avanzar al pago en compra rápida; en la tienda se registra al enviar el formulario válido.
- `order_submit_attempt`: intento de enviar el pedido, con flujo (`store` o `quick`) e importe.
- `checkout_error`: fallo al registrar, con etapa y tipo (`connection` o `request`). No incluye mensajes del servidor, datos del formulario ni comprobantes.
- Compra rápida también registra `view_item` y `select_size`.

Para analizar el abandono, crear una exploración de embudo por usuarios: `view_item` → `begin_checkout` → `add_shipping_info` → `order_submit_attempt` → `order_submitted`. Comparar por ruta pública y categoría de dispositivo. Los eventos de intento pueden repetirse si el cliente reintenta; no contarlos como pedidos únicos. `order_submitted` sigue siendo una solicitud, no ingreso confirmado. No usar el embudo estándar que termina en `purchase` para interpretar estos pedidos como ventas pagadas.

Comprobación tras desplegar: usar Tag Assistant en ambos flujos, revisar los parámetros y confirmar que la administración y el seguimiento no emiten eventos. La validación local no demuestra recepción en la propiedad de producción.
