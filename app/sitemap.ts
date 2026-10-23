/**
 * FUNCIÓN PRINCIPAL: Lista de direcciones públicas que se presenta a los buscadores.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {url:"https://rahy-peru.com/compra-rapida",changeFrequency:"weekly",priority:0.9},
    {
      url: "https://rahy-peru.com/descubre",
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://rahy-peru.com",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
