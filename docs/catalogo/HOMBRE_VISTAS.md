# Cuatro vistas por modelo y color · Hombre

Cada combinación de modelo y color tiene un juego propio de vistas: principal, frente, talón y suela. La vista principal conserva exactamente la fotografía revisada que aparece en las tarjetas de color del catálogo. No se reutilizan vistas generadas de otro color ni se ofrece giro.

Las otras tres vistas se generan con la herramienta integrada `image_gen`, tomando como referencia la fotografía de esa combinación. Las superficies que no aparecen en la referencia son ilustrativas. La etiqueta superior del visor las identifica como IA; el botón Fotografías vuelve a las fotos del producto.

Los archivos nuevos se guardan en `public/catalog/hombre-vistas/<id>-v1.png`. MAXUS negro conserva su archivo existente. Cada cuadrícula contiene cuatro celdas grandes (2 × 2), evitando ampliar los pequeños fotogramas de la antigua animación.

`HOMBRE_VISTAS_PROGRESO.json` registra las 273 combinaciones de la sección Hombre, su foto de referencia, destino, estado y prompt final por combinación. `lib/generated-shoe-views.json` incorpora únicamente los juegos generados y revisados. No incluye la sección independiente Originales CAT ni productos publicados posteriormente desde administración.

Prompt base usado con la herramienta integrada: crear una cuadrícula cuadrada 2 × 2 del modelo y color exactos de la referencia; lateral arriba a la izquierda, frente arriba a la derecha, talón abajo a la izquierda y suela completa abajo a la derecha. Conservar altura, silueta, materiales, colores, cordones, costuras y estructura de la suela. Fondo blanco, calzado completo dentro de cada cuadrante, margen de seguridad del 10 %, textura nítida, sin desenfoque, superposición, bordes ni textos añadidos. Las superficies ocultas deben ser físicamente plausibles.
