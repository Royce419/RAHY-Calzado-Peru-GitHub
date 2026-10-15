import type {SavedCatalogDraft} from './catalog-draft';
// Structured cloning in IndexedDB retains the prepared and original photo files.
async function draftStore<T>(action: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('rahy-catalog-drafts', 1);
    request.onupgradeneeded = () => {request.result.createObjectStore('drafts');};
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('No se pudo abrir el almacenamiento de borradores.'));
    request.onblocked = () => reject(new Error('Cierra otras pestañas de administración y vuelve a intentarlo.'));
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('drafts', mode), request = action(transaction.objectStore('drafts'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(new Error('No se pudo guardar o recuperar el borrador. Comprueba el espacio disponible del navegador.'));
    });
  } finally {db.close();}
}
export async function loadCatalogDraft() {return draftStore<SavedCatalogDraft | undefined>(store => store.get('current'), 'readonly');}
export async function saveCatalogDraft(draft: SavedCatalogDraft) {await draftStore(store => store.put(draft, 'current'), 'readwrite');}
export async function deleteCatalogDraft() {await draftStore(store => store.delete('current'), 'readwrite');}
