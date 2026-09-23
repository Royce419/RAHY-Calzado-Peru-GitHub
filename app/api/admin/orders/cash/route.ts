/**
 * FUNCIÓN PRINCIPAL: Calcula ventas y cobros de una fecha de Perú y su desglose por vendedor.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { listCashOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { dailyCash, dailySalesSummary, limaDay } from "../../../../../lib/daily-cash";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({error:"No autorizado"},{status:403});
  const day = new URL(request.url).searchParams.get("date") || limaDay(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || limaDay(`${day}T12:00:00Z`) !== day) return Response.json({error:"Fecha inválida"},{status:400});
  try {
    const orders = await listCashOrders();
    const cash = dailyCash(orders,day);
    return Response.json({...cash,...dailySalesSummary(orders,day,cash.entries),day},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"No se pudo cargar el cierre de caja."},{status:500});
  }
}
