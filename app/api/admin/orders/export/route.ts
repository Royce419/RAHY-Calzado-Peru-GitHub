import { listOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { createOrdersWorkbook, type ExportOrder } from "../../../../../lib/orders-xlsx";
import { get } from "@vercel/blob";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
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
      try {
        const object = await get(order.proof_key, { access:"private", token:process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
        if (object?.stream) return { ...base, proofImage:new Uint8Array(await new Response(object.stream).arrayBuffer()) };
      } catch { /* comprobante antiguo almacenado como público */ }
      const response = await fetch(order.proof_url, { cache:"no-store" });
      return response.ok ? { ...base, proofImage:new Uint8Array(await response.arrayBuffer()) } : base;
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
