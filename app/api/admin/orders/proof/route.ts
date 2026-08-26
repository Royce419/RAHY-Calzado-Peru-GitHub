import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { orders } from "../../../../../db/schema";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) return new Response("Pedido inválido", { status: 400 });

  const [order] = await getDb().select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  const object = await env.BUCKET.get(order.proofKey);
  if (!object) return new Response("Comprobante no encontrado", { status: 404 });

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType || order.proofType,
      "Content-Disposition": `inline; filename="${order.proofName.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
