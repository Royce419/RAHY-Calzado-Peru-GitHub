/**
 * FUNCIÓN PRINCIPAL: Entrega el catálogo publicado para incorporarlo a la tienda y los selectores administrativos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { publishedCatalog, catalogSettings } from "../../../db/catalog";
export async function GET() {
  try { return Response.json({products: await publishedCatalog(), settings: await catalogSettings()}, {headers: {"Cache-Control": "no-store"}}); }
  catch { return Response.json({error: "No se pudieron cargar los modelos nuevos."}, {status: 503}); }
}
