/**
 * FUNCIÓN PRINCIPAL: Consulta de los pedidos que corresponden al cliente autenticado.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ensureCustomersTable, ensureOrdersTable, getDb, type OrderRow } from "../../../../db";
import { customerIdFromRequest } from "../../../../lib/customer-auth";
import { ensureOrderTrackingArchive } from "../../../../lib/order-tracking-archive";
async function handleGet(request:Request){
 const customerId=await customerIdFromRequest(request);if(!customerId)return Response.json({error:"Inicia sesión para ver tus pedidos."},{status:401});
 await Promise.all([ensureCustomersTable(),ensureOrdersTable()]);const sql=getDb();const customers=await sql`SELECT full_name,dni FROM rahy_customers WHERE id=${customerId} LIMIT 1` as Array<{full_name:string;dni:string}>;if(!customers.length)return Response.json({error:"Cuenta no encontrada."},{status:404});
 await ensureOrderTrackingArchive();
 const rows=await sql`SELECT id,created_at,items_json,total_cents,status,shipping_status,balance_cents,pickup_code,tracking_number,balance_status FROM rahy_orders WHERE dni=${customers[0].dni} AND NOT EXISTS (SELECT 1 FROM rahy_order_tracking_archive a WHERE a.order_id=rahy_orders.id) ORDER BY created_at DESC LIMIT 30` as OrderRow[];
 return Response.json({customerName:customers[0].full_name,orders:rows.map(order=>{let products:unknown[]=[];try{const parsed=JSON.parse(order.items_json);products=Array.isArray(parsed)?parsed:[]}catch{}return{id:order.id,createdAt:new Date(order.created_at).toISOString(),products,total:order.total_cents/100,balance:order.balance_cents/100,paymentStatus:order.status,shippingStatus:["Empacado","Enviado","En destino","Entregado","Retornado"].includes(order.shipping_status)?order.shipping_status:"Empacado",trackingNumber:order.tracking_number||null,pickupCode:order.status!=="Anulado"&&order.balance_status==="Confirmado"?order.pickup_code||null:null};})},{headers:{"Cache-Control":"private, no-store"}});
}

export async function GET(request: Request) {
 try { return await handleGet(request); } catch {
 return Response.json({error: "No pudimos consultar tu cuenta o tus pedidos. Inténtalo nuevamente en unos minutos."}, {status: 503, headers: {"Cache-Control": "private, no-store"}});
 }
}
