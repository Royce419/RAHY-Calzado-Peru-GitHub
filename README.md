# RAHY Calzado Perú

Tienda de calzado y sistema de gestión con catálogo, variantes, carrito, registro de pedidos, comprobantes, inventario, almacén, seguimiento, cotizaciones y documentos con fotos.

## Organización del proyecto

| Carpeta | Uso |
| --- | --- |
| app/ | Pantallas, rutas y componentes; app/styles/ contiene los estilos compartidos. |
| db/ | PostgreSQL, consultas y migraciones de datos. |
| lib/ | Catálogo, seguridad y reglas del negocio. |
| public/ | Imágenes y archivos que utiliza la web. |
| scripts/ | Herramientas de mantenimiento y preparación. |
| tests/ | Pruebas unitarias y de integración. |
| docs/ | [Documentación ordenada por tema](docs/README.md). |

La vista del Explorador se configura en .vscode/settings.json. Las configuraciones de Next.js, npm y Cloudflare permanecen en la raíz del proyecto.

## Entender el código

Abre la **[Guía del código](docs/GUIA_DEL_CODIGO.md)**. Incluye el mapa de módulos, la función principal de cada archivo, el recorrido de un pedido, los estilos, la base de datos y los comandos del proyecto. Los módulos de `app/`, `lib/` y `db/` tienen comentarios `FUNCIÓN PRINCIPAL` para orientarte desde el editor.

## Ejecutar localmente

1. Usa una versión de Node compatible con `package.json` (mínimo 22.13.0).
2. Configura las variables privadas del entorno local. Si utilizas `.env.example`, completa los valores requeridos por los módulos de base de datos, autenticación y archivos.
3. Ejecuta:

```bash
npm install
npm run dev
```

Abre la dirección que indique Next.js, normalmente `http://localhost:3000`.

## Rutas principales

| Dirección | Función |
| --- | --- |
| `/` | Tienda, catálogo y carrito. |
| `/admin-login` | Acceso administrativo. |
| `/admin-pedidos` | Registro y gestión de pedidos. |
| `/admin-pedidos/historial` | Historial y anulaciones. |
| `/administrador` | Panel del propietario. |
| `/administrador/calzados` | Publicar calzados y variantes. |
| `/administrador/cotizaciones` | Cotizaciones de clientes. |
| `/administrador/equipo` | Personal y permisos. |
| `/mi-cuenta`, `/mis-pedidos` | Cuenta y pedidos del cliente. |
| `/seguimiento-pedido` | Consulta del seguimiento registrado en RAHY. |

### Control de la tienda

En `/administrador`, el propietario tiene accesos para publicar calzados, editar o retirar modelos y gestionar pedidos. La bandeja de notificaciones consulta cada 2 minutos los últimos 40 pedidos y 10 registros de clientes mientras usas el panel; las consultas se pausan tras 2 minutos sin interacción. Distingue pedidos registrados de pagos que figuran como concluidos con saldo cero. La revisión de avisos se guarda por cuenta en cada navegador; no son notificaciones push con la página cerrada.

El catálogo abierto consulta cambios cada 10 minutos y al recuperar el foco si han pasado 10 minutos desde la última carga. La respuesta pública se conserva en caché durante 1 minuto. Publicar, cambiar precios o retirar/restaurar un modelo también avisa a las otras pestañas del mismo navegador. Las señales de publicación del mismo navegador fuerzan una consulta sin caché; retirar un modelo conserva los pedidos existentes. La consulta se pausa tras 2 minutos sin interacción. Los componentes comparten solicitudes simultáneas y resultados recientes en la misma pestaña. Los enlaces administrativos no precargan sus páginas completas.

Los paneles de pedidos aprovechan la lista inicial del servidor y se actualizan cada 2 minutos durante el uso. No vuelven a cargar todos los pedidos al montarse, y el botón Actualizar sigue disponible.

## Servicios y publicación

La aplicación utiliza Next.js y React, PostgreSQL/Neon para los datos y Vercel Blob para los archivos. OpenNext prepara la versión que se publica en Cloudflare Workers.

```bash
npm run build:cloudflare
npm run preview:cloudflare
```

Para publicar la compilación, el comando configurado es `npm run deploy:cloudflare`. Revisa `wrangler.jsonc` para identificar el Worker de destino.

Las contraseñas, conexiones y tokens se configuran en el entorno y no se incluyen en la documentación. La [guía de Vercel](docs/despliegue/VERCEL_PASO_A_PASO.md) se conserva como referencia de ese entorno; no sustituye la configuración actual de Cloudflare.

### Pendientes, stock e historial del catálogo

En `/administrador`, **Por atender** reúne comprobantes de saldo por revisar, pedidos por separar y demoras (2 días en almacén; 5 días en tránsito). Las demoras reutilizan las reglas y fechas del panel de pedidos. Los grupos pueden compartir pedidos. El contador comprende todos los pedidos activos y se muestran hasta 20 por grupo.

La alerta de stock muestra hasta 30 variantes registradas con 3 pares o menos, agregadas por modelo, color y talla. No supone que una talla sin registro esté agotada y complementa la lista de reposición existente. El inventario debe mantenerse registrado para que las alertas sean útiles.

El historial guarda publicaciones y cambios posteriores a su activación, con cuenta responsable y valores anteriores/nuevos. Los triggers de PostgreSQL insertan la auditoría en la misma transacción; el rol web solo puede leer el historial. No reconstruye cambios antiguos. Ejecuta `npm run db:migrate` con la conexión administrativa antes de desplegar; la migración crea tablas, triggers y permisos explícitos.

