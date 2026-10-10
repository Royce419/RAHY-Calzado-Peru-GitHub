# Revisión de seguridad — 9 de octubre de 2026

## Estado

Las protecciones del proyecto se publicaron en Cloudflare. En la revisión posterior se verificó la infraestructura del dominio y se activaron las reglas detalladas al final de este documento. Los apartados de verificación anterior conservan su contexto histórico.

## Protecciones implementadas

- Sesiones independientes por dispositivo con tokens aleatorios de 256 bits y hashes guardados en PostgreSQL. Cookies HttpOnly, SameSite Strict y Secure en producción.
- Acceso administrativo de 30 días y eliminación del bloqueo adicional por pestaña. Las cookies anteriores se invalidan al publicar y será necesario iniciar sesión una vez.
- Revocación de sesiones en el servidor al cambiar contraseñas, desactivar o eliminar cuentas. Cierre de sesión mediante POST.
- Pantalla de dispositivos propios para cerrar una sesión, las demás o todas, confirmando la contraseña y aislando cada cuenta.
- Reserva atómica de intentos de autenticación y recuperación. Los códigos de recuperación requieren un secreto configurado.
- Validación del origen en solicitudes que modifican datos, límites del cuerpo y tiempo máximo de lectura, incluso sin Content-Length.
- Bloqueo del registro público con correos reservados al propietario y permisos del operador limitados a rutas explícitas.
- Validación de firmas y tamaño de imágenes; comprobantes PDF con encabezado, límite y nombre aleatorio. Descargas del servidor limitadas a HTTPS de Vercel Blob público, sin redirecciones, con límites de tiempo y bytes.
- Cabeceras contra inclusión en iframe y MIME incorrecto, restricciones de objetos y formularios, y HSTS en producción. La CSP actual no restringe todos los scripts.
- Registros de errores sin contraseñas, conexiones ni mensajes sensibles del proveedor.

## Verificación terminada

La compilación se verificó en una copia local fuera de iCloud. TypeScript completo, las 230 pruebas unitarias y las 61 de integración también pasaron desde la carpeta original, con las dependencias actualizadas:

- Compilación de producción de Next.js 16.4.0: correcta.
- TypeScript completo: sin errores.
- Pruebas unitarias: 230 aprobadas, ninguna omitida.
- Integración con PostgreSQL mediante PGlite: 61 aprobadas, ninguna omitida. Incluye sesiones, revocación, expiración, cuentas desactivadas, aislamiento entre usuarios y concurrencia del límite de intentos. No se ejecutaron sobre la base de producción.
- Verificación adicional usando la dependencia PGlite declarada en el proyecto: 4 pruebas aprobadas.
- ESLint de los archivos de seguridad revisados: cero errores y una advertencia. El lint general todavía detecta errores y advertencias en componentes existentes; no está completamente limpio.

Se añadieron comandos reproducibles: `npm test`, `npm run test:integration` y `npm run typecheck`.

Tailwind ahora examina explícitamente app y lib, evitando recorrer archivos de iCloud durante la compilación. Se corrigió la asociación entre foto y color del modelo 083 y se actualizaron pruebas antiguas para el catálogo actual.

El empaquetado completo de OpenNext para Cloudflare terminó correctamente después de descargar los recursos de iCloud y limpiar archivos sin uso. Se ejecutó npm run build:cloudflare en la copia local de validación. No se realizó un despliegue.

## Dependencias

Con autorización explícita del usuario se descargaron las dependencias y se ejecutó npm audit. Se actualizaron Next a 16.4.0, Transformers a 4.3.1, Nodemailer a 10.0.16, fflate a 0.7.5, OpenNext Cloudflare a 1.20.9, Wrangler a 4.149.0 y dependencias transitivas compatibles.

