# Correo de ventas en Gmail

El pie de la tienda publica `Rahystyle.pe@gmail.com` como enlace `mailto:`. La cuenta Gmail debe existir y pertenecer al negocio. Usar esta dirección no requiere contratar Google Workspace ni cambiar los DNS de Cloudflare. La lectura integrada sí necesita configurar OAuth y autorizar la cuenta desde Google.

La bandeja está en `/administrador/correo`, accesible desde Correo de ventas en el resumen y en Equipo y permisos. La página y todas las API de correo requieren `ownerRequest`: los trabajadores, encargados, clientes y el acceso con la clave administrativa compartida no reciben acceso por su rol administrativo. Las cuentas reconocidas como propietario por la configuración existente sí pueden consultar la conexión de ventas compartida.

## Configurar antes de publicar

1. En un proyecto de Google Cloud bajo tu control, habilitar Gmail API y crear un cliente OAuth de tipo Aplicación web. Se recomienda un cliente dedicado al correo para separar su configuración del acceso Google de clientes.
2. Registrar exactamente la URI de retorno `https://rahy-peru.com/api/owner/mail/callback`. Para desarrollo local, registrar y configurar otra URI del entorno, por ejemplo `http://localhost:3000/api/owner/mail/callback`.
3. Configurar en el servidor `OWNER_GMAIL_CLIENT_ID` y `OWNER_GMAIL_CLIENT_SECRET`. Se requiere la pareja completa. Si no se proporciona ninguna de las dos, se admite la pareja existente `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`. No se usan contraseñas Gmail ni la contraseña de aplicación SMTP.
4. Configurar `OWNER_GMAIL_REDIRECT_URI` si el entorno no usa la URI de producción predeterminada. `GOOGLE_REDIRECT_URI` conserva su función de acceso de clientes y no se modifica.
5. Configurar `OWNER_GMAIL_ENCRYPTION_KEY` con un secreto aleatorio estable de al menos 32 bytes, solo en servidor. Si se omite, la clave de cifrado deriva del secreto OAuth del cliente mediante SHA-256 con separación de propósito. Rotar la clave o el secreto que la sustituye exige volver a conectar Gmail; no cambiar estos valores entre instancias del mismo entorno.
6. Verificar y aplicar la migración de `rahy_owner_mail` mediante el flujo administrativo existente. El rol `rahy_web_runtime` recibe SELECT, INSERT, UPDATE y DELETE sobre esta tabla de conexión. En modo `DATABASE_SCHEMA_MODE=provisioned` la web no crea tablas.
7. Configurar la pantalla de consentimiento de Google y el scope `https://www.googleapis.com/auth/gmail.readonly`. Google lo clasifica como restringido; completar los requisitos de publicación/verificación aplicables antes de ofrecerlo en producción. Para pruebas, usar las cuentas de prueba admitidas por la configuración de Google. No saltarse advertencias o restricciones de autorización.
8. Publicar, entrar con la cuenta de propietario y pulsar Conectar Gmail. Elegir el Gmail que recibe los mensajes del negocio y autorizar la lectura directamente en Google. Conectar Gmail al asistente de chat no concede acceso a la aplicación desplegada.

