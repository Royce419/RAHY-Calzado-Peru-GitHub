/**
 * FUNCIÓN PRINCIPAL: Persistencia y lectura de productos publicados; combinación con el catálogo administrativo base.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { applyCatalogSettings } from "../lib/catalog-management";
import { getDb } from "./index";
import { manualOrderCatalog } from "../lib/manual-order-catalog";
import { storeBaseDetails } from "../lib/store-base-products";
import type { PublishedProduct } from "../lib/dynamic-catalog";

let ready: Promise<void> | null = null;
export async function ensureCatalogTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT id,batch_id,position,code,model,gender,category,price_cents,original_price_cents,description,colors,created_at FROM rahy_catalog_products LIMIT 0`; await sql`SELECT id,created_at FROM rahy_catalog_batches LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_catalog_batches (
      id UUID PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS rahy_catalog_products (
      id INTEGER GENERATED ALWAYS AS IDENTITY (START WITH 1000000 INCREMENT BY 100) PRIMARY KEY,
      batch_id UUID NOT NULL REFERENCES rahy_catalog_batches(id), position INTEGER NOT NULL,
      code TEXT NOT NULL, model TEXT NOT NULL, gender TEXT NOT NULL CHECK(gender IN ('Hombre','Dama')),
      category TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents>0),
      original_price_cents INTEGER NOT NULL CHECK(original_price_cents>=price_cents),
      description TEXT NOT NULL DEFAULT '', colors JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(batch_id,position)
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS rahy_catalog_code_gender ON rahy_catalog_products(upper(code),gender)`;
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}
export function catalogProduct(row: Record<string, unknown>): PublishedProduct {
  const colors = (typeof row.colors === "string" ? JSON.parse(row.colors) : row.colors) as PublishedProduct["colors"];
  return { id: Number(row.id), code: String(row.code), model: String(row.model), gender: row.gender as "Hombre" | "Dama", category: String(row.category), price: Number(row.price_cents) / 100, originalPrice: Number(row.original_price_cents) / 100, description: String(row.description), image: colors[0].image || "", colors };
}
export async function publishedCatalog() {
  // Public reads never create tables. The first owner publication initializes them.
  try { const sql = getDb(); return (await sql`SELECT id,code,model,gender,category,price_cents,original_price_cents,description,colors FROM rahy_catalog_products ORDER BY created_at DESC,id`).map(catalogProduct); }
  catch (cause) { if ((cause as {code?:string}).code === "42P01") return []; throw cause; }
}
export async function fullCatalog() { return managedCatalog(); }

export async function ensureCatalogSettingsTable() {
  const sql = getDb();
  try {await sql`SELECT product_id,settings FROM rahy_catalog_settings LIMIT 0`; return;}
  catch (cause) {if (process.env.DATABASE_SCHEMA_MODE === 'provisioned' || (cause as {code?: string}).code !== '42P01') throw cause;}
  await sql`CREATE TABLE IF NOT EXISTS rahy_catalog_settings(product_id INTEGER PRIMARY KEY,settings JSONB NOT NULL DEFAULT '{}'::jsonb)`;
}
export async function catalogSettings(): Promise<import('../lib/catalog-management').CatalogSetting[]> {
  try {
    const sql = getDb();
    return (await sql`SELECT product_id,settings FROM rahy_catalog_settings`).map(row => ({...(typeof row.settings === 'string' ? JSON.parse(row.settings) : row.settings), id: Number(row.product_id)}));
  } catch (cause) {if ((cause as {code?: string}).code === '42P01') return []; throw cause;}
}
export async function managedCatalog(includeDeleted = false) {
  const base = manualOrderCatalog.map(product => ({...product, ...storeBaseDetails(product.id, product.price)}));
  return applyCatalogSettings([...base, ...await publishedCatalog()], await catalogSettings(), includeDeleted);
}
