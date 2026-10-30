# Microsoft y código por correo

## Código por correo

El acceso de `/mi-cuenta/acceso` sirve para cuentas existentes y para nuevos clientes. Usa el remitente ya configurado para recuperación (`GMAIL_USER` y `GMAIL_APP_PASSWORD`, o `RESEND_API_KEY` y `EMAIL_FROM`) con un asunto específico para iniciar sesión.

Los códigos tienen seis números, vencen en diez minutos, permiten cinco intentos y se consumen una sola vez. Se almacena únicamente su HMAC, separado por desafío y correo. El desafío está vinculado al navegador mediante una cookie cifrada. Se limita el envío a uno por minuto por correo y se aplica el límite de solicitudes por dirección IP. Recuperación de contraseña y acceso usan códigos independientes.

El código verifica la propiedad del correo; no modifica contraseñas ni otorga permisos nuevos. Si ya existe la cuenta, se abre una sesión con los permisos existentes. Si es nueva, se piden nombre, DNI y teléfono. No se permite crear cuentas con direcciones reservadas del propietario. Las sesiones utilizan el sistema actual y se revocan con el cierre total.

## Microsoft Entra

Registrar una aplicación web en un directorio administrado para RAHY. Admitir cuentas de cualquier directorio organizativo y cuentas personales Microsoft (Outlook/Hotmail). No registrar RAHY dentro de un directorio universitario ajeno.

URI de redirección web autorizada:

```text
https://rahy-peru.com/api/customer/microsoft/callback
```

Configurar mediante `wrangler secret put`:

- `MICROSOFT_CLIENT_ID`: identificador de aplicación (cliente).
- `MICROSOFT_CLIENT_SECRET`: **valor** del secreto creado, no su identificador. Guardarlo solo en Cloudflare o en `.env.local` para desarrollo. Registrar la fecha de vencimiento y renovarlo antes de que caduque.
- `MICROSOFT_REDIRECT_URI`: opcional; por defecto usa la URI anterior.

Se solicitan solamente `openid email profile`, con autorización por código, estado cifrado y PKCE S256. No se solicitan contactos, correos, archivos ni acceso permanente a Microsoft Graph. El botón solo aparece cuando las credenciales están configuradas.

La identidad se reconoce por `sub`. Para el primer registro o vinculación, el usuario verifica su correo mediante el código de RAHY: un correo devuelto por Microsoft no basta para vincular una cuenta existente. Los accesos posteriores por el mismo `sub` no requieren repetir ese paso. Nunca se almacenan tokens de Microsoft.

Documentación oficial: https://learn.microsoft.com/en-us/entra/identity-platform/userinfo

## Migración, despliegue y validación

`npm run db:migrate` incorpora la columna `microsoft_sub`, su índice único y `rahy_email_access_codes`, con permisos limitados para el rol de la web. Después ejecutar `npm run build:cloudflare` y `npm run deploy:cloudflare`.

Pruebas: `node --import ./tests/helpers/register-ts.mjs --test tests/customer-access.test.mjs tests/google-auth.test.mjs tests/customer-auth.test.mjs tests/database-runtime-role.test.mjs`.

En producción, comprobar la recepción del código con una dirección autorizada por su titular y probar inicio de sesión, registro, código incorrecto/vencido/usado y cierre total. Para Microsoft, comprobar Outlook/Hotmail y un directorio organizativo permitido, cancelación, estado inválido y vinculación inicial con verificación del correo.
