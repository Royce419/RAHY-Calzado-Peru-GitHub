import { get } from "@vercel/blob";
import { listOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { createOrdersWorkbook, type ExportOrder } from "../../../../../lib/orders-xlsx";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const rows = await listOrders();
  const converted: ExportOrder[] = await Promise.all(rows.map(async (order) => {
    const base: ExportOrder = {
      id: order.id, createdAt: new Date(order.created_at), fullName: order.full_name,
      dni: order.dni, phone: order.phone, shalomAgency: order.shalom_agency,
      itemsJson: order.items_json, totalCents: order.total_cents, status: order.status,
      proofName: order.proof_name,
    };
    if (order.proof_type !== "image/jpeg") return base;
    try {
      const object = await get(order.proof_key, { access: "private" });
      if (!object || object.statusCode !== 200 || !object.stream) return base;
      return { ...base, proofImage: new Uint8Array(await new Response(object.stream).arrayBuffer()) };
    } catch { return base; }
  }));
  const workbook = createOrdersWorkbook(converted);
  const body = workbook.buffer.slice(workbook.byteOffset, workbook.byteOffset + workbook.byteLength) as ArrayBuffer;
  return new Response(body, { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="RAHY-pedidos-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    "Cache-Control": "private, no-store",
  }});
}
