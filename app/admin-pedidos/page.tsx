import { Suspense } from "react";
import OrdersLoading from "./OrdersLoading";
import "./admin-panel.css";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { listOrders } from "../../db";
import { ADMIN_COOKIE, isAdminCookie } from "../../lib/admin-auth";
import AdminOrders, { type AdminOrder } from "./AdminOrders";

export const dynamic = "force-dynamic";

export type OrderProduct = { productId?: number; code?: string; model: string; size: number | string; quantity: number; price?: number; color: string; colorHex: string; gender: string; category: string; image: string };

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

async function OrdersContent() {
  const rows = await listOrders();
  const data: AdminOrder[] = rows.map((order) => { const products = orderProducts(order.items_json); return ({
    id: order.id,
    createdAt: new Date(order.created_at).toISOString(),
    fullName: order.full_name,
    dni: order.dni,
    phone: order.phone,
    shalomAgency: order.shalom_agency,
    items: products.map((item) => `${item.quantity}× ${item.model} · ${item.gender} · ${item.color} · talla ${item.size}`).join(", ") || order.items_json,
    products,
    total: order.total_cents / 100,
    paymentStatus: order.status === "Pago concluido" ? "Pago concluido" : "Debe",
    shippingStatus: order.shipping_status === "Enviado" ? "Enviado" : order.shipping_status === "En destino" ? "En destino" : "Empacado",
    balance: order.balance_cents / 100,
    pickupCode: order.pickup_code,
    balanceProofReceived: Boolean(order.balance_proof_key),
    balanceStatus: order.balance_status === "Confirmado" ? "Confirmado" : order.balance_status === "En revisión" ? "En revisión" : "Pendiente",
    trackingNumber: order.tracking_number || "",
    statusHistory: statusHistory(order.status_history),
    adminNotes: order.admin_notes || "",
    seller: order.seller || "",
    payments: payments(order.payments),
  })});
  return <AdminOrders orders={data} />;
}

export default async function AdminPedidosPage() {
  const cookieStore = await cookies();
  if (!isAdminCookie(cookieStore.get(ADMIN_COOKIE)?.value)) redirect("/admin-login");
  return <main className="adminPage ordersWorkspace">
    <header className="adminHeader"><div className="ordersBrand"><span aria-hidden="true">R</span><div><small>RAHY PERÚ · ADMINISTRACIÓN</small><h1>Panel de pedidos</h1><p>Tus ventas, pagos y entregas en un solo lugar.</p></div></div><a href="/api/admin/logout">Cerrar sesión ↗</a></header>
    <Suspense fallback={<OrdersLoading />}><OrdersContent /></Suspense>
  </main>;
}
