/**
 * FUNCIÓN PRINCIPAL: Resuelve los datos y la imagen del producto para incorporarlos al PDF.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { manualOrderCatalog, normalizeCatalogSearch } from "./manual-order-catalog";
import { baseProductId } from "./catalog-prices";
import { catalogColorName } from "./catalog-color";
import type { OrderPdfItem } from "./order-pdf";

// Older orders may only contain the model and color, without a saved photo.
export function orderPdfProduct(item: OrderPdfItem & { productId?: number; gender?: string }): OrderPdfItem {
  if (item.image) return item;
  const model = normalizeCatalogSearch(item.model);
  const candidates = manualOrderCatalog.filter((product) =>
    (!item.gender || !["Hombre", "Dama"].includes(item.gender) || product.gender === item.gender) &&
    (item.productId ? product.id === baseProductId(item.productId) :
      normalizeCatalogSearch(product.model) === model && (!item.code || product.code === item.code)));
  const matches = candidates.flatMap((product) => product.colors
    .filter((variant) => normalizeCatalogSearch(variant.name) === normalizeCatalogSearch(catalogColorName(product.id,item.color)))
    .map((variant) => variant.image || product.image));
  const images = [...new Set(matches)];
  return images.length === 1 ? { ...item, image: images[0] } : item;
}
