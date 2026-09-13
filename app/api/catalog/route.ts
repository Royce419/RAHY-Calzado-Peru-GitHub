import { publishedCatalog } from "../../../db/catalog";
export async function GET() {
  try { return Response.json({products: await publishedCatalog()}, {headers: {"Cache-Control": "no-store"}}); }
  catch { return Response.json({error: "No se pudieron cargar los modelos nuevos."}, {status: 503}); }
}
