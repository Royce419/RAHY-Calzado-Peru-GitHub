# Revisión del sistema — 23 de septiembre de 2026

## Alcance
Recorrido automatizado en Chrome de tienda, seguimiento, mis pedidos, mi cuenta, reclamaciones, acceso administrativo, pedidos de escritorio/móvil, administrador, cotizaciones, calzados y equipo. Las rutas privadas muestran su control de acceso: no se ejecutaron operaciones autenticadas ni se alteraron pedidos reales.

## Hallazgos y correcciones
- Unificar búsqueda de texto y foto en una barra superior dentro del flujo de la tienda. Retirar el lanzador flotante global; conservar los botones contextuales de administración.
- El favicon PNG descargaba aproximadamente 644 KB. Usar el SVG existente, de menos de 4 KB, para el icono de pestaña. Conservar el PNG para añadir a la pantalla de inicio.
- Corregir el dominio de los metadatos sociales a rahy-peru.com.
- Buscar combinando código, nombre y color, sin distinguir tildes; priorizar coincidencias exactas. Mostrar la variante que coincide con el color buscado.
- Actualizar dos pruebas de vista móvil con el componente de foto y sustituir una prueba obsoleta de un servidor anterior por una prueba del layout actual.

## Verificación
193 pruebas automatizadas aprobadas. El recorrido público inicial de 12 rutas no registró excepciones JavaScript ni desbordamiento horizontal en escritorio. La portada registró LCP aproximado de 1,23 segundos y CLS 0 en esta ejecución local de Chrome, sin simular una conexión lenta; no equivale a métricas reales de todos los visitantes.

## Base de datos y fotografías
Mantener Neon PostgreSQL en Launch: evita una migración y conserva el esquema existente. Revisar autosuspensión y dimensionamiento del cómputo en Neon, cuyo ajuste actual no se verificó desde esta sesión. No se puede prometer una factura fija basada solamente en estas pruebas.

La foto se procesa localmente en el navegador. El diálogo reutiliza el catálogo durante recortes y una segunda foto; no almacena la foto ni consulta Neon por cada comparación. Los índices de reconocimiento son archivos estáticos. La similitud visual no garantiza identificación exacta, especialmente con imágenes borrosas o varios zapatos.

Pendiente de una revisión con sesión: operaciones completas de pedidos, pagos, inventario y cotizaciones; paginación de la lista administrativa de pedidos, que todavía puede cargar todo el historial. Cloudflare D1 utiliza SQLite y no sustituye directamente a PostgreSQL sin adaptar consultas y migrar datos.
