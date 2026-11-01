# Revisión móvil — 1 de noviembre de 2026

Se revisaron páginas públicas en desarrollo local y páginas administrativas en producción con la sesión existente. Se utilizó la emulación Responsive de Chrome, con anchos efectivos comprobados mediante `innerWidth`. No se crearon pedidos ni se guardaron cambios administrativos.

## Cobertura

| Pantalla | Anchos comprobados (px) | Comprobación |
| --- | --- | --- |
| Tienda `/` | 320 | Inspección visual; ancho del documento igual al viewport. |
| Compra rápida | 360, 390 | Inspección visual y medición de desbordamiento y campos. |
| Descubre | 430 | Inspección visual y medición. |
| Mi cuenta | 430 | Formulario de acceso visible, sin iniciar sesión. |
| Mis pedidos | 320 | Estado sin sesión visible y contenido dentro del viewport. |
| Consulta de pedido | 320, 430 | Enlace ficticio, sin enviar DNI; revisión visual del encabezado corregido a 320. |
| Seguimiento de pedido | 320, 430 | Formulario inicial; revisión visual del encabezado y enlace corregidos a 320. |
| Libro de Reclamaciones | 360 | Revisión visual antes y después de corregir el encabezado. |
| Gestión de pedidos | 360 | Filtros cerrados y abiertos; medición sin guardar datos. |
| Gestión móvil de pedidos | 320 | Revisión visual y medición de filtros y campos. |
| Resumen administrativo | 320 | Revisión visual y medición; menú horizontal desplazable dentro de su contenedor. |
| Cotizaciones | 360 | Lista y editor nuevo sin guardar; medición. |
| Calzados | 360 | Formulario y campos visibles; medición. |
| Actividad y caja | 320 | Ancho del documento igual al viewport; sin campos visibles por debajo de 16 px. |
| Utilidad | 320 | Ancho del documento igual al viewport; sin campos visibles por debajo de 16 px. |
| Postventa | 320 | Ancho del documento igual al viewport; sin campos visibles por debajo de 16 px. |
| Equipo y permisos | 320 | Ancho del documento igual al viewport; sin campos visibles por debajo de 16 px. |
| Seguridad | 320 | Ancho del documento igual al viewport; sin campos visibles por debajo de 16 px. |
| Historial | 320 | Ancho del documento igual al viewport. |
| Reclamaciones administrativas | 320 | Ancho del documento igual al viewport. |

## Correcciones

- Libro de Reclamaciones: el encabezado heredaba el flex, la altura y la posición sticky de la tienda. Se restableció su flujo de contenido y se protegió el ajuste del título. Los campos móviles pasan a 16 px y al menos 44 px de altura.
- Consulta de pedido: se eliminó la posición y el desplazamiento heredados del encabezado de la tienda; los enlaces admiten salto de fila y tienen un área táctil mínima de 44 px.
- Seguimiento: se eliminó el desplazamiento heredado del encabezado y se dio un espacio propio al acceso de compradores sin cuenta. El enlace ya no queda debajo de la cabecera y describe el acceso mediante enlace privado o PDF. Se permite ajustar textos largos y apilar la cabecera del pedido.

## Validación y límites

- TypeScript (`npm run typecheck`) y `git diff --check`: aprobados.
- 11 pruebas existentes aprobadas: navegación móvil, representación de pedidos móviles, enlace privado y directorio Shalom.
- ESLint de los dos componentes TSX modificados: sin errores; dos avisos existentes por imágenes `<img>` en Seguimiento.
- Las tablas y menús con desplazamiento interno intencional no se consideran desbordamiento del documento.
- La revisión cubre las páginas y los estados indicados; no equivale a probar todos los datos, roles, diálogos ni operaciones de escritura. No se completaron compras, pagos, reclamaciones ni cambios de estado.
- Queda pendiente comprobar dispositivos físicos: Safari/iPhone, Chrome/Android, teclado virtual, cámara y selector de archivos. La emulación de Chrome no sustituye esas comprobaciones.
- Los cambios de esta revisión permanecen locales hasta su publicación. No se hizo commit, push ni despliegue.
