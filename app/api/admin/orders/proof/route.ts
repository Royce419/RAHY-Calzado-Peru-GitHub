import { findOrder } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) return new Response("Pedido inválido", { status: 400 });

  const order = await findOrder(id);
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  const object = await fetch(order.proof_url, { next: { revalidate: 300 } });
  if (!object.ok) return new Response("Comprobante no encontrado", { status: 404 });

  return new Response(object.body, {
    headers: {
      "Content-Type": object.headers.get("content-type") || order.proof_type,
      "Content-Disposition": `inline; filename="${order.proof_name.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
    },
  });
}
