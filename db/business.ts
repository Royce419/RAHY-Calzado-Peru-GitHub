import {getDb} from './index';
import {parseBusinessItems,type BusinessOrder,type OrderFinance,type PostSale,type PostSaleCashEntry} from '../lib/order-business';
import type {OrderRow} from './index';
let ready:Promise<void>|null=null;
export async function ensureBusinessTables(){
 if(!ready)ready=(async()=>{
  const sql=getDb();
  await sql`SELECT f.order_id,f.unit_costs,f.version,c.id,c.status,e.id AS event_id FROM rahy_order_finances f,rahy_order_cases c,rahy_business_events e LIMIT 0`;
  const triggers=await sql`SELECT 1 FROM pg_trigger WHERE tgrelid='public.rahy_orders'::regclass AND tgname='rahy_post_sale_order_guard' AND tgenabled IN ('O','A')`;
  if(!triggers.length)throw new Error('Falta preparar la protección de postventa con la migración administrativa.');
 })();
 try{await ready;}catch(error){ready=null;throw error;}
}
export function businessOrder(row:OrderRow):BusinessOrder{return {id:row.id,createdAt:new Date(row.created_at).toISOString(),fullName:row.full_name,dni:row.dni,agency:row.shalom_agency,items:parseBusinessItems(row.items_json),snapshot:row.items_json,totalCents:row.total_cents,balanceCents:row.balance_cents,shippingStatus:row.shipping_status,status:row.status};}
export function caseData(row:PostSale):PostSale{return {...row,created_at:new Date(row.created_at).toISOString(),resolved_at:row.resolved_at?new Date(row.resolved_at).toISOString():null};}
export async function listBusinessData(){await ensureBusinessTables();const sql=getDb();const [finances,cases]=await Promise.all([sql`SELECT * FROM rahy_order_finances`,sql`SELECT * FROM rahy_order_cases ORDER BY created_at DESC`]);return {finances:finances.map(row=>({...row,updated_at:new Date(row.updated_at).toISOString()})) as OrderFinance[],cases:(cases as PostSale[]).map(caseData)};}

export async function listPostSaleMovements(){await ensureBusinessTables();const sql=getDb();const rows=await sql`SELECT id,order_id,kind,status,resolved_at,refund_cents,extra_cents FROM rahy_order_cases WHERE status='Resuelto'`;return rows.map(row=>({...row,resolved_at:new Date(row.resolved_at).toISOString()})) as PostSaleCashEntry[];}
