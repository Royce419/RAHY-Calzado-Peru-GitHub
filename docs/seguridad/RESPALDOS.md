# Respaldo cifrado de la base de datos

Configurado el 9 de octubre de 2026. La comprobación más reciente restauró 14 tablas y 977 pedidos, incluida una copia descargada desde Vercel privado. La base de producción no se modifica.

La primera ejecución del LaunchAgent también terminó correctamente: creó otro respaldo cifrado y restauró 11 tablas y 977 pedidos desde su ubicación independiente.

## Operación

`npm run backup:verify` crea una copia PostgreSQL consistente, la cifra con AES-256-GCM y comprueba su restauración. `npm run backup:database` crea la copia sin iniciar la restauración local.

El LaunchAgent `com.rahy.database-backup` ejecuta la copia con restauración de prueba al cargar la sesión y cada 86400 segundos. Está instalado en `~/Library/LaunchAgents/com.rahy.database-backup.plist`. Solo funciona mientras esta Mac puede ejecutar la tarea y acceder a Internet; no es un respaldo independiente del equipo. Si cambia la ruta del proyecto o de Node, reinstalar con `node scripts/install-backup-schedule.mjs --remote-private`.

Las copias manuales están en `.local-security/backups/`; su clave está en `.local-security/keys/database.key`. La tarea automática usa una instalación independiente en `~/Library/Application Support/RAHYBackups/`, con respaldos, clave y registros bajo `.local-security/`. Esto evita depender del acceso de launchd al Escritorio o de descargas de iCloud. La conexión se guarda únicamente en su `.env.local`, con permisos 600, y debe actualizarse al rotar la credencial de la base.

Las claves y archivos cifrados tienen permisos 600. Las carpetas de almacenamiento tienen permisos 700 y se excluyen de Git, ESLint y el explorador de VS Code en el proyecto. No se aplica borrado automático de copias. La clave inicial se conserva en ambas instalaciones para permitir comprobar las copias creadas antes de instalar la tarea.

Las copias cifradas también se guardan en el almacén privado de Vercel `rahy-comprobantes`, bajo `security-backups/database/`. Cada subida se vuelve a descargar con autorización y se compara por tamaño y SHA-256; además se verifica que el acceso anónimo esté bloqueado (403). El manifiesto local y remoto registra la verificación. No se sube la clave de descifrado.

Conservar otra copia segura de `.local-security/keys/database.key` en una ubicación separada (por ejemplo, un USB guardado de forma segura): sin ella no se pueden recuperar los respaldos. La disponibilidad de esta clave en Contraseñas de su iPhone fue confirmada por el propietario (véase el registro de verificación al final). Los archivos están fuera de la Mac, pero su generación diaria depende de que esta Mac pueda ejecutar la tarea y acceder a Internet.

## Comprobar un respaldo existente

```sh
node scripts/backup-database.mjs --check .local-security/backups/rahy-FECHA.dump.aes
```

Este comando descifra el archivo en una carpeta temporal protegida, restaura en un servidor PostgreSQL aislado en localhost y borra la copia temporal al finalizar. No conecta a producción. Una alteración del archivo o una clave incorrecta impide descifrarlo.

Las herramientas provienen de Postgres.app 2.9.6, PostgreSQL 18.6. El SHA-256 del instalador se comparó con el digest del activo oficial de GitHub: `9fc7d0dc08cf46dfd94bb32cbaaad81b41b37847a42d6dcb2f9fbd292813defb`.

## Verificación del almacenamiento externo

El 9 de octubre de 2026 se descargó una copia cifrada desde Vercel y se restauró en PostgreSQL temporal local: 11 tablas y 977 pedidos. La primera ejecución automática con el destino remoto también finalizó con código 0, restauración correcta y acceso anónimo 403. Las pruebas verifican que se rechacen archivos sin cifrar, descargas alteradas o demasiado grandes y destinos accesibles públicamente.

Para enviar manualmente al destino externo:

```sh
RAHY_BACKUP_REMOTE=vercel-private npm run backup:verify
```

Se utiliza `BLOB_PRIVATE_READ_WRITE_TOKEN` de `.env.local`. La instalación automática conserva únicamente este token y `DATABASE_URL` en su archivo de entorno con permisos 600. Si alguno cambia, reinstalar la tarea. No hay borrado automático ni retención limitada: revisar periódicamente el almacenamiento y su consumo.

## Estado de comprobantes privados

La migración y retirada de las copias públicas ya terminó; consultar [COMPROBANTES_PRIVADOS.md](COMPROBANTES_PRIVADOS.md). El catálogo conserva su acceso público.

## Clave preparada para Contraseñas de Apple

El propietario eligió Contraseñas de Apple como destino separado del almacén Vercel. Se comprobó que las claves del proyecto y del runtime diario coinciden (32 bytes). Se preparó `.local-security/recovery/clave-respaldo-para-apple.txt`, con la clave codificada en Base64 y las instrucciones de recuperación; carpeta 700 y archivo 600, excluido de Git. La conversión Base64 se comprobó contra la clave original sin mostrarla en registros ni en el chat.

