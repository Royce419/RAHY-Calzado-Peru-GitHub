import { getDb } from "../db";

// Archiving removes a specific order from customer tracking without deleting its audit history.
let ready: Promise<void> | null = null;
export async function ensureOrderTrackingArchive() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    await sql`CREATE TABLE IF NOT EXISTS rahy_order_tracking_archive (
      order_id TEXT PRIMARY KEY,
      archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reason TEXT NOT NULL
    )`;
  })();
  try { await ready; } catch (error) { ready = null; throw error; }
}
