import {getDb} from './index';
import type {BillingDraft} from '../lib/billing';
export const BILLING_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_billing_drafts (
 id UUID PRIMARY KEY,
 order_id TEXT NOT NULL UNIQUE REFERENCES rahy_orders(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 status TEXT NOT NULL DEFAULT 'Borrador' CHECK(status='Borrador'),
 source_items TEXT NOT NULL,
 source_total_cents INTEGER NOT NULL CHECK(source_total_cents>0),
 draft JSONB NOT NULL CHECK(jsonb_typeof(draft)='object')
)`;
export type BillingDraftRow = {id:string;order_id:string;updated_at:Date|string;version:number;status:'Borrador';source_items:string;source_total_cents:number;draft:BillingDraft};
let ready:Promise<void>|null=null;
export async function ensureBillingTable(){
 if(!ready)ready=(async()=>{
  const sql=getDb();
  if(process.env.DATABASE_SCHEMA_MODE==='provisioned'){await sql`SELECT id,order_id,version,draft FROM rahy_billing_drafts LIMIT 0`;return;}
  await sql.query(BILLING_SCHEMA);
 })();
 try{await ready;}catch(cause){ready=null;throw cause;}
}
