# Documentación del proyecto

Empieza por la [guía del código](GUIA_DEL_CODIGO.md) para localizar cada módulo y entender el recorrido de un pedido.

| Carpeta | Contenido |
| --- | --- |
| [catalogo](catalogo/) | Fotos, colores, perfiles y búsqueda visual del catálogo. |
| [pedidos](pedidos/) | Numeración y uso del registro en celular. |
| [seguridad](seguridad/) | Protecciones implementadas y revisiones pendientes de producción. |
| [mantenimiento](mantenimiento/) | Auditorías, cambios históricos e inventarios de limpieza. |
| [despliegue](despliegue/) | Guías de publicación y referencia de Vercel. |
| [legal](legal/) | Implementación del Libro de Reclamaciones. |
| [muestras](muestras/) | Ejemplos de documentos generados. |

## Referencias rápidas

- [Revisión de seguridad](seguridad/SEGURIDAD_EN_REVISION.md).
- [Limpieza de archivos](mantenimiento/LIMPIEZA_ARCHIVOS_2026-10-09.md).
- [Numeración de pedidos](pedidos/numeracion-pedidos.md).
- [Encuadre de imágenes](catalogo/ENCUADRE_CATALOGO.md).

## Ubicación del código

Las pantallas y rutas están en app; los estilos compartidos, en app/styles. Los estilos propios de una pantalla permanecen junto a ella. Las reglas de negocio y utilidades están en lib, la base de datos en db, las fotos en public/catalog, los comandos auxiliares en scripts y las verificaciones en tests.

## Vista en Visual Studio Code

El Explorador muestra primero las carpetas, ordenadas alfabéticamente y sin comprimir niveles. package-lock.json se agrupa debajo de package.json. Las dependencias, cachés, entornos locales y archivos generados se ocultan solamente del Explorador mediante .vscode/settings.json; siguen disponibles en disco y en la terminal. Puedes cambiar files.exclude en ese archivo para volver a mostrarlos.
