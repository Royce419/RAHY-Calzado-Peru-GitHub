# Revisión de accesos — 9 de octubre de 2026

Revisión de solo lectura de producción y pantallas de proveedores. No se revocaron usuarios, sesiones o integraciones durante esta revisión.

## Panel

Cuatro cuentas activas: Luz y Rahy con rol `manager`; Gabrielita y carlos con rol `operator`. El propietario confirmó conservar las cuatro y sus permisos. La gestión del equipo exige una sesión del propietario. Las siete pruebas de autenticación y permisos del equipo pasan: los operadores no pueden borrar pedidos, exportar datos ni modificar inventario mediante sus rutas restringidas.

En el momento de la consulta había dos sesiones de cliente vigentes y ninguna sesión `admin` o `staff` vigente. Esto es una instantánea de sesiones con `expires_at > NOW()`, no un análisis del historial de accesos.

## GitHub

El repositorio permanece privado. Dos colaboradores directos: `gabrielaatg` y `JamilSec`. El propietario confirmó conservar ambos. Apps instaladas con acceso al repositorio: Cloudflare Workers and Pages, Cursor y Vercel. Las integraciones de infraestructura son necesarias para el flujo existente; se consultó al propietario si Cursor sigue siendo necesario. No se revisaron aún los permisos detallados de cada app, deploy keys, tokens personales, webhooks ni registros de sesiones de la cuenta.

El conector devolvió 404 para el repositorio privado; la revisión de colaboradores y apps se realizó en Chrome, dentro de la cuenta del propietario.

## Vercel y Neon

- Equipo Vercel: un único miembro, el propietario, con rol Owner.
- Organización Neon integrada con Vercel: un único miembro, la cuenta del propietario, con rol Admin. La pantalla indica que la gestión de miembros se realiza desde la integración de Neon Postgres en Vercel.
- Vercel muestra activada la preferencia `Improve models with my data`, cuyo texto permite usar y compartir código y chats para entrenamiento. Se recomendó desactivarla y se pidió una decisión porque se aplica al equipo, que también contiene otros proyectos.

## Hallazgo prioritario: conexión PostgreSQL con permisos amplios

La conexión `DATABASE_URL` utiliza `neondb_owner`. La consulta a `pg_roles` confirma `rolsuper=false`, pero `rolcreaterole=true`, `rolcreatedb=true` y `rolbypassrls=true`. La aplicación tiene privilegios de creación de roles, bases y omisión de RLS que exceden las tareas ordinarias de pedidos.

No se cambiaron credenciales o privilegios en producción. La aplicación aún prepara y modifica estructuras mediante sus funciones `ensure*`; sustituir directamente la conexión por un usuario limitado podría romper inicializaciones y futuras actualizaciones.

Siguiente trabajo concreto: separar el usuario de ejecución de la web del usuario de migraciones y del acceso usado por los respaldos. Primero inventariar las operaciones DDL, preparar la inicialización con el rol de migraciones y probar el rol de ejecución con permisos mínimos sobre tablas, secuencias y funciones en una copia local restaurada. Validar registro y modificación de pedidos, inventario, sesiones, reclamos, cotizaciones, auditoría y respaldo antes de cambiar el secreto del Worker. Mantener una vía de reversión con el propietario.

## Conexión limitada de producción — 9 de octubre de 2026

Se creó `rahy_web_runtime`, sin SUPERUSER, CREATEDB, CREATEROLE, BYPASSRLS ni herencia de roles. La web usa esta cuenta mediante el secreto DATABASE_URL de Cloudflare y DATABASE_SCHEMA_MODE=provisioned. La conexión administrativa local se conserva para las migraciones y el proceso de respaldo; la aplicación no tiene una conexión alternativa privilegiada.

Los permisos se conceden sobre tablas explícitas. No puede crear objetos en public, alterar tablas, desactivar disparadores, eliminar pedidos ni insertar, modificar o borrar la auditoría o actualizar el contador. Los disparadores de numeración y auditoría usan SECURITY DEFINER y un search_path fijo. Se retiró CREATE de PUBLIC en public. Las migraciones deben ejecutarse por separado con una conexión administrativa; no se intentan desde la web.

Verificación: 238 pruebas generales y 61 de integración pasaron; una prueba PostgreSQL adicional confirmó las denegaciones y el registro y actualización de pedidos auditados con numeración. Todas las comprobaciones de esquema de la aplicación pasaron usando la cuenta limitada en Neon. TypeScript y la compilación Cloudflare pasaron. El lint de los módulos revisados pasó; el lint general detectó problemas anteriores en componentes React, fuera de este cambio. Se excluyó .open-next del lint porque contiene archivos generados.

Código publicado: versión Cloudflare `3944fbdf-80ee-4d1e-9dfa-221c9e8f2a55`; los dos secretos se activaron en un único secret bulk antes de esta última publicación, que los conservó. Los archivos de conexión y reversión están en .local-security/runtime, ignorados por Git y con permisos 600. No incluyen secretos en esta documentación.

Limitación pendiente: dos intentos de respaldo nuevo fallaron en pg_dump. Un diagnóstico de psql confirmó un tiempo de espera al conectar por TCP a Neon. El SDK HTTP que utiliza la aplicación funciona. La conexión administrativa del respaldo no fue reemplazada y los respaldos anteriores se conservan; no se presenta esta ejecución como un respaldo nuevo verificado. Las tres tablas nuevas de catálogo y reclamaciones se prepararon vacías, sin modificar pedidos existentes.

Esta cuenta reduce el alcance de una credencial filtrada; aún puede leer y modificar los datos necesarios para la aplicación. No sustituye los controles de acceso del panel.

Comprobación pública después de activar los secretos: portada 200, catálogo 200 con estructura válida, inventario 200 vacío coincidente con cero filas en Neon, acceso administrativo ficticio rechazado con 303 y error=1, pedidos de cliente sin sesión 401. No se crearon pedidos de prueba en producción.

Para futuras migraciones, usar `npm run db:migrate` con la conexión administrativa local, antes de desplegar cambios de esquema. El script rechaza la cuenta runtime y el modo provisionado. Si se añaden tablas, revisar también los permisos explícitos de scripts/helpers/database-runtime-role.mjs; no se conceden privilegios automáticos sobre tablas futuras. Las funciones SECURITY DEFINER sitúan pg_temp explícitamente al final del search_path para evitar sustituciones por tablas temporales; la prueba incluye ese intento.

### Respaldo posterior comprobado

La limitación de conectividad indicada arriba quedó resuelta el mismo 9 de octubre de 2026 usando WSS cifrado con validación TLS hacia Neon para pg_dump. Se restauraron 14 tablas y 977 pedidos, se subió el archivo cifrado a Vercel privado, se verificó SHA-256 y rechazo anónimo 403, y se descargó y restauró la copia remota de forma independiente. Se actualizó la tarea diaria conservando su conexión administrativa y la clave. Detalles en RESPALDOS.md.
