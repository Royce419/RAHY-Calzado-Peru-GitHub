import { env } from "cloudflare:workers";
import { desc } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { orders } from "../../../../../db/schema";
import { isAdminRequest } from "../../../../../lib/admin-auth";
import { createOrdersWorkbook } from "../../../../../lib/orders-xlsx";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const rows = await getDb().select().from(orders).orderBy(desc(orders.createdAt));
  const runtime = env as typeof env & { IMAGES: { input(stream: ReadableStream): { transform(options: { width: number }): { output(options: { format: string; quality: number }): Promise<{ response(): Response }> } } } };
  const rowsWithPhotos = await Promise.all(rows.map(async (order) => {
    const object = await env.BUCKET.get(order.proofKey);
    if (!object) return order;
    const source = await object.arrayBuffer();
    try {
      const transformed = await runtime.IMAGES.input(new Blob([source]).stream()).transform({ width: 260 }).output({ format: "image/jpeg", quality: 78 });
      const response = transformed.response();
      if (!response.ok) return order;
      return { ...order, proofImage: new Uint8Array(await response.arrayBuffer()) };
    } catch {
      return object.httpMetadata?.contentType === "image/jpeg" ? { ...order, proofImage: new Uint8Array(source) } : order;
    }
  }));
  const workbook = createOrdersWorkbook(rowsWithPhotos);
  const body = workbook.buffer.slice(workbook.byteOffset, workbook.byteOffset + workbook.byteLength) as ArrayBuffer;
  return new Response(body, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="RAHY-pedidos-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
