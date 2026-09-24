# Auditoría de orientación del catálogo — 24 septiembre 2026

Esta auditoría describe el estado anterior. Ver [avance posterior de Hombre](hombre-horizontal.md) y su inventario de variantes.

La corrección anterior no unificó el catálogo completo. Se revisaron visualmente todas las variantes estáticas activas, aplicando los encuadres y sustituciones actualmente utilizados por `CatalogShoeImage`. La clasificación es visual; no son ángulos calculados.

| Grupo | Fichas agrupadas | Variantes revisadas | Resultado |
| --- | ---: | ---: | --- |
| Hombre RAHY | 38 | 257 | 21 vistas laterales preparadas; 27 diagonales muy marcadas; 209 con perspectiva original mixta |
| Dama | 18 | 95 | Vistas de tres cuartos o cercanas al perfil; ninguna con el nuevo perfil lateral estricto |
| CAT originales | 122 | 123 | Páginas de catálogo completas, con textos y fotografías secundarias |

Las fichas agrupadas reúnen algunos IDs y nombres de modelo que comparten código. Las 475 variantes revisadas no equivalen a 475 modelos distintos.

## Causa

Las tarjetas RAHY, los destacados, el detalle y los selectores de colores utilizan el componente común sin rotación CSS. La dirección y la perspectiva están dentro de las fotografías. Nivelar una foto mediante rotación no convierte una toma de tres cuartos en un perfil lateral.

Los 21 perfiles preparados de hombre corresponden a K3 (5), KENEDDY (7) y nueve fotografías principales sustituidas. Dama no tenía sustituciones de perspectiva.

## Defecto corregido

En el detalle, una regla más específica aplicaba `object-fit: fill` a fotos sin medición de encuadre, anulando su ajuste `contain`. Esto podía estirar imágenes rectangulares dentro de un contenedor cuadrado. Se corrigió la especificidad del fallback para conservar las proporciones en todo el catálogo, incluidas nuevas fotos sin medición.

Se identificaron 13 variantes locales sin medición: MAXUS (5640–5644), Tacoma (2060–2062), Chelse (2105), Raichu (2165), Holton (2265) y CHELSE BOOST (2602 y 2607).

## Imágenes que aún requieren trabajo

- Hombre: las diagonales más marcadas aparecen en GP, Colorado, Holton y algunos EQT y Chelse. Otros modelos alternan la punta hacia izquierda y derecha.
- Dama: Cross, Strong, Chelse Boost, Wolfi e Intruder conservan vista superior o de tres cuartos. RAPTOR está cerca del perfil, aunque no es una toma estrictamente lateral.
- CAT: las fichas completas contienen fotografías laterales aprovechables; necesitan extracción individual, no inclinar toda la página.
- Tacoma conserva variantes con mucho margen; Cross Hombre y Tim Aja presentan restos de fotografías vecinas en algunas fuentes.

No se reconstruyeron masivamente los productos ni se dio el catálogo por corregido a perfil: para uniformar la perspectiva conservando fielmente cada diseño se necesitan fotografías laterales de cada variante, o reconstrucciones revisadas individualmente. La corrección de CSS resuelve deformaciones, no la perspectiva original.
