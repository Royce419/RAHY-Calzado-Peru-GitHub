import type {PublishedProduct} from './dynamic-catalog';
import type {Promotion} from './promotions';
export type CatalogSetting = {id: number; price?: number; originalPrice?: number; featured?: boolean; hidden?: boolean; deleted?: boolean; promotion?: Promotion | null; description?: string};
export function parseCatalogSetting(input: unknown): CatalogSetting {
  const value = input as Record<string, unknown>;
  if (!value || !Number.isSafeInteger(value.id) || Number(value.id) <= 0) throw new Error('Selecciona un modelo válido.');
  const result: CatalogSetting = {id: Number(value.id)};
  for (const key of ['featured', 'hidden', 'deleted'] as const) if (value[key] !== undefined) {
    if (typeof value[key] !== 'boolean') throw new Error('Revisa la selección del modelo.');
    result[key] = value[key];
  }
  if (value.price !== undefined || value.originalPrice !== undefined) {
    for (const key of ['price', 'originalPrice'] as const) {
      if (!/^\d{1,5}(\.\d{1,2})?$/.test(String(value[key])) || Number(value[key]) <= 0) throw new Error('Los precios deben ser mayores que cero y tener hasta dos decimales.');
      result[key] = Math.round(Number(value[key]) * 100) / 100;
    }
    if (result.price! > result.originalPrice!) throw new Error('El precio de venta no puede superar el precio real.');
  }
  if (value.description !== undefined) {
    if (typeof value.description !== 'string' || value.description.trim().length > 1000) throw new Error('La descripción admite hasta 1000 caracteres.');
    // Vacía vuelve a la descripción original del modelo.
    result.description = value.description.trim();
  }
  if (Object.keys(result).length === 1) throw new Error('No hay cambios para guardar.');
  return result;
}
export function applyCatalogSettings<T extends {id: number; price: number}>(products: T[], settings: CatalogSetting[], includeUnavailable = false): (T & Partial<PublishedProduct> & {featured?: boolean; hidden?: boolean; deleted?: boolean; promotion?: Promotion | null})[] {
  const byId = new Map(settings.map(setting => [setting.id, setting]));
  return products.filter(product => includeUnavailable || (!byId.get(product.id)?.deleted && !byId.get(product.id)?.hidden)).map(product => {
    const setting = byId.get(product.id);
    if (!setting) return product;
    const {description, ...rest} = setting;
    return {...product, ...rest, ...(description ? {description} : {})};
  });
}
