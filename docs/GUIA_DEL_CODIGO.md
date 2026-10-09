# Guía del código de RAHY Perú

Esta guía explica qué hace cada parte del proyecto y dónde modificarla. Los módulos de `app/`, `lib/` y `db/` también llevan un comentario `FUNCIÓN PRINCIPAL` al inicio. Los archivos grandes contienen comentarios adicionales para identificar sus bloques.

## 1. Estructura general

| Carpeta | Responsabilidad |
| --- | --- |
| `app/` | Páginas, componentes, estilos y rutas del servidor de Next.js. |
| `app/api/` | Recibe solicitudes, comprueba permisos y valida las operaciones antes de guardar o consultar datos. |
| `lib/` | Reglas compartidas: catálogo, tallas, permisos, filtros, PDF, Excel y cálculos. |
| `db/` | Conexión a PostgreSQL/Neon, preparación de tablas y consultas. |
| `public/` | Fotos del catálogo, portada, logotipos y otros recursos estáticos. |
| `tests/` | Pruebas de reglas de negocio, rutas, permisos, documentos e integración. |
| `scripts/` | Utilidades de mantenimiento, importación y compilación de entornos específicos. |
| `docs/` | Documentación técnica y notas de catálogo. |

```mermaid
flowchart TD
  Cliente[Cliente: tienda y cuenta] --> Publica[API de compras y seguimiento]
  Equipo[Equipo: registro y gestión] --> Admin[API administrativa]
  Propietario[Propietario: catálogo y cotizaciones] --> Owner[API del propietario]
  Publica --> Reglas[Validaciones y permisos en lib]
  Admin --> Reglas
  Owner --> Reglas
  Reglas --> Datos[Pedidos, clientes, stock y cotizaciones en PostgreSQL]
  Publica --> Archivos[Fotos y comprobantes en Vercel Blob]
  Admin --> Archivos
  Owner --> Archivos
```

La aplicación usa Next.js y React. OpenNext prepara la compilación para Cloudflare Workers. La base de datos y el almacenamiento de archivos son servicios distintos del servidor web.

## 2. Dónde cambiar cada función principal

| Necesidad | Archivos que conviene revisar primero |
| --- | --- |
| Portada y navegación de la tienda | `app/page.tsx`, `app/styles/storefront-campaign.css`. |
| Registro de pedidos y tamaño de las fotos | `app/admin-pedidos/AdminOrders.tsx`, `registration-photos.css`, `order-workflow.css` en esa carpeta. |
| Modelos agrupados y colores del registro | `lib/manual-catalog-models.ts`, `lib/manual-order-catalog.ts`, `lib/use-catalog.ts`. |
| Filtros por fecha, pago y envío | `lib/admin-order-view.ts`, `app/admin-pedidos/order-filters.css`. |
| Reglas de registro, stock y duplicados | `app/api/admin/orders/route.ts`, `lib/order-registration.ts`. |
| Siguiente acción del pedido | `lib/order-operations.ts`, `AdminOrders.tsx`. |
| Separación y revisión de almacén | `DispatchChecklist.tsx`, `app/api/admin/orders/preparation/route.ts`. |
| Pagos, saldo y comprobantes | `app/api/admin/orders/payment/route.ts`, `proof/route.ts`, `lib/proof-image.ts`. |
| PDF azul, fotos y hoja de almacén | `lib/order-pdf.ts`, `lib/order-pdf-product.ts`. |
| Etiquetas QR y Excel | `lib/box-labels.ts`, `lib/orders-xlsx.ts`. |
| Resumen diario y vendedores | `lib/daily-cash.ts`, `app/admin-pedidos/DailyCash.tsx`, `app/api/admin/orders/cash/route.ts`. |
| Cotizaciones | `app/administrador/cotizaciones/Quotes.tsx`, `lib/quotes.ts`, `db/quotes.ts`. |
| Agregar calzados desde la página | `app/administrador/calzados/Catalog.tsx`, `app/api/owner/catalog/route.ts`. |
| Fondo blanco y visibilidad de las fotos | `lib/catalog-photo.ts`, `lib/catalog-photo-server.ts`. |
| Seguimiento del cliente | `app/seguimiento-pedido/page.tsx`, `app/api/seguimiento/route.ts`. |
| Encabezado móvil y botón Cerrar sesión | `app/components/AdminBrand.tsx`, `AdminBrand.module.css`, `app/admin-pedidos/panel-responsive.css`. |
| Permisos del personal | `lib/staff-auth.ts`, `lib/staff-permissions.ts`, `app/api/owner/team/route.ts`. |

