# Publicar RAHY en Vercel

Esta carpeta reemplaza la versión anterior del repositorio. Conserva el catálogo, el carrito, el checkout, los comprobantes y `/admin-pedidos`.

## 1. Reemplazar el repositorio

1. Copia todo el contenido de esta carpeta.
2. Abre `RAHY-Calzado-Peru-GitHub` en tu Escritorio.
3. Sustituye sus archivos por estos.
4. En GitHub Desktop escribe `Adaptación para Vercel`.
5. Pulsa **Commit to main** y después **Push origin**.

## 2. Crear la base de datos

En Vercel abre el proyecto y entra a **Storage**. Crea una base de datos Postgres/Neon y conéctala al proyecto. Vercel debe crear la variable `DATABASE_URL`.

## 3. Crear almacenamiento de fotos

En **Storage**, crea un almacén **Blob** y conéctalo al proyecto. Vercel debe crear `BLOB_READ_WRITE_TOKEN`.

## 4. Proteger los pedidos

En **Settings → Environment Variables**, crea:

- Nombre: `ADMIN_PASSWORD`
- Valor: una contraseña privada y difícil de adivinar.
- Entornos: Production, Preview y Development.

## Enviar códigos desde Gmail (sin dominio propio)

Para la cuenta remitente `royceramirez0409@gmail.com`:

1. En esa cuenta de Google, activa la verificación en dos pasos.
2. Abre https://myaccount.google.com/apppasswords y crea una contraseña de aplicación llamada “RAHY”. Algunas cuentas no permiten esta opción.
3. En Vercel → Settings → Environment Variables, agrega para Production:
   - `GMAIL_USER`: `royceramirez0409@gmail.com`.
   - `GMAIL_APP_PASSWORD`: la contraseña de aplicación generada por Google, no la contraseña habitual del correo.
4. Mantén el secreto de sesión actual (`CUSTOMER_SESSION_SECRET` o `ADMIN_PASSWORD`).
5. Publica estos cambios y haz un nuevo despliegue para cargar las variables.
6. Prueba la recuperación con otro cliente registrado y comprueba que puede entrar con su nueva contraseña.

Con las variables Gmail presentes, el envío usa Gmail y no necesita `EMAIL_FROM` ni Resend. Si solo configuras una variable Gmail, el envío queda pendiente hasta completar ambas. Sin variables Gmail se mantiene el envío por Resend.

No compartas la contraseña de aplicación ni la guardes en Git. Google puede bloquear conexiones o limitar el volumen de envío; si cambias la contraseña de la cuenta Google, crea otra contraseña de aplicación. Los reenvíos de códigos tienen una espera de un minuto por cuenta.

Referencia: https://support.google.com/accounts/answer/185833?hl=es

## 5. Activar códigos de recuperación por correo

La opción **¿OLVIDASTE TU CONTRASEÑA?** envía un código de 6 números al correo registrado por el cliente. Para habilitar el envío:

1. Crea una cuenta en Resend y verifica el dominio desde el que enviarás los correos.
2. Crea estas variables en **Settings → Environment Variables** para Production, Preview y Development:
	- `RESEND_API_KEY`: tu clave privada de Resend.
	- `EMAIL_FROM`: por ejemplo `RAHY Perú <no-reply@tudominio.com>`.
	- `CUSTOMER_SESSION_SECRET`: una cadena larga y aleatoria para proteger las sesiones.
