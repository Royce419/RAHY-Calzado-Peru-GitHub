import { desc } from "drizzle-orm";
import { getDb } from "../../db";
import { orders } from "../../db/schema";
import { requireChatGPTUser } from "../chatgpt-auth";
import { isAdminEmail } from "../../lib/admin-auth";
import AdminOrders from "./AdminOrders";

export const dynamic = "force-dynamic";

export type OrderProduct = { model: string; size: number | string; quantity: number; color: string; colorHex: string; gender: string; category: string; image: string };

function orderProducts(value: string): OrderProduct[] {
  try {
    const items = JSON.parse(value) as Array<Partial<OrderProduct>>;
    return items.map((item) => ({ model: item.model || "Calzado", size: item.size || "-", quantity: item.quantity || 1, color: item.color || item.colorHex || "No especificado", colorHex: item.colorHex || item.color || "#777", gender: item.gender || "No especificado", category: item.category || "", image: item.image || "" }));
  } catch {
    return [];
  }
}

export default async function AdminPedidosPage() {
  const user = await requireChatGPTUser("/admin-pedidos");
  if (!isAdminEmail(user.email)) return <main className="adminDenied"><h1>Acceso restringido</h1><p>Esta sección contiene datos privados de clientes y está disponible únicamente para la administración de RAHY Perú.</p></main>;
  const rows = await getDb().select().from(orders).orderBy(desc(orders.createdAt));
  const data = rows.map((order) => { const products = orderProducts(order.itemsJson); return ({
    id: order.id,
    createdAt: order.createdAt.toISOString(),
    fullName: order.fullName,
    dni: order.dni,
    phone: order.phone,
    shalomAgency: order.shalomAgency,
    items: products.map((item) => `${item.quantity}× ${item.model} · ${item.gender} · ${item.color} · talla ${item.size}`).join(", ") || order.itemsJson,
    products,
    total: order.totalCents / 100,
    status: order.status,
  })});
  return <main className="adminPage">
    <header className="adminHeader"><div><small>RAHY PERÚ · ADMINISTRACIÓN</small><h1>Pedidos y pagos Yape</h1><p>Consulta los registros y descarga el Excel con filtros.</p></div><a href="/signout-with-chatgpt?return_to=/">Cerrar sesión</a></header>
    <AdminOrders orders={data} />
  </main>;
}