## 3. Cómo circula un pedido

1. El cliente compra en la tienda o el equipo completa el registro administrativo. Son formularios y rutas de API diferentes.
2. El servidor valida los datos, el comprobante, las variantes y sus importes. El alta administrativa consulta la clave de solicitud para recuperar un registro ya guardado si se reintenta.
3. El pedido y el descuento de las existencias controladas se guardan en una transacción. El formulario muestra la disponibilidad y descuenta provisionalmente los pares de su borrador; la validación definitiva ocurre al guardar.
4. Almacén marca el pedido como separado y registra cuántos pares revisó. La revisión completa habilita el despacho según las reglas del servidor.
5. Los abonos actualizan pagos, saldo e historial. La anulación conserva los datos; puede reponer stock de pedidos empacados cuando se confirma esa opción. No realiza un reembolso de dinero.
6. El seguimiento consulta los mismos pedidos guardados por RAHY, con controles de titularidad y visibilidad.

### Significado de los estados

- **Pago:** `Debe` o `Pago concluido`.
- **Comprobante del saldo:** `Pendiente`, `En revisión` o `Confirmado`.
- **Envío:** `Empacado`, `Enviado`, `En destino`, `Entregado` o `Retornado`.
- **Preparación:** separación y cantidades revisadas por producto, almacenadas aparte del estado de envío.

`En destino` significa llegada a la agencia; `Entregado` significa que el cliente recibió el pedido. El estado de envío y el saldo son datos independientes.

La sección llamada “Seguimiento Shalom” presenta los datos registrados en RAHY. La ruta actual consulta la base de datos del proyecto; no consulta automáticamente una API externa de Shalom.

### Detalles que deben conservarse al modificar el código

- Las fechas de venta y caja se interpretan con el horario `America/Lima`.
- Las ventas se agrupan por fecha de creación y los cobros por fecha del movimiento de pago. El cierre muestra el saldo y el envío actuales de las ventas de la fecha seleccionada.
- El desglose de cobros por vendedor se atribuye al vendedor del pedido, incluso si el cobro corresponde a una venta anterior.
- Los importes persistidos en campos `*_cents` están en céntimos; la interfaz muestra soles.
- El código comercial, por ejemplo `020` o `255 D`, no es el mismo dato que `productId`. Los códigos deben conservar ceros y letras.
- Un modelo puede tener varias variantes con identificadores originales diferentes. Agrupar el selector no debe cambiar los identificadores utilizados por inventario o pedidos antiguos.
- Una variante sin fila de inventario no equivale a stock cero; la interfaz señala que debe confirmarse su disponibilidad con almacén.
- Las fotos del catálogo se suben ya con fondo blanco. El sistema valida y prepara la imagen; no elimina automáticamente su fondo.
- Compartir un PDF prepara el archivo y utiliza las opciones del navegador. El usuario completa el envío en la aplicación que elija.

## 4. Mapa de módulos

Las rutas de los archivos son enlaces al código. Las filas explican la responsabilidad principal; las validaciones y operaciones concretas están dentro de cada módulo.

### Pantallas y componentes

