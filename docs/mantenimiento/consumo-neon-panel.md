# Consumo de Neon en el panel del propietario

Sección: `/administrador#consumo-neon`. API privada: `/api/owner/consumption`.

Consulta `GET https://console.neon.tech/api/v2/consumption_history/v2/projects`, con granularidad diaria y filtro al proyecto de RAHY. No ejecuta consultas de métricas contra Postgres. La autorización del propietario sigue usando la comprobación de sesión existente de RAHY. La API no devuelve credenciales ni respuestas sin filtrar de Neon.

## Configuración

- `NEON_CONSUMPTION_API_KEY`: secreto en Cloudflare Workers, nunca `NEXT_PUBLIC_*`, Git ni texto del chat. Preferir clave limitada al proyecto. No reutilizar la cadena de conexión de Postgres.
- `NEON_CONSUMPTION_ORG_ID` y `NEON_CONSUMPTION_PROJECT_ID`: identificadores configurados en `wrangler.jsonc`.
- `NEON_CONSUMPTION_COMPUTE_RATE`: tarifa opcional en USD/CU-h. Referencia inicial: 0.106200754 del recibo previo del usuario. Revisar si cambia el precio contratado.

Guardar la clave con `npx wrangler secret put NEON_CONSUMPTION_API_KEY` desde una terminal interactiva o mediante el campo de secretos del Worker `rahy-peru`. Introducirla en el prompt oculto; no incluirla como argumento de shell. La clave debe poder consultar el endpoint de consumo v2 de la organización con filtro al proyecto. Si Neon rechaza el alcance, no ampliar permisos automáticamente.

## Interpretación

Importes **estimados**, no factura: CU-segundos / 3600 × tarifa de cómputo; byte-mes / 1e9 × 0.35 USD para almacenamiento y snapshots; historial × 0.20 USD. No se vuelven a prorratear los byte-mes que ya vienen medidos por Neon. No incluye impuestos, descuentos, red, ramas extra, funciones ni otros proveedores. El presupuesto de 5 USD se compara con esta estimación parcial; confirmar el total facturado y las alertas en Neon.

Los intervalos diarios siguen UTC para coincidir con el proveedor; la fecha de consulta aparece en hora de Lima. Se muestran solo intervalos recibidos, sin rellenar datos faltantes con ceros. Al cambiar de mes se descarta la caché anterior. La caché de 15 minutos y las solicitudes simultáneas compartidas viven en la instancia del servidor, no son una tarea programada ni un historial propio. La interfaz consulta al abrir o mediante botón; no agrega polling periódico.

Sin credencial, se muestra conexión pendiente. Un fallo del proveedor muestra error y conserva la última lectura visible, señalada como posiblemente desactualizada. No se inventa un importe con el saldo de una captura anterior.

Fuentes: https://neon.com/docs/guides/consumption-metrics y https://neon.com/docs/manage/api-keys

Verificación: pruebas de conversiones, umbrales, datos vacíos o inválidos, configuración ausente y autorización; TypeScript y compilación de producción.

## Conexión limitada al proyecto

La prueba real confirmó que Neon rechaza el historial v2 con una clave Project-scoped (HTTP 403). En ese caso el servidor consulta `/projects/{project_id}` y usa `compute_time_seconds` del período de consumo vigente. Muestra únicamente una estimación de cómputo mensual con barra frente al presupuesto; no crea puntos diarios ni suma almacenamiento o historial como si fueran cero. Estas métricas aproximadas pueden diferir de las de facturación. No se ampliaron los permisos a la organización.

## Ahorro aplicado el 3 de noviembre de 2026

- Lista de pedidos: datos iniciales del servidor; el hook solo consulta mediante el botón Actualizar pedidos. No consulta por temporizador, foco, conexión o interacción.
- Notificaciones, pendientes y almacenamiento: una consulta al abrir y actualización manual. Se retiraron temporizadores y consultas por cambios de visibilidad.
- Seguimiento de usuarios conectados: desactivado. El layout ya no monta el heartbeat. POST /api/presence responde 204 sin leer sesiones ni escribir en Postgres, incluso para clientes antiguos. GET /api/owner/presence responde 410 sin consultar Postgres. Se conservan los datos históricos existentes.
- La gráfica de consumo mantiene consulta inicial y manual, con caché del servidor de 15 minutos. El catálogo público conserva su caché y sincronización existente.

Verificación: pruebas de actualización manual y cancelación de pedidos, endpoints retirados y registro de pedido rápido con datos en memoria; TypeScript y compilación de producción. El ahorro final depende del tráfico y debe compararse con intervalos equivalentes después del cambio; no se garantiza un máximo de US$5.
