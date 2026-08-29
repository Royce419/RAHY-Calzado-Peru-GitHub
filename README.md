# RAHY Calzado Perú — Vercel

Tienda responsive de calzado RAHY con catálogo, variantes de color, tallas, carrito, checkout Yape, registro de pedidos, comprobantes y exportación a Excel.

## Ejecutar localmente

1. Copia `.env.example` como `.env.local` y completa sus valores.
2. Ejecuta `npm install`.
3. Ejecuta `npm run dev`.
4. Abre `http://localhost:3000`.

## Publicar

Lee `VERCEL_PASO_A_PASO.md`. La compilación de producción fue validada con `npm run build`.

## Rutas

- Tienda: `/`
- Administración: `/admin-pedidos`
- Acceso administrativo: `/admin-login`

## Variables requeridas

- `DATABASE_URL`: conexión Postgres/Neon.
- `BLOB_READ_WRITE_TOKEN`: almacenamiento Vercel Blob.
- `ADMIN_PASSWORD`: contraseña privada del administrador.
- `GOOGLE_MAPS_API_KEY`: clave de Google Cloud con Places API (New) habilitada para sugerir agencias Shalom según el destino.