| Archivo | Función principal |
| --- | --- |
| [app/CustomerAccount.tsx](../app/CustomerAccount.tsx) | Interfaz de acceso y registro de clientes que se muestra desde la tienda. |
| [app/admin-login/LoginForm.tsx](../app/admin-login/LoginForm.tsx) | Formulario que envía las credenciales administrativas y presenta errores de acceso. |
| [app/admin-login/page.tsx](../app/admin-login/page.tsx) | Página de acceso al panel administrativo. |
| [app/admin-pedidos/AdminOrders.tsx](../app/admin-pedidos/AdminOrders.tsx) | Coordina el registro, búsqueda, filtros, pagos, inventario, preparación y gestión de pedidos. |
| [app/admin-pedidos/CancelOrder.tsx](../app/admin-pedidos/CancelOrder.tsx) | Formulario de anulación con motivo y opción de reponer existencias de pedidos empacados. |
| [app/admin-pedidos/DailyCash.tsx](../app/admin-pedidos/DailyCash.tsx) | Consulta el cierre diario: ventas, cobros, saldos y pedidos por enviar, con desglose por vendedor. |
| [app/admin-pedidos/DispatchChecklist.tsx](../app/admin-pedidos/DispatchChecklist.tsx) | Revisión de las cantidades de cada calzado antes de autorizar el despacho. |
| [app/admin-pedidos/OrderManagementTabs.tsx](../app/admin-pedidos/OrderManagementTabs.tsx) | Pestañas accesibles de Pedido, Pagos y Envío; conservan montado el contenido al cambiar de sección. |
| [app/admin-pedidos/OrdersLoading.tsx](../app/admin-pedidos/OrdersLoading.tsx) | Presentación temporal mientras se cargan los pedidos. |
| [app/admin-pedidos/PanelIcon.tsx](../app/admin-pedidos/PanelIcon.tsx) | Iconos del panel administrativo. |
| [app/admin-pedidos/Replenishment.tsx](../app/admin-pedidos/Replenishment.tsx) | Consulta sugerencias de reposición a partir de ventas, stock y cobertura elegida. |
| [app/admin-pedidos/historial/page.tsx](../app/admin-pedidos/historial/page.tsx) | Consulta administrativa del historial y de los pedidos anulados. |
| [app/admin-pedidos/page.tsx](../app/admin-pedidos/page.tsx) | Valida el acceso, carga los pedidos del servidor y monta el encabezado y el panel. |
| [app/admin-pedidos/useOrdersRefresh.ts](../app/admin-pedidos/useOrdersRefresh.ts) | Actualización de la lista de pedidos, con control de pausa, carga y errores. |
| [app/administrador/Dashboard.tsx](../app/administrador/Dashboard.tsx) | Visualización de indicadores y datos de clientes para el propietario. |
| [app/administrador/actividad/page.tsx](../app/administrador/actividad/page.tsx) | Consulta del registro de actividad y cambios administrativos. |
| [app/administrador/calzados/Catalog.tsx](../app/administrador/calzados/Catalog.tsx) | Formulario para publicar calzados con código, precios, fotos y variantes o modelos distintos. |
| [app/administrador/calzados/page.tsx](../app/administrador/calzados/page.tsx) | Comprueba el acceso del propietario y carga los calzados publicados para administrarlos. |
| [app/administrador/cotizaciones/Quotes.tsx](../app/administrador/cotizaciones/Quotes.tsx) | Edición de cotizaciones, precios, vigencia, estados, PDF y conversión a pedido. |
| [app/administrador/cotizaciones/error.tsx](../app/administrador/cotizaciones/error.tsx) | Recuperación visual cuando no se puede cargar la sección de cotizaciones. |
| [app/administrador/cotizaciones/loading.tsx](../app/administrador/cotizaciones/loading.tsx) | Indicador de carga de cotizaciones. |
| [app/administrador/cotizaciones/page.tsx](../app/administrador/cotizaciones/page.tsx) | Comprueba el acceso y carga las cotizaciones del propietario. |
| [app/administrador/equipo/Team.tsx](../app/administrador/equipo/Team.tsx) | Interfaz para gestionar integrantes del equipo y sus permisos. |
| [app/administrador/equipo/page.tsx](../app/administrador/equipo/page.tsx) | Página protegida para administrar el equipo de trabajo. |
| [app/administrador/error.tsx](../app/administrador/error.tsx) | Mensaje de error recuperable para las pantallas del propietario. |
| [app/administrador/page.tsx](../app/administrador/page.tsx) | Entrada al panel del propietario y carga de información de clientes y ventas. |
| [app/components/AdminBrand.tsx](../app/components/AdminBrand.tsx) | Logotipo administrativo reutilizable, con variantes para fondos oscuros y pantallas pequeñas. |
| [app/layout.tsx](../app/layout.tsx) | Estructura común de la aplicación, metadatos y carga de las hojas de estilo globales. |
| [app/mi-cuenta/page.tsx](../app/mi-cuenta/page.tsx) | Área personal del cliente y controles de su cuenta. |
| [app/mis-pedidos/page.tsx](../app/mis-pedidos/page.tsx) | Consulta de los pedidos asociados a la cuenta del cliente. |
| [app/page.tsx](../app/page.tsx) | Tienda pública: portada, catálogo por categorías, variantes, carrito y formulario de compra. |
| [app/robots.ts](../app/robots.ts) | Reglas de indexación que se entregan a los buscadores. |
| [app/seguimiento-pedido/layout.tsx](../app/seguimiento-pedido/layout.tsx) | Configuración de la página de seguimiento, incluidos sus metadatos. |
| [app/seguimiento-pedido/page.tsx](../app/seguimiento-pedido/page.tsx) | Consulta por DNI del avance, saldo y datos de recojo permitidos al usuario. |
| [app/seguimiento/[dni]/layout.tsx](../app/seguimiento/[dni]/layout.tsx) | Configuración de la ruta de seguimiento que incluye el DNI en la dirección. |
| [app/seguimiento/[dni]/page.tsx](../app/seguimiento/[dni]/page.tsx) | Reutiliza la pantalla de seguimiento para la ruta con DNI. |
| [app/sitemap.ts](../app/sitemap.ts) | Lista de direcciones públicas que se presenta a los buscadores. |

