# Centro de llamadas: Microsoft Teams

Ruta: `/admin-pedidos/llamadas`. Disponible para propietario, administración y trabajadores activos mediante las sesiones existentes. Los clientes y visitantes deben iniciar sesión administrativa. Hay enlaces desde administración, equipo, pedidos y pedidos móviles.

Las reuniones usan Microsoft Teams en su aplicación o en otra pestaña. RAHY organiza y guarda enlaces de reunión; no integra un iframe de Teams ni accede al micrófono/cámara. Se retiraron el script, los identificadores y los mensajes de Jitsi. `CALLS_ROOM_SECRET` ya no se utiliza.

## Uso

1. El propietario entra con su cuenta RAHY y selecciona Todo el equipo, Ventas y pedidos o Sala de reuniones.
2. Pulsa «Abrir Teams para crear reunión», inicia sesión en Microsoft y crea una reunión desde Reunirse o Calendario. Copia el enlace de acceso que genera Teams.
3. Pega el enlace en RAHY y pulsa «Guardar enlace para el equipo». El servidor admite únicamente enlaces HTTPS de reunión en dominios permitidos de Microsoft; no acepta enlaces de acceso de otros proveedores ni URLs de redirección arbitrarias.
4. Abre la reunión guardada con la misma cuenta Microsoft que la creó. Ser propietario en RAHY no equivale a ser organizador en Microsoft: ese rol lo determina Teams.
5. Copia la invitación al equipo y compártela, por ejemplo pegándola en Documentos y mensajes. La invitación contiene una URL de RAHY con la sala seleccionada. El inicio de sesión conserva esa sala incluso tras un error de contraseña.
6. Los trabajadores pulsan «Actualizar reuniones» para consultar los cambios y «Unirse en Teams» cuando exista un enlace publicado. Teams ofrece sus opciones de aplicación/navegador y aplica sus reglas de admisión.

Solo el propietario puede publicar, reemplazar o retirar los enlaces. Retirar un enlace de RAHY no termina la llamada ni invalida copias del enlace de Teams. El sistema no afirma que una reunión esté activa solo porque se abra Teams o se guarde su URL. Los cambios sin guardar bloquean la copia de invitaciones para evitar compartir una sala con un enlace anterior por error.

## Configuración de servidor

La tabla `rahy_team_calls` conserva hasta tres enlaces, sus versiones y fecha de actualización. Se prepara con el flujo administrativo de `scripts/provision-database.ts`; el rol `rahy_web_runtime` recibe SELECT, INSERT y UPDATE, sin DELETE. En `DATABASE_SCHEMA_MODE=provisioned`, las solicitudes de la aplicación solo verifican el esquema y no crean tablas. La migración debe aplicarse antes de publicar. La implementación no ejecuta migraciones contra producción.

Las API de listado, apertura y guardado comprueban sesión y permisos en cada petición y envían `Cache-Control: private, no-store`. Los saltos a Teams se validan en servidor contra dominios/rutas de reunión permitidos y no revelan el referente de RAHY. El guardado usa control de versión para evitar que dos pestañas sobrescriban cambios sin avisar. No se siguen enlaces desde el servidor, no se solicitan tokens de Microsoft y no se guardan contraseñas Microsoft.

No requiere credenciales de Microsoft Graph para este flujo. La API Graph `onlineMeetings` no admite cuentas Microsoft personales. Automatizar la creación para una cuenta de trabajo/estudios requiere registrar y autorizar una aplicación Microsoft Entra con permisos de reuniones; esta implementación no simula esa conexión ni depende de ella.

## Documentos y mensajes internos

«Documentos y mensajes» admite mensajes de hasta 2000 caracteres y archivos de hasta 20 MiB: PDF, Word, Excel, PowerPoint, texto, CSV, imágenes, audio, video y ZIP. Es común a las tres salas, persiste después de las llamadas y se actualiza manualmente. Ver envíos anteriores carga páginas de 30 registros.

Los mensajes y metadatos permanecen en `rahy_team_files`; los archivos usan Vercel Blob privado con `BLOB_PRIVATE_READ_WRITE_TOKEN`. `/api/admin/team-files` verifica la sesión administrativa en cada listado, envío y descarga. Las descargas son adjuntos sin caché. Los archivos de RAHY no se envían automáticamente a Teams o OneDrive; las copias descargadas quedan en el dispositivo del destinatario.

Si falla el listado, revisar en servidor la conexión, el esquema y los privilegios de `rahy_team_files`. Cambiar el proveedor de llamadas no repara por sí mismo una migración pendiente de documentos.

## Verificación

En un entorno aislado, verificar el esquema y los permisos del rol de aplicación. Crear una reunión real con la cuenta Microsoft del propietario; publicar y reemplazar el enlace; entrar como trabajador desde otra sesión y comprobar audio, video y pantalla en Teams. Probar invitación tras cerrar sesión, enlace ausente, enlaces inválidos y cambio concurrente desde dos pestañas. Verificar que visitantes/clientes no puedan listar ni abrir reuniones y que un trabajador no pueda guardar enlaces mediante la API. Retirar el enlace y comprobar que se oculta el acceso de RAHY sin declarar terminada la reunión de Teams.

Fuentes oficiales: [crear una reunión en Teams personal](https://support.microsoft.com/en-us/teams/personal/meetings-calls/create-a-meeting-in-microsoft-teams-personal), [crear reuniones con Microsoft Graph y cuentas admitidas](https://learn.microsoft.com/en-us/graph/api/application-post-onlinemeetings?view=graph-rest-1.0).
