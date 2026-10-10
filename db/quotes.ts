/**
 * FUNCIÓN PRINCIPAL: Preparación de tablas, consultas y transformación de cotizaciones guardadas.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { getDb } from "./index";
import type { Quote,QuoteItem,QuoteState } from "../lib/quotes";
export type QuoteRow={id:string;number:number|string;created_at:Date|string;updated_at:Date|string;client_name:string;document:string;phone:string;agency:string;valid_until:string|Date;notes:string;items:QuoteItem[];total_cents:number;status:QuoteState;version:number;order_id:string|null};
let ready:Promise<void>|null=null;
export async function ensureQuotesTable(){
  if(!ready)ready=(async()=>{
    const sql=getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT id,number,status,version,order_id,items FROM rahy_quotes LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_quotes (
      id UUID PRIMARY KEY,number BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      client_name TEXT NOT NULL,document TEXT NOT NULL DEFAULT '',phone TEXT NOT NULL DEFAULT '',agency TEXT NOT NULL DEFAULT '',
      valid_until DATE NOT NULL,notes TEXT NOT NULL DEFAULT '',items JSONB NOT NULL,total_cents INTEGER NOT NULL CHECK(total_cents>0),
      status TEXT NOT NULL DEFAULT 'Borrador' CHECK(status IN ('Borrador','Enviada','Aceptada','Rechazada','Convertida')),
      version INTEGER NOT NULL DEFAULT 1,order_id TEXT UNIQUE,
      CHECK ((status='Convertida')=(order_id IS NOT NULL))
    )`;
  })();
  try{await ready;}catch(cause){ready=null;throw cause;}
}
export function quoteData(row:QuoteRow):Quote {
  return {id:row.id,number:`COT-${String(row.number).padStart(6,"0")}`,createdAt:new Date(row.created_at).toISOString(),updatedAt:new Date(row.updated_at).toISOString(),clientName:row.client_name,document:row.document,phone:row.phone,agency:row.agency,validUntil:row.valid_until instanceof Date?row.valid_until.toISOString().slice(0,10):String(row.valid_until).slice(0,10),notes:row.notes,items:typeof row.items==="string"?JSON.parse(row.items):row.items,totalCents:Number(row.total_cents),status:row.status,version:row.version,orderId:row.order_id};
}
export async function listQuotes(){await ensureQuotesTable();const sql=getDb();return (await sql`SELECT * FROM rahy_quotes ORDER BY created_at DESC,number DESC` as QuoteRow[]).map(quoteData);}
export async function findQuote(id:string){await ensureQuotesTable();const sql=getDb();const rows=await sql`SELECT * FROM rahy_quotes WHERE id=${id}::uuid` as QuoteRow[];return rows.length?quoteData(rows[0]):null;}
