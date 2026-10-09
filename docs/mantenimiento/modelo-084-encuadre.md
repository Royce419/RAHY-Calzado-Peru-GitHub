# Modelo 084: trasera recta y encuadre del 050

Solicitud del usuario del 9 de octubre de 2026: que el 084 se vea recto y con el mismo encuadre del 050.

Se editaron los siete colores con imagegen integrado. Archivos finales en `public/catalog/chelse-084-perfil/`: `6-v2.png`, `2120-v2.png`, `2121-v2.png`, `2122-v2.png`, `2123-v2.png`, `2124-v2.png` y `2125-v2.png`. Los originales se conservaron. Se revisaron visualmente los siete resultados antes de incorporarlos.

Prompt aplicado a cada color: corregir únicamente el borde trasero izquierdo para que descienda recto desde la caña al talón, sin prolongación ni ensanchamiento hacia atrás; preservar el color exacto, emblema lateral CAT, logo de puntera, dos tiras, panel elástico, costuras, puntera, entresuela beige y suela negra. Vista lateral horizontal hacia la derecha, calzado completo y fondo blanco en lienzo 3:2. Referencia de geometría y encuadre: Arena v3 del 050; no copiar sus colores o diseño.

`lib/catalog-profile-images.json` redirige tanto las referencias originales como los perfiles previos a las nuevas fotos. `lib/catalog-image-bounds.json` contiene medidas de cada foto sin editar sus píxeles. `CatalogShoeImage` reconoce los nuevos perfiles para aplicar el mismo cuadro compacto del 050, sin deformar las proporciones de las fotografías.

Publicado con versión Cloudflare `85f8ade3-c874-433c-8a39-362e96575529`. Compilación y TypeScript satisfactorios. Los siete PNG públicos responden 200 y coinciden byte por byte con los archivos revisados. El código servido por la ficha referencia las fotos nuevas.

## Corrección de la parte delantera

El usuario pidió acortar la parte delantera que quedó excesivamente salida. Se editaron con imagegen integrado los siete perfiles v2 y se guardaron como `public/catalog/chelse-084-perfil/{6,2120,2121,2122,2123,2124,2125}-v3.png`. Se revisaron visualmente los siete resultados, completos sobre blanco y con trasera recta. Instrucción aplicada: acortar aproximadamente 25% el tramo de cuero entre la curva del tobillo y la puntera, acercar el conjunto de puntera y ajustar coherentemente el tramo correspondiente de suela; conservar tamaño de puntera, logos, color, caña, panel elástico, tiras y talón recto. Referencia secundaria: fotografía original del mismo color. No estirar la foto para ocupar el espacio liberado.

Se conservaron los archivos anteriores y se actualizaron las redirecciones y medidas de encuadre. La relación ancho/alto visible de los perfiles pasó de aproximadamente 1.44–1.51 a 1.28–1.39, lo que confirma una silueta más compacta; no se aplicó deformación por CSS.

Corrección delantera v3 publicada con Cloudflare `5be6b41c-35d7-4c71-985e-b01faebe9113`. Compilación de producción y TypeScript satisfactorios. Se comprobaron los siete PNG públicos contra los archivos locales y las referencias v3 servidas por la ficha.
