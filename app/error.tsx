/**
 * FUNCIÓN PRINCIPAL: Pantalla de error de la tienda pública (cualquier página sin un error.tsx propio).
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import StoreErrorView from "./components/StoreErrorView";

export default function StoreError({retry}: {error: unknown; retry: () => void}) {
  return <StoreErrorView retry={retry}/>;
}