Auditoría final: **cero vulnerabilidades conocidas en dependencias de producción**. El total conserva **cinco alertas altas de desarrollo**, correspondientes a la cadena braces → micromatch → fast-glob → plugin ESLint de Next → eslint-config-next. No hay corrección compatible disponible para esta cadena; la sugerencia automática implicaría retroceder a una configuración de Next 14. No se aplicó ese cambio incompatible. Véase el [aviso de braces](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm).

## Pendiente en infraestructura y privacidad

No se verificaron las reglas reales de Cloudflare/WAF, MFA de proveedores, permisos de PostgreSQL, secretos ni copias de seguridad y restauración. Requieren revisar las cuentas y servicios de producción.

Los comprobantes siguen usando URLs públicas de Vercel Blob. Validar los archivos no convierte ese almacenamiento en privado; queda pendiente implementar acceso privado para documentos personales.

Estas protecciones reducen riesgos; no garantizan ausencia de ataques.

Se conservaron las dependencias y los tipos generados anteriores bajo `.next/previous-*`. No se eliminaron archivos del usuario. Los tipos de producción se sustituyeron por los de la compilación verificada para evitar lecturas de duplicados pendientes en iCloud.

Nueva comprobación del 9 de octubre: hay aproximadamente 72 GiB libres. Se volvió a solicitar la descarga del catálogo desde Finder, que muestra «Descargando». El reintento de empaquetado sigue esperando archivos de iCloud (1.479 recursos públicos bajo demanda); se detuvo ese proceso sin cancelar la descarga. No se publicó ningún cambio.

Actualización posterior del 9 de octubre: los recursos de iCloud terminaron de descargarse, se realizó la limpieza documentada en ../mantenimiento/LIMPIEZA_ARCHIVOS_2026-10-09.md y el empaquetado completo de Cloudflare pasó. El reintento con --skipNextBuild requería una salida standalone que no existía; la compilación completa la generó y resolvió ese fallo.


## Revisión posterior de Cloudflare y accesos públicos

Se inspeccionó el dominio rahy-peru.com en la cuenta de Cloudflare. El WAF administrado básico figura como siempre activo. Inicialmente no había reglas personalizadas ni reglas de rate limiting.

Se activaron dos reglas en producción:

- **RAHY - Limite de autenticacion** (`32d7c0ab160144b2af7404856d7163bb`): por IP, más de 20 solicitudes en 10 segundos a `/api/admin/login`, `/api/admin/unlock`, `/api/customer/auth`, `/api/customer/password` o `/api/customer/authenticator` provoca un bloqueo de 10 segundos. Complementa el límite de intentos de la aplicación; no se realizaron intentos masivos contra cuentas reales.
- **RAHY - Bloquear escaneos de archivos privados** (`c7eb11af22604c8b9c1cda4480c244de`): bloquea rutas que empiezan por `/.env`, `/.git/` o `/wp-admin`, y las rutas exactas `/.git`, `/wp-login.php` y `/xmlrpc.php`, sin distinguir mayúsculas. RAHY no utiliza esas rutas.

Las 28 pruebas seleccionadas de sesiones, revocación, aislamiento, permisos, límites de acceso, origen y comprobantes pasaron. En producción, sin cookies: comprobantes y exportaciones devolvieron HTTP 403; una solicitud de abono con origen ajeno devolvió HTTP 403. No se enviaron contraseñas ni se modificaron pedidos.

Ambos dominios, rahy-peru.com y www.rahy-peru.com, respondieron HTTP 200; `/.git/config` fue bloqueado con HTTP 403. Se detectó que workers.dev respondía sin las reglas de la zona. `wrangler.jsonc` ahora declara `workers_dev: false` y `preview_urls: false` para cerrar esas vías alternativas y evitar su reactivación en despliegues posteriores.

### Comprobantes: pendiente de almacenamiento privado

Las rutas de pedidos, abonos y seguimiento aún suben comprobantes con `access: public` y `BLOB_PUBLIC_READ_WRITE_TOKEN`. Los PDF para compartir también son públicos. La ruta administrativa comprueba permisos, pero esto no protege el enlace público del archivo original. La galería del catálogo debe conservar su acceso público.

