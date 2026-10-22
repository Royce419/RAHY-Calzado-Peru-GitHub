/**
 * FUNCIÓN PRINCIPAL: Entrega el catálogo publicado para incorporarlo a la tienda y los selectores administrativos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { publishedCatalog, catalogSettings } from "../../../db/catalog";
export async function GET(request: Request) {
  try { return Response.json({products: await publishedCatalog(), settings: await catalogSettings()}, {headers: {"Cache-Control": new URL(request.url).searchParams.has("fresh") ? "no-store" : "public, max-age=60, s-maxage=60"}}); }
  catch { return Response.json({error: "No se pudieron cargar los modelos nuevos."}, {status: 503, headers: {"Cache-Control": "no-store"}}); }
}
