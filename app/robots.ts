import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin-pedidos", "/admin-login"] },
    sitemap: "https://rahy-peru.royceramirez0409.workers.dev/sitemap.xml",
  };
}
