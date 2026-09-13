/**
 * FUNCIÓN PRINCIPAL: Carga del catálogo publicado y combinación con los modelos base para la interfaz.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useState, useMemo } from "react";
import { manualOrderCatalog } from "./manual-order-catalog";
import type { PublishedProduct } from "./dynamic-catalog";
export function usePublishedCatalog() {
  const [products, setProducts] = useState<PublishedProduct[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/catalog", {cache: "no-store", signal: controller.signal});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.products)) throw new Error();
        setProducts(current => JSON.stringify(current) === JSON.stringify(data.products) ? current : data.products); setError("");
      } catch { if (!controller.signal.aborted) setError("No se cargaron los modelos nuevos. Actualiza la página para volver a intentarlo."); }
    };
    void refresh(); window.addEventListener("focus", refresh);
    return () => {controller.abort(); window.removeEventListener("focus", refresh);};
  }, []);
  return {products, error};
}
export function useCatalog() {
  const {products, error} = usePublishedCatalog();
  return {catalog: useMemo(() => [...manualOrderCatalog, ...products], [products]), error};
}
