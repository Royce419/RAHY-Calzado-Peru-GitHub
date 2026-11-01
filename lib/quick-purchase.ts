import { manualOrderCatalog, type ManualCatalogProduct } from './manual-order-catalog';
import type { PublishedProduct } from './dynamic-catalog';
import { applyCatalogSettings, type CatalogSetting } from './catalog-management';
import { catalogPrice } from './catalog-prices';
import { catalogColorName } from './catalog-color';
import { promotionPrice } from './promotions';

export function quickPurchaseCatalog(published: PublishedProduct[], settings: CatalogSetting[]) {
  const base = manualOrderCatalog.flatMap(p => {
    const price = catalogPrice(p.id);
    return price === undefined ? [] : [{...p,price}];
  });
  return applyCatalogSettings([...base,...published],settings).filter(p=>p.price>0);
}

/** A varied opening selection; search still exposes every purchasable model. */
export function quickPurchaseHighlights<T extends Pick<ManualCatalogProduct, 'id' | 'image'>>(products: T[], limit = 6): T[] {
  // Alternate women/men and blue, black, brown, olive and grey photos.
  const preferred = [191, 185, 187, 178, 179, 181];
  const ordered = [...products].sort((a, b) => {
    const rank = (id: number) => { const index = preferred.indexOf(id); return index < 0 ? preferred.length : index; };
    return rank(a.id) - rank(b.id);
  });
  const images = new Set<string>();
  return ordered.filter(product => {
    const image = product.image.split('?')[0];
    if (images.has(image)) return false;
    images.add(image);
    return true;
  }).slice(0, limit);
}

export function quickSizes(product: Pick<ManualCatalogProduct, 'gender'>) {
  return Array.from({length:product.gender === 'Dama' ? 5 : 8},(_,i)=>(product.gender === 'Dama' ? 35 : 38)+i);
}
/** Resolve identity and variant from the catalog, never from guest-supplied descriptions. */
export function quickOrderItems(value: string, published: PublishedProduct[], settings: CatalogSetting[]) {
  const input: unknown = JSON.parse(value);
  if (!Array.isArray(input) || !input.length || input.length > 10) throw new Error('Elige entre 1 y 10 calzados.');
  return input.map(raw => {
    if (!raw || typeof raw !== 'object') throw new Error('Revisa el calzado elegido.');
    const id = Number(raw.productId);
    // The quick flow submits a base model ID and an explicit color.
    const product = quickPurchaseCatalog(published,settings).find(p=>p.id===id);
    const setting = settings.find(s=>s.id===id);
    if (!product || setting?.deleted) throw new Error('Este calzado ya no está disponible. Vuelve a elegirlo.');
    const index = product.colors.findIndex(c=>catalogColorName(id,c.name,c.image)===raw.color);
    const color = product.colors[index];
    const size = Number(raw.size), quantity = Number(raw.quantity);
    if (!color || !quickSizes(product).includes(size)) throw new Error('Revisa el color y la talla del calzado.');
    if (!Number.isInteger(quantity) || quantity<1 || quantity>10) throw new Error('La cantidad debe estar entre 1 y 10.');
    const price = promotionPrice(setting?.price ?? product.price, setting?.promotion, Date.now(), {color:raw.color,size});
    if (price<=0) throw new Error('Consulta la disponibilidad de este modelo con la tienda.');
    if (Number(raw.price)!==price) throw new Error('El precio cambió. Actualiza la página y revisa el total antes de pagar.');
    return {productId:id>=1_000_000 ? id+index : id, model:product.model, code:product.code, size,
      color:catalogColorName(id,color.name,color.image), colorHex:color.hex, gender:product.gender,
      category:product.category,image:color.image || product.image, quantity,price};
  });
}
