# Colores del Chelse Boost 050 de hombre

Revisado el 9 de octubre de 2026 contra la página 7 del catálogo industrial suministrada por el usuario, que coincide con `public/catalog/industrial/page-07.jpg`.

Se añadieron Marrón claro y Verde olivo, y se corrigió la fotografía de Arena. Se conservaron los colores anteriores, incluidos Plomo y Gris claro, y sus posiciones para mantener las identidades de variantes usadas en pedidos. La tienda y el catálogo administrativo comparten `lib/chelse-050-colors.ts`.

Los recortes SVG iniciales quedaron inclinados y con restos de fondo. Se sustituyeron por fotografías de vista lateral horizontal en `public/catalog/chelse-050-perfil/`, editadas a partir del perfil aprobado de Habano y los tonos de la ficha original. Se conservan la construcción, puntera, suela y proporciones del modelo. La herramienta usada fue imagegen.

Los nueve colores apuntan ahora a fotografías horizontales, con medidas de encuadre en `lib/catalog-image-bounds.json`. Los tres perfiles nuevos tienen las mismas medidas de encuadre que el perfil Habano ya aprobado. `lib/catalog-profile-images.json` redirige los antiguos recortes SVG a las fotos corregidas para mantener compatibilidad con referencias anteriores.

Los nombres de los tonos nuevos son descriptivos de la ficha, que no imprime nombres oficiales de color. El script de recortes anterior queda como referencia histórica; no se debe usar para reemplazar las fotografías horizontales.

Publicado en Cloudflare con versión `a2991396-8aff-4140-a7f8-b070b497d61f`. Se verificaron visualmente en Chrome las fichas publicadas de Arena, Marrón claro y Verde olivo: perfil horizontal, calzado completo y fondo blanco limpio. Los tres archivos públicos responden 200 y coinciden byte por byte con los archivos locales. Compilación de producción y comprobación de TypeScript satisfactorias.

Corrección posterior solicitada por el usuario: el borde trasero debe bajar recto hacia el talón, sin prolongación hacia atrás. Se editaron Arena, Marrón claro y Verde olivo con la herramienta integrada imagegen; archivos finales `public/catalog/chelse-050-perfil/{arena,marron-claro,verde-olivo}-v3.png`. Instrucción de edición: corregir únicamente la geometría trasera, alinear el talón bajo la caña y quitar la prolongación, conservando color, puntera, construcción de suela, costuras, etiquetas, vista lateral horizontal y fondo blanco. Referencias: cada fotografía v2 y la página 7 del catálogo original. Se midió nuevamente el encuadre sin modificar los píxeles.

La corrección de talón v3 se publicó con versión `ac5d7259-e322-4784-b44c-8e8bd89374f4`; Cloudflare indica Ready y 100%. Se comprobó visualmente Arena en Chrome con la nueva parte trasera recta. Compilación de producción y TypeScript satisfactorias.

## Revisión completa de forma del 050

El usuario pidió verificar el 050 tras corregir la delantera del 084. Se revisaron los nueve colores; Arena, Marrón claro y Verde olivo v3 ya tenían trasera recta y delantera compacta. Se corrigieron los seis anteriores mediante imagegen integrado, guardados en `public/catalog/chelse-050-perfil/{2100,2101,2102,2103,2104,2105}-v4.png`, sin borrar originales.

Prompt aplicado a cada color: usar Arena v3 del mismo modelo como referencia de silueta y encuadre; borde trasero recto desde caña al talón, sin prolongación hacia atrás, y delantera compacta sin exceso entre tobillo y puntera. Conservar color y textura del archivo original, costuras, asa, etiquetas, GP de puntera, panel elástico, suela gris y negra. Vista lateral horizontal hacia la derecha, caña vertical, calzado completo sobre fondo blanco y lienzo 3:2. No copiar el color de Arena.

Se revisaron visualmente los seis resultados antes de incorporarlos. Se actualizaron catálogo compartido, redirecciones de perfiles y medidas de encuadre. Los nueve usan el mismo cuadro compacto, sin estirar las fotos mediante CSS.

Revisión completa publicada con Cloudflare `4a4a5ec1-85a7-4024-8357-0f0954d6cda8`. Compilación y TypeScript satisfactorios. Los nueve archivos públicos responden 200 y coinciden con los archivos revisados. La ficha sirve las referencias v4 de los seis colores corregidos.
