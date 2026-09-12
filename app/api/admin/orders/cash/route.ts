import { listOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { dailyCash, limaDay } from "../../../../../lib/daily-cash";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({error:"No autorizado"},{status:403});
  const day = new URL(request.url).searchParams.get("date") || limaDay(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || limaDay(`${day}T12:00:00Z`) !== day) return Response.json({error:"Fecha inválida"},{status:400});
  try {
    const orders = await listOrders();
    const cash = dailyCash(orders,day);
    const sales = orders.filter(order=>order.status!=="Anulado" && limaDay(order.created_at)===day);
    return Response.json({...cash,day,salesCents:sales.reduce((sum,order)=>sum+order.total_cents,0),salesCount:sales.length},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"No se pudo cargar el cierre de caja."},{status:500});
  }
}
