/**
 * FUNCIÓN PRINCIPAL: Carga del catálogo publicado y combinación con los modelos base para la interfaz.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useState, useMemo } from "react";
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
    const refresh = async () => {
      if (running || document.visibilityState !== 'visible' || document.querySelector('.photoSearchDialog[open]')) return;
      running = true;
      const requestController = new AbortController();
      const abort = () => requestController.abort();
      controller.signal.addEventListener('abort', abort, {once: true});
      const timeout = setTimeout(abort, 10000);
      try {
        const response = await fetch("/api/catalog", {cache: "no-store", signal: requestController.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.products)) throw new Error();
        if (controller.signal.aborted) return;
        setSettings(current => JSON.stringify(current) === JSON.stringify(data.settings || []) ? current : data.settings || []);
        setProducts(current => JSON.stringify(current) === JSON.stringify(data.products) ? current : data.products); setError(""); setLoaded(true);
      } catch { if (!controller.signal.aborted) setError("No se cargaron los modelos nuevos. Actualiza la página para volver a intentarlo."); }
      finally {running = false; clearTimeout(timeout); controller.signal.removeEventListener('abort', abort);}
    };
    const onFocus = () => { if (!document.querySelector(".photoSearchDialog[open]")) void refresh(); };
    const onStorage = (event: StorageEvent) => {if (event.key === CATALOG_CHANGED_KEY) onFocus();};
    void refresh(); window.addEventListener("focus", onFocus);
    const timer = setInterval(onFocus, 30000);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener(CATALOG_CHANGED_EVENT, onFocus);
    window.addEventListener('storage', onStorage);
    return () => {controller.abort(); clearInterval(timer); window.removeEventListener("focus", onFocus); document.removeEventListener('visibilitychange', onFocus); window.removeEventListener(CATALOG_CHANGED_EVENT, onFocus); window.removeEventListener('storage', onStorage);};
  }, []);
  return {products, settings, error, loaded};
}
export function useCatalog() {
  const {products, settings, error} = usePublishedCatalog();
  return {catalog: useMemo(() => applyCatalogSettings([...manualOrderCatalog, ...products], settings), [products, settings]), error};
}
