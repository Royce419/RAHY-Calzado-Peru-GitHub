# Respaldo cifrado de la base de datos

Configurado el 9 de octubre de 2026. El primer respaldo se restauró en una base temporal local: 11 tablas y 977 pedidos. La base de producción no se modifica.

La primera ejecución del LaunchAgent también terminó correctamente: creó otro respaldo cifrado y restauró 11 tablas y 977 pedidos desde su ubicación independiente.

## Operación

`npm run backup:verify` crea una copia PostgreSQL consistente, la cifra con AES-256-GCM y comprueba su restauración. `npm run backup:database` crea la copia sin iniciar la restauración local.

El LaunchAgent `com.rahy.database-backup` ejecuta la copia con restauración de prueba al cargar la sesión y cada 86400 segundos. Está instalado en `~/Library/LaunchAgents/com.rahy.database-backup.plist`. Solo funciona mientras esta Mac puede ejecutar la tarea y acceder a Internet; no es un respaldo independiente del equipo. Si cambia la ruta del proyecto o de Node, reinstalar con `node scripts/install-backup-schedule.mjs`.

Las copias manuales están en `.local-security/backups/`; su clave está en `.local-security/keys/database.key`. La tarea automática usa una instalación independiente en `~/Library/Application Support/RAHYBackups/`, con respaldos, clave y registros bajo `.local-security/`. Esto evita depender del acceso de launchd al Escritorio o de descargas de iCloud. La conexión se guarda únicamente en su `.env.local`, con permisos 600, y debe actualizarse al rotar la credencial de la base.

Las claves y archivos cifrados tienen permisos 600. Las carpetas de almacenamiento tienen permisos 700 y se excluyen de Git, ESLint y el explorador de VS Code en el proyecto. No se aplica borrado automático de copias. La clave inicial se conserva en ambas instalaciones para permitir comprobar las copias creadas antes de instalar la tarea.

Conservar otra copia segura de la clave en una ubicación separada: sin ella no se pueden recuperar los respaldos. Todavía falta una copia fuera de esta Mac para cubrir pérdida, daño o robo del equipo.

## Comprobar un respaldo existente

```sh
node scripts/backup-database.mjs --check .local-security/backups/rahy-FECHA.dump.aes
```

Este comando descifra el archivo en una carpeta temporal protegida, restaura en un servidor PostgreSQL aislado en localhost y borra la copia temporal al finalizar. No conecta a producción. Una alteración del archivo o una clave incorrecta impide descifrarlo.

Las herramientas provienen de Postgres.app 2.9.6, PostgreSQL 18.6. El SHA-256 del instalador se comparó con el digest del activo oficial de GitHub: `9fc7d0dc08cf46dfd94bb32cbaaad81b41b37847a42d6dcb2f9fbd292813defb`.

## Estado de comprobantes privados

La sesión de Chrome permitió localizar los almacenes `rahy-comprobantes-public` y `rahy-comprobantes` (privado). La credencial API local devolvió 403 y el Worker solo tiene `BLOB_PUBLIC_READ_WRITE_TOKEN`. Pendiente de configurar el token existente del almacén privado. No se cambió la carga de comprobantes ni se eliminaron archivos públicos: primero se necesita la credencial y una migración comprobada. El catálogo debe conservar su acceso público.
