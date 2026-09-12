import { findOrder, type OrderRow } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { auditedOrderDb } from "../../../../../lib/order-audit";
import { staffFromRequest } from "../../../../../lib/staff-auth";
import { ownerRequest } from "../../../../../lib/owner-request";
import { adminOrderData } from "../../../../../lib/admin-order-data";
import { isValidShoeSize } from "../../../../../lib/shoe-size";

export async function PATCH(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({error:"No autorizado"},{status:403});
  try {
    const body = await request.json();
    if (typeof body?.id !== "string" || typeof body.separated !== "boolean" || !Number.isInteger(body.version) || body.version < 0)
      return Response.json({error:"Revisa el pedido y actualiza la lista."},{status:400});
    const order = await findOrder(body.id.slice(0,80));
    if (!order) return Response.json({error:"Pedido no encontrado."},{status:404});
    if (body.separated) {
      let items: unknown;
      try { items = JSON.parse(order.items_json); } catch { items = null; }
      if (!Array.isArray(items) || !items.length || items.some(item=>!item || !item.model || !item.color || !isValidShoeSize(Number(item.size)) || !Number.isInteger(Number(item.quantity)) || Number(item.quantity)<=0))
        return Response.json({error:"Completa los calzados, colores, tallas y cantidades antes de marcar separado."},{status:400});
    }
    const staff = await staffFromRequest(request);
    const by = await ownerRequest(request) ? "Propietario" : staff?.name || "Acceso con clave compartida";
    const sql = await auditedOrderDb(request);
    const label = body.separated ? `Almacén: separado por ${by}` : `Almacén: por separar · ${by}`;
    const rows = await sql`UPDATE rahy_orders SET
      preparation=jsonb_build_object('separated',${body.separated}::boolean,'by',${by}::text,'at',NOW(),'version',${body.version + 1}::integer),
      status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${label}::text,'at',NOW()))
      WHERE id=${order.id} AND cancelled_at IS NULL AND shipping_status='Empacado'
      AND COALESCE((preparation->>'version')::integer,0)=${body.version} RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido cambió o ya fue despachado. Actualiza la lista antes de marcarlo."},{status:409});
    return Response.json({order:adminOrderData(rows)[0]},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"No se pudo guardar la separación del pedido."},{status:500});
  }
}