### Rutas de API

| Archivo | Función principal |
| --- | --- |
| [app/api/admin/inventory/replenishment/route.ts](../app/api/admin/inventory/replenishment/route.ts) | Calcula sugerencias de reposición para el inventario. |
| [app/api/admin/inventory/route.ts](../app/api/admin/inventory/route.ts) | Consulta, registra, modifica o elimina existencias por producto, color y talla. |
| [app/api/admin/login/route.ts](../app/api/admin/login/route.ts) | Valida el acceso administrativo y establece la sesión correspondiente. |
| [app/api/admin/logout/route.ts](../app/api/admin/logout/route.ts) | Cierra la sesión administrativa. |
| [app/api/admin/orders/cancel/route.ts](../app/api/admin/orders/cancel/route.ts) | Anula conservando el historial y repone stock si se solicita y el pedido sigue empacado. |
| [app/api/admin/orders/cash/route.ts](../app/api/admin/orders/cash/route.ts) | Calcula ventas y cobros de una fecha de Perú y su desglose por vendedor. |
| [app/api/admin/orders/detail-pdf/route.ts](../app/api/admin/orders/detail-pdf/route.ts) | Recibe un PDF generado y lo almacena para obtener su dirección de acceso. |
| [app/api/admin/orders/export/route.ts](../app/api/admin/orders/export/route.ts) | Genera la exportación de pedidos a Excel, con filtro de fecha cuando se solicita. |
| [app/api/admin/orders/list/route.ts](../app/api/admin/orders/list/route.ts) | Devuelve la lista actualizada de pedidos a usuarios administrativos autorizados. |
| [app/api/admin/orders/payment/route.ts](../app/api/admin/orders/payment/route.ts) | Registra abonos con comprobante y actualiza el saldo y el historial del pedido. |
| [app/api/admin/orders/preparation/route.ts](../app/api/admin/orders/preparation/route.ts) | Guarda la separación y revisión de pares, comprobando la versión del pedido. |
| [app/api/admin/orders/proof/route.ts](../app/api/admin/orders/proof/route.ts) | Entrega comprobantes de pedidos a usuarios administrativos autorizados. |
| [app/api/admin/orders/route.ts](../app/api/admin/orders/route.ts) | Registra y modifica pedidos administrativos; valida importes, variantes, stock, estados y reintentos. |
| [app/api/admin/unlock/route.ts](../app/api/admin/unlock/route.ts) | Verifica las credenciales para desbloquear una pestaña del panel. |
| [app/api/catalog/route.ts](../app/api/catalog/route.ts) | Entrega el catálogo publicado para incorporarlo a la tienda y los selectores administrativos. |
| [app/api/customer/auth/route.ts](../app/api/customer/auth/route.ts) | Operaciones de autenticación y registro de clientes. |
| [app/api/customer/authenticator/route.ts](../app/api/customer/authenticator/route.ts) | Configuración y verificación de la autenticación adicional del cliente. |
| [app/api/customer/me/route.ts](../app/api/customer/me/route.ts) | Consulta y operaciones del perfil del cliente autenticado. |
| [app/api/customer/orders/route.ts](../app/api/customer/orders/route.ts) | Consulta de los pedidos que corresponden al cliente autenticado. |
| [app/api/customer/password/route.ts](../app/api/customer/password/route.ts) | Proceso de recuperación de contraseña del cliente. |
| [app/api/inventory/route.ts](../app/api/inventory/route.ts) | Consulta de existencias para la tienda pública. |
| [app/api/orders/route.ts](../app/api/orders/route.ts) | Registra compras desde la tienda: valida cliente, productos, comprobante, importe y existencias. |
| [app/api/owner/catalog/route.ts](../app/api/owner/catalog/route.ts) | Publicación y administración del catálogo dinámico, con autorización del propietario y validación de fotos. |
| [app/api/owner/quotes/route.ts](../app/api/owner/quotes/route.ts) | Operaciones de cotizaciones protegidas para el propietario, con validación de datos y versiones. |
| [app/api/owner/team/route.ts](../app/api/owner/team/route.ts) | Administración del equipo y sus permisos, reservada al propietario. |
| [app/api/seguimiento/comprobante/route.ts](../app/api/seguimiento/comprobante/route.ts) | Recibe el comprobante de saldo del titular para un pedido que se encuentra en destino. |
| [app/api/seguimiento/route.ts](../app/api/seguimiento/route.ts) | Consulta los pedidos registrados en RAHY por DNI y aplica restricciones de titularidad y visibilidad. |

