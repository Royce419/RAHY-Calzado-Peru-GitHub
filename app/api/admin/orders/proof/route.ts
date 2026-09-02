import { get } from "@vercel/blob";
import { findOrder } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim();
  const isBalance = new URL(request.url).searchParams.get("type") === "balance";
  if (!id) return new Response("Pedido inválido", { status: 400 });

  const order = await findOrder(id);
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  let stream: ReadableStream<Uint8Array> | null = null;
  const proofKey = isBalance ? order.balance_proof_key : order.proof_key;
  const proofUrl = isBalance ? order.balance_proof_url : order.proof_url;
  let contentType = isBalance ? order.balance_proof_type : order.proof_type;
  if (!proofKey) return new Response("Comprobante no encontrado", { status: 404 });
  try {
    const object = await get(proofKey, { access: "private", token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
    stream = object?.stream || null;
    contentType = object?.headers.get("content-type") || contentType;
  } catch {
    const legacy = await fetch(proofUrl, { next: { revalidate: 300 } });
    if (legacy.ok) {
      stream = legacy.body;
      contentType = legacy.headers.get("content-type") || contentType;
    }
  }
  if (!stream) return new Response("Comprobante no encontrado", { status: 404 });

  return new Response(stream, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${isBalance ? `saldo-${order.id}.jpg` : order.proof_name.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
    },
  });
}
