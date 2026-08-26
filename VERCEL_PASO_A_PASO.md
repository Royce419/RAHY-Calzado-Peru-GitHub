# Publicar RAHY en Vercel

Esta carpeta reemplaza la versión anterior del repositorio. Conserva el catálogo, el carrito, el checkout, los comprobantes y `/admin-pedidos`.

## 1. Reemplazar el repositorio

1. Copia todo el contenido de esta carpeta.
2. Abre `RAHY-Calzado-Peru-GitHub` en tu Escritorio.
3. Sustituye sus archivos por estos.
4. En GitHub Desktop escribe `Adaptación para Vercel`.
5. Pulsa **Commit to main** y después **Push origin**.

## 2. Crear la base de datos

En Vercel abre el proyecto y entra a **Storage**. Crea una base de datos Postgres/Neon y conéctala al proyecto. Vercel debe crear la variable `DATABASE_URL`.

## 3. Crear almacenamiento de fotos

En **Storage**, crea un almacén **Blob** y conéctalo al proyecto. Vercel debe crear `BLOB_READ_WRITE_TOKEN`.

## 4. Proteger los pedidos

En **Settings → Environment Variables**, crea:

- Nombre: `ADMIN_PASSWORD`
- Valor: una contraseña privada y difícil de adivinar.
- Entornos: Production, Preview y Development.

## 5. Desplegar

Abre **Deployments** y pulsa **Redeploy** si Vercel no inicia el despliegue automáticamente. La tienda estará en la raíz y los pedidos en `/admin-pedidos`.

No publiques ni compartas `ADMIN_PASSWORD`, `DATABASE_URL` o `BLOB_READ_WRITE_TOKEN`.
