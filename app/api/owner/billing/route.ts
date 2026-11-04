import {ensureOrdersTable,getDb} from '../../../../db';
import {ensureBillingTable,type BillingDraftRow} from '../../../../db/billing';
import {ownerRequest} from '../../../../lib/owner-request';
import {checkMutationRequest,readJsonBody,RequestBodyError} from '../../../../lib/request-security';
import {BillingValidationError,prepareBillingDraft,type BillingSource} from '../../../../lib/billing';
const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
function orderId(value:unknown):value is string{return typeof value==='string'&&value.length>0&&value.length<=100;}
export async function GET(request:Request){
 if(!await ownerRequest(request))return reply({error:'Acceso exclusivo del propietario.'},403);
 try{
  await ensureOrdersTable();await ensureBillingTable();const sql=getDb();
  const id=new URL(request.url).searchParams.get('orderId');
  if(id!==null){
   if(!orderId(id))return reply({error:'Revisa el número de pedido.'},400);
   const rows=await sql`SELECT id,full_name,dni,items_json,total_cents,status,cancelled_at FROM rahy_orders WHERE id=${id} LIMIT 1` as BillingSource[];
   if(!rows.length)return reply({error:'Pedido no encontrado.'},404);
   const drafts=await sql`SELECT id,version,draft,updated_at FROM rahy_billing_drafts WHERE order_id=${id}`;
   return reply({order:rows[0],saved:drafts[0]||null});
  }
  const [orders,drafts]=await Promise.all([
   sql`SELECT id,full_name,total_cents FROM rahy_orders WHERE status<>'Anulado' AND cancelled_at IS NULL ORDER BY created_at DESC,id DESC LIMIT 30`,
   sql`SELECT id,order_id,version,updated_at,draft->>'buyerName' AS buyer_name,draft->>'documentType' AS document_type,source_total_cents FROM rahy_billing_drafts ORDER BY updated_at DESC,id DESC LIMIT 30`,
  ]);
  return reply({orders,drafts,stage:'drafts',canIssue:false});
 }catch{return reply({error:'No se pudo cargar facturación. Comprueba que la migración esté aplicada.'},503);}
}
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 if(!await ownerRequest(request))return reply({error:'Acceso exclusivo del propietario.'},403);
 let input;
 try{input=await readJsonBody(request);}catch(cause){return reply({error:'No se pudo leer el formulario.'},cause instanceof RequestBodyError?413:400);}
 if(!input||!orderId(input.orderId)||!Number.isSafeInteger(input.version)||input.version<0)return reply({error:'Actualiza el pedido antes de guardar.'},400);
 // Esta etapa no implementa operaciones de emisión, numeración ni envío fiscal.
 if(input.action!=='saveDraft')return reply({error:'La emisión a SUNAT todavía no está habilitada.'},400);
 try{
  await ensureOrdersTable();await ensureBillingTable();const sql=getDb();
  const orders=await sql`SELECT id,full_name,dni,items_json,total_cents,status,cancelled_at FROM rahy_orders WHERE id=${input.orderId} LIMIT 1` as BillingSource[];
  if(!orders.length)return reply({error:'Pedido no encontrado.'},404);
  const order=orders[0];
  if(input.sourceItems!==order.items_json||input.sourceTotalCents!==order.total_cents)return reply({error:'El pedido cambió. Vuelve a cargarlo para revisar los importes actuales.'},409);
  const draft=prepareBillingDraft(order,input);
  // Lock the source sale and compare its snapshot before saving. A concurrent
  // cancellation or price edit cannot silently produce a draft of another sale.
  const results=await sql.transaction([
   sql`SELECT id FROM rahy_orders WHERE id=${order.id} FOR UPDATE`,
   sql`INSERT INTO rahy_billing_drafts(id,order_id,source_items,source_total_cents,draft)
    SELECT ${crypto.randomUUID()}::uuid,id,items_json,total_cents,${JSON.stringify(draft)}::jsonb FROM rahy_orders
    WHERE id=${order.id} AND status<>'Anulado' AND cancelled_at IS NULL AND items_json=${order.items_json} AND total_cents=${order.total_cents}
    AND (${input.version}::integer=0 OR EXISTS(SELECT 1 FROM rahy_billing_drafts WHERE order_id=${order.id}))
    ON CONFLICT(order_id) DO UPDATE SET draft=EXCLUDED.draft,source_items=EXCLUDED.source_items,source_total_cents=EXCLUDED.source_total_cents,version=rahy_billing_drafts.version+1,updated_at=NOW()
    WHERE rahy_billing_drafts.version=${input.version} RETURNING id,order_id,version,draft,updated_at`,
  ]);
  const saved=results[1] as BillingDraftRow[];
  if(!saved.length)return reply({error:'El pedido o borrador cambió. Vuelve a cargarlo antes de guardar.'},409);
  return reply({saved:saved[0],message:'Borrador guardado. Sin validez tributaria; no enviado a SUNAT.'});
 }catch(cause){
  if(cause instanceof BillingValidationError)return reply({error:cause.message},400);
  return reply({error:'No se pudo guardar el borrador.'},503);
 }
}
