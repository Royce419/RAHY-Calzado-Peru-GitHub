# Búsqueda de calzado por foto

El acceso flotante está en todas las páginas. Los botones de pedidos, inventario y cotizaciones seleccionan el modelo y color; el usuario confirma talla, cantidad y precio antes de guardar. Los filtros de pedidos permiten encontrar pedidos del modelo elegido.

La foto se procesa localmente en un Web Worker mediante CLIP (`Xenova/clip-vit-base-patch32`, q8). La primera búsqueda descarga el modelo desde Hugging Face y el runtime WASM; requiere conexión y puede demorar. El navegador almacena los recursos del modelo en caché. Las coincidencias son sugerencias visuales, no una identificación garantizada. Cerrar el diálogo cancela el procesamiento.

El índice público contiene solo vectores de fotos del catálogo, nunca fotos de clientes ni información de pedidos. Las nuevas publicaciones de `/api/catalog` se comparan en el dispositivo; si sus imágenes no están disponibles se informa la comparación incompleta.

Regenerar el índice cuando cambien las fotos del catálogo base:

```sh
node --experimental-strip-types scripts/build-visual-index.mjs
node --experimental-strip-types --test lib/visual-search/core.test.mjs
```

El generador reutiliza las imágenes ya indexadas por URL. Si cambia el contenido manteniendo la URL, eliminar la entrada correspondiente del JSON antes de regenerar. El modelo se descarga en `.sites-runtime/visual-model` (ignorado por Git).

## Comparación por zonas y porcentajes

Las fotos conservan su proporción y se comparan completas y por zonas solapadas (hasta cuatro vistas). El usuario también puede enfocar una zona del original. La comparación usa la mayor similitud coseno entre esas vistas y las referencias de cada color, incluidas 41 fotos de escenas originales disponibles junto al catálogo. No se modifica el orden por nombre, género ni por el modelo esperado.

El porcentaje es `100 × similitud coseno`, limitado a 0–100 y redondeado a una décima. No es probabilidad ni se normaliza el ganador artificialmente a 100%. Diferencias menores de tres puntos muestran un aviso de resultados cercanos. Una foto ajena al catálogo también puede producir sugerencias: se requiere confirmación visual.

Pruebas: `node --experimental-strip-types --test lib/visual-search/*.test.mjs`. La comprobación con inferencia real `node --experimental-strip-types scripts/check-visual-search.mjs` crea un collage de prueba en `/tmp`, compara la versión anterior y la nueva y verifica Oufusen, GP y Colorado. No sustituye una evaluación con fotos nuevas de clientes ni garantiza la identificación de cualquier foto.
