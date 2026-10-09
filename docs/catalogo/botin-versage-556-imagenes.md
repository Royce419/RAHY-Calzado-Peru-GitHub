# BOTIN VERSAGE 556 — catálogo e imágenes

Modelo solicitado el 24/09/2026: BOTIN VERSAGE, código 556, Hombre → Sport. Precio web regular S/ 189; precio de venta con descuento S/ 169. Producto base 184; variantes públicas 5680–5685 para los colores adicionales.

## Imágenes

Modo: herramienta integrada imagegen, una edición independiente por fotografía adjunta. Se extrajo el botín, se colocó sobre fondo blanco y se orientó horizontalmente. Son imágenes editadas a partir de las fotos suministradas; no nuevas tomas del producto. Conversión posterior a WebP 1024×1024, calidad 88.

Las siete imágenes están en `public/catalog/botin-versage-556/`. Las denominaciones de color describen las fotos recibidas. Marrón oscuro conserva el acabado liso y el ojal triangular de la segunda foto; Marrón corresponde al acabado mate y ojal redondo de la séptima.

| Foto adjunta | Archivo final | Variante descrita en el prompt |
|---|---|---|
| 1 | `habano.webp` | honey tan suede matte upper, black woven high ankle, brown deeply segmented sole, pale beige heel insert, metallic triangular top lace eyelet |
| 2 | `marron-oscuro.webp` | dark chocolate brown smooth slightly glossy leather upper, tan beige sweeping side strip, black woven high ankle, dark brown segmented sole, pale heel insert, gold triangular top eyelet |
| 3 | `amarillo.webp` | mustard yellow matte upper, beige sweeping side strip, black woven high ankle, reddish caramel segmented sole, pale heel insert, triangular top eyelet |
| 4 | `plomo.webp` | dark taupe grey matte upper, light grey sweeping side strip, black woven high ankle, black segmented sole, grey heel insert, round silver top eyelet |
| 5 | `verde-olivo.webp` | olive brown matte upper, tan sweeping side strip, dark olive woven high ankle, brown segmented sole, dark heel insert, round yellow top eyelet |
| 6 | `negro.webp` | black upper and black woven high ankle, light grey sweeping side strip and heel insert, black segmented sole, round silver top eyelet |
| 7 | `marron.webp` | medium reddish chestnut brown matte upper, tan sweeping side strip, black woven high ankle, brown segmented sole, pale heel insert, round ivory top eyelet |

## Prompt completo

Se utilizó el siguiente texto común, seguido de la descripción de variante de la tabla y de la frase final:

Use case: background-extraction. Asset type: white-background ecommerce footwear catalog photograph for model 556 BOTIN VERSAGE. Edit the provided photograph, do not invent a new product. Extract only the foreground boot held by the hand. Remove hand, person, yellow box and entire original background. Present ONE complete boot centered against pure white #FFFFFF, heel on the LEFT, toe on the RIGHT, sole bottom horizontal and level. Keep the photographed outside lateral side visible, with a modest three-quarter angle only as needed, consistent catalog view. Square composition 1024x1024, entire boot occupies about 84% of the width, generous white margin, subtle contact shadow only. Preserve exactly the original high ankle shaft height, shape, panel pattern, stitching including white chevron stitching on ankle fabric, side chevrons, lace eyelets, laces, pull tabs, woven padded ankle, original branding and small WATERPROOF fabric tag, deeply segmented outsole grooves and precise color combination of the SOURCE. Do not turn into a low-top shoe, redesign, add new logos/text, change materials, create a second shoe, or crop the toe or heel. Color variant in source: 

Frase final: `Neutral photographic lighting; preserve the actual color differences.`

## Integración

`lib/botin-versage-556-catalog.ts` centraliza nombre, precios y colores para tienda, registro administrativo, cotizaciones y validación de precios. Los índices visuales son archivos estáticos preparados fuera de Neon; agregar este modelo no añade consultas a la base durante las comparaciones por foto. No se asignaron cantidades de inventario nuevas.

## Validación y publicación

- 199 pruebas unitarias y de contrato aprobadas; 8 pruebas de integración del catálogo aprobadas sobre una base de prueba.
- Compilación Cloudflare completada, incluida la validación de TypeScript, y lint de los módulos de catálogo modificado sin errores.
- Navegador: siete colores, precios regular/oferta 189/169, identidad de variantes, bolsa con S/ 169 y pantalla móvil sin desbordamiento. Búsqueda con la imagen preparada negra: BOTIN VERSAGE 556 primero y enlace al color Negro; esta prueba de referencia no garantiza exactitud con fotos externas.
- Las pruebas de navegador sustituyen las respuestas de catálogo dinámico e inventario por datos de prueba; no verifican ni modifican existencias reales.
- Publicación Cloudflare del 24/09/2026: `72420c22-d9a7-46b4-9335-966b5eb26127`.
- Comprobación posterior en `https://rahy-peru.com`: precios, siete variantes, bolsa y búsqueda de referencia aprobados, sin errores JavaScript.
