/**
 * FUNCIÓN PRINCIPAL: Genera la exportación de pedidos a Excel, con filtro de fecha cuando se solicita.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { listOrders } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { createOrdersWorkbook, type ExportOrder } from "../../../../../lib/orders-xlsx";

import { matchesSaleDate } from "../../../../../lib/admin-order-view";
import { receiptBytes } from "../../../../../lib/receipt-download";
import { readReceipt } from "../../../../../lib/receipt-storage";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const date = new URL(request.url).searchParams.get("date") || "";
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Response("Fecha inválida", { status: 400 });
  const rows = (await listOrders()).filter((order) => !date || (order.status !== "Anulado" && matchesSaleDate(order.created_at, date)));
  const converted: ExportOrder[] = await Promise.all(rows.map(async (order) => {
    const base: ExportOrder = {
      id: order.id, createdAt: new Date(order.created_at), fullName: order.full_name,
      dni: order.dni, phone: order.phone, shalomAgency: order.shalom_agency,
      itemsJson: order.items_json, totalCents: order.total_cents, status: order.status,
      proofName: order.proof_name,
    };
    if (order.proof_type !== "image/jpeg") return base;
    try {
      const response = await readReceipt(order.proof_key, order.proof_url);
      const bytes = response ? await receiptBytes(response) : null;
      return bytes ? {...base,proofImage:bytes} : base;
    } catch { return base; }
  }));
  const workbook = createOrdersWorkbook(converted);
  const body = workbook.buffer.slice(workbook.byteOffset, workbook.byteOffset + workbook.byteLength) as ArrayBuffer;
  return new Response(body, { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="RAHY-pedidos-${date || new Date().toISOString().slice(0, 10)}.xlsx"`,
    "Cache-Control": "private, no-store",
  }});
}
