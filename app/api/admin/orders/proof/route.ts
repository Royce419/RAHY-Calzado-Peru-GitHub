import { get } from "@vercel/blob";
import { findOrder } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) return new Response("Pedido inválido", { status: 400 });

  const order = await findOrder(id);
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  let stream: ReadableStream<Uint8Array> | null = null;
  let contentType = order.proof_type;
  try {
    const object = await get(order.proof_key, { access: "private", token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
    stream = object?.stream || null;
    contentType = object?.headers.get("content-type") || contentType;
  } catch {
    const legacy = await fetch(order.proof_url, { next: { revalidate: 300 } });
    if (legacy.ok) {
      stream = legacy.body;
      contentType = legacy.headers.get("content-type") || contentType;
    }
  }
  if (!stream) return new Response("Comprobante no encontrado", { status: 404 });

  return new Response(stream, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${order.proof_name.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
    },
  });
}