El 8 de noviembre de 2026 se habilitó Gmail API en el proyecto Google Cloud `rahy-peru`, se agregó el retorno de correo al cliente web existente y se declaró `gmail.readonly`. Google muestra este permiso como pendiente de verificación. Se conservan las credenciales y el retorno del acceso Google de clientes. Cloudflare ya tiene la pareja `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, que puede reutilizar esta integración.

Con autorización del propietario, la tabla `rahy_owner_mail` y sus permisos para `rahy_web_runtime` se probaron en una rama temporal de Neon y se aplicaron a la rama principal. La rama temporal se eliminó al completar la migración. Esto prepara el almacenamiento cifrado, pero no autoriza el buzón: aún hace falta que su titular conecte `Rahystyle.pe@gmail.com` desde el panel publicado y conceda la lectura en Google. No se han creado credenciales nuevas ni autorizado cuentas reales.

La integración se publicó en Cloudflare en la versión `c0414c27-93ac-40a7-acbf-5c39fe562a2a`. La compilación completa, TypeScript, ESLint del correo y las 13 pruebas del correo pasaron; también pasó la prueba de permisos del rol de base de datos. Se comprobó el enlace público del pie, el acceso de propietario a la bandeja, el rechazo de la API sin sesión y la navegación desde Conectar Gmail hasta la pantalla de contraseña de Google para la cuenta prevista. La autorización y la lectura de mensajes reales siguen pendientes de que su titular complete el acceso y el consentimiento.

En Cloudflare, el cifrado debe recibir explícitamente la codificación `utf8` cuando se pasa una cadena a `cipher.update`. El inicio de OAuth devuelve la URL en JSON para que el cliente navegue después del POST del mismo origen; así conserva la política `form-action 'self'` sin bloquear una redirección de formulario en Chrome.

## Qué se consulta

La consulta fija es `{to:rahystyle.pe@gmail.com deliveredto:rahystyle.pe@gmail.com} -in:spam -in:trash`. No existe búsqueda arbitraria desde el navegador. Las páginas contienen como máximo 15 mensajes; la actualización es manual. Si la dirección es un alias o reenvío hacia una cuenta personal, solo se muestran los mensajes que coinciden con esa consulta.

El permiso de Google es de lectura sobre toda la cuenta Gmail seleccionada; Google no ofrece un scope de Gmail limitado a un solo destinatario. La aplicación restringe los resultados a la consulta de ventas. La vista de detalle requiere un acceso cifrado de diez minutos emitido únicamente para los resultados de esa consulta y vinculado a la conexión actual; no acepta un ID de otro mensaje enviado por el usuario.

Se muestran remitente, asunto, fecha, estado sin leer y texto del mensaje. Abrir un mensaje en la vista de RAHY no marca como leído, no envía correos ni modifica etiquetas. Los HTML se convierten a texto y se muestran escapados, sin ejecutar scripts, iframes ni cargar imágenes remotas. Los adjuntos se enumeran por nombre; se abren y descargan en Gmail mediante el enlace al mensaje. Las respuestas de Google se limitan a 2 MiB y el cuerpo mostrado a 200 000 caracteres.

## Conexión y credenciales

OAuth usa PKCE S256 y state aleatorio, con cookies HttpOnly de diez minutos independientes de las de acceso de clientes. Las credenciales de actualización se cifran con AES-256-GCM, propósito y conexión vinculados; no se devuelven en JSON ni se guardan en localStorage. La base conserva solo la cuenta conectada, el identificador de conexión y la credencial cifrada; no se archivan cuerpos de correo ni adjuntos.

El retorno de Google no guarda directamente la conexión. Como las sesiones de propietario usan SameSite=Strict, una página puente sin datos del buzón (`/administrador/correo/conectado`) completa la navegación. Un POST del mismo origen comprueba de nuevo propietario y la misma sesión que inició OAuth antes de persistir la conexión. Cambiar de cuenta/sesión durante la autorización invalida la finalización.

Todos los listados y lecturas exigen sesión de propietario vigente y envían `Cache-Control: private, no-store`. Las operaciones de conexión/desconexión verifican el origen. La desconexión elimina la credencial almacenada en RAHY e invalida las cookies pendientes; no borra mensajes ni modifica la cuenta Google. Los permisos concedidos a la aplicación pueden retirarse además desde la cuenta Google.

## Verificación

Probar primero con una cuenta de Google de prueba y correo de prueba dirigido a ventas. Comprobar la autorización, retorno con cookies Strict, lectura de texto/HTML, paginación y listado vacío. Verificar que un cliente/trabajador no pueda consultar ni conectar, que un ID ajeno sin acceso firmado sea rechazado, que los accesos de otra conexión o vencidos fallen y que Google siga mostrando el mensaje sin leer tras consultarlo en RAHY. Desconectar y comprobar que la aplicación ya no pueda leer. Reautorizar y verificar el caso de consentimiento cancelado o credenciales revocadas.

Fuentes: [permisos de Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes), [OAuth para aplicaciones web](https://developers.google.com/identity/protocols/oauth2/web-server), [listado y filtros](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list).

La dirección pública y la consulta interna usan una única configuración en `lib/sales-mail.ts`. La migración elimina la antigua restricción de nombre fijo de la tabla de conexión y conserva las filas previas; las lecturas usan únicamente la dirección actual y requieren conectar su cuenta. No se borra ni se modifica una cuenta externa al cambiar el contacto de la página.
