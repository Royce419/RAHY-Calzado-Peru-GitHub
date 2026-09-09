import { ensureInventoryTable, getDb } from "../../../db";

export async function GET() {
  try {
    await ensureInventoryTable();
    const sql = getDb();
    const rows = await sql`SELECT product_id, color, size::float8 AS size, stock FROM rahy_inventory`;
    return Response.json({ inventory: rows }, { headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=30" } });
  } catch (cause) {
    console.error("Unable to read public inventory", cause);
    return Response.json({ inventory: [] });
  }
}
