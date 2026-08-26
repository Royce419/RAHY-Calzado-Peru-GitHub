# RAHY Calzado Perú

Este paquete contiene el código fuente completo de la tienda RAHY y está preparado para abrirse como una carpeta en Visual Studio Code y guardarse en GitHub.

## Contenido principal

- `app/page.tsx`: tienda, catálogo, carrito y formulario de pago.
- `app/admin-pedidos/`: pantalla para consultar los pedidos.
- `app/api/orders/`: registro de nuevos pedidos.
- `app/api/admin/orders/`: comprobantes de Yape y descarga de Excel.
- `db/`: estructura de la base de datos.
- `lib/`: seguridad del administrador y creación del Excel.
- `public/`: imágenes y elementos visuales.
- Archivos `.css`: diseño para computadora, Android y iPhone.

## Abrir en Visual Studio Code

1. Descomprime el archivo ZIP.
2. Abre Visual Studio Code.
3. Selecciona **File → Open Folder**.
4. Abre la carpeta `RAHY-Calzado-Peru-GitHub`.
5. Selecciona **Terminal → New Terminal**.
6. Ejecuta:

```bash
npm install
npm run dev
```

7. Abre la dirección que aparezca en la terminal.

La tienda se abre en `/` y los pedidos se consultan en `/admin-pedidos`.

## Subir a GitHub

La opción más sencilla es utilizar GitHub Desktop:

1. Abre GitHub Desktop.
2. Selecciona **File → Add Local Repository**.
3. Elige esta carpeta completa.
4. Si solicita crear el repositorio, acepta la opción ofrecida.
5. Presiona **Publish repository**.
6. Usa el nombre `rahy-calzado-peru` y mantenlo privado.

## Importante antes de Vercel

La tienda actual guarda pedidos y comprobantes con servicios de Cloudflare. El catálogo y la interfaz están incluidos, pero antes de publicarla en Vercel se deben adaptar:

- La base de datos de pedidos a una base compatible, como Neon.
- Las imágenes de los comprobantes a Vercel Blob.
- Las funciones del administrador y la descarga de Excel al entorno de Vercel.

No publiques la tienda como definitiva en Vercel sin realizar esa adaptación, porque podrían fallar el registro de pedidos y las fotografías de Yape.

## Seguridad

No subas contraseñas, tokens o archivos `.env` a GitHub. El archivo `.gitignore` ya excluye archivos privados y carpetas generadas.