3. No uses `onboarding@resend.dev` para clientes reales: ese remitente solo permite enviar al correo de tu propia cuenta de Resend.
4. En [Domains de Resend](https://resend.com/domains), agrega un dominio que controles y copia los registros DNS que te indique Resend al proveedor de tu dominio. Espera a que el envío figure como verificado. No puedes verificar un correo de Gmail ni el dominio compartido `vercel.app`.
5. `EMAIL_FROM` debe usar ese dominio verificado; el cliente puede recibir el código en Gmail, Outlook u otro proveedor. Guarda la clave directamente en Vercel, nunca en el código ni en el chat.
6. Haz un nuevo despliegue después de guardar las variables.

### Comprobar la recuperación

1. Registra una cuenta de prueba con un correo al que tengas acceso y cierra sesión.
2. En **¿OLVIDASTE TU CONTRASEÑA?**, introduce ese correo y solicita el código.
3. Revisa la bandeja de entrada y spam. El código dura 10 minutos y admite hasta 5 intentos.
4. Introduce el código y una contraseña nueva de al menos 8 caracteres.
5. Comprueba que puedes iniciar sesión con la nueva contraseña y que la anterior ya no funciona.
6. Comprueba que el código utilizado no permite otro cambio. Si vence, usa **SOLICITAR OTRO CÓDIGO O CAMBIAR CORREO**.

Si no llega el correo, revisa el estado del envío en Resend y los registros de Vercel. Un mensaje de éxito para un correo no registrado es intencional: evita revelar qué personas tienen cuenta.

Referencia: [verificación de dominios en Resend](https://resend.com/docs/dashboard/domains/introduction).

## 6. Desplegar

Abre **Deployments** y pulsa **Redeploy** si Vercel no inicia el despliegue automáticamente. La tienda estará en la raíz y los pedidos en `/admin-pedidos`.

No publiques ni compartas `ADMIN_PASSWORD`, `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `RESEND_API_KEY` ni `CUSTOMER_SESSION_SECRET`.

## Panel del propietario

El apartado **Mi cuenta → Administrador** abre `/administrador`. Solo permite la sesión firmada del cliente cuyo ID coincide con `OWNER_CUSTOMER_ID` y cuyo correo es `royceramirez0409@gmail.com`.

Configuración única:

1. Asegúrate de que tu cuenta RAHY existe y puedes iniciar sesión con ella.
2. Desde la consola SQL de tu base de datos Neon, consulta:

```sql
SELECT id, email FROM rahy_customers
WHERE LOWER(email) = 'royceramirez0409@gmail.com';
```

3. Guarda ese `id` en Vercel como `OWNER_CUSTOMER_ID`, entorno Production.
4. Publica los cambios, despliega y vuelve a iniciar sesión en RAHY.

Esta vinculación es necesaria porque el registro de clientes no verifica el correo. No se conceden permisos administrativos solo por escribir el correo del propietario al registrarse. No uses el ID de otra cuenta.

El panel muestra el historial completo: registros, clientes con pedidos, recurrentes, pares pedidos, valor de pedidos, saldo pendiente y pedidos sin entregar. Excluye cancelados, anulados y devueltos. El ranking usa el vínculo customer_id; no atribuye pedidos antiguos por coincidencias de nombre o DNI. El valor de pedidos no equivale a ingresos cobrados. “Gestionar pedidos” conserva la autenticación del administrador de pedidos existente.

## Cuentas de trabajadores

Entra con tu cuenta de propietario a **Administrador → Equipo y permisos**. Crea cada cuenta con nombre, correo, una contraseña de al menos 12 caracteres y su perfil:

- **Trabajador**: consulta los pedidos y comprobantes, registra pedidos, actualiza sus datos, estados y pagos. No elimina pedidos, no modifica inventario ni descarga el Excel.
- **Encargado**: también elimina pedidos, modifica inventario y exporta datos.
- Solo la cuenta de propietario vinculada con OWNER_CUSTOMER_ID administra el equipo.

Las cuentas de trabajadores son distintas de las cuentas de clientes. Entran por /admin-login usando su correo y contraseña. Las sesiones duran 8 horas y se invalidan al desactivar una cuenta o cerrar sesión. El nombre del trabajador se asigna automáticamente a los pedidos nuevos que registra. El historial completo de autores de cada modificación no está implementado en esta entrega.

La clave ADMIN_PASSWORD existente sigue funcionando mediante “Acceso con clave administrativa existente”. Resérvala para el propietario; quienes la conozcan conservan acceso completo. Si antes la compartiste, cámbiala en Vercel después de crear las cuentas individuales y vuelve a desplegar. Los controles de eliminar pedidos, gestionar inventario y descargar Excel se ocultan a los trabajadores; el servidor también rechaza esas operaciones.

Las tablas rahy_staff y rahy_staff_sessions se crean al abrir la gestión del equipo o iniciar sesión como trabajador. No hace falta ejecutar SQL manual.

## Historial por trabajador y anulación de pedidos

- En **Panel de pedidos → Historial y anulaciones** puedes consultar los últimos 100 eventos o buscar por número exacto de pedido.
- El historial guarda autor, fecha, campos anteriores y nuevos. Identifica trabajadores por su sesión, al propietario por su cuenta vinculada y el acceso antiguo como “Acceso con clave administrativa compartida”.
- El registro comienza al activar esta versión. Los cambios desde otros procesos figuran como “Sistema / origen no identificado”; no se atribuyen acciones antiguas a trabajadores.
- **Anular pedido** sustituye la eliminación permanente y requiere un motivo de 10 a 500 caracteres. Solo propietario, encargado o acceso administrativo antiguo pueden hacerlo.
- Los pedidos anulados salen de la lista activa y siguen en el archivo, con comprobantes, importes y saldo conservados. No se ejecutan reembolsos.
- La reposición de stock es opcional, solo para pedidos empacados, y requiere confirmar que los productos están disponibles. La actualización es atómica y no se repite al reenviar la anulación. No se crean variantes de inventario nuevas.
- Un pedido anulado no admite modificaciones. Las anulaciones no se pueden revertir desde el panel.
- Se crean automáticamente las columnas cancelled_at y cancellation_reason, la tabla rahy_order_audit y un trigger PostgreSQL. El trigger impide borrar pedidos y modificar pedidos anulados, también desde otros procesos. El historial queda unido a la misma transacción del cambio.
- Tras desplegar, prueba primero con un pedido de prueba: modificar saldo, comprobar autor/antes/después, anular y revisar stock y archivo.

Prueba de integración aislada (no usa la base de producción): instala @electric-sql/pglite en un directorio temporal y ejecuta tests/order-audit.integration.mjs con PGLITE_TEST_MODULE apuntando a su dist/index.js.

## Login después de migrar a Cloudflare/OpenNext

Configura en el Worker las variables de ejecución (no únicamente las de build):
- `DATABASE_URL`: conexión PostgreSQL de Neon, como secreto.
- `CUSTOMER_SESSION_SECRET`: secreto de firma de cookies. Conserva el valor anterior para conservar sesiones. Se mantiene `ADMIN_PASSWORD` como alternativa por compatibilidad.
- `OWNER_CUSTOMER_ID`: identificador del propietario; su ausencia no impide el login del cliente, pero no concede administración.

No uses prefijos `NEXT_PUBLIC_` para estos valores ni los publiques en Git.
OpenNext permite leer las variables de ejecución mediante `process.env`.
La API usa el cliente HTTP `neon()` de `@neondatabase/serverless`; no necesita un pool TCP.
Conserva `nodejs_compat` para `node:crypto`. Los hashes scrypt existentes se mantienen.

El login responde 400 a datos inválidos, 401 a credenciales incorrectas, 409 a cuentas duplicadas,
503 a configuración incompleta o fallo de datos y 500 a fallos inesperados de sesión.
Los fallos de plataforma que impiden ejecutar el Worker no pueden ser capturados por la API;
el formulario también maneja respuestas vacías o no JSON con un mensaje comprensible.

## Compilación actual para Cloudflare Workers

El alojamiento actual usa Cloudflare Workers con OpenNext; Neon sigue siendo la base de datos.
Las versiones del adaptador y Wrangler están fijadas en package-lock.json.

- Instalar: `npm ci`.
- Generar el Worker: `npm run build:cloudflare`.
- Probar localmente el Worker generado: `npm run preview:cloudflare`.
- Publicar el Worker generado: `npm run deploy:cloudflare`.

El comando de publicación conserva las variables configuradas en el panel mediante
`--keep-vars`. Los secretos se configuran en el Worker, nunca en el repositorio.
Los archivos de comprobantes existentes siguen usando su almacenamiento actual;
este cambio de compilación no migra ni elimina documentos.