### Reglas y utilidades compartidas

| Archivo | Función principal |
| --- | --- |
| [lib/admin-auth.ts](../lib/admin-auth.ts) | Comprobación del acceso administrativo y de las sesiones aceptadas por el panel. |
| [lib/admin-order-data.ts](../lib/admin-order-data.ts) | Convierte filas de la base de datos al formato que utiliza la interfaz administrativa. |
| [lib/admin-order-view.ts](../lib/admin-order-view.ts) | Filtros de pedidos, fechas de Perú, paginación, pendientes y agrupación para almacén. |
| [lib/blob-native-fetch.cjs](../lib/blob-native-fetch.cjs) | Adaptación de las llamadas de Vercel Blob al fetch nativo usado en el despliegue. |
| [lib/box-labels.ts](../lib/box-labels.ts) | Generación y descarga de etiquetas de cajas con códigos QR hacia el pedido. |
| [lib/catalog-photo-server.ts](../lib/catalog-photo-server.ts) | Validación del PNG preparado por el formulario y de sus píxeles en el servidor. |
| [lib/catalog-photo.ts](../lib/catalog-photo.ts) | Revisa fondo blanco y tamaño visible del calzado y prepara la foto en el navegador. |
| [lib/catalog-prices.ts](../lib/catalog-prices.ts) | Resolución de precios e identificadores del catálogo para validar compras. |
| [lib/customer-auth.ts](../lib/customer-auth.ts) | Contraseñas, cookies y verificación de sesiones de clientes. |
| [lib/customer-email.ts](../lib/customer-email.ts) | Envío del correo de recuperación mediante el servicio configurado. |
| [lib/customer-insights.ts](../lib/customer-insights.ts) | Cálculo de indicadores de clientes y ventas para el propietario. |
| [lib/customer-totp.ts](../lib/customer-totp.ts) | Generación y validación de códigos temporales de autenticación adicional. |
| [lib/daily-cash.ts](../lib/daily-cash.ts) | Cálculo de cobros por fecha de pago y resumen de ventas y saldos por vendedor. |
| [lib/dynamic-catalog.ts](../lib/dynamic-catalog.ts) | Tipos, transformación y validación de calzados publicados desde administración. |
| [lib/login-rate-limit.ts](../lib/login-rate-limit.ts) | Límite de intentos de acceso para proteger los formularios de autenticación. |
| [lib/manual-catalog-models.ts](../lib/manual-catalog-models.ts) | Agrupa modelos en los selectores sin perder el identificador original de cada variante. |
| [lib/manual-order-catalog.ts](../lib/manual-order-catalog.ts) | Catálogo base que utiliza el registro administrativo: códigos, modelos, precios y colores. |
| [lib/order-audit.ts](../lib/order-audit.ts) | Acceso a base de datos con contexto de auditoría de las operaciones administrativas. |
| [lib/order-operations.ts](../lib/order-operations.ts) | Reglas de separación, revisión, demora, siguiente acción y enlaces internos del pedido. |
| [lib/order-pdf-product.ts](../lib/order-pdf-product.ts) | Resuelve los datos y la imagen del producto para incorporarlos al PDF. |
| [lib/order-pdf.ts](../lib/order-pdf.ts) | Preparación de fotos, creación de PDF de pedido y almacén, descarga y opciones para compartir. |
| [lib/order-registration.ts](../lib/order-registration.ts) | Comparación de calzados para detectar duplicados y cálculo de disponibilidad descontando el borrador. |
| [lib/orders-xlsx.ts](../lib/orders-xlsx.ts) | Construcción del archivo Excel de pedidos. |
| [lib/owner-access.ts](../lib/owner-access.ts) | Identificación de la cuenta del propietario a partir de su configuración. |
| [lib/owner-request.ts](../lib/owner-request.ts) | Comprobación de que una petición pertenece al propietario. |
| [lib/proof-image.ts](../lib/proof-image.ts) | Lectura y preparación de comprobantes pegados, arrastrados o elegidos como archivo. |
| [lib/quote-pdf.ts](../lib/quote-pdf.ts) | Construcción del PDF de cotización con los datos y fotos de sus productos. |
| [lib/quotes.ts](../lib/quotes.ts) | Tipos, estados, vigencia, importes y validaciones de las cotizaciones. |
| [lib/read-api-json.ts](../lib/read-api-json.ts) | Lectura de respuestas JSON de las API con mensajes de error comprensibles. |
| [lib/replenishment.ts](../lib/replenishment.ts) | Cálculo de necesidades de reposición según ventas, existencias y cobertura. |
| [lib/shoe-size.ts](../lib/shoe-size.ts) | Validación compartida de tallas enteras y medias tallas. |
| [lib/staff-auth.ts](../lib/staff-auth.ts) | Identificación y autenticación de integrantes del equipo administrativo. |
| [lib/staff-permissions.ts](../lib/staff-permissions.ts) | Reglas que determinan qué rutas y operaciones puede utilizar cada rol del equipo. |
| [lib/tundra-catalog.ts](../lib/tundra-catalog.ts) | Datos compartidos del modelo TUNDRA, código 020, sus precios y variantes. |
| [lib/upload-error.ts](../lib/upload-error.ts) | Clasificación de errores al subir archivos y mensajes que se muestran al usuario. |
| [lib/use-catalog.ts](../lib/use-catalog.ts) | Carga del catálogo publicado y combinación con los modelos base para la interfaz. |

