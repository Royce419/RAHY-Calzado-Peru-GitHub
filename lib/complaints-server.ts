import { getDb } from "../db";

export function complaintProvider() {
  return {name: process.env.BUSINESS_LEGAL_NAME?.trim() || "RAHY Perú", ruc: process.env.BUSINESS_RUC?.trim() || "",
    address: process.env.BUSINESS_ADDRESS?.trim() || "", email: process.env.COMPLAINTS_EMAIL?.trim() || ""};
}

export async function ensureComplaintsTable() {
  const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT number,request_key,created_at,data,provider FROM rahy_complaints LIMIT 0`; return; }
  await sql`CREATE TABLE IF NOT EXISTS rahy_complaints (
    number BIGSERIAL PRIMARY KEY, request_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), data JSONB NOT NULL, provider JSONB NOT NULL
  )`;
}
