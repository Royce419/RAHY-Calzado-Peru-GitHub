import {scheduleOwnerPush} from '../../../../../lib/schedule-owner-push';
import { checkMutationRequest, readJsonBody } from "../../../../../lib/request-security";
import { findOrder, type OrderRow } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { auditedOrderDb } from "../../../../../lib/order-audit";
import { adminOrderData } from "../../../../../lib/admin-order-data";
import { validMobileStatusChange } from "../../../../../lib/mobile-order-status";

const headers = { "Cache-Control": "private, no-store" };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers });

// Concluir el pago liquida el saldo; los cambios de envío conservan los importes.
export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  try {
    if (!await isAdminRequest(request)) return reply({ error: "Tu sesión terminó. Vuelve a iniciar sesión." }, 403);
    const id = new URL(request.url).searchParams.get("id")?.trim() || "";
    const body: unknown = await readJsonBody(request).catch(() => null);
    if (!/^[A-Za-z0-9-]{1,80}$/.test(id) || !validMobileStatusChange(body)) return reply({ error: "Selecciona un estado válido." }, 400);
    const previous = await findOrder(id);
    if (!previous) return reply({ error: "Pedido no encontrado." }, 404);
    if (previous.cancelled_at || previous.status === "Anulado") return reply({ error: "El pedido está anulado. Actualiza la lista." }, 409);
    const current = adminOrderData([previous])[0];
    if (current.shippingStatus !== body.expectedShipping || current.paymentStatus !== body.expectedPayment)
      return reply({ error: "Otra persona actualizó este pedido. Revisa sus estados actuales y vuelve a elegir.", order: current }, 409);
    const shipping = body.kind === "shipping" ? body.value : previous.shipping_status;
    const payment = body.kind === "payment" ? body.value : previous.status;
    const completed = body.kind === "payment" && body.value === "Pago concluido";
    if ((body.kind === "shipping" ? current.shippingStatus : current.paymentStatus) === body.value && !(completed && previous.balance_cents > 0)) return reply({ order: current });
    const resetPreparation = body.kind === "shipping" && ["Empacado", "Retornado"].includes(body.value);
    const label = `${body.kind === "shipping" ? "Envío" : "Pago"}: ${body.value}`;
    const sql = await auditedOrderDb(request);
    const rows = await sql`UPDATE rahy_orders SET shipping_status=${shipping}, status=${payment},
      preparation=CASE WHEN ${resetPreparation}::boolean THEN jsonb_build_object('separated',false,'version',COALESCE((preparation->>'version')::integer,0)+1,'at',NOW(),'by','Cambio de envío desde celular') ELSE preparation END,
      status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${label}::text,'at',NOW(),'source','movil')),
      payments=CASE WHEN ${completed}::boolean AND balance_cents>0 THEN COALESCE(payments,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',${crypto.randomUUID()}::text,'amount',balance_cents/100.0,'kind','Abono','at',NOW(),'source','pago-concluido')) ELSE payments END,
      balance_cents=CASE WHEN ${completed}::boolean THEN 0 ELSE balance_cents END
      WHERE id=${previous.id} AND shipping_status=${previous.shipping_status} AND status=${previous.status}
      AND items_json=${previous.items_json} AND COALESCE((preparation->>'version')::integer,0)=${previous.preparation?.version || 0}
      AND cancelled_at IS NULL RETURNING *` as OrderRow[];
    if (!rows.length) return reply({ error: "El pedido cambió mientras guardabas. Actualiza la lista y vuelve a elegir." }, 409);
    if(body.kind==='payment')scheduleOwnerPush(previous.id);
    return reply({ order: adminOrderData(rows)[0] });
  } catch (cause) {
    if ((cause as {constraint?:string})?.constraint === "rahy_post_sale_order_lock") return reply({error:"El pedido tiene una postventa resuelta. Gestiona el cambio desde Cambios y devoluciones."},409);
    return reply({ error: "No se pudo confirmar el cambio. Actualiza la lista para comprobar el estado antes de volver a intentarlo." }, 500);
  }
}
