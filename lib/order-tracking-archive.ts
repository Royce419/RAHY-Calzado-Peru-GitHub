import { getDb } from "../db";

// Archiving removes a specific order from customer tracking without deleting its audit history.
let ready: Promise<void> | null = null;
export async function ensureOrderTrackingArchive() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT order_id,archived_at,reason FROM rahy_order_tracking_archive LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_order_tracking_archive (
      order_id TEXT PRIMARY KEY,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reason TEXT NOT NULL
    )`;
  })();
  try { await ready; } catch (error) { ready = null; throw error; }
}