Hace falta configurar un almacén privado, adaptar las subidas y lecturas y migrar los comprobantes históricos. No se cambió la opción de subida a privado sin un almacén compatible, porque impediría guardar pagos. Se solicitó elegir entre Vercel Blob privado y Cloudflare R2 privado. No se ha creado almacenamiento ni migrado o eliminado archivos.

Las protecciones activadas reducen riesgos concretos; no constituyen una auditoría completa ni garantizan que no pueda haber ataques. Queda pendiente revisar MFA de proveedores, permisos de PostgreSQL y respaldo/restauración.

### Verificación final del cierre de accesos alternativos

El despliegue de infraestructura quedó en la versión `40c2d604-ce6e-4adc-8d0d-e46e80d7e85d`. Después del cambio, rahy-peru.com y www.rahy-peru.com devolvieron HTTP 200; `/admin-pedidos` redirigió a `/admin-login` con respuesta final HTTP 200; `/.git/config` devolvió HTTP 403; rahy-peru.calzados.workers.dev devolvió HTTP 404. Los enlaces de uso habitual deben apuntar a https://rahy-peru.com.

### Respaldo y restauración — 9 de octubre de 2026

Se creó un respaldo PostgreSQL cifrado con AES-256-GCM y se restauró correctamente en una instancia temporal local: 11 tablas, 977 pedidos. También se comprobó la recuperación desde el archivo cifrado ya guardado. Las pruebas del cifrado rechazan alteraciones y claves incorrectas. Se instaló un LaunchAgent diario con restauración de prueba; depende de esta Mac encendida, su sesión activa y conexión a Internet. Falta una copia fuera del equipo. Instrucciones: [RESPALDOS.md](RESPALDOS.md).

En Chrome se encontró un almacén Vercel privado existente, `rahy-comprobantes`. Falta configurar su token existente para migrar archivos y adaptar la aplicación; actualmente el Worker solo contiene el token del almacén público. No se modificó el acceso a comprobantes ni se eliminaron archivos.

### Migración privada — actualización posterior del 9 de octubre de 2026

Se configuró el token privado existente como secreto del Worker y se publicó la versión `48a16e09-34da-4a99-8b65-3a895d3f64e8`. Las cargas de comprobantes y PDF ahora son privadas; los PDF nuevos se comparten mediante enlaces firmados que vencen en 24 horas. Se copiaron y respaldaron cifrados 258 archivos (253 comprobantes vinculados, cuatro PDF históricos y un comprobante sin referencia), comparando su contenido por SHA-256.

Se actualizaron 188 pedidos activos. Cinco referencias de pedidos anulados conservan sus datos históricos, con lectura de sus copias privadas, sin modificar el control de auditoría. Los 258 enlaces privados devolvieron HTTP 403 sin credenciales. La web devolvió HTTP 200 y las rutas protegidas rechazaron acceso sin sesión. Se volvió a crear y restaurar un respaldo actualizado: 11 tablas, 977 pedidos.

El usuario autorizó expresamente retirar las 258 copias públicas; el resultado final se registra en [COMPROBANTES_PRIVADOS.md](COMPROBANTES_PRIVADOS.md). El catálogo mantiene acceso público. Esta actualización reemplaza el estado pendiente de almacenamiento privado de las notas anteriores.

## Refuerzo de pedidos y reclamos — 9 de octubre de 2026

