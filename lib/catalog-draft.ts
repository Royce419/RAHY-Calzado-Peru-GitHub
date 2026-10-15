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
