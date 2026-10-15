import {catalogCategories, type PublishedProduct} from './dynamic-catalog';
export function duplicateCatalogFields(product: PublishedProduct) {
  return {
    model: product.model, code: '', gender: product.gender,
    category: catalogCategories.includes(product.category as typeof catalogCategories[number]) ? product.category : 'Sport',
    price: String(product.price), originalPrice: String(product.originalPrice), description: product.description,
  };
}
/** The first color is the cover image throughout publication, storefront and quotations. */
export function chooseCatalogCover<T>(photos: T[], index: number): T[] {
  if (!Number.isInteger(index) || index < 0 || index >= photos.length) return photos;
  return [photos[index], ...photos.filter((_, position) => position !== index)];
}

export function catalogCodeErrors(drafts: {code: string; gender: string}[], products: {code: string; gender: string}[]): string[] {
  const key = (value: {code: string; gender: string}) => `${value.gender}:${value.code.trim().toUpperCase()}`;
  const existing = new Set(products.map(key));
  const counts = new Map<string, number>();
  for (const draft of drafts) if (draft.code.trim()) counts.set(key(draft), (counts.get(key(draft)) || 0) + 1);
  return drafts.map(draft => !draft.code.trim() ? '' : existing.has(key(draft)) ? 'Este código ya existe para este género. Elige otro código o edita el modelo existente.' : (counts.get(key(draft)) || 0) > 1 ? 'Este código está repetido en los modelos que estás preparando.' : '');
}
export type CatalogDraftFields = {model: string; code: string; gender: 'Hombre' | 'Dama'; category: string; originalPrice: string; price: string; description: string};
export type SavedCatalogDraft = {
  version: 1; savedAt: number; mode: string; shared: CatalogDraftFields;
  photos: (CatalogDraftFields & {id: string; file: File; original: File; name: string; hex: string})[];
};
