/**
 * FUNCIÓN PRINCIPAL: Conexión a PostgreSQL, preparación de tablas y lectura de pedidos, clientes e inventario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { OrderPreparation } from "../lib/order-operations";
import { ORDER_NUMBERING_MIGRATION } from "./order-numbering";
import { neon } from "@neondatabase/serverless";

export type OrderRow = {
  id: string; legacy_id?: string | null; created_at: Date | string; full_name: string; dni: string; phone: string;
  shalom_agency: string; proof_url: string; proof_key: string; proof_name: string;
  proof_type: string; items_json: string; total_cents: number; status: string; shipping_status: string;
  balance_cents: number; pickup_code: string;
  balance_proof_url: string; balance_proof_key: string; balance_proof_type: string;
  balance_status: string;
  tracking_number: string; status_history: unknown; payments: unknown;
  admin_notes: string;
  seller: string;
  request_key: string;
  customer_id: string | null;
  destination_country?: string; destination_department?: string; destination_province?: string; destination_district?: string;
  destination_agency_id?: number | null; destination_latitude?: number | null; destination_longitude?: number | null;
  destination_source?: "directory" | "country" | "manual" | "generic";
  preparation?: OrderPreparation;
  cancelled_at?: Date | string | null;
};

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta configurar la conexión a la base de datos del servidor.");
  return neon(url);
}

let ordersTableReady: Promise<void> | null = null;
let preparationReady: Promise<void> | null = null;

export async function ensureOrdersTable() {
  if (!ordersTableReady) ordersTableReady = (async () => {
    const sql = getDb();
    // En producción el esquema normalmente ya está listo. Esta comprobación evita
    // repetir todas las migraciones en cada arranque de una función de Vercel.
    try {
      await sql`SELECT tracking_number,status_history,admin_notes,payments,request_key,customer_id,seller,legacy_id,destination_country,destination_department,destination_province,destination_district,destination_agency_id,destination_latitude,destination_longitude,destination_source FROM rahy_orders LIMIT 0`;
      return;
    } catch (cause) {
      if (process.env.DATABASE_SCHEMA_MODE === "provisioned") throw cause;
      // Instalación nueva o esquema anterior: continúa con la preparación completa.
    }
    await sql`CREATE TABLE IF NOT EXISTS rahy_orders (
      id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      full_name TEXT NOT NULL, dni TEXT NOT NULL, phone TEXT NOT NULL,
      shalom_agency TEXT NOT NULL, proof_url TEXT NOT NULL, proof_key TEXT NOT NULL,
      proof_name TEXT NOT NULL, proof_type TEXT NOT NULL, items_json TEXT NOT NULL,
      total_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Debe',
      shipping_status TEXT NOT NULL DEFAULT 'Empacado',
      balance_cents INTEGER NOT NULL DEFAULT 0, pickup_code TEXT NOT NULL DEFAULT ''
    )`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS shipping_status TEXT NOT NULL DEFAULT 'Pendiente envío'`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_cents INTEGER NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS pickup_code TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_url TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_key TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_type TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_status TEXT NOT NULL DEFAULT 'Pendiente'`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS tracking_number TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS seller TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS payments JSONB NOT NULL DEFAULT '[]'::jsonb`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS request_key TEXT`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS customer_id UUID`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_country TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_department TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_province TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_district TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_agency_id INTEGER`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_latitude DOUBLE PRECISION`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_longitude DOUBLE PRECISION`;
    await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_source TEXT NOT NULL DEFAULT 'manual'`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS rahy_orders_request_key_idx ON rahy_orders (request_key) WHERE request_key IS NOT NULL`;
    await sql`CREATE INDEX IF NOT EXISTS rahy_orders_dni_created_idx ON rahy_orders (dni, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS rahy_orders_customer_created_idx ON rahy_orders (customer_id, created_at DESC) WHERE customer_id IS NOT NULL`;
    await sql`CREATE INDEX IF NOT EXISTS rahy_orders_destination_period_idx ON rahy_orders (destination_country,destination_department,destination_province,destination_district,created_at DESC) WHERE destination_country<>''`;
    await sql`ALTER TABLE rahy_orders ALTER COLUMN status SET DEFAULT 'Debe'`;
    await sql`UPDATE rahy_orders SET status = 'Debe' WHERE status = 'Pendiente'`;
    await sql`UPDATE rahy_orders SET shipping_status = 'Empacado' WHERE shipping_status IN ('Pendiente envío', 'Empacando')`;
    await sql.query(ORDER_NUMBERING_MIGRATION);
  })();
  try { await ordersTableReady; }
  catch (cause) { ordersTableReady = null; throw cause; }
  if (!preparationReady) preparationReady = (async () => {
    const sql = getDb();
    try { await sql`SELECT preparation FROM rahy_orders LIMIT 0`; }
    catch (cause) {
      if ((cause as {code?:string}).code !== "42703") throw cause;
      if (process.env.DATABASE_SCHEMA_MODE === "provisioned") throw cause;
      await sql`ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS preparation JSONB NOT NULL DEFAULT '{}'::jsonb`;
    }
  })();
  try { await preparationReady; } catch (cause) { preparationReady = null; throw cause; }
}

let inventoryTableReady: Promise<void> | null = null;
export async function ensureInventoryTable() {
  if (!inventoryTableReady) inventoryTableReady = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT product_id,color,size,stock,updated_at FROM rahy_inventory LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_inventory (
      product_id INTEGER NOT NULL, color TEXT NOT NULL, size NUMERIC(4,1) NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (product_id, color, size)
    )`;
    const columns = await sql`SELECT data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'rahy_inventory' AND column_name = 'size'` as Array<{ data_type: string }>;
    if (columns[0]?.data_type === "integer")
      await sql`ALTER TABLE rahy_inventory ALTER COLUMN size TYPE NUMERIC(4,1) USING size::NUMERIC(4,1)`;
  })();
  try { await inventoryTableReady; }
  catch (cause) { inventoryTableReady = null; throw cause; }
}

export async function listOrders(): Promise<OrderRow[]> {
  const sql = getDb();
  const read = async () => (await sql`SELECT id, legacy_id, created_at, full_name, dni, phone, shalom_agency,
    proof_url, proof_key, proof_name, proof_type, items_json, total_cents, status, shipping_status,
    balance_cents, pickup_code, balance_proof_url, balance_proof_key, balance_proof_type,
    balance_status, tracking_number, status_history, payments, admin_notes, seller, request_key, customer_id, preparation
    FROM rahy_orders ORDER BY created_at DESC, id DESC`) as OrderRow[];
  try {
    // Existing installations can read immediately, without a schema-check round trip.
    return await read();
  } catch (cause) {
    if (!(cause && typeof cause === "object" && "code" in cause && (cause.code === "42P01" || cause.code === "42703"))) throw cause;
    await ensureOrdersTable();
    return read();
  }
}

export async function findOrder(id: string): Promise<OrderRow | undefined> {
  await ensureOrdersTable();
  const sql = getDb();
  const rows = (await sql`SELECT * FROM rahy_orders WHERE id = ${id} OR legacy_id = ${id} LIMIT 1`) as OrderRow[];
  return rows[0];
}

// Reports do not need proof URLs, audit histories, addresses or preparation data.
// Keep all payment dates for cash: an old order may receive a payment today.
export async function listCashOrders() {
  const sql = getDb();
  return await sql`SELECT id, full_name, created_at, status, payments, seller,
    total_cents, balance_cents, shipping_status FROM rahy_orders` as
    Pick<OrderRow, "id" | "full_name" | "created_at" | "status" | "payments" | "seller" | "total_cents" | "balance_cents" | "shipping_status">[];
}

export async function listReplenishmentOrders(days: number, now: number) {
  const sql = getDb();
  const at = new Date(now).toISOString();
  return await sql`SELECT created_at, status, shipping_status, items_json FROM rahy_orders
    WHERE created_at >= ((((${at}::timestamptz AT TIME ZONE 'America/Lima')::date
      - (${days}::integer - 1))::timestamp) AT TIME ZONE 'America/Lima')
    AND created_at <= ${at}::timestamptz` as
    Pick<OrderRow, "created_at" | "status" | "shipping_status" | "items_json">[];
}

let customersTableReady: Promise<void> | null = null;
export async function ensureCustomersTable() {
  if (!customersTableReady) customersTableReady = (async () => {
    const sql=getDb();
    // Existing installations only need a lightweight schema check on cold start.
    // Keep migrations available for new databases and older deployments.
    try {
      const ready=await sql`SELECT EXISTS (
        SELECT 1 FROM pg_indexes WHERE schemaname=current_schema()
        AND tablename='rahy_customers' AND indexname='rahy_customers_email_lower_idx'
      ) AS indexed FROM (SELECT reset_code_hash,reset_expires_at,reset_attempts,
        totp_secret,totp_pending_secret,totp_enabled,recovery_codes
        FROM rahy_customers LIMIT 0) AS schema_check RIGHT JOIN (SELECT 1) AS probe ON TRUE`;
      if(ready[0]?.indexed)return;
    } catch(error) {
      if(!['42P01','42703'].includes(String((error as {code?:string}).code)))throw error;
    }
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") throw new Error("El esquema de clientes requiere una migración administrativa.");
    await sql`CREATE TABLE IF NOT EXISTS rahy_customers (
      id UUID PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, dni TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL
    )`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS reset_code_hash TEXT`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS reset_expires_at TIMESTAMPTZ`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS reset_attempts INTEGER NOT NULL DEFAULT 0`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS totp_secret TEXT`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS totp_pending_secret TEXT`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE`;
    await sql`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS recovery_codes JSONB NOT NULL DEFAULT '[]'::jsonb`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS rahy_customers_email_lower_idx ON rahy_customers (LOWER(email))`;
  })();
  try { await customersTableReady; } catch (cause) { customersTableReady=null; throw cause; }
}