### Avisos de compras para propietarios y trabajadores

En `/administrador`, `/admin-pedidos` y `/admin-pedidos/movil`, cada usuario activa **Avisos en este dispositivo**. Las cuentas de propietario y los trabajadores activos (encargado u operador) pueden suscribirse; clientes normales y accesos con clave administrativa compartida no pueden hacerlo.

Al registrar una compra se envía un mensaje como **Ana Pérez · Nueva compra**. El mensaje repite **Cliente: Ana Pérez. Compró:**, con cantidad, modelo, color y talla de hasta cuatro productos. Si hay más se indica cuántos quedan por ver. El aviso abre el pedido concreto, que requiere una sesión autorizada. Los comprobantes y cambios de pago tienen un título diferente. No se incluyen DNI, teléfono, direcciones, credenciales ni imágenes de comprobantes. El nombre y los productos pueden verse en la pantalla bloqueada cuando el dispositivo permite las vistas previas.

Los mensajes se cifran con `web-push` (`aes128gcm`) para las claves de cada suscripción. El servidor comprueba que la cuenta siga autorizada, que el trabajador siga activo y que la sesión y sus credenciales sigan vigentes. Al salir o revocar el dispositivo, la suscripción se elimina por la relación con `rahy_device_sessions`; cambiar la contraseña también impide nuevos envíos. Cada cuenta conserva hasta cinco dispositivos recientes.

Antes de activar en producción:

1. Ejecuta `node scripts/generate-push-key.mjs`. La clave privada P-256 queda en `.local-security/web-push-private-jwk.json`, ignorada por Git. Conserva esa clave para no invalidar los dispositivos.
2. Configura su contenido como secreto **WEB_PUSH_PRIVATE_JWK** en el servidor. En Cloudflare: `npx wrangler secret put WEB_PUSH_PRIVATE_JWK < .local-security/web-push-private-jwk.json`. Nunca uses `NEXT_PUBLIC_` para la clave privada. Opcional: `WEB_PUSH_SUBJECT=mailto:seguridad@rahy-peru.com`.
3. Ejecuta `npm run db:migrate` con la conexión administrativa. La migración crea `rahy_team_push` y otorga permisos explícitos al rol web. Las suscripciones antiguas sin claves de cifrado no se reutilizan: el usuario debe activar nuevamente los avisos en el panel actualizado.
4. Compila y publica. Cada propietario o trabajador inicia sesión y pulsa **Activar avisos** en cada dispositivo.

La web incluye un manifiesto con modo `standalone`, identidad estable y accesos a pedidos. En iPhone se abre desde **Añadir a pantalla de inicio** y se concede permiso dentro de esa app (iOS/iPadOS 16.4 o posterior). En PC se puede usar Chrome/Edge, con la web abierta o instalada, si el navegador y el sistema permiten notificaciones. La instalación por sí sola no activa el permiso.

La compra se guarda antes de programar el envío mediante `after()`. Un fallo de push no revierte la venta ni elimina su comprobante. No hay una cola automática de reintentos; la entrega depende de la conexión y del proveedor, con vencimiento de cinco minutos. Los errores 404/410 eliminan suscripciones expiradas. Las consultas al panel siguen mostrando los pedidos aunque falle un aviso. Los reintentos idempotentes de compra no generan un nuevo aviso.
# Promociones de 24 horas

En `/administrador/calzados#promociones`, el propietario o un encargado puede seleccionar un modelo, definir un precio inferior al de venta normal y comenzar inmediatamente o programar el inicio (hora de Perú). Cada promoción dura exactamente 24 horas; puede limitarse por color y talla y cancelarse desde el mismo panel. Para un producto nuevo, publícalo primero en Calzados y luego selecciónalo en promociones.

Las campañas activas aparecen en `/descubre#promociones` y en la tienda con ahorro, condiciones, enlace al modelo, opción de compartir por WhatsApp y cuenta regresiva. Al finalizar se ocultan y se recupera el precio normal, sin tareas programadas ni cambios destructivos en precios. La ficha y el carrito calculan el precio por color y talla. El servidor vuelve a validar la vigencia y rechaza un precio de carrito desactualizado para que el comprador revise el importe antes de confirmar.

Se guardan en el campo `promotion` de `rahy_catalog_settings.settings`, con la auditoría existente; no requieren tablas ni permisos nuevos. Las existencias siguen validándose en el registro del pedido. Las pruebas de promociones utilizan una base de datos en memoria y no crean ofertas ni compras reales.

## Directorio de agencias Shalom

El buscador utiliza `lib/data/shalom-agencies.json`, una copia local de la fuente oficial. Para actualizarla:

```bash
node scripts/sync-shalom-agencies.mjs
node scripts/sync-shalom-agencies.mjs --check
```

Solo se incluyen agencias peruanas que la API marca como destino (`destino: 1`). La cobertura puede cambiar; el 7 de noviembre de 2026 la fuente devuelve 489 destinos en 24 departamentos y marca las oficinas de Ucayali como no disponibles para destino. Esto no confirma el cierre de esas oficinas. Los pedidos existentes conservan la agencia que se registró al comprar. La actualización debe incorporarse a una nueva publicación de la web.

La búsqueda de calzado se realiza por código o nombre; se retiró la búsqueda por cámara y foto.
