# Centro de llamadas del equipo

Ruta: `/admin-pedidos/llamadas`. Disponible para propietario, administración y trabajadores activos mediante las sesiones existentes. Los clientes y visitantes deben iniciar sesión administrativa. Hay enlaces en el resumen del propietario, Equipo y permisos, pedidos y pedidos móviles.

Las tres salas utilizan la API integrada de Jitsi Meet: audio, video, chat y pantalla compartida según las capacidades del navegador. No realiza llamadas a números telefónicos. Los controles de cámara y micrófono comienzan apagados; el servicio solo se carga al pulsar Entrar. Salir o abandonar la página destruye la instancia y libera la llamada integrada. Si se abre otra pestaña, hay que salir también de ella.

## Configuración

- Configurar `CALLS_ROOM_SECRET` en el servidor con un valor aleatorio de al menos 32 bytes. Usar el mismo valor en todas las instancias del entorno. No usar un prefijo `NEXT_PUBLIC_`.
- Por compatibilidad, si no existe se utiliza `ADMIN_PASSWORD`. Si ambos faltan, se muestra un estado de configuración pendiente y no se genera ninguna sala pública predecible.
- Los identificadores se derivan mediante HMAC-SHA256, con 160 bits del resultado. Rotar el secreto cambia los enlaces de las tres salas; avisar al equipo y recargar las páginas abiertas. Las reuniones anteriores en Jitsi no se cierran al rotar el secreto.
- No requiere tablas nuevas ni credenciales de Zoom. Requiere internet y HTTPS en producción (localhost sirve para desarrollo).
- La excepción `Permissions-Policy` de esta ruta habilita cámara, micrófono y pantalla para el sitio y `https://meet.jit.si`. El resto conserva la política existente. Se envía `Cache-Control: private, no-store` para esta página.

## Uso y límites

1. Entrar al centro desde el panel y elegir la misma sala que los compañeros.
2. RAHY identifica al propietario mediante `ownerRequest` en el servidor y le muestra «Tu cuenta: propietario · Anfitrión de RAHY». Solo esa vista tiene «1. Iniciar sala» y «2. Copiar invitación al equipo». El acceso administrativo compartido y los perfiles de encargado/trabajador no reciben esos controles. `/api/owner/calls/start` verifica de nuevo la identidad del propietario antes de redirigir a la sala seleccionada; no admite URLs de destino arbitrarias.
3. El propietario pulsa «1. Iniciar sala» e inicia sesión con los proveedores admitidos por Jitsi. Mantiene esa pestaña abierta durante la reunión y participa desde ella para evitar conectar su micrófono dos veces. Se abre la autenticación de Jitsi; RAHY no presenta la reunión como iniciada solo por haber abierto el enlace.
4. El propietario copia la invitación y la comparte con el personal, por ejemplo pegándola en Documentos y mensajes. El texto incluye el nombre de sala y un enlace a RAHY con `?sala=equipo`, `ventas` o `reunion`; no incluye el identificador privado del proveedor. Ese enlace selecciona la sala correcta. Si el invitado necesita iniciar sesión, el flujo administrativo conserva la sala incluso tras un error de contraseña. La invitación no envía mensajes externos automáticamente.
5. Los integrantes ven «Unirse a la sala», escriben su nombre y eligen si quieren solo audio. Si el anfitrión no ha iniciado, se les indica que esperen al propietario. Activar micrófono/cámara desde los controles de Jitsi y permitirlos en el navegador.
6. Compartir el acceso a la página RAHY permite exigir el inicio de sesión del personal. Los enlaces directos de Jitsi son enlaces de acceso: quien los tenga puede intentar entrar. El anfitrión debe utilizar contraseña o sala de espera para controlar la admisión. La sesión de RAHY no constituye autenticación dentro de Jitsi ni expulsa a alguien de una reunión ya abierta.

El audio y video los presta Jitsi Meet, un servicio externo sujeto a su disponibilidad y condiciones. La aplicación no guarda grabaciones, historial ni presencia de participantes. La autenticación obligatoria del anfitrión requiere usar la pestaña de Jitsi. El rol de propietario controla los botones y el acceso de anfitrión dentro de RAHY; no concede ni restringe por sí mismo la moderación del servicio público Jitsi. Para asignar automáticamente al propietario como moderador en el proveedor, omitir otro inicio de sesión y restringir la creación de reuniones a su identidad se requiere una instancia privada autenticada o un proveedor con tokens y credenciales de servidor. No se simula esa autorización con parámetros del navegador.

Los eventos de autenticación o contraseña requeridas se muestran como instrucciones, no como fallos de carga. Los demás eventos no fatales no sobrescriben el estado de la reunión; los errores fatales conservan un aviso con opciones de recuperación. Un único estado de aviso evita mostrar a la vez mensajes contradictorios. El encabezado del centro usa posición estática para no tapar las instrucciones al desplazarse.

Documentación oficial: [API integrada](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/) y [autenticación del anfitrión](https://jitsi.org/blog/authentication-on-meet-jit-si/).

## Comprobación manual con dos personas

Abrir propietario y trabajador en navegadores distintos. Entrar a la misma sala, autenticar al anfitrión y comprobar audio bidireccional, video, chat y pantalla compartida. Salir y verificar que el navegador deje de usar cámara/micrófono. Comprobar otra sala, modo solo audio y móvil. Con una sesión de cliente o sin sesión, verificar que la ruta redirija al acceso administrativo. Repetir en HTTPS tras publicar para verificar los permisos efectivos del entorno.

## Documentos y mensajes internos

El espacio «Documentos y mensajes» permite enviar mensajes de hasta 2000 caracteres, archivos de hasta 20 MiB o ambos. Es común a las tres salas y no depende de una reunión activa. Admite PDF, Word, Excel, PowerPoint, texto, CSV, imágenes habituales, audio, video y ZIP. Usa Actualizar para consultar los nuevos envíos; Ver envíos anteriores carga páginas de 30 registros.

Los mensajes y metadatos quedan en `rahy_team_files`. Los archivos se almacenan con acceso privado en Vercel Blob usando la variable de servidor existente `BLOB_PRIVATE_READ_WRITE_TOKEN`, sin URLs públicas ni credenciales en las respuestas. La API `/api/admin/team-files` verifica la sesión administrativa en cada listado, envío y descarga; una cuenta de cliente no tiene acceso. Las descargas se fuerzan como archivos adjuntos y no se cachean. La identidad del remitente procede de la sesión, no del formulario. Las copias ya descargadas quedan en el dispositivo de quien las recibió.

La migración está integrada en `scripts/provision-database.ts` y los privilegios del rol `rahy_web_runtime` incluyen solo SELECT e INSERT para esta tabla. Aplicar mediante el flujo administrativo existente después de verificar en un entorno aislado. En modo `DATABASE_SCHEMA_MODE=provisioned` la aplicación no crea tablas. No se ha aplicado una migración a producción como parte de la implementación local.

Verificación adicional: enviar un PDF con mensaje desde un trabajador; actualizar desde otra sesión del equipo y descargarlo. Probar mensajes sin adjunto, paginación, archivo vacío, tamaño excesivo, formato no admitido y un fallo de almacenamiento. Intentar listar y descargar sin sesión, con sesión de cliente y con un trabajador desactivado; todos deben denegarse antes de leer archivos o metadatos.