### Base de datos

| Archivo | Función principal |
| --- | --- |
| [db/catalog.ts](../db/catalog.ts) | Persistencia y lectura de productos publicados; combinación con el catálogo administrativo base. |
| [db/index.ts](../db/index.ts) | Conexión a PostgreSQL, preparación de tablas y lectura de pedidos, clientes e inventario. |
| [db/order-numbering.ts](../db/order-numbering.ts) | Migración y reglas SQL de numeración de pedidos, conservando referencias anteriores. |
| [db/quotes.ts](../db/quotes.ts) | Preparación de tablas, consultas y transformación de cotizaciones guardadas. |
| [db/schema.ts](../db/schema.ts) | Archivo de compatibilidad; la preparación efectiva de tablas se realiza en los módulos de base de datos. |

## 5. Estilos e imágenes

Los CSS se acumulan según el orden de importación. Antes de modificar una regla, revisa si una hoja posterior la ajusta para móvil o para una sección particular.

| Archivos o grupo | Función principal |
| --- | --- |
| `app/globals.css` | Estilos generales. |
| `app/styles/storefront-campaign.css`, `storefront-content.css` | Portada y contenido comercial de la tienda. |
| `app/styles/catalog-header.css`, `technical-products.css`, `mobile-catalog.css` | Encabezado del catálogo y presentación de calzados en escritorio y móvil. |
| `app/styles/cart-redesign.css`, `detail-redesign.css`, `commerce-enhancements.css` | Carrito, detalle y elementos de compra. |
| `app/styles/payment-admin.css`, `header-payment-fixes.css` | Estilos de pago y reglas compartidas que deben revisarse junto con los CSS posteriores. |
| `app/customer-*.css`, `account-security.css` | Cuenta, acceso y pedidos del cliente. |
| `app/styles/tracking.css` | Presentación del seguimiento. |
| `app/styles/responsive-final.css`, `scroll-performance.css` | Ajustes de adaptación a pantalla y desplazamiento. |
| `app/admin-pedidos/admin-panel.css` | Diseño base del panel y sus formularios. |
| `app/admin-pedidos/staff-order-guide.css`, `order-management.css` | Presentación de la gestión y sus pestañas. |
| `app/admin-pedidos/panel-responsive.css` | Correcciones de tamaño y distribución del panel en diferentes pantallas. |
| `app/admin-pedidos/order-filters.css` | Controles de búsqueda, fecha, pago y envío. |
| `app/admin-pedidos/registration-photos.css` | Fotos grandes de variantes y tarjetas de calzados seleccionados. |
| `app/admin-pedidos/order-workflow.css` | Tallaje rápido, resumen fijo móvil, acción principal y lista de almacén. |
| `app/administrador/dashboard.css` y CSS de sus subcarpetas | Pantallas del propietario, catálogo, cotizaciones y equipo. |
| Archivos `*.module.css` | Estilos locales de componentes, como el logotipo y el acceso administrativo. |
| `public/catalog/` | Imágenes estáticas del catálogo. |
| `public/portada-rahy-rocas.png` | Imagen de portada utilizada por la tienda. |
| `public/rahy-navbar-logo.png` | Recurso de marca utilizado en la interfaz. |

