# RAHY Calzado Perú

Este paquete contiene el código fuente completo de la tienda RAHY y está preparado para abrirse como una carpeta en Visual Studio Code y guardarse en GitHub.

## Guía de las funciones del código

Consulta [docs/GUIA_DEL_CODIGO.md](docs/GUIA_DEL_CODIGO.md) para conocer la función de cada módulo y cómo se conectan.

La documentación por tema está en [docs/README.md](docs/README.md).

## Contenido principal

- `app/page.tsx`: tienda, catálogo, carrito y formulario de pago.
- `app/admin-pedidos/`: pantalla para consultar los pedidos.
- `app/api/orders/`: registro de nuevos pedidos.
- `app/api/admin/orders/`: registro, edición, pagos, separación, comprobantes y exportación de pedidos.
- `db/`: estructura de la base de datos.
- `lib/`: reglas de negocio, seguridad, catálogo y generación de documentos.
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

## Entorno actual

La aplicación se prepara con Next.js y OpenNext para Cloudflare Workers. Los pedidos se guardan en PostgreSQL/Neon y los comprobantes en Vercel Blob. Consulta los comandos vigentes en [README.md](README.md) y la configuración de destino en `wrangler.jsonc`.

## Seguridad

No subas contraseñas, tokens o archivos `.env` a GitHub. El archivo `.gitignore` ya excluye archivos privados y carpetas generadas.
