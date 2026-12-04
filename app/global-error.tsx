/**
 * FUNCIÓN PRINCIPAL: Pantalla de error cuando falla el diseño principal; reemplaza todo el documento.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import StoreErrorView from "./components/StoreErrorView";

export default function GlobalError({retry}: {error: unknown; retry: () => void}) {
  return <html lang="es-PE"><body style={{margin: 0}}><title>Ocurrió un problema | RAHY Perú</title><StoreErrorView retry={retry}/></body></html>;
}
