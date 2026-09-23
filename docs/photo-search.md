# Búsqueda de calzado por foto

En la tienda, la cámara está junto a la lupa y «Seguir pedido» en el encabezado. Los botones de pedidos, inventario y cotizaciones seleccionan el modelo y color; el usuario confirma talla, cantidad y precio antes de guardar. Los filtros de pedidos permiten encontrar pedidos del modelo elegido.

La foto se procesa localmente en un Web Worker. Se combinan dos modelos q8:

- DINOv2 (`Xenova/dinov2-small`): descriptor visual de estructura, comparado exclusivamente con las fotos principales de variantes. Las escenas con cajas no pueden reemplazar esta comparación.
- CLIP (`Xenova/clip-vit-base-patch32`): apariencia, usando esas fotos y referencias adicionales de escenas del catálogo.

Las imágenes se comparan completas y por zonas solapadas (hasta cuatro vistas). DINOv2 usa el token CLS normalizado; CLIP usa su proyección normalizada y conserva toda la vista con relleno blanco. Las fotos del índice y las publicaciones dinámicas usan el mismo extractor correspondiente. El usuario puede enfocar una zona del original.

El puntaje final es `0.65 × similitud estructural + 0.35 × similitud de apariencia`; ambas son similitudes coseno. Se elige el color con mayor puntaje de cada modelo y se ordenan los modelos por puntaje descendente. El porcentaje representa ese puntaje multiplicado por 100, limitado a 0–100 y redondeado a una décima. No es probabilidad, no se fuerza al ganador a 100%, ni se favorece un nombre o código. Diferencias menores de tres puntos muestran un aviso de resultados cercanos. La identificación todavía requiere confirmación visual; no certifica materiales, protección ni otras características no observables.

La primera búsqueda descarga los modelos desde Hugging Face y el runtime WASM; requiere conexión y puede demorar. El navegador almacena los modelos en caché. Cerrar el diálogo cancela el procesamiento. No se cargan fotos de clientes al servidor ni al índice.

`public/visual-search/catalog-v2.json` contiene vectores del catálogo y los identificadores de ambos modelos. El índice v1 se conserva para pestañas anteriores. Las nuevas publicaciones de `/api/catalog` se comparan en el dispositivo; si sus imágenes no están disponibles se informa la comparación incompleta.

Regenerar cuando cambien las fotos del catálogo base:

```sh
node --experimental-strip-types scripts/build-visual-index.mjs
node --experimental-strip-types --test lib/visual-search/*.test.mjs
node --experimental-strip-types scripts/check-visual-search.mjs
```

El generador reutiliza referencias por URL. Si cambia el contenido manteniendo la URL, eliminar su entrada del índice v2 antes de regenerar. El modelo se almacena en `.sites-runtime/visual-model` (ignorado por Git).

La comprobación con inferencia real crea un collage temporal, verifica Oufusen, GP y Colorado y compara el ranking de CLIP con el combinado. Opcionalmente, `VISUAL_TEST_PHOTO` permite probar una foto local del Intruder Habano (modelo 20); la foto no se añade al repositorio ni al índice. Estas pruebas verifican regresiones concretas, no estiman precisión general en fotos nuevas.

Si falla `/api/catalog`, la búsqueda continúa con el catálogo base y muestra explícitamente que las nuevas publicaciones no se pudieron cargar. No se interpreta el fallo como ausencia de productos nuevos. Esto permite buscar modelos base durante una interrupción de la base de datos; no restablece pedidos ni inventario.

### Refinamiento de escenas con baja similitud

Cuando la mejor comparación global es inferior a 0.60, se comparan descriptores
locales DINOv2 de las distintas vistas y el histograma de color (excluyendo blanco).
El umbral es una regla del buscador, no una probabilidad calibrada. Los casos con
mejor coincidencia global conservan la clasificación anterior. No hay reglas por
código de producto ni fotos de clientes dentro de los índices públicos.

`node --experimental-strip-types scripts/build-visual-details.mjs` genera
`details-v1.json` (descriptores cuantizados) y `colors-v1.json` a partir del catálogo.
Se normalizan al cargarlos en el worker del navegador. Para la prueba privada de
la captura Chelsea, pasar `VISUAL_CHELSEA_PHOTO=/ruta/local.jpg` al script de
verificación. No copiar esa captura a `public`.

### Selección, nitidez y segunda toma

La imagen se recorta localmente antes de inferencia. El aviso de nitidez usa energía
de bordes y resolución: es orientativo y no bloquea la búsqueda. Se muestran tres
candidatos con ampliación. En casos débiles o cercanos se permite añadir una segunda
toma; se promedian las puntuaciones de modelos presentes en ambas búsquedas y se
advierte si sus primeros candidatos difieren. Esto no calibra probabilidades.

El diálogo carga `/api/catalog` una sola vez por apertura (incluido el intento fallido).
Recortes y segunda toma reutilizan el catálogo en memoria. No se suben imágenes ni
se crean registros o consultas adicionales a Neon por estas operaciones.


## CAT originales

Las 123 referencias de `lib/cat-original-catalog.ts` se comparten entre la tienda y `manualOrderCatalog`, por lo que están disponibles en búsqueda, registro, inventario y cotizaciones. Conservan sus identificadores y precios; el código se obtiene de la descripción de la ficha existente. El catálogo fuente no tiene un campo de color verificado para esas referencias: se muestra «Según ficha P…», sin inventar un nombre de color.

`catalogReferenceBox()` delimita la zona del zapato en las fichas CAT; el generador de vectores, los detalles y el procesamiento de respaldo usan ese mismo encuadre. Los originales completos se conservan para consultar la ficha. Los vectores se generan previamente como archivos estáticos: añadir estas referencias no introduce consultas adicionales a Neon por comparación ni subidas de las fotos del usuario.

Regenerar también los descriptores de detalle después de ampliar el índice:

```sh
node --experimental-strip-types scripts/build-visual-details.mjs
```

El benchmark incluye tres zapatos CAT recortados de sus propias fichas (Invader ST, Colorado Sneaker Low y Carlie Boot), además de las regresiones anteriores. Esto comprueba integración y correspondencia de las referencias; no mide la precisión ante cualquier fotografía real ni certifica la autenticidad de un calzado.