- Los reintentos de pedidos consultan `request_key` junto con el cliente de la sesión. Esto también se aplica al recuperar un conflicto concurrente: si el pedido no pertenece al cliente, se responde 409 sin revelar su código ni inventar uno.
- La sesión del comprador se valida antes de leer el formulario y procesar el comprobante multipart.
- Los reclamos reservan un intento de forma atómica antes de guardarse, utilizando el límite existente de cinco solicitudes por ventana y origen de conexión. Las solicitudes simultáneas no pueden superar ese límite mediante la separación anterior entre consulta e incremento.
- Un reintento de reclamo solo devuelve el registro previo si sus datos coinciden; una clave reutilizada con otros datos devuelve 409 sin mostrar datos del consumidor anterior.
- Pruebas nuevas cubren compradores distintos, reintentos concurrentes, rechazo anónimo antes de leer archivos, reclamos simultáneos y conflictos de datos. Se actualizaron los dobles de prueba al almacenamiento privado de comprobantes y al catálogo vigente del 050.
- Validación: 236 pruebas generales, comprobación TypeScript y compilación OpenNext correctas. Auditoría npm de dependencias de producción: cero vulnerabilidades conocidas. Esto no garantiza ausencia de fallos ni sustituye la revisión de accesos de infraestructura.
- Referencia de autorización: https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html
- Las 61 pruebas de integración también pasan. Publicado en Cloudflare, versión `32d132f5-1a48-4ac5-bf1e-17135d9b020e`.
- Verificación posterior en `rahy-peru.com`: página principal 200, pedido anónimo 401 antes de procesar su cuerpo y reclamo con origen externo 403. No se crearon pedidos ni reclamos de prueba en producción.

## Respaldo externo y revisión de doble factor — 9 de octubre de 2026

- Respaldo cifrado externo habilitado en el almacén privado de Vercel elegido por el propietario. La primera copia descargada desde Vercel se restauró correctamente: 11 tablas y 977 pedidos.
- LaunchAgent diario actualizado y primera ejecución finalizada con código 0, restauración comprobada y acceso anónimo a la copia remota denegado (403). La clave de descifrado no se sube; falta que el propietario conserve otra copia segura separada de su Mac.
- Cloudflare muestra `Two-Factor Authentication Inactive`. Se dejó la pantalla abierta y se indicó al propietario activar `Mobile App Authentication`; la vinculación y confirmación de la nueva credencial requieren su intervención. No se marca MFA como activado hasta verificarlo.
- Operación y limitaciones detalladas en [RESPALDOS.md](RESPALDOS.md).

### Doble factor de Cloudflare confirmado

El 9 de octubre de 2026, después de que el propietario completara la vinculación, se verificó directamente en la pantalla de autenticación de Cloudflare: `Mobile two-factor authentication is active` y `A TOTP method has been added for your account(s)`. El doble factor mediante app autenticadora queda confirmado. No se consultaron ni copiaron códigos, secretos TOTP o contraseñas. La conservación de los códigos de recuperación debe realizarla el propietario. Este resultado sustituye el estado inactivo registrado antes en esta revisión; no confirma MFA de los demás proveedores.

### Revisión de GitHub, Vercel y Neon

Verificación directa en las pantallas de las cuentas el 9 de octubre de 2026:

- GitHub (`settings/security`): muestra `Two-factor authentication is not enabled yet`. Activación pendiente del propietario.
- Vercel (`account/settings/authentication`): `Two-Factor Authentication: Active`; `Authenticator App (TOTP): Enrolled` y una passkey registrada. No se reemplazaron ni eliminaron métodos.
- Neon (`app/settings`): ofrece `Set up two-factor authentication`, sin un método activo mostrado. La cuenta tiene GitHub vinculado. Activación pendiente del propietario.
- Se dejaron las pantallas abiertas y se entregaron los pasos al propietario. No se consultaron contraseñas, secretos de autenticación ni códigos de recuperación.

La copia externa de la clave de cifrado continúa pendiente de elegir y disponer de un destino seguro separado de Vercel.

### Neon confirmado; GitHub pendiente

