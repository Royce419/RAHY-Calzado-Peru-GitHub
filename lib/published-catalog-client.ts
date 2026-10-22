import type {PublishedProduct} from './dynamic-catalog';
import type {CatalogSetting} from './catalog-management';
type Catalog = {products: PublishedProduct[]; settings: CatalogSetting[]};
let cached: {data: Catalog; at: number} | undefined;
let pending: {promise: Promise<Catalog>; fresh: boolean} | undefined;
let revision = 0;

/** Share public data and in-flight requests across components in this tab. */
export function loadPublishedCatalog(fresh = false): Promise<Catalog> {
  if (pending && (!fresh || pending.fresh)) return pending.promise;
  if (!fresh && cached && Date.now() - cached.at < 60_000) return Promise.resolve(cached.data);
  const current = ++revision;
  const promise = (async () => {
    const response = await fetch(fresh ? '/api/catalog?fresh=1' : '/api/catalog', {
      cache: fresh ? 'no-store' : 'default', signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('No se pudo consultar el catálogo.');
    const data = await response.json();
    if (!Array.isArray(data.products) || (data.settings !== undefined && !Array.isArray(data.settings))) throw new Error('Catálogo inválido.');
    const catalog: Catalog = {products: data.products, settings: data.settings || []};
    if (current === revision) cached = {data: catalog, at: Date.now()};
    return catalog;
  })();
  pending = {promise, fresh};
  void promise.finally(() => {if (pending?.promise === promise) pending = undefined;}).catch(() => {});
  return promise;
}
