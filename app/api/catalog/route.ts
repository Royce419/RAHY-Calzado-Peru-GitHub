/**
 * FUNCIÓN PRINCIPAL: Entrega el catálogo publicado para incorporarlo a la tienda y los selectores administrativos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { publishedCatalog, catalogSettings } from "../../../db/catalog";
import {publicCatalogResponse} from "../../../lib/public-catalog-cache";
export async function GET(request: Request) {
  try { return await publicCatalogResponse(request, async () => ({products: await publishedCatalog(), settings: await catalogSettings()})); }
  catch { return Response.json({error: "No se pudieron cargar los modelos nuevos."}, {status: 503, headers: {"Cache-Control": "no-store"}}); }
}