El 9 de octubre de 2026 se verificó directamente que Neon muestra la cuenta protegida mediante app autenticadora y el botón `Remove two-factor authentication`. El doble factor de Neon queda confirmado tras la configuración del propietario. Al recargar GitHub, aún muestra `Two-factor authentication is not enabled yet`; permanece pendiente. No se accedió a secretos ni códigos.

### GitHub confirmado: cuatro proveedores con doble factor

El 9 de octubre de 2026, la captura suministrada por el propietario confirma que GitHub habilitó el doble factor mediante app autenticadora. La pantalla final ofrece `Done`; las opciones de métodos adicionales son opcionales. Esto sustituye el estado pendiente anterior. Cloudflare, Vercel, Neon y GitHub tienen doble factor confirmado en esta sesión. La copia externa separada de la clave del respaldo sigue pendiente.

### Clave guardada en la bóveda de Apple

Se guardó y verificó el registro `RAHY — Respaldo de base de datos` en Contraseñas de Apple, con la clave Base64 en Notas. La recuperación fuera de la Mac queda pendiente únicamente de comprobar el registro sincronizado en el iPhone del propietario. No se considera verificada la sincronización solo por el guardado local.

### Recuperación de clave fuera de la Mac confirmada

El propietario confirmó que el registro de recuperación aparece en Contraseñas de su iPhone. Esta confirmación sustituye la sincronización pendiente anterior. El respaldo cifrado remoto y la disponibilidad de su clave en un destino separado quedan completados; la generación diaria sigue dependiendo de la disponibilidad de la Mac. La siguiente revisión pendiente es la de permisos y accesos del panel y proveedores.

### Revisión inicial de accesos completada

Se revisaron roles del panel, sesiones vigentes, colaboradores y apps del repositorio, miembros de Vercel y Neon, y atributos del rol PostgreSQL. El propietario confirmó conservar las cuatro cuentas del panel y los dos colaboradores del repositorio. Vercel y Neon muestran solo la cuenta del propietario. La conexión de la web usa `neondb_owner` con permisos amplios; separar ejecución y migraciones es el siguiente refuerzo prioritario. Decisiones sobre Cursor y entrenamiento de Vercel pendientes. Evidencia, límites y siguiente trabajo en [REVISION_DE_ACCESOS.md](REVISION_DE_ACCESOS.md).

### Permisos de base de datos de la web — 9 de octubre de 2026

La conexión limitada `rahy_web_runtime` está activa en Cloudflare, con esquema provisionado y migraciones administrativas separadas. La numeración y auditoría funcionan mediante disparadores con permisos controlados; la cuenta web no puede alterar tablas, desactivar disparadores, borrar pedidos ni modificar directamente el historial o contador. Se conservaron las cuatro cuentas del panel y ambos colaboradores de GitHub según la decisión del propietario.

Validación: 238 pruebas generales y 61 de integración, comprobaciones de esquema con la cuenta real, TypeScript y compilación Cloudflare correctos; comprobaciones públicas posteriores correctas. El lint de los módulos de esta revisión pasó; el lint general conserva errores anteriores en componentes React. Detalles en REVISION_DE_ACCESOS.md.

Pendiente: dos intentos de un respaldo nuevo fallaron por timeout de PostgreSQL TCP a Neon. No se cambió la conexión administrativa de la automatización y se conservaron los respaldos cifrados anteriores. El acceso HTTP de la aplicación funciona. Hay que resolver esta conectividad y verificar una nueva restauración; esta revisión no declara ese punto completado.

### Conectividad del respaldo resuelta

Se corrigió la dependencia de PostgreSQL TCP directo usando el transporte WSS oficial de Neon con certificado validado y un puente efímero solo en loopback para pg_dump. El respaldo nuevo cifrado se restauró con 14 tablas y 977 pedidos, se subió a Vercel privado y se comprobó acceso anónimo 403. Se descargó y restauró también la copia remota. Este resultado sustituye el estado pendiente anterior; se actualizó la instalación diaria. La generación automática sigue dependiendo de la Mac y de Internet.
