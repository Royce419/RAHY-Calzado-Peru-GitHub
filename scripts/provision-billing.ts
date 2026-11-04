import {getDb} from '../db/index';
import {BILLING_SCHEMA} from '../db/billing';

/** Additive migration: never imported by the web application. */
export async function provisionBilling(){
 const sql=getDb();
 await sql.transaction([
  sql.query(BILLING_SCHEMA),
  sql.query(`DO $$ BEGIN
   IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN
    GRANT SELECT,INSERT,UPDATE ON public.rahy_billing_drafts TO rahy_web_runtime;
   END IF;
  END $$`),
 ]);
 await sql`SELECT id,order_id,version,draft FROM public.rahy_billing_drafts LIMIT 0`;
}
