/**
 * FUNCIÓN PRINCIPAL: Devuelve la lista actualizada de pedidos a usuarios administrativos autorizados.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { listOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { adminOrderData } from "../../../../../lib/admin-order-data";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!await isAdminRequest(request)) return Response.json({ error: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 403, headers });
  try {
    return Response.json({ orders: adminOrderData(await listOrders()) }, { headers });
  } catch {
    return Response.json({ error: "No se pudieron actualizar los pedidos. Inténtalo nuevamente." }, { status: 500, headers });
  }
}
