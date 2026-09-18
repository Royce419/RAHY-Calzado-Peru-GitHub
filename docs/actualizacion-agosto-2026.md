# Catálogo y cierre al 31 de agosto de 2026

El panel usa desde el 1 de septiembre de 2026, hora de Perú, como período predeterminado para los importes, pendientes y listado. Los pedidos anteriores siguen disponibles mediante búsqueda o fecha de venta. Consultar una fecha histórica muestra sus importes históricos. No se modifican pagos, saldos, caja ni comprobantes.

## Aplicación a los pedidos reales

Pendiente de ejecutar: esta sesión no dispone de `DATABASE_URL` ni se ha publicado el código.

Con la conexión configurada en el entorno o en `.env.local`, revisar el alcance y aplicar:

```sh
node scripts/close-august-orders.mjs
node scripts/close-august-orders.mjs --apply
```

El script marca como **Entregado** los pedidos no anulados anteriores a `2026-09-01T00:00:00-05:00`, incluidos todos los del 31 de agosto. Guarda las filas originales en `rahy_order_closure_backup`, agrega un evento al historial y conserva los importes. La copia y la actualización se ejecutan en una transacción con bloqueo. Repetir el script no modifica nuevamente un pedido ya procesado. Las cancelaciones y pedidos posteriores al corte quedan fuera.

## Cambios del catálogo

- 050 y 030: Habano añadido al final de los colores existentes.
- 010 Tacoma: Habano, Negro, Marrón claro y Amarillo. Habano usa la foto original.
- Invader IV, ID 29: retirado de la tienda, del registro de nuevos pedidos y de la validación de precios. No se borran partidas de ventas históricas.
- Invader V, ID 30: renombrado a CHELSE BOOST, conserva código 083, precio y ocho variantes.

## Imágenes generadas

Se utilizó la herramienta integrada imagegen. Los originales se conservaron. Las imágenes generadas se revisaron visualmente y se guardaron en:

- `public/catalog/hombre-variants/chelse/habano.png`
- `public/catalog/hombre-variants/raichu/habano.png`
- `public/catalog/tacoma/negro.png`
- `public/catalog/tacoma/marron-claro.png`
- `public/catalog/tacoma/amarillo.png`

Referencias: `public/catalog/hombre-white/{chelse,raichu,tacoma}-white.png`.

Prompt usado en cada llamada (sustituir `{color}` y `{asset}` según la tabla):

> Edit this exact product photograph for an ecommerce catalog. Change ONLY the upper leather and matching laces to {color}. Preserve the exact shoe geometry, panels, stitching, labels, metal eyelets, black protective toe and heel, black textile, gray midsole and black outsole. Same camera angle. Entire single boot visible on pure white background. No added text. Photorealistic. This asset is {asset}.

| Asset | Color |
| --- | --- |
| chelse-habano | warm tobacco tan brown (Habano), #b7753c |
| raichu-habano | warm tobacco tan brown (Habano), #b7753c |
| tacoma-negro | black |
| tacoma-marron-claro | light taupe brown, #9a8063 |
| tacoma-amarillo | ochre yellow, #e5ae21 |

Son representaciones de color generadas a partir de las fotografías, no fotografías adicionales del inventario físico.
