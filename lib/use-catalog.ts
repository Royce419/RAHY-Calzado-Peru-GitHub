/**
 * FUNCIÓN PRINCIPAL: Carga del catálogo publicado y combinación con los modelos base para la interfaz.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useState, useMemo } from "react";
import { manualOrderCatalog } from "./manual-order-catalog";
import {applyCatalogSettings, type CatalogSetting} from "./catalog-management";
import type { PublishedProduct } from "./dynamic-catalog";
export function usePublishedCatalog() {
  const [products, setProducts] = useState<PublishedProduct[]>([]);
  const [settings, setSettings] = useState<CatalogSetting[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/catalog", {cache: "no-store", signal: controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.products)) throw new Error();
        setSettings(data.settings || []);
        setProducts(current => JSON.stringify(current) === JSON.stringify(data.products) ? current : data.products); setError("");
      } catch { if (!controller.signal.aborted) setError("No se cargaron los modelos nuevos. Actualiza la página para volver a intentarlo."); }
    };
    const onFocus = () => { if (!document.querySelector(".photoSearchDialog[open]")) void refresh(); };
    void refresh(); window.addEventListener("focus", onFocus);
    return () => {controller.abort(); window.removeEventListener("focus", onFocus);};
  }, []);
  return {products, settings, error};
}
export function useCatalog() {
  const {products, settings, error} = usePublishedCatalog();
  return {catalog: useMemo(() => applyCatalogSettings([...manualOrderCatalog, ...products], settings), [products, settings]), error};
}