Pendiente: el propietario debe guardar la clave en Contraseñas y comprobar que el registro esté disponible en su iPhone mediante iCloud Passwords & Keychain. No se considera completada la copia externa solo por crear el archivo local. El texto Base64 debe decodificarse a los 32 bytes originales antes de usarlo como `database.key`.

### Registro guardado en Contraseñas de Apple

El 9 de octubre de 2026, después de que el propietario desbloqueara la app, se creó el registro privado `RAHY — Respaldo de base de datos`, con usuario `Clave AES-256 en las notas`. La clave y las instrucciones están en Notas; el campo Contraseña contiene un texto orientativo y no es la clave. Se comparó el Base64 de las notas con el archivo de recuperación antes y después de guardar. El registro persistido quedó confirmado (225 elementos en la bóveda). Se cerró el archivo de recuperación y se sustituyó el contenido del portapapeles por el título no secreto del registro.

La conservación en Contraseñas de la Mac está completada. Falta confirmar que el mismo registro esté disponible en el iPhone mediante la sincronización de iCloud, para verificar que pueda recuperarse fuera de esta Mac.

### Sincronización al iPhone confirmada por el propietario

El 9 de octubre de 2026, el propietario confirmó que el registro `RAHY — Respaldo de base de datos` se ve en Contraseñas de su iPhone, después de las instrucciones para comprobar sus notas. Queda confirmada por el propietario la disponibilidad de la clave fuera de la Mac, separada del respaldo cifrado almacenado en Vercel. No se solicitó ni recibió una captura o copia de la clave.

## Conexión del respaldo corregida

El 9 de octubre de 2026, la conexión PostgreSQL directa a Neon agotaba el tiempo de espera. Se probó una consulta de solo lectura y después el respaldo completo mediante el transporte WebSocket oficial de Neon. El script usa WSS con validación del certificado TLS hacia el endpoint Neon y un puerto efímero limitado a 127.0.0.1 para pg_dump. El transporte externo permanece cifrado; únicamente el tramo local usa PostgreSQL sin una segunda capa SSL. El puerto se cierra al terminar o fallar. La escucha local no es accesible desde otros equipos; no se cambian reglas del servidor.

El formato sigue siendo un archivo PostgreSQL custom de pg_dump, con snapshot consistente y conexión de solo lectura, cifrado AES-256-GCM y la misma clave existente. No se usa la cuenta limitada de la web para respaldar. Neon utiliza este transporte por defecto; RAHY_BACKUP_TRANSPORT=tcp permite probar explícitamente la conexión directa. Los servidores distintos de Neon conservan la conexión PostgreSQL TLS.

Respaldo comprobado: rahy-2026-10-09T21-29-12.235Z.dump.aes. Restauración local: 14 tablas y 977 pedidos. Subida al almacén privado: 318702 bytes, SHA-256 coincidente, acceso anónimo 403. Se descargó nuevamente la copia privada y se restauró de forma independiente con el mismo resultado.

La instalación diaria se actualizó con el helper de transporte empaquetado y el destino privado de Vercel. Las pruebas cubren destinos no permitidos, escucha solo en loopback y liberación del puerto, además de cifrado y comprobación remota. La prueba de puerto está en tests/neon-backup-tunnel.integration.mjs y necesita permiso para escuchar en localhost.

Referencia del transporte: [driver oficial de Neon](https://github.com/neondatabase/serverless/blob/main/CONFIG.md). La automatización sigue dependiendo de la disponibilidad de esta Mac y de Internet.

La primera ejecución automática actualizada finalizó con código 0, sin errores: respaldo rahy-2026-10-09T21-33-32.389Z.dump.aes, restauración de 14 tablas y 977 pedidos, copia remota verificada y acceso anónimo 403. La tarea quedó cargada para su siguiente ejecución diaria.

## Verificación del 17 de octubre de 2026

Se creó un nuevo respaldo cifrado y se verificó su restauración local: 19 tablas y 991 pedidos. La copia en Vercel privado se descargó y verificó por SHA-256; el acceso anónimo devolvió 403. La tarea diaria existente mantiene un intervalo de 86400 segundos y su última ejecución automática finalizó con código 0. Sigue dependiendo de la disponibilidad de esta Mac y de Internet.

El panel del propietario incluye ahora `Almacenamiento`, con consulta del tamaño real de esta base y avisos visuales al 70 % y 85 %. La referencia autorizada es 1 GB provisional, sin confirmar la cuota contratada. La variable opcional `DATABASE_STORAGE_QUOTA_GB` permite configurar una cuota verificada, en GB decimales. El indicador se actualiza cada 5 minutos mientras el panel está visible; no envía correos ni realiza ampliaciones de pago. El tamaño SQL no incluye el almacenamiento externo de fotografías o comprobantes, ni necesariamente todos los recursos facturados por el proveedor.
