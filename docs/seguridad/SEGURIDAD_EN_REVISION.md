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
