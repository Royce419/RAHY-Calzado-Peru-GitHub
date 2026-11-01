import { getDb, type OrderRow } from '../../../../db';
import { checkMutationRequest, readJsonBody } from '../../../../lib/request-security';
import { reserveLoginAttempt } from '../../../../lib/login-rate-limit';
import { validGuestOrderAccess } from '../../../../lib/guest-order-access';
import { ensureOrderTrackingArchive } from '../../../../lib/order-tracking-archive';
import type { OrderPdfItem } from '../../../../lib/order-pdf';

const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const notFound=()=>Response.json({error:'No pudimos verificar el pedido. Revisa tu enlace privado y el DNI del comprador.'},{status:404,headers});
export async function POST(request: Request) {
  const blocked=checkMutationRequest(request); if(blocked)return blocked;
  try {
    const rate=await reserveLoginAttempt(request,'guest-order-tracking');
    if(rate.blocked)return Response.json({error:'Has realizado varias consultas. Espera cinco minutos antes de volver a intentar.'},{status:429,headers:{...headers,'Retry-After':String(rate.retryAfter)}});
    const body=await readJsonBody(request).catch(()=>null);
    const id=typeof body?.orderId==='string'?body.orderId.trim().toUpperCase():'';
    const dni=typeof body?.dni==='string'?body.dni.trim():'';
    const code=typeof body?.accessCode==='string'?body.accessCode.trim():'';
    if(!/^\d{8}$/.test(dni)||!/^[A-Z0-9-]{1,50}$/.test(id)||code.length>64||!/^[a-f0-9]{32}$/i.test(code.replace(/[\s-]/g,'')))return notFound();
    await ensureOrderTrackingArchive();
    const rows=await getDb()`SELECT id,request_key,created_at,full_name,dni,phone,shalom_agency,items_json,total_cents,balance_cents,status,shipping_status,balance_status,tracking_number,pickup_code
      FROM rahy_orders WHERE id=${id} AND customer_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM rahy_order_tracking_archive a WHERE a.order_id=rahy_orders.id) LIMIT 1` as OrderRow[];
    const order=rows[0];
    if(!order||order.dni!==dni||!validGuestOrderAccess(order.id,order.request_key||'',code))return notFound();
    const raw:unknown=JSON.parse(order.items_json);
    if(!Array.isArray(raw))throw new Error('invalid_items');
    // Explicit allowlist: no receipts, internal notes, history or idempotency keys.
    const items:OrderPdfItem[]=raw.map(item=>({model:String(item.model||'Calzado'),code:typeof item.code==='string'?item.code:undefined,image:typeof item.image==='string'?item.image:undefined,color:String(item.color||''),size:item.size,quantity:Number(item.quantity),price:Number(item.price)}));
    return Response.json({order:{id:order.id,createdAt:new Date(order.created_at).toISOString(),fullName:order.full_name,dni:order.dni,phone:order.phone,shalomAgency:order.shalom_agency,total:order.total_cents/100,balance:order.balance_cents/100,paymentPending:order.status!=='Pago concluido',items,orderStatus:order.status,paymentStatus:order.status,shippingStatus:order.shipping_status,trackingNumber:order.tracking_number||null,pickupCode:order.status!=='Anulado'&&order.balance_status==='Confirmado'?order.pickup_code||null:null}},{headers});
  } catch {
    return Response.json({error:'No se pudo consultar el pedido. Inténtalo de nuevo en unos minutos.'},{status:503,headers});
  }
}