Las fotos publicadas mediante administración se almacenan fuera del repositorio. Sus referencias se guardan con los datos del catálogo.

## 6. Configuración y ejecución

| Archivo | Responsabilidad |
| --- | --- |
| `package.json` | Dependencias, versión mínima de Node y comandos disponibles. |
| `package-lock.json` | Versiones resueltas de las dependencias. |
| `next.config.ts` | Configuración de Next.js, imágenes y adaptación de Vercel Blob. |
| `open-next.config.ts` | Adaptador de Next.js para Cloudflare. |
| `wrangler.jsonc` | Nombre del Worker, entrada compilada, recursos estáticos y bindings de Cloudflare. |
| `tsconfig.json` | Configuración de TypeScript. |
| `postcss.config.mjs` | Procesamiento de estilos. |
| `eslint.config.mjs` | Configuración del análisis estático, si está presente. |
| `.gitignore` | Archivos locales y generados que no se guardan en Git. |

Los valores privados de conexión, contraseñas y tokens se configuran en el entorno. La documentación describe sus responsabilidades sin copiar sus valores. PostgreSQL utiliza `DATABASE_URL`; revisa los nombres de las variables en el módulo del servicio antes de configurar un entorno nuevo.

Comandos declarados en el proyecto:

```bash
npm install
npm run dev
```

