import { checkMutationRequest, readJsonBody } from "../../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Anula conservando el historial y repone stock si se solicita y el pedido sigue empacado.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {isAdminRequest} from "../../../../../lib/admin-auth";
import {auditedOrderDb} from "../../../../../lib/order-audit";
import {ensureInventoryTable} from "../../../../../db";
export async function POST(request:Request){
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
 if(!await isAdminRequest(new Request(request.url,{method:"DELETE",headers:request.headers})))return Response.json({error:"Solo el propietario o un encargado puede anular."},{status:403});
 const body=await readJsonBody(request).catch(()=>null);
 if(typeof body?.id!=="string"||body.id.length>80||typeof body.reason!=="string"||body.reason.trim().length<10||body.reason.length>500||typeof body.restock!=="boolean")return Response.json({error:"Escribe un motivo de 10 a 500 caracteres."},{status:400});
 try{
 await ensureInventoryTable();const sql=await auditedOrderDb(request);
 const reason=body.reason.trim()+(body.restock?" · Stock repuesto al anular.":" · Sin reposición de stock.");
 const rows=await sql`WITH cancelled AS (
 UPDATE rahy_orders SET cancelled_at=NOW(),cancellation_reason=${reason},status='Anulado',
 status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${"Anulado: "+reason}::text,'at',NOW()::text))
 WHERE id=${body.id} AND cancelled_at IS NULL AND (${!body.restock} OR shipping_status='Empacado')
 RETURNING id,items_json
 ), quantities AS (
 SELECT CASE WHEN (item->>'productId')::integer BETWEEN 2600 AND 2619 THEN 30 ELSE (item->>'productId')::integer END product_id,
 CASE WHEN ((item->>'productId')::integer=30 OR (item->>'productId')::integer BETWEEN 2600 AND 2619) AND item->>'color'='Arena' THEN 'Beige' ELSE item->>'color' END color,(item->>'size')::numeric size,SUM((item->>'quantity')::integer) quantity
 FROM cancelled CROSS JOIN LATERAL jsonb_array_elements(items_json::jsonb) item
 WHERE ${body.restock} AND (item->>'quantity')::integer>0
 GROUP BY 1,2,3
 ), restocked AS (
 UPDATE rahy_inventory i SET stock=i.stock+q.quantity,updated_at=NOW() FROM quantities q
 WHERE i.product_id=q.product_id AND i.color=q.color AND i.size=q.size RETURNING i.product_id
 ) SELECT id FROM cancelled`;
 if(!rows.length)return Response.json({error:"No se pudo anular: el pedido ya está anulado, no existe o no está empacado para reponer stock."},{status:409});
 return Response.json({ok:true});
 }catch(cause){if((cause as {constraint?:string})?.constraint === "rahy_post_sale_order_lock")return Response.json({error:"El pedido tiene una postventa resuelta; conserva la venta original."},{status:409});return Response.json({error:"No se pudo anular el pedido. No se completó la operación."},{status:500});}
}
