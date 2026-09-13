/**
 * FUNCIÓN PRINCIPAL: Convierte filas de la base de datos al formato que utiliza la interfaz administrativa.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { OrderRow } from "../db";
import type { OrderProduct } from "../app/admin-pedidos/page";
import type { AdminOrder } from "../app/admin-pedidos/AdminOrders";

function orderProducts(value: string): OrderProduct[] {
  try {
    const items = JSON.parse(value) as Array<Partial<OrderProduct>>;
    return items.map((item) => ({ productId: Number(item.productId) || undefined, code: item.code || "", model: item.model || "Calzado", size: item.size || "-", quantity: item.quantity || 1, price: Number(item.price) || undefined, color: item.color || item.colorHex || "No especificado", colorHex: item.colorHex || item.color || "#777", gender: item.gender || "No especificado", category: item.category || "", image: item.image || "" }));
  } catch {
    return [];
  }
}
function statusHistory(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is { status: string; at: string } => Boolean(item && typeof item === "object" && "status" in item && "at" in item));
}
function payments(value:unknown){return Array.isArray(value)?value.filter((item)=>item&&typeof item==="object") as AdminOrder["payments"]:[];}

export function adminOrderData(rows: OrderRow[]): AdminOrder[] {
  return rows.filter(order=>order.status!=="Anulado").map((order) => { const products = orderProducts(order.items_json); return ({
    id: order.id,
    legacyId: order.legacy_id || undefined,
    createdAt: new Date(order.created_at).toISOString(),
    fullName: order.full_name,
    dni: order.dni,
    phone: order.phone,
    shalomAgency: order.shalom_agency,
    items: products.map((item) => `${item.quantity}× ${item.model} · ${item.gender} · ${item.color} · talla ${item.size}`).join(", ") || order.items_json,
    products,
    total: order.total_cents / 100,
    paymentStatus: order.status === "Pago concluido" ? "Pago concluido" : "Debe",
    shippingStatus: order.shipping_status === "Entregado" ? "Entregado" : order.shipping_status === "Retornado" ? "Retornado" : order.shipping_status === "Enviado" ? "Enviado" : order.shipping_status === "En destino" ? "En destino" : "Empacado",
    balance: order.balance_cents / 100,
    pickupCode: order.pickup_code,
    balanceProofReceived: Boolean(order.balance_proof_key),
    initialProofReceived: Boolean(order.proof_key || order.proof_url),
    preparation: order.preparation || {},
    balanceStatus: order.balance_status === "Confirmado" ? "Confirmado" : order.balance_status === "En revisión" ? "En revisión" : "Pendiente",
    trackingNumber: order.tracking_number || "",
    statusHistory: statusHistory(order.status_history),
    adminNotes: order.admin_notes || "",
    seller: order.seller || "",
    payments: payments(order.payments),
  })});
}
