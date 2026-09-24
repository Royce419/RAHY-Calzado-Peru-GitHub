# VERSAGE 525 — catálogo e imágenes

Modelo solicitado el 24/09/2026: VERSAGE, código 525, Hombre → Sport. Precio regular S/ 179; precio de venta S/ 159. Producto base 183; variantes públicas 5660–5665 para los colores adicionales.

## Imágenes

Modo: herramienta integrada imagegen, una edición independiente por fotografía. Se extrajo el calzado de primer plano, se colocó sobre fondo blanco y se orientó horizontalmente. Son imágenes editadas a partir de las fotos suministradas; no nuevas tomas del producto. Conversión posterior a WebP 1024×1024, calidad 88.

Las siete imágenes se guardan en `public/catalog/versage-525/`. Las denominaciones de color describen las fotos recibidas; se distinguen los dos acabados olivo por su combinación de suela.

| Archivo final | Foto fuente en Downloads | Variante descrita en el prompt |
|---|---|---|
| `amarillo.webp` | `WhatsApp Image 2026-09-24 at 10.42.38.jpeg` | mustard yellow upper, brown collar, cream contrast strip and reddish caramel sole |
| `olivo-marron.webp` | `WhatsApp Image 2026-09-24 at 10.42.39.jpeg` | olive brown upper and collar, beige contrast strip and brown sole |
| `negro.webp` | `WhatsApp Image 2026-09-24 at 10.42.39 (1).jpeg` | black upper and black collar, grey contrast strip and black sole |
| `habano.webp` | `WhatsApp Image 2026-09-24 at 10.42.39 (2).jpeg` | warm tan brown upper, dark brown collar, cream contrast strip and brown sole |
| `plomo.webp` | `WhatsApp Image 2026-09-24 at 10.42.39 (3).jpeg` | taupe grey upper, black collar, grey contrast strip and black sole |
| `arena.webp` | `WhatsApp Image 2026-09-24 at 10.42.39 (4).jpeg` | light sand beige upper, brown collar and brown stripe with brown sole |
| `verde-olivo.webp` | `WhatsApp Image 2026-09-24 at 10.42.40.jpeg` | olive green upper, black collar and trim with light grey green sole |

## Prompt completo

Se usó el siguiente texto común, seguido del texto de la última columna y de la frase final indicada:

Use case: background-extraction. Asset type: white-background ecommerce footwear catalog photograph for model 525. Edit the provided photograph, do not invent a new product. Extract only the foreground shoe held by the hand (ignore any shoe worn on the foot). Remove hand, person, box and entire original background. Present ONE complete shoe centered against pure white #FFFFFF, heel on the LEFT, toe on the RIGHT, sole bottom horizontal and level. Keep the photographed outside lateral side visible, with a modest three-quarter angle only as needed, consistent catalog view. Square composition 1024x1024, entire shoe occupies about 84% of the width, generous white margin, subtle contact shadow only. Preserve exactly the original shape, panel pattern, stitching, chevrons, lace eyelets, laces, heel pull tab, collar texture, original branding and small WATERPROOF fabric tag, outsole grooves and precise color combination of the SOURCE. Do not redesign, add new logos/text, change materials, create a second shoe, or crop the toe or heel. Color variant in source: 

Frase final: `Neutral photographic lighting; preserve the actual color differences.`

## Integración

`lib/versage-525-catalog.ts` centraliza los precios, el nombre y los colores. Lo consumen la tienda, el catálogo administrativo y la resolución de precios del servidor. Los índices visuales se preparan como archivos estáticos; esta incorporación no añade consultas a Neon durante las comparaciones por foto. No se asignaron cantidades de inventario nuevas.


## Validación y publicación

- 198 pruebas unitarias y de contrato aprobadas; 8 pruebas de integración del catálogo aprobadas sobre una base de prueba.
- Compilación de Cloudflare completada, incluida la validación de TypeScript.
- Navegador: siete colores, precios regular/oferta, identidad de variantes, bolsa con S/ 159 y pantalla móvil sin desbordamiento. Búsqueda con la imagen preparada negra: VERSAGE primero y enlace al color Negro; es una prueba de referencia, no una garantía de exactitud con fotos externas.
- Las pruebas de navegador sustituyen las respuestas de catálogo dinámico e inventario por datos de prueba; no verifican ni modifican existencias reales.
- Publicación Cloudflare del 24/09/2026: `b309271e-9c57-4553-a3da-25f6b6492d16`.