Abre la dirección local que indique la terminal. Para preparar y probar la versión de Cloudflare:

```bash
npm run build:cloudflare
npm run preview:cloudflare
```

`npm run deploy:cloudflare` publica la compilación en el Worker configurado. Ejecutarlo es una operación de publicación, no un paso necesario para leer o editar el código.

### Utilidades de mantenimiento

Los archivos de `scripts/` incluyen importación y numeración de pedidos, mantenimiento de productos y colores, y preparación de entornos. No forman parte del registro habitual de ventas. Los archivos de la configuración anterior de Vite/Sites se conservan como texto en [configuracion-anterior](mantenimiento/configuracion-anterior/README.md), separados del código activo. El `package.json` actual compila con Next.js y OpenNext. Usa como referencia los comandos vigentes de `package.json`.

## 7. Pruebas

| Grupo de pruebas | Qué comprueba |
| --- | --- |
| `order-registration*`, `manual-catalog-models*` | Duplicados, recuperación de solicitudes, disponibilidad y conservación de variantes. |
| `admin-order-view*`, `order-operations*`, `warehouse-preparation*` | Filtros, fechas, preparación y condiciones de despacho. |
| `daily-cash*`, `admin-orders-cash*` | Separación entre ventas y cobros, fechas y resúmenes. |
| `order-pdf*`, `quote-pdf*`, `box-labels*` | Documentos, fotos, formatos y enlaces. |
| `customer-*`, `staff-*`, `owner-*`, `tracking-security*` | Acceso, permisos, recuperación y protección de información. |
| `catalog*`, `tundra-catalog*`, `quotes*`, `replenishment*` | Catálogo, cotizaciones y reposición. |
| `*.integration.mjs` | Integraciones específicas; revisar el entorno y las condiciones del archivo antes de ejecutarlas. |

Ejemplo de pruebas aisladas del flujo de pedidos:

```bash
node --experimental-strip-types --test tests/order-registration.test.mjs tests/order-registration-api.test.mjs tests/admin-order-view.test.mjs
```

## 8. Documentación relacionada

- [Inicio del proyecto](../README.md).
- [Lectura inicial](../LEEME_PRIMERO.md).
- [Numeración de pedidos](pedidos/numeracion-pedidos.md).
- [Imágenes de TUNDRA](catalogo/tundra-imagenes.md).
- [Imágenes de botín Intruder](catalogo/botin-intruder-imagenes.md).
- [Guía de Vercel](despliegue/VERCEL_PASO_A_PASO.md): consultar cuando se trabaje específicamente con ese entorno; el despliegue actual descrito aquí usa Cloudflare.
