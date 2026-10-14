import {ownerRequest} from '../../../../lib/owner-request';
import {checkMutationRequest,readJsonBody} from '../../../../lib/request-security';
import {getDb} from '../../../../db';
import {ensureBusinessTables} from '../../../../db/business';
import {moneyCents,parseBusinessItems,validBusinessItem} from '../../../../lib/order-business';
import {logServerError} from '../../../../lib/security-log';
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 if(!await ownerRequest(request))return Response.json({error:'Solo el propietario puede registrar costos.'},{status:403});
 const body=await readJsonBody(request).catch(()=>null);
 if(!body||typeof body.orderId!=='string'||body.orderId.length>80||typeof body.snapshot!=='string'||!Number.isInteger(body.version)||body.version<0)return Response.json({error:'Pedido o versión inválidos.'},{status:400});
 const items=parseBusinessItems(body.snapshot);
 let costs:number[],shipping:number,expenses:number,discount:number;
 try{
  if(!items.length||!items.every(validBusinessItem)||!Array.isArray(body.unitCosts)||body.unitCosts.length!==items.length)throw new Error('Completa el costo de cada calzado.');
  costs=body.unitCosts.map(moneyCents);shipping=moneyCents(body.shipping);expenses=moneyCents(body.expenses);discount=moneyCents(body.discount);
 }catch(error){return Response.json({error:(error as Error).message},{status:400});}
 try{
  await ensureBusinessTables();const sql=getDb();
  const result=await sql.transaction([
   sql`SELECT id FROM rahy_orders WHERE id=${body.orderId} FOR UPDATE`,
   sql`WITH saved AS (
    INSERT INTO rahy_order_finances(order_id,items_snapshot,unit_costs,shipping_cents,expenses_cents,discount_cents)
    SELECT id,items_json,${JSON.stringify(costs)}::jsonb,${shipping},${expenses},${discount} FROM rahy_orders
    WHERE id=${body.orderId} AND items_json=${body.snapshot} AND status<>'Anulado' AND cancelled_at IS NULL AND ${discount}<=total_cents
    AND (${body.version}=0 OR EXISTS(SELECT 1 FROM rahy_order_finances WHERE order_id=${body.orderId} AND version=${body.version}))
    ON CONFLICT(order_id) DO UPDATE SET items_snapshot=EXCLUDED.items_snapshot,unit_costs=EXCLUDED.unit_costs,shipping_cents=EXCLUDED.shipping_cents,
     expenses_cents=EXCLUDED.expenses_cents,discount_cents=EXCLUDED.discount_cents,version=rahy_order_finances.version+1,updated_at=NOW()
     WHERE rahy_order_finances.version=${body.version}
    RETURNING *
   ), logged AS (INSERT INTO rahy_business_events(id,order_id,kind,payload) SELECT ${crypto.randomUUID()}::uuid,order_id,'Costos actualizados',to_jsonb(saved) FROM saved)
   SELECT * FROM saved`
  ]);
  const finance=result[1][0];if(!finance)return Response.json({error:'El pedido o sus costos cambiaron. Actualiza la página antes de guardar.'},{status:409});
  return Response.json({finance},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){logServerError('Unable to save order costs',error);return Response.json({error:'No se guardaron los costos. Inténtalo nuevamente.'},{status:500});}
}
