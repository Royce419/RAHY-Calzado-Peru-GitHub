import Link from "next/link";
import AdminBrand from "../components/AdminBrand";
import { Suspense } from "react";
import OrdersLoading from "./OrdersLoading";
import "./admin-panel.css";
import "./staff-order-guide.css";
import "./panel-responsive.css";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { listOrders } from "../../db";
import { ADMIN_COOKIE, isAdminCookie } from "../../lib/admin-auth";
import { adminOrderData } from "../../lib/admin-order-data";
import AdminOrders from "./AdminOrders";

export const dynamic = "force-dynamic";

export type OrderProduct = { productId?: number; code?: string; model: string; size: number | string; quantity: number; price?: number; color: string; colorHex: string; gender: string; category: string; image: string };

async function OrdersContent() {
  const rows = await listOrders();
  const data = adminOrderData(rows);
  return <AdminOrders orders={data} />;
}

export default async function AdminPedidosPage() {
  const cookieStore = await cookies();
  if (!isAdminCookie(cookieStore.get(ADMIN_COOKIE)?.value)) redirect("/admin-login");
  return <main className="adminPage ordersWorkspace">
    <header className="adminHeader">
      <div className="ordersHeaderTop"><AdminBrand inverse label="PANEL DE PEDIDOS" /><div className="ordersSession"><span>PORTAL ADMINISTRATIVO</span><a href="/api/admin/logout">Cerrar sesión ↗</a></div></div>
      <div className="ordersHeaderIntro"><div><small>RAHY PEDIDOS</small><h1>Tu negocio, todo en orden.</h1><p>Gestiona tus ventas, pagos y entregas en un solo lugar.</p></div><span className="ordersWorkspaceLabel">Panel de pedidos</span></div>
    </header>
    <div className="ordersReturnLinks" role="navigation" aria-label="Navegación entre paneles"><Link href="/">← Volver a RAHY Perú</Link><Link href="/administrador#clientes">Ver clientes registrados → <small>Acceso del propietario</small></Link></div>
    <Suspense fallback={<OrdersLoading />}><OrdersContent /></Suspense>
  </main>;
}
