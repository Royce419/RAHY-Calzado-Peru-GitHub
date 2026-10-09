import { checkMutationRequest, readJsonBody } from "../../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Guarda la separación y revisión de pares, comprobando la versión del pedido.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { findOrder, type OrderRow } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { auditedOrderDb } from "../../../../../lib/order-audit";
import { staffFromRequest } from "../../../../../lib/staff-auth";
import { ownerRequest } from "../../../../../lib/owner-request";
import { adminOrderData } from "../../../../../lib/admin-order-data";
import { validReviewQuantities } from "../../../../../lib/order-operations";
import { isValidShoeSize } from "../../../../../lib/shoe-size";

export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await isAdminRequest(request)) return Response.json({error:"No autorizado"},{status:403});
  try {
    const body = await readJsonBody(request);
    if (typeof body?.id !== "string" || typeof body.separated !== "boolean" || !Number.isInteger(body.version) || body.version < 0)
      return Response.json({error:"Revisa el pedido y actualiza la lista."},{status:400});
    const order = await findOrder(body.id.slice(0,80));
    if (!order) return Response.json({error:"Pedido no encontrado."},{status:404});
    let items: unknown;
    try { items = JSON.parse(order.items_json); } catch { items = null; }
    if (body.separated || body.checked !== undefined) {
      if (!Array.isArray(items) || !items.length || items.some(item=>!item || !item.model || !item.color || !isValidShoeSize(Number(item.size)) || !Number.isInteger(Number(item.quantity)) || Number(item.quantity)<=0))
        return Response.json({error:"Completa los calzados, colores, tallas y cantidades antes de marcar separado."},{status:400});
    }
    if (body.checked !== undefined && (!body.separated || !Array.isArray(items) || !validReviewQuantities(items,body.checked)))
      return Response.json({error:"Las cantidades revisadas deben corresponder a los pares de cada calzado."},{status:400});
    const staff = await staffFromRequest(request);
    const by = await ownerRequest(request) ? "Propietario" : staff?.name || "Acceso con clave compartida";
    const sql = await auditedOrderDb(request);
    const changed = Boolean(order.preparation?.separated) !== body.separated;
    const checked = body.checked ?? (body.separated ? order.preparation?.checked || [] : []);
    const preparation = {...order.preparation,separated:body.separated,version:body.version+1,checked,
      ...(changed ? {at:new Date().toISOString(),by} : {}),
      ...(body.checked !== undefined ? {checkedAt:new Date().toISOString(),checkedBy:by} : {})};
    const label = body.checked !== undefined ? `Revisión de despacho: ${checked.reduce((sum:number,count:number)=>sum+count,0)} pares · ${by}` : body.separated ? `Almacén: separado por ${by}` : `Almacén: por separar · ${by}`;
    const rows = await sql`UPDATE rahy_orders SET
      preparation=${JSON.stringify(preparation)}::jsonb,
      status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${label}::text,'at',NOW()))
      WHERE id=${order.id} AND cancelled_at IS NULL AND shipping_status='Empacado'
      AND COALESCE((preparation->>'version')::integer,0)=${body.version} RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido cambió o ya fue despachado. Actualiza la lista antes de marcarlo."},{status:409});
    return Response.json({order:adminOrderData(rows)[0]},{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return Response.json({error:"No se pudo guardar la separación del pedido."},{status:500});
  }
}
