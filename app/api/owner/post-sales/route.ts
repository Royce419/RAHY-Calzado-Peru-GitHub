import {ownerRequest} from '../../../../lib/owner-request';
import {checkMutationRequest,readJsonBody} from '../../../../lib/request-security';
import {getDb,findOrder,ensureInventoryTable} from '../../../../db';
import {ensureBusinessTables,caseData} from '../../../../db/business';
import {fullCatalog} from '../../../../db/catalog';
import {catalogInputColorName,inventoryColorKey,orderColorName} from '../../../../lib/catalog-color';
import {moneyCents,parseBusinessItems,postSaleAmounts,validBusinessItem,type PostSale,type BusinessItem} from '../../../../lib/order-business';
import {isValidShoeSize} from '../../../../lib/shoe-size';
import {logServerError} from '../../../../lib/security-log';
const uuid=(value:unknown)=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const reply=(error:string,status=400)=>Response.json({error},{status});
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 if(!await ownerRequest(request))return reply('Solo el propietario puede registrar una postventa.',403);
 const body=await readJsonBody(request).catch(()=>null);
 if(!body||typeof body.orderId!=='string'||body.orderId.length>80||typeof body.snapshot!=='string'||!uuid(body.requestKey)||!['Cambio','Devolución'].includes(body.kind)||typeof body.reason!=='string'||body.reason.trim().length<10||body.reason.length>1000||typeof body.restock!=='boolean'||!Number.isInteger(body.sourceIndex)||body.sourceIndex<0)return reply('Selecciona el pedido, el calzado y un motivo de al menos 10 caracteres.');
 try{
  await ensureBusinessTables();const sql=getDb();
  const sameRequest=(row:PostSale)=>row.order_id===body.orderId&&row.source_items===body.snapshot&&row.kind===body.kind&&row.source_index===body.sourceIndex&&row.quantity===body.quantity&&row.restock===body.restock&&row.reason===body.reason.trim()&&(row.kind==='Devolución'||Boolean(row.replacement&&row.replacement.productId===Number(body.replacement?.productId)&&row.replacement.color===body.replacement?.color&&row.replacement.size===Number(body.replacement?.size)&&Math.round(row.replacement.price*100)===Math.round(Number(body.replacement?.price)*100)&&row.replacement.costCents===Math.round(Number(body.replacement?.cost)*100)));
  const duplicate=await sql`SELECT * FROM rahy_order_cases WHERE request_key=${body.requestKey}::uuid` as PostSale[];
  if(duplicate.length)return sameRequest(duplicate[0])?Response.json({case:caseData(duplicate[0])}):reply('Ese intento ya se registró con otros datos. Actualiza la página.',409);
  const order=await findOrder(body.orderId);
  if(!order||order.cancelled_at||order.status!=='Pago concluido'||order.balance_cents!==0||order.shipping_status!=='Entregado')return reply('La postventa requiere un pedido entregado y completamente pagado. Para un pedido sin entregar utiliza su estado Retornado o la anulación.',409);
  if(order.items_json!==body.snapshot)return reply('El pedido cambió desde que lo abriste. Actualiza la página.',409);
  const items=parseBusinessItems(order.items_json),item=items[body.sourceIndex];
  if(!item||!items.every(validBusinessItem)||items.reduce((sum,row)=>sum+Math.round(row.price*100)*row.quantity,0)!==order.total_cents)return reply('Revisa los precios y el detalle del pedido original antes de abrir la postventa.');
  let replacement:(BusinessItem&{costCents:number})|null=null;
  try{
   if(body.kind==='Cambio'){
    const next=body.replacement;
    const product=(await fullCatalog()).find(row=>row.id===Number(next?.productId));
    const color=product?.colors.find(row=>row.name===catalogInputColorName(product.id,String(next?.color||'')));
    const price=moneyCents(next?.price),costCents=moneyCents(next?.cost);
    if(!product||!color||!isValidShoeSize(Number(next?.size))||price<=0)throw new Error('Selecciona el calzado de reemplazo, su talla, precio y costo.');
    replacement={productId:product.id,model:product.model,code:product.code,color:color.name,size:Number(next.size),quantity:Number(body.quantity),price:price/100,costCents,image:color.image||product.image};
   }
   postSaleAmounts(item,body.quantity,replacement);
  }catch(error){return reply((error as Error).message);}
  const amounts=postSaleAmounts(item,body.quantity,replacement),id=crypto.randomUUID();
  const result=await sql.transaction([
   sql`SELECT id FROM rahy_orders WHERE id=${order.id} FOR UPDATE`,
   sql`WITH saved AS (
    INSERT INTO rahy_order_cases(id,request_key,order_id,kind,source_items,source_index,quantity,returned_item,replacement,restock,refund_cents,extra_cents,reason)
    SELECT ${id}::uuid,${body.requestKey}::uuid,id,${body.kind},items_json,${body.sourceIndex},${body.quantity},${JSON.stringify(item)}::jsonb,${replacement?JSON.stringify(replacement):null}::jsonb,${body.restock},${amounts.refundCents},${amounts.extraCents},${body.reason.trim()}
    FROM rahy_orders WHERE id=${order.id} AND items_json=${order.items_json} AND status='Pago concluido' AND balance_cents=0 AND shipping_status='Entregado' AND cancelled_at IS NULL
    AND ${body.quantity}+(SELECT COALESCE(SUM(quantity),0) FROM rahy_order_cases WHERE order_id=${order.id} AND source_items=${order.items_json} AND source_index=${body.sourceIndex} AND status IN ('Abierto','Resuelto'))<=${item.quantity}
    ON CONFLICT(request_key) DO NOTHING RETURNING *
   ), logged AS (INSERT INTO rahy_business_events(id,order_id,kind,payload) SELECT ${crypto.randomUUID()}::uuid,order_id,'Postventa abierta',to_jsonb(saved) FROM saved)
   SELECT * FROM saved`
  ]);
  const row=result[1][0] as PostSale|undefined;
  if(!row){const retry=await sql`SELECT * FROM rahy_order_cases WHERE request_key=${body.requestKey}::uuid` as PostSale[];return retry.length&&sameRequest(retry[0])?Response.json({case:caseData(retry[0])}):reply('El pedido cambió o esa cantidad ya tiene una postventa. Actualiza la página.',409);}
  return Response.json({case:caseData(row)},{status:201});
 }catch(error){logServerError('Unable to open post-sale case',error);return reply('No se pudo registrar la postventa.',500);}
}
export async function PATCH(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 if(!await ownerRequest(request))return reply('Solo el propietario puede resolver una postventa.',403);
 const body=await readJsonBody(request).catch(()=>null);
 if(!body||!uuid(body.id)||!Number.isInteger(body.version)||!['resolve','cancel'].includes(body.action))return reply('Solicitud o versión inválida.');
 try{
  await ensureBusinessTables();const sql=getDb();
  const found=await sql`SELECT * FROM rahy_order_cases WHERE id=${body.id}::uuid` as PostSale[];
  const row=found[0];if(!row)return reply('Postventa no encontrada.',404);
  if(row.status==='Resuelto'&&body.action==='resolve')return Response.json({case:caseData(row)});
  if(row.status!=='Abierto'||row.version!==body.version)return reply('La postventa cambió. Actualiza la página.',409);
  if(body.action==='cancel'){
   const saved=await sql`WITH saved AS (UPDATE rahy_order_cases SET status='Cancelado',version=version+1 WHERE id=${row.id}::uuid AND status='Abierto' AND version=${body.version} RETURNING *),logged AS (INSERT INTO rahy_business_events(id,order_id,kind,payload) SELECT ${crypto.randomUUID()}::uuid,order_id,'Postventa cancelada',to_jsonb(saved) FROM saved) SELECT * FROM saved`;
   return saved.length?Response.json({case:caseData(saved[0] as PostSale)}):reply('La postventa cambió. Actualiza la página.',409);
  }
  if(body.received!==true||body.settled!==true)return reply('Confirma que recibiste y revisaste el calzado y registraste la diferencia de dinero.');
  const reference=typeof body.reference==='string'?body.reference.trim().slice(0,200):'';
  const tracking=typeof body.trackingNumber==='string'?body.trackingNumber.trim().slice(0,100):'';
  const note=typeof body.note==='string'?body.note.trim().slice(0,1000):'';
  if((row.refund_cents>0||row.extra_cents>0)&&reference.length<3)return reply('Registra la referencia del reembolso o del cobro realizado.');
  if(row.kind==='Cambio'&&tracking.length<3)return reply('Registra la guía o referencia de entrega del reemplazo.');
  await ensureInventoryTable();
  const old=row.returned_item,next=row.replacement;
  const oldId=old.productId>=2600&&old.productId<=2619?30:old.productId;
  const oldColor=inventoryColorKey(old.productId,orderColorName(old.productId,old.color,old.image));
  const nextId=next&&next.productId>=2600&&next.productId<=2619?30:next?.productId||0;
  const nextColor=next?inventoryColorKey(next.productId,next.color):'';
  const history=`${row.kind} resuelta · ${row.quantity} par(es) · Reembolso S/ ${(row.refund_cents/100).toFixed(2)} · Cobro S/ ${(row.extra_cents/100).toFixed(2)} · ${row.reason}`;
  const result=await sql.transaction([
   sql`SELECT id FROM rahy_orders WHERE id=${row.order_id} FOR UPDATE`,
   sql`WITH done AS (
    UPDATE rahy_order_cases SET status='Resuelto',resolved_at=NOW(),version=version+1,reference=${reference},tracking_number=${tracking},resolution_note=${note}
    WHERE id=${row.id}::uuid AND version=${body.version} AND status='Abierto'
    AND EXISTS(SELECT 1 FROM rahy_orders WHERE id=${row.order_id} AND items_json=${row.source_items} AND status='Pago concluido' AND balance_cents=0 AND shipping_status='Entregado' AND cancelled_at IS NULL)
    RETURNING *
   ), changes AS (
    SELECT ${oldId}::integer product_id,${oldColor}::text color,${old.size}::numeric size,quantity delta FROM done WHERE restock
    UNION ALL SELECT ${nextId}::integer,${nextColor}::text,${next?.size||0}::numeric,-quantity FROM done WHERE replacement IS NOT NULL
   ), totals AS (SELECT product_id,color,size,SUM(delta)::integer delta FROM changes GROUP BY 1,2,3 HAVING SUM(delta)<>0),
   restored AS (
    INSERT INTO rahy_inventory(product_id,color,size,stock) SELECT product_id,color,size,delta FROM totals WHERE delta>0
    ON CONFLICT(product_id,color,size) DO UPDATE SET stock=rahy_inventory.stock+EXCLUDED.stock,updated_at=NOW() RETURNING product_id
   ), reserved AS (
    UPDATE rahy_inventory i SET stock=CASE WHEN i.stock+t.delta>=0 THEN i.stock+t.delta ELSE i.stock/(i.stock-i.stock) END,updated_at=NOW()
    FROM totals t WHERE t.delta<0 AND i.product_id=t.product_id AND i.color=t.color AND i.size=t.size RETURNING i.product_id
   ), history AS (
    UPDATE rahy_orders SET status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${history}::text,'at',NOW()::text)) WHERE id IN(SELECT order_id FROM done) RETURNING id
   ), logged AS (INSERT INTO rahy_business_events(id,order_id,kind,payload) SELECT ${crypto.randomUUID()}::uuid,order_id,'Postventa resuelta',to_jsonb(done) FROM done)
   SELECT done.*,CASE WHEN (SELECT count(*) FROM reserved)=(SELECT count(*) FROM totals WHERE delta<0) THEN 1 ELSE 1/(length(done.order_id)-length(done.order_id)) END AS stock_checked FROM done`
  ]);
  const resolved=result[1][0] as PostSale|undefined;
  return resolved?Response.json({case:caseData(resolved)}):reply('El pedido o la postventa cambiaron. Actualiza la página.',409);
 }catch(error){if((error as {code?:string}).code==='22012')return reply('No hay stock suficiente del reemplazo. No se realizó ningún cambio.',409);logServerError('Unable to resolve post-sale case',error);return reply('No se pudo resolver la postventa. No se completó la operación.',500);}
}
