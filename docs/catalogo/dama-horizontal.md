# Mujer: presentación compartida con Hombre

Las tarjetas de Mujer usan la misma estructura y estilos que Hombre. Se eliminaron las excepciones de encuadre de Sport dama. El detalle y el selector de colores comparten `CatalogShoeImage` y resuelven la misma imagen para cada variante.

Se incorporan 95 vistas laterales de 14 modelos: 50 variantes Sport, 40 Industrial dama y 5 Trekking dama. Los archivos WebP de 1200 × 800 están en `public/catalog/dama-perfil/`. El inventario `dama-perfiles.json` relaciona cada identificador y referencia original con su imagen de presentación. Los originales se conservan.

Las vistas se editaron con imagegen a partir de una referencia por variante, con revisión visual y conversión a WebP. Son reconstrucciones del punto de vista, no nuevas fotografías físicas; los pequeños textos y detalles reconstruidos pueden diferir del original. Se mantienen las referencias originales para comparación. Los límites de cada silueta se registran en `catalog-image-bounds.json`, igual que en Hombre.

Prompt común (seguido del nombre e identificador del producto):

```text
Use case: precise-object-edit. Edit target and ONLY design reference: the attached exact shoe photo. Change ONLY viewpoint to true perpendicular OUTER SIDE PROFILE, heel LEFT and toe RIGHT. Camera at mid-shoe height; outsole level on horizontal ground, shaft upright. No three-quarter or top-down view, no front face of toe, no planar tilt, no mirrored lettering. Preserve EXACT original colors, material finish, silhouette, panels, stitching, readable logos, laces, hardware/eyelet count, sole layers and tread. Single complete shoe centered occupying 80% width of landscape 3:2 canvas with even margins. Pure white background to every corner, tiny contact shadow, no text/props or extra objects. Do not redesign or substitute product.
```

Validación: 21 pruebas de catálogo aprobadas. La estructura de tarjetas se comprobó en Chrome a 14 anchos entre 320 y 1920 px, sin desbordamientos ni superposición del botón de detalle. La compilación de producción (`npm run build`), incluidos TypeScript y las 37 páginas estáticas, terminó correctamente. Las 95 tarjetas, imágenes de detalle y miniaturas se comprobaron con los estilos reales a 390, 900 y 1440 px; todas las imágenes cargaron y sus encuadres quedaron dentro del contenedor. En la aplicación compilada se abrió Intruder Dama y se cambiaron tres colores: las tres imágenes cargaron desde dama-perfil sin errores JavaScript. El entorno local carece de conexión al inventario y al catálogo publicado; esta comprobación utiliza el catálogo estático. Cambios preparados localmente, sin despliegue.
