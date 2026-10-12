# Vista ilustrativa IA · MAXUS negro con malla

Acceso local: `/?producto=182`.

El visor se activa exclusivamente para `/catalog/maxus-900/negro-malla.png` y su perfil `/catalog/perfil/182.webp`. No se aplica a otros colores.

La imagen `public/catalog/maxus-900/ai-360/atlas-v2.png` se generó con IA tomando la fotografía original como referencia. Contiene 36 celdas en una cuadrícula de 6 × 6: seis orientaciones horizontales y seis elevaciones, desde la suela completa hasta la parte superior. Las partes ocultas, el dibujo de la suela y algunos detalles son estimados; no es un modelo 3D ni una captura real de 360°.

`app/components/AiShoeViewer.tsx` ofrece cuatro vistas fijas: principal (misma fotografía de perfil del catálogo), frente, talón y suela. La opción de giro se retiró. La etiqueta superior identifica las vistas como IA y el botón Fotografías permite volver a las imágenes originales. El aviso inferior se retiró.

Antes de utilizar las vistas como referencia técnica o comercial exacta, sustituirlas por fotografías reales del mismo modelo y color.

## Mejora de nitidez

La vista lateral usa la fotografía original `public/catalog/maxus-900/negro-malla.png` (1254 × 1254). Frente, talón y suela usan `public/catalog/maxus-900/ai-360/fixed-views-hd-v1.png`, una nueva cuadrícula de 2 × 2 (1254 × 1254; cada vista 627 × 627), reemplazando las celdas de aproximadamente 209 × 209 de la cuadrícula anterior. Las superficies ocultas continúan siendo ilustrativas.

Generación: herramienta integrada image_gen, referencia fotografía original MAXUS. Prompt: crear una cuadrícula cuadrada 2 × 2 con lateral, frente, talón y suela completa del mismo botín negro con malla; fondo blanco, cada vista completa en su cuadrante, textura de cuero, malla, costuras y cordones nítidos; conservar colores y detalles visibles, sin desenfoque ni superposición. Se pidió resolución máxima; el resultado entregado fue 1254 × 1254.

La primera posición usa `/catalog/perfil/182.webp` (1200 × 800), coincidiendo con la orientación de las tarjetas de color del catálogo.
