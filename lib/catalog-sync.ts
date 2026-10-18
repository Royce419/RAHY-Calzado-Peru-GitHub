/** Señal local entre pestañas; el catálogo siempre se vuelve a consultar al servidor. */
export const CATALOG_CHANGED_EVENT = 'rahy:catalog-changed';
export const CATALOG_CHANGED_KEY = 'rahy-catalog-updated';
export function notifyCatalogChanged() {
  window.dispatchEvent(new Event(CATALOG_CHANGED_EVENT));
  try {localStorage.setItem(CATALOG_CHANGED_KEY, crypto.randomUUID());} catch { /* El sondeo sigue funcionando sin almacenamiento local. */ }
}
