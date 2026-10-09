# Tamaño de las fotos de hombre y dama

Las tarjetas de hombre y dama usan `app/CatalogShoeImage.tsx`. El encuadre toma como referencia el calzado visible, en lugar del lienzo blanco de cada archivo. Se conserva la proporción original y se reserva un margen para cordones, suela y tiradores. Las fotos originales no se modifican.

`lib/catalog-image-bounds.json` contiene los encuadres medidos previamente, por lo que no se analizan píxeles en el navegador. Las imágenes desconocidas o con fondo fotográfico mantienen un encuadre completo con `contain`. La sección independiente de Originales CAT conserva sus tarjetas.

Después de añadir o sustituir fotos locales:

```sh
node scripts/catalog-image-bounds.mjs
```

Si macOS ha descargado los archivos locales a iCloud, `--from-git` permite medir los originales del último commit. Usar esta opción solo cuando las fotos ya estén confirmadas en Git.

Comprobación: vista local en Chrome con RAPTOR PRO, RAPTOR, Strong y Chelse Boost. Los cuatro aparecen completos con altura visible equivalente. Las siete pruebas existentes de catálogo y precios pasan. No se ha realizado un despliegue.
