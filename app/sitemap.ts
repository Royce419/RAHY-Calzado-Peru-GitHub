/**
 * FUNCIÓN PRINCIPAL: Lista de direcciones públicas que se presenta a los buscadores, incluida una página por modelo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { MetadataRoute } from "next";
import { productPageCatalog } from "../db/product-pages";
import { catalogDisplayImage } from "../lib/catalog-display-image";
import { absoluteUrl, productPath, SITE_URL } from "../lib/product-pages";

// Incluye los modelos nuevos o retirados desde el panel sin esperar otro despliegue.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { pages: products } = await productPageCatalog();
  return [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/compra-rapida`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/descubre`, changeFrequency: "weekly", priority: 0.8 },
    ...products.map((product) => ({
      url: absoluteUrl(productPath(product)),
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: [absoluteUrl(catalogDisplayImage(product.image))],
    })),
  ];
}
