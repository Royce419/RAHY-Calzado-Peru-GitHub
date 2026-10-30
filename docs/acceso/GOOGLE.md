# Acceso de clientes con Google

La integración conserva las cuentas, contraseñas, permisos y sesiones actuales. No utiliza GitHub ni Neon Auth.

## Configuración

En Google Cloud Console, configura Google Auth Platform para la tienda y crea un cliente OAuth de tipo **Aplicación web**. Para permitir clientes externos, configura la audiencia externa y publica la aplicación cuando corresponda; durante las pruebas, solo podrán entrar los usuarios de prueba autorizados.

Registra esta URI de redirección autorizada, exactamente:

```text
https://rahy-peru.com/api/customer/google/callback
```

Configura como secretos del Worker `rahy-peru`:

- `GOOGLE_CLIENT_ID`: identificador del cliente OAuth.
- `GOOGLE_CLIENT_SECRET`: secreto del cliente OAuth. No incluirlo en Git ni en mensajes.
- `GOOGLE_REDIRECT_URI`: opcional; por defecto usa la URI anterior. Para desarrollo local, registra una URI local adicional y configura esta variable con la misma URI.

Utiliza `npx wrangler secret put NOMBRE` para ingresar cada valor de forma interactiva. En desarrollo local, usa `.env.local`, que no debe versionarse. El botón se muestra únicamente cuando están configurados el identificador y el secreto.

Aplica `npm run db:migrate` antes del despliegue. La migración agrega `google_sub` y un índice único a `rahy_customers`; no elimina datos. Después ejecuta `npm run build:cloudflare` y `npm run deploy:cloudflare`.

## Comportamiento

- Se solicitan únicamente identidad, correo y perfil. El código se intercambia en el servidor con PKCE y estado vinculado al navegador mediante una cookie cifrada de diez minutos.
- El correo debe estar verificado por Google. Se guarda el identificador estable `sub`, nunca los tokens de Google.
- Una cuenta existente solo se vincula automáticamente por correo cuando Google es la autoridad sobre él: Gmail o Google Workspace con `hd`. Para otros correos, el cliente debe seguir usando su contraseña si ya existe una cuenta.
- El registro nuevo pide nombre, DNI y teléfono después de verificar Google. No exige crear una contraseña; posteriormente puede establecerla mediante recuperación por correo.
- Las direcciones reservadas del propietario no pueden crear cuentas nuevas por este flujo. Las cuentas existentes conservan sus permisos.
- Las sesiones nuevas utilizan el sistema actual y también se cierran con el botón del propietario «Cerrar todas las sesiones».

## Verificación antes de habilitar

Probar con las credenciales de Google: registro nuevo, regreso a una cuenta vinculada, vinculación de Gmail existente, cancelación, rechazo de estado inválido y cierre total de sesiones. Comprobar que el usuario nuevo solo recibe permisos de cliente.

Documentación de Google: https://developers.google.com/identity/openid-connect/openid-connect
