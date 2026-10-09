import { checkMutationRequest, readJsonBody } from "../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Consulta los pedidos registrados en RAHY por DNI y aplica restricciones de titularidad y visibilidad.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { customerIdFromRequest } from "../../../lib/customer-auth";
import { isAdminRequest } from "../../../lib/admin-auth";
import { ensureOrdersTable, getDb, type OrderRow } from "../../../db";
import { ensureOrderTrackingArchive } from "../../../lib/order-tracking-archive";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  const admin = await isAdminRequest(request);
  const customerId = await customerIdFromRequest(request);
  if (!admin && !customerId) return Response.json({error:"Inicia sesión en tu cuenta para consultar o actualizar tus pedidos."},{status:401,headers:{"Cache-Control":"private, no-store"}});
  const body = await readJsonBody(request).catch(() => null) as { dni?: unknown } | null;
  const dni = typeof body?.dni === "string" ? body.dni.trim() : "";
  if (!/^\d{8}$/.test(dni)) return Response.json({ error: "Ingresa un DNI válido de 8 números." }, { status: 400 });

  const sql = getDb();
  if (!admin) {
    const customers = await sql`SELECT dni FROM rahy_customers WHERE id=${customerId} LIMIT 1` as Array<{ dni: string }>;
    if (customers[0]?.dni !== dni) return Response.json({ error: "El DNI ingresado no corresponde a tu cuenta. Inicia sesión con la cuenta del comprador para consultar este pedido." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }
  await ensureOrderTrackingArchive();
  const findOrders = async () => admin
    ? await sql`SELECT id, created_at, full_name, shalom_agency, items_json, total_cents, status, shipping_status, balance_cents, pickup_code, tracking_number, balance_proof_key, balance_status
    FROM rahy_orders WHERE dni = ${dni} AND NOT EXISTS (SELECT 1 FROM rahy_order_tracking_archive a WHERE a.order_id=rahy_orders.id) ORDER BY created_at DESC LIMIT 10` as OrderRow[]
    : await sql`SELECT id, created_at, full_name, shalom_agency, items_json, total_cents, status, shipping_status, balance_cents, pickup_code, tracking_number, balance_proof_key, balance_status
    FROM rahy_orders WHERE dni = ${dni} AND NOT EXISTS (SELECT 1 FROM rahy_order_tracking_archive a WHERE a.order_id=rahy_orders.id) AND EXISTS (SELECT 1 FROM rahy_customers c WHERE c.id=${customerId} AND c.dni=rahy_orders.dni) ORDER BY created_at DESC LIMIT 10` as OrderRow[];
  let rows: OrderRow[];
  try {
    // Ruta rápida: la tabla ya existe en producción y la consulta usa el índice por DNI.
    rows = await findOrders();
  } catch (cause) {
    // En una instalación nueva se prepara el esquema una sola vez y se reintenta.
    const code = typeof cause === "object" && cause && "code" in cause ? String(cause.code) : "";
    if (code !== "42P01" && code !== "42703") throw cause;
    await ensureOrdersTable();
    rows = await findOrders();
  }
  if (!rows.length) return Response.json({ error: "No encontramos pedidos registrados con ese DNI." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

  return Response.json({ orders: rows.map((order) => {
    let products: unknown[] = [];
    try { const parsed = JSON.parse(order.items_json); products = Array.isArray(parsed) ? parsed : []; } catch { products = []; }
    return ({
    id: order.id,
    createdAt: new Date(order.created_at).toISOString(),
    customerName: order.full_name.split(/\s+/).slice(0, 2).join(" "),
    agency: order.shalom_agency,
    total: order.total_cents / 100,
    balance: order.balance_cents / 100,
    paymentStatus: order.status === "Anulado" ? "Anulado" : order.status === "Pago concluido" ? "Pago concluido" : "Debe",
    shippingStatus: order.shipping_status === "Entregado" ? "Entregado" : order.shipping_status === "Retornado" ? "Retornado" : order.shipping_status === "Enviado" ? "Enviado" : order.shipping_status === "En destino" ? "En destino" : "Empacado",
    pickupCode: order.status !== "Anulado" && order.balance_status === "Confirmado" && order.pickup_code ? order.pickup_code : null,
    trackingNumber: order.tracking_number || null,
    balanceProofReceived: Boolean(order.balance_proof_key),
    balanceStatus: order.balance_status === "Confirmado" ? "Confirmado" : order.balance_status === "En revisión" ? "En revisión" : "Pendiente",
    products,
  }); }) }, {headers:{"Cache-Control":"private, no-store"}});
}
