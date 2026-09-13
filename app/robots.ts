/**
 * FUNCIÓN PRINCIPAL: Reglas de indexación que se entregan a los buscadores.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin-pedidos", "/admin-login"] },
    sitemap: "https://rahy-peru.calzados.workers.dev/sitemap.xml",
  };
}
