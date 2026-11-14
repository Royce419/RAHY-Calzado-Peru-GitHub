import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { listOrders } from "../../../db";
import { isAdminRequest } from "../../../lib/admin-auth";
import { adminOrderData } from "../../../lib/admin-order-data";
import MobileOrders from "./MobileOrders";
import { orderReference } from "../../../lib/order-operations";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedidos en el celular", robots: { index: false, follow: false } };

export default async function MobileOrdersPage({searchParams}:{searchParams:Promise<{pedido?:string}>}) {
  const initialOrderId=orderReference((await searchParams).pedido);
  const request = new Request("http://localhost/admin-pedidos/movil", { headers: await headers() });
  if (!await isAdminRequest(request)) redirect(`/admin-login?vista=movil${initialOrderId?`&pedido=${encodeURIComponent(initialOrderId)}`:""}`);
  return <MobileOrders initialOrders={adminOrderData(await listOrders())} initialOrderId={initialOrderId} />;
}
