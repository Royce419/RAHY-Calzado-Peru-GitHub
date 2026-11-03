/**
 * FUNCIÓN PRINCIPAL: Carga del catálogo publicado y combinación con los modelos base para la interfaz.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useState, useMemo } from "react";
import {watchBrowserActivity} from "./browser-activity";
import {loadPublishedCatalog} from "./published-catalog-client";
import { manualOrderCatalog } from "./manual-order-catalog";
import {applyCatalogSettings, type CatalogSetting} from "./catalog-management";
import type { PublishedProduct } from "./dynamic-catalog";
import {CATALOG_CHANGED_EVENT, CATALOG_CHANGED_KEY} from "./catalog-sync";
export function usePublishedCatalog() {
  const [products, setProducts] = useState<PublishedProduct[]>([]);
  const [settings, setSettings] = useState<CatalogSetting[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    let lastLoaded = 0;
    let needsFresh = false;
    const activity = watchBrowserActivity(() => void refresh());
    const refresh = async (force = false) => {
      if (!force && Date.now() - lastLoaded < 600_000) return;
      if (running || !activity.isActive() || document.querySelector('.photoSearchDialog[open]')) return;
      running = true;
      const fresh = force || needsFresh;
      needsFresh = false;
      try {
        const data = await loadPublishedCatalog(fresh);
        if (controller.signal.aborted) return;
        lastLoaded = Date.now();
        setSettings(current => JSON.stringify(current) === JSON.stringify(data.settings || []) ? current : data.settings || []);
        setProducts(current => JSON.stringify(current) === JSON.stringify(data.products) ? current : data.products); setError(""); setLoaded(true);
      } catch { if (!controller.signal.aborted) setError("No se cargaron los modelos nuevos. Actualiza la página para volver a intentarlo."); }
      finally {running = false; if (needsFresh && !controller.signal.aborted && activity.isActive()) void refresh(true);}
    };
    const onFocus = () => { if (!document.querySelector(".photoSearchDialog[open]")) void refresh(); };
    const onChanged = () => { lastLoaded = 0; needsFresh = true; void refresh(true); };
    const onStorage = (event: StorageEvent) => {if (event.key === CATALOG_CHANGED_KEY) onChanged();};
    void refresh(); window.addEventListener("focus", onFocus);
    const timer = setInterval(onFocus, 600_000);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener(CATALOG_CHANGED_EVENT, onChanged);
    window.addEventListener('storage', onStorage);
    return () => {activity.dispose(); controller.abort(); clearInterval(timer); window.removeEventListener("focus", onFocus); document.removeEventListener('visibilitychange', onFocus); window.removeEventListener(CATALOG_CHANGED_EVENT, onChanged); window.removeEventListener('storage', onStorage);};
  }, []);
  return {products, settings, error, loaded};
}
export function useCatalog() {
  const {products, settings, error} = usePublishedCatalog();
  return {catalog: useMemo(() => applyCatalogSettings([...manualOrderCatalog, ...products], settings), [products, settings]), error};
}
