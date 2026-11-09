/**
 * FUNCIÓN PRINCIPAL: Valida el acceso, carga los pedidos del servidor y monta el encabezado y el panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {staffFromRequest} from "../../lib/staff-auth";
import { Suspense } from "react";
import OrdersLoading from "./OrdersLoading";
import "./admin-panel.css";
import "./staff-order-guide.css";
import "./panel-responsive.css";
import "./order-filters.css";
import "./order-management.css";
import "./registration-photos.css";
import "./order-workflow.css";
import "./registration-mobile.css";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { listOrders } from "../../db";
import { isAdminRequest } from "../../lib/admin-auth";
import { adminOrderData } from "../../lib/admin-order-data";
import AdminOrders from "./AdminOrders";
import OrdersShell from "./OrdersShell";
import "../administrador/dashboard.css";
import "../administrador/admin-shell.css";
import "./orders-shell.css";
import { orderReference } from "../../lib/order-operations";

export const dynamic = "force-dynamic";

export type OrderProduct = { productId?: number; code?: string; model: string; size: number | string; quantity: number; price?: number; color: string; colorHex: string; gender: string; category: string; image: string };

async function OrdersContent({canManage,initialOrderId}:{canManage:boolean;initialOrderId:string}) {
  const rows = await listOrders();
  const data = adminOrderData(rows);
  return <AdminOrders orders={data} canManage={canManage} initialOrderId={initialOrderId} />;
}

export default async function AdminPedidosPage({searchParams}:{searchParams:Promise<{pedido?:string}>}) {
  const initialOrderId=orderReference((await searchParams).pedido);
  const request=new Request("http://localhost/admin-pedidos",{headers:await headers()});
  if (!await isAdminRequest(request)) redirect(`/admin-login${initialOrderId?`?pedido=${encodeURIComponent(initialOrderId)}`:""}`);
  const staff=await staffFromRequest(request);
  const canManage = !staff || staff.role === "manager";
  return <OrdersShell canManage={canManage} staffName={staff?.name}><main className="adminPage ordersWorkspace ordersOrganized">
    <Suspense fallback={<OrdersLoading/>}><OrdersContent canManage={canManage} initialOrderId={initialOrderId}/></Suspense>
  </main></OrdersShell>;
}
