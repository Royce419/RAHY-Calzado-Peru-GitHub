# Raptor: colores separados sobre fondo blanco

Se revisó la lámina `public/catalog/industrial/page-03.jpg`, que coincide con la captura proporcionada. Las denominaciones de los nuevos tonos son descriptivas: la lámina no incluye nombres de color.

- Existentes que coinciden visualmente: Arena (habano), Negro, Marrón y Amarillo.
- Nuevos: Marrón claro (fila intermedia derecha), Beige (fila inferior izquierda), Verde olivo (fila inferior central).
- Se conservan Plomo y Gris claro, que ya existían, y el orden de las seis variantes originales para mantener sus identificadores.
- Raptor mantiene código 070, producto 2 y precio S/ 199. Nuevos identificadores de tienda: 2045, 2046 y 2047.

## Archivos finales

- `public/catalog/raptor/marron-claro.png`
- `public/catalog/raptor/beige.png`
- `public/catalog/raptor/verde-olivo.png`

Método: herramienta integrada `image_gen`; edición con IA a partir de la lámina y la foto existente `public/catalog/hombre-white/rayker-white.png` como referencia de presentación. No son recortes píxel por píxel del original.

## Prompts finales

### Marrón claro

Use case: background-extraction. Edit target Image 1 is a seven-boot RAPTOR catalog sheet. Extract ONLY the medium brown/taupe boot at MIDDLE ROW RIGHT (directly below the steel toe icon, NOT bottom right). This is the marrón claro variant. Remove the whole catalog background and all other shoes and graphics. Output one individual product photograph, square canvas, pure white #FFFFFF background, complete boot centered with generous margins, toe pointing right, a very subtle contact shadow. Preserve precisely this boot's actual brown hue, dark brown padded collar, yellow lining accents, black toe cap and black heel support, grey midsole, black tread, stitching, laces, geometry and visible GOLDPIERS/RAPTOR markings. Do not recolor, redesign, add hardware, or invent detail. Image 2 is only a supporting reference for the existing shop's white-background presentation, NOT the target color or boot to copy. Match its framing and scale. No text outside the shoe, no watermark.

### Beige

Use case: background-extraction. Image 1 is the edit target, a seven-boot RAPTOR catalog sheet. Extract ONLY the light tan/beige boot at BOTTOM ROW LEFT. Remove the catalog background, other shoes and all graphics. Output ONE complete individual boot centered on square pure white #FFFFFF background with generous margins, toe pointing right and subtle contact shadow, matching the framing/scale of Image 2 (style reference only). Preserve exactly the selected boot's light tan/beige leather, brown padded collar, pale tan upper eyelet panel, yellow lining, black toe and heel support, grey midsole and black tread, laces and stitching and existing GOLDPIERS/RAPTOR details. Keep the real color and product geometry unchanged. Do not use the darker cognac color of Image 2. Do not redesign or invent detail. No captions, graphics or watermarks.

### Verde olivo

Use case: background-extraction. Image 1 is the edit target, a seven-boot RAPTOR catalog sheet. Extract ONLY the olive/khaki boot at BOTTOM ROW CENTER. Remove the entire catalog background, other shoes and all graphics. Output ONE complete individual boot centered on square pure white #FFFFFF background with generous margins, toe pointing right and subtle contact shadow, matching the framing/scale of Image 2 (style reference only). Preserve exactly the selected boot's muted olive/khaki leather and olive padded collar, yellow lining, black toe cap and heel support, grey midsole and black tread, laces, stitching and existing GOLDPIERS/RAPTOR markings. Keep this real product's color and geometry unchanged. Do not recolor to the brown of Image 2, redesign or invent detail. No captions, graphics or watermarks.

