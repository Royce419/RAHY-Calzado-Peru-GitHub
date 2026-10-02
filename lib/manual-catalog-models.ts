/**
 * FUNCIÓN PRINCIPAL: Agrupa modelos en los selectores sin perder el identificador original de cada variante.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { ManualCatalogColor, ManualCatalogProduct } from "./manual-order-catalog";

type ModelColor = ManualCatalogColor & { productId: number; label: string };
export type ManualCatalogModel = Omit<ManualCatalogProduct, "colors"> & {
  productIds: number[];
  colors: ModelColor[];
};

// Group only the selector. Original product IDs and color names remain the keys
// used by saved orders, server validation and inventory.
export function manualCatalogModels(catalog: readonly ManualCatalogProduct[]): ManualCatalogModel[] {
  const models = new Map<string, ManualCatalogModel>();
  const normalized = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  for (const product of catalog) {
    const displayName = product.gender === "Hombre" && product.category === "Sport" && product.code === "500" && /^Invader (I|II)$/.test(product.model)
      ? "Invader" : product.gender === "Hombre" && product.category === "Sport" && product.code === "AJÁ" && /^Tim Aja (I|II|III)$/.test(product.model)
        ? "TIM AJA" : product.model;
    const key = JSON.stringify([product.code, displayName, product.gender, product.category].map(normalized).concat(String(product.price)));
    let model = models.get(key);
    if (!model) {
      model = {...product, model: displayName, productIds: [], colors: []};
      models.set(key, model);
    }
    model.productIds.push(product.id);
    model.colors.push(...product.colors.map(color => ({...color, productId: product.id, label: color.name})));
  }
  for (const model of models.values()) {
    const counts = new Map<string, number>();
    const positions = new Map<string, number>();
    for (const color of model.colors) counts.set(color.name, (counts.get(color.name) || 0) + 1);
    for (const color of model.colors) {
      const position = (positions.get(color.name) || 0) + 1;
      positions.set(color.name, position);
      if ((counts.get(color.name) || 0) > 1) color.label = `${color.name} · ${position}`;
    }
  }
  return [...models.values()];
}
