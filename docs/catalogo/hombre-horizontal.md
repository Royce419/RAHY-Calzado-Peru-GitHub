# Hombre: presentación horizontal

Referencia aprobada por el usuario: K3 y KENEDDY de su captura del catálogo. Calzado de perfil, talón a la izquierda, punta a la derecha y suela nivelada.

## Alcance de esta entrega

- 38 modelos de la sección Hombre y sus 258 variantes con presentación revisada: tarjetas, miniaturas y vista ampliada usan la misma imagen por color.
- Esta ampliación incorpora 165 imágenes en `public/catalog/hombre-perfil/`: las 164 variantes que estaban pendientes y el nuevo color de ROBOT. Se conservan las 93 vistas revisadas anteriormente.
- ROBOT incorpora **Arena claro**, identificador 2206, como octavo color; la variante Arena anterior se conserva. Precio oferta S/ 159.00 y regular S/ 169.00, igual que los demás colores del modelo.
- No quedan variantes pendientes de perspectiva dentro de estos 38 modelos de Hombre.
- Dama y la sección separada CAT Originales quedan fuera de esta entrega.

El inventario completo está en `hombre-perfiles.json`: `source` conserva la referencia original, `display` indica la imagen mostrada y `reviewed` identifica las vistas revisadas. La trazabilidad de esta ampliación y los prompts se guardan en `hombre-colores-horizontal.json`.

## Integración

`catalogDisplayImage` resuelve la vista revisada en catálogo, detalle, miniaturas, búsqueda por foto, bolsa y resumen de compra. Los identificadores, precios y referencias originales del producto se conservan. `cardProduct` prefiere una variante revisada cuando la foto de portada anterior sigue pendiente; esto cambia el color inicial de algunas tarjetas, y su etiqueta se actualiza junto con la fotografía.

La presentación no gira las imágenes con CSS. `catalog-image-bounds.json` encuadra las siluetas sin recortar punta, caña ni talón. Las fotos originales se mantienen para comparación y búsqueda visual.

Se anuló también la transición heredada de dimensiones de la foto: durante un cambio de color interpolaba el encuadre anterior y podía deformar brevemente la nueva imagen.

## Verificación

- Compilación Cloudflare y 20 pruebas del catálogo satisfactorias.
- Inventario actualizado: 258/258 variantes revisadas, todas con archivo presente y referencia de imagen corregida.
- Pendiente registrar el resultado de los recorridos de navegador y del despliegue de esta ampliación.

## Edición de imágenes

Herramienta: imagegen integrada, una llamada por imagen, seguida de revisión visual y conversión WebP 1200 × 800. Las nuevas vistas son reconstrucciones de las referencias; no son nuevas fotografías físicas.

Plantillas de prompts utilizados:

### Lote 1

```text
Edit the attached image, which is the sole edit target and sole reference for this exact product. Create a catalog photograph of THE EXACT SAME SHOE, preserving its exact colors, materials, finish, toe shape, height, panels, seam paths, stitching, laces, eyelet/hook count, logos and text, outsole construction and tread colors. Change only camera viewpoint and presentation: true perpendicular OUTER SIDE PROFILE at shoe mid-height, heel LEFT and toe RIGHT. The ankle shaft must stand upright; heel and forefoot must rest on the same horizontal ground line. No top-down view, no three-quarter view, no visible front face of toe. This requires a lateral camera viewpoint, NOT simply rotating the original photo or mirroring its lettering. One shoe only, centered and entirely visible, 80% of landscape 3:2 canvas width, even margins, pure white background through all corners, minimal soft contact shadow. Preserve all actual product details; no generic replacement shoe, no added label, no caption or added brand. Remove any unrelated stray edge fragments. Product identifier for reference only, do not add caption: {product.n}.
```

### Lote 2

```text
Use case: precise-object-edit. Edit target: the attached exact shoe product photo. Change ONLY the camera viewpoint and background presentation. Produce a faithful ecommerce photo of THIS EXACT shoe in TRUE 90-degree lateral side profile, heel LEFT and toe RIGHT. Camera perpendicular to its visible side at mid-shoe height, no looking down, no front face of toe, no three-quarter view. The boot shaft stands upright and the heel-to-forefoot ground line is perfectly horizontal; do not just rotate a tilted photograph. Preserve exact color, material texture, panels, stitch paths, logos and text, sole structure/colors, laces and eyelet count, toe protection and pull tabs. Do not mix with other products or simplify design. White uniform background to every corner, minimal natural contact shadow. One whole shoe centered occupying 80% width of a landscape 3:2 canvas, uniform margins, no extra text or objects.
```

### Lote 3

```text
Use case: precise-object-edit. Edit the attached exact shoe into a faithful ecommerce catalog photograph. Input image is the edit target and ONLY product-design reference. Change ONLY camera viewpoint and background: true perpendicular OUTER SIDE PROFILE, heel LEFT and toe RIGHT. Camera at mid-shoe height, not looking down; entire outsole rests on a level horizontal ground line, ankle shaft stands upright. No three-quarter view, no front face of toe, no visible top opening, no planar tilt. Preserve EXACT model, proportions, color, material finish, panel shapes, seam paths, logos and their readable lettering, eyelet count and hardware, laces and sole construction. Do not add/remove design details or copy another shoe. Single complete shoe centered, 80% width with even generous margins, on a landscape 3:2 canvas. Pure white background to all corners with only a tiny contact shadow. No hands, props, added text, frames or other shoes.
```
