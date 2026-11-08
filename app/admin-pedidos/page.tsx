/**
 * FUNCIÓN PRINCIPAL: Valida el acceso, carga los pedidos del servidor y monta el encabezado y el panel.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import PushSettings from '../administrador/PushSettings';
import {staffFromRequest} from "../../lib/staff-auth";
import Link from "next/link";
import AdminBrand from "../components/AdminBrand";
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
  return <main className="adminPage ordersWorkspace">
    <header className="adminHeader">
      <div className="ordersHeaderTop"><AdminBrand inverse compact label="PANEL DE PEDIDOS" /><div className="ordersSession"><Link href="/admin-pedidos/seguridad">Dispositivos y sesiones</Link><form action="/api/admin/logout" method="post"><button type="submit">Cerrar sesión ↗</button></form></div></div>
      <div className="ordersHeaderIntro"><div><small>RAHY PEDIDOS</small><h1>Tu negocio, todo en orden.</h1><p>Gestiona tus ventas, pagos y entregas en un solo lugar.</p></div><span className="ordersWorkspaceLabel">Panel de pedidos</span></div>
    </header>
    <div className="ordersReturnLinks" role="navigation" aria-label="Navegación entre paneles">{(!staff || staff.role === "manager") && <Link href="/administrador/calzados">Agregar y gestionar calzados →</Link>}<Link prefetch={false} href="/admin-pedidos/llamadas">Centro de llamadas →</Link><Link href="/admin-pedidos/movil">Pedidos en el celular →</Link><Link href="/">← Volver a RAHY Perú</Link><Link prefetch={false} href="/admin-pedidos/historial">Historial y anulaciones</Link><Link href="/administrador/postventa">Cambios y devoluciones → <small>Propietario</small></Link><Link href="/administrador/utilidad">Utilidad por pedido → <small>Propietario</small></Link><Link href="/administrador/cotizaciones">Cotizaciones → <small>Acceso del propietario</small></Link><Link prefetch={false} href="/administrador#clientes">Ver clientes registrados → <small>Acceso del propietario</small></Link></div>
    <section className="ordersPushSettings"><PushSettings/></section>
    <Suspense fallback={<OrdersLoading />}><OrdersContent canManage={!staff||staff.role==="manager"} initialOrderId={initialOrderId} /></Suspense>
  </main>;
}
