import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { listOrders } from "../../../db";
import { isAdminRequest } from "../../../lib/admin-auth";
import { adminOrderData } from "../../../lib/admin-order-data";
import MobileOrders from "./MobileOrders";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pedidos en el celular", robots: { index: false, follow: false } };

export default async function MobileOrdersPage() {
  const request = new Request("http://localhost/admin-pedidos/movil", { headers: await headers() });
  if (!await isAdminRequest(request)) redirect("/admin-login?vista=movil");
  return <MobileOrders initialOrders={adminOrderData(await listOrders())} />;
}
