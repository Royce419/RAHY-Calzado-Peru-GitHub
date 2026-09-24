# K3 y orientación horizontal del catálogo

K3 se incorporó a Sport con precio web S/ 189.00 y precio de compra S/ 169.00. Las cinco fotos se prepararon con la herramienta integrada imagegen a partir de las referencias del usuario, en su orden original. Los nombres de color se asignaron visualmente.

Archivos en `public/catalog/k3/`: `habano.webp`, `marron-oscuro.webp`, `caramelo.webp`, `marron.webp` y `negro.webp`.

## Prompt aplicado a cada foto

> Edit the attached product photograph for an ecommerce catalog. Extract the EXACT same single K3 low shoe, remove hand, watch, box and ground; pure white background. CRITICAL: position shoe HORIZONTALLY, heel at LEFT and toe at RIGHT, heel and toe outsole contact points on the SAME horizontal baseline. Use a mostly lateral side view with a very slight front three-quarter perspective. No diagonal downward pointing toe. Keep exact original color, material finish, center toe seam, side seams, laces, eyelets, CAT tag and embossed marks, contrasting white welt stitching and segmented sole geometry. Entire shoe centered with generous 10% white margins, landscape 3:2 composition. Soft tiny contact shadow, no added text, no redesign.

## Presentación horizontal

Los calzados deben mostrarse horizontalmente, con la suela nivelada y sin cortar punta ni talón. `CatalogShoeImage` aplica el encuadre compartido en catálogo, destacados, accesos de portada, detalle y selector de colores. La inclinación se corrige al mostrar la foto; las imágenes existentes se conservan.

`lib/catalog-image-orientation.json` contiene el ángulo y los límites del calzado tras girarlo. Se calcula con `node scripts/catalog-image-orientation.mjs`, después de actualizar los límites de las nuevas fotos. Revisar visualmente el resultado al agregar modelos: la medición automática supone un calzado individual sobre fondo blanco. Las fichas completas de CAT y fotos sin medición mantienen su orientación original.
