/**
 * FUNCIÓN PRINCIPAL: Catálogo visible para las páginas por modelo y el sitemap, con precios y ocultos del panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { managedCatalog } from "./catalog";
import { manualOrderCatalog } from "../lib/manual-order-catalog";
import { storeBaseDetails } from "../lib/store-base-products";
import { groupProductPages, type ProductPageProduct } from "../lib/product-pages";

/**
 * Usa el catálogo administrado (precios cambiados, modelos ocultos y modelos nuevos del panel).
 * Si la base no responde, muestra el catálogo base para que las páginas sigan disponibles.
 */
async function visibleCatalog(): Promise<ProductPageProduct[]> {
  try {
    return (await managedCatalog()).map((product) => ({ ...product, promotion: product.promotion ?? null }));
  } catch {
    return manualOrderCatalog.map((product) => ({ ...product, ...storeBaseDetails(product.id, product.price), promotion: null }));
  }
}

/** Una página por modelo; los colores registrados como productos aparte se agrupan en ella. */
export async function productPageCatalog() {
  return groupProductPages(await visibleCatalog());
}
