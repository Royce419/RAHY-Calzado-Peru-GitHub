# Limpieza del proyecto — 9 de octubre de 2026

Se retiraron 526 archivos sin uso confirmado (79,24 MiB), incluidos 512 imágenes. Entre ellos había 131 archivos de imagen idénticos por SHA-256, extracciones antiguas del catálogo, fotos reemplazadas, archivos de Finder y el índice obsoleto catalog-v1.json. El índice catalog-v2.json y sus descriptores activos se conservan.

La carpeta public pasó de aproximadamente 324,1 a 244,85 MiB. También se eliminaron unos 1,1 GiB de cachés y salidas generadas antiguas: .next/cache, .next/previous-* y .open-next. Estas salidas se regeneran al compilar; no son datos del negocio.

## Cómo se comprobó el uso

Se evaluaron las rutas calculadas del catálogo público y del registro, las referencias de componentes, estilos, scripts, pruebas, perfiles de imagen y búsqueda visual. Se consultaron únicamente las rutas de imágenes de pedidos y cotizaciones guardados, en modo de solo lectura. Once fotos ausentes del catálogo actual siguen vinculadas a esos registros y se conservaron.

Las dependencias activas, el entorno Python, las fuentes de código y las imágenes usadas no se eliminaron. No se encontraron copias idénticas no vacías entre los archivos de código y documentación revisados. Se quitaron de catalog-image-bounds.json únicamente los encuadres de imágenes retiradas.

## Respaldo y verificación

Los 526 archivos retirados se guardaron en /private/tmp/rahy-respaldo-limpieza-2026-10-09.zip (77,55 MiB), fuera del proyecto. El contenido del ZIP y cada archivo original se verificaron con SHA-256 antes de eliminarlos. Es un respaldo temporal; se puede copiar a una ubicación permanente si se desea conservar el historial de las fotos.

El [inventario detallado](limpieza-archivos-2026-10-09.json) contiene las rutas y hashes para identificar y recuperar los archivos. El ZIP conserva las rutas relativas originales; su manifest.json es solo un inventario y no forma parte de la aplicación.

Después de la limpieza pasaron las 230 pruebas unitarias, TypeScript completo y la compilación completa de OpenNext para Cloudflare en la copia local de validación, usando los recursos públicos ya limpios. No se desplegó ni publicó ningún cambio.

Los archivos ocupan espacio en disco. Eliminarlos no reduce directamente la RAM si no estaban cargados; retirar recursos de public sí reduce el tamaño de los archivos que se empaquetan y publican. El ZIP permite recuperar las fotos, pero todavía ocupa espacio fuera del proyecto.
