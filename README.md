# RAHY Calzado Perú

Tienda de calzado y sistema de gestión con catálogo, variantes, carrito, registro de pedidos, comprobantes, inventario, almacén, seguimiento, cotizaciones y documentos con fotos.

## Organización del proyecto

| Carpeta | Uso |
| --- | --- |
| app/ | Pantallas, rutas y componentes; app/styles/ contiene los estilos compartidos. |
| db/ | PostgreSQL, consultas y migraciones de datos. |
| lib/ | Catálogo, seguridad y reglas del negocio. |
| public/ | Imágenes y archivos que utiliza la web. |
| scripts/ | Herramientas de mantenimiento y preparación. |
| tests/ | Pruebas unitarias y de integración. |
| docs/ | [Documentación ordenada por tema](docs/README.md). |

La vista del Explorador se configura en .vscode/settings.json. Las configuraciones de Next.js, npm y Cloudflare permanecen en la raíz del proyecto.

## Entender el código

Abre la **[Guía del código](docs/GUIA_DEL_CODIGO.md)**. Incluye el mapa de módulos, la función principal de cada archivo, el recorrido de un pedido, los estilos, la base de datos y los comandos del proyecto. Los módulos de `app/`, `lib/` y `db/` tienen comentarios `FUNCIÓN PRINCIPAL` para orientarte desde el editor.

## Ejecutar localmente

1. Usa una versión de Node compatible con `package.json` (mínimo 22.13.0).
2. Configura las variables privadas del entorno local. Si utilizas `.env.example`, completa los valores requeridos por los módulos de base de datos, autenticación y archivos.
3. Ejecuta:

```bash
npm install
npm run dev
```

Abre la dirección que indique Next.js, normalmente `http://localhost:3000`.

## Rutas principales

| Dirección | Función |
| --- | --- |
| `/` | Tienda, catálogo y carrito. |
| `/admin-login` | Acceso administrativo. |
| `/admin-pedidos` | Registro y gestión de pedidos. |
| `/admin-pedidos/historial` | Historial y anulaciones. |
| `/administrador` | Panel del propietario. |
| `/administrador/calzados` | Publicar calzados y variantes. |
| `/administrador/cotizaciones` | Cotizaciones de clientes. |
| `/administrador/equipo` | Personal y permisos. |
| `/mi-cuenta`, `/mis-pedidos` | Cuenta y pedidos del cliente. |
| `/seguimiento-pedido` | Consulta del seguimiento registrado en RAHY. |

## Servicios y publicación

La aplicación utiliza Next.js y React, PostgreSQL/Neon para los datos y Vercel Blob para los archivos. OpenNext prepara la versión que se publica en Cloudflare Workers.

```bash
npm run build:cloudflare
npm run preview:cloudflare
```

Para publicar la compilación, el comando configurado es `npm run deploy:cloudflare`. Revisa `wrangler.jsonc` para identificar el Worker de destino.

Las contraseñas, conexiones y tokens se configuran en el entorno y no se incluyen en la documentación. La [guía de Vercel](docs/despliegue/VERCEL_PASO_A_PASO.md) se conserva como referencia de ese entorno; no sustituye la configuración actual de Cloudflare.
