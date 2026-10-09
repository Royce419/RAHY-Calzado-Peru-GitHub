# Comprobantes privados

## Configuración

Las cargas de pedidos, pedidos administrativos, abonos, saldos y PDF usan `BLOB_PRIVATE_READ_WRITE_TOKEN` y `access: private`. El token existente del almacén `rahy-comprobantes` está configurado como secreto en el Worker. Nunca debe incluirse en Git ni en variables `NEXT_PUBLIC_*`.

`BLOB_PUBLIC_READ_WRITE_TOKEN` se conserva para el catálogo y operaciones sobre archivos históricos. El catálogo continúa usando almacenamiento público.

Los comprobantes solo se sirven tras comprobar la sesión administrativa, con `Cache-Control: private, no-store`, tipos de imagen permitidos y `nosniff`. La exportación usa la misma lectura privada. Se consulta el origen privado para evitar respuestas negativas antiguas de caché inmediatamente después de subir archivos.

Los PDF nuevos se almacenan en privado y se comparten mediante un enlace firmado válido durante 24 horas. Cualquiera que reciba ese enlace puede leer ese PDF hasta su vencimiento; no obtiene acceso a otros archivos. Los enlaces antiguos del almacén público dejan de funcionar al retirar esas copias; se debe generar un PDF nuevo para compartirlo.

## Migración

El 9 de octubre de 2026 se identificaron 253 comprobantes vinculados a pedidos. También había cuatro PDF históricos y un comprobante sin referencia: se copiaron 258 archivos en total. Cada archivo se comparó por SHA-256 con su copia privada y se respaldó cifrado con AES-256-GCM antes de retirar la copia pública.

Las referencias de 188 pedidos activos se actualizaron mediante comparaciones de sus valores originales, para no sobrescribir cambios simultáneos de pagos. Cinco referencias de pedidos anulados se conservaron intactas: la función de lectura deriva la ruta privada de su URL histórica. No se desactivó ni modificó el control de auditoría que impide editar pedidos anulados.

El diario local y los archivos cifrados están en `.local-security/receipt-migration/`, excluidos de Git. Se usa la clave de `.local-security/keys/database.key`. Conservar esta clave por separado de los respaldos.

La retirada de originales públicos requirió autorización explícita. El usuario autorizó eliminar las 258 copias públicas, conservando las privadas y los respaldos cifrados. La versión publicada compatible con referencias privadas e históricas es `48a16e09-34da-4a99-8b65-3a895d3f64e8`.

La retirada terminó: el almacén público quedó con cero archivos y las 258 URL públicas antiguas devolvieron HTTP 404. Los 258 archivos se conservaron en privado y en sus respaldos cifrados. La web respondió HTTP 200 en ambos dominios; comprobantes y enlaces PDF sin firma devolvieron HTTP 403; workers.dev devolvió HTTP 404.

Las 258 URL privadas se probaron sin credenciales: todas devolvieron HTTP 403. La lectura autenticada de la herramienta y de la función utilizada por la aplicación devolvió el contenido esperado y coincidió por SHA-256, tanto para referencias privadas como históricas. Las pruebas de imágenes, límites de descarga y enlaces PDF temporales pasaron; la compilación y TypeScript terminaron correctamente. Tras cambiar las referencias se creó y restauró otro respaldo de la base: 11 tablas y 977 pedidos.

La herramienta reanudable es `scripts/migrate-private-receipts.mjs`:

```sh
# Mostrar pendientes sin modificar la base ni los archivos remotos
node scripts/migrate-private-receipts.mjs
# Copiar, respaldar y comparar contenido; conservar los originales públicos
node scripts/migrate-private-receipts.mjs --copy --include-unreferenced
# Cambiar las referencias de pedidos activos
node scripts/migrate-private-receipts.mjs --switch
# Volver a verificar copia privada y archivo cifrado antes de retirar originales
node scripts/migrate-private-receipts.mjs --retire-public
```

Antes de cambiar referencias, ejecutar `npm run backup:verify`. No retirar originales antes de desplegar una versión compatible con referencias privadas e históricas. No borrar el diario ni la clave durante una migración interrumpida.
