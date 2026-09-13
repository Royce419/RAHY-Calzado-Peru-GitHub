/**
 * FUNCIÓN PRINCIPAL: Entrega comprobantes de pedidos a usuarios administrativos autorizados.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { get } from "@vercel/blob";
import { findOrder } from "../../../../../db";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return new Response("No autorizado", { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim();
  const url = new URL(request.url);
  const proofKind = url.searchParams.get("type");
  const isBalance = proofKind === "balance";
  if (!id) return new Response("Pedido inválido", { status: 400 });

  const order = await findOrder(id);
  if (!order) return new Response("Pedido no encontrado", { status: 404 });
  let stream: ReadableStream<Uint8Array> | null = null;
  const paymentId = url.searchParams.get("paymentId")?.trim();
  const payment = proofKind === "payment" && paymentId && Array.isArray(order.payments)
    ? (order.payments as Array<{id?:string;proofKey?:string;proofUrl?:string;proofType?:string;proofs?:Array<{proofKey:string;proofUrl:string;proofType:string}>}>).find((item)=>item.id===paymentId)
    : undefined;
  if (proofKind === "payment" && !payment) return new Response("Comprobante no encontrado", { status:404 });
  const index=Number(url.searchParams.get("index")||0);
  if(!Number.isInteger(index)||index<0)return new Response("Captura inválida",{status:400});
  const attachment=payment?.proofs?.[index];
  if(index>0&&!attachment)return new Response("Comprobante no encontrado",{status:404});
  const proofKey = attachment?.proofKey || payment?.proofKey || (isBalance ? order.balance_proof_key : order.proof_key);
  const proofUrl = attachment?.proofUrl || payment?.proofUrl || (isBalance ? order.balance_proof_url : order.proof_url);
  let contentType = attachment?.proofType || payment?.proofType || (isBalance ? order.balance_proof_type : order.proof_type);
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
      "Content-Disposition": `inline; filename="${payment ? `abono-${order.id}.jpg` : isBalance ? `saldo-${order.id}.jpg` : order.proof_name.replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "private, max-age=300, stale-while-revalidate=600",
    },
  });
}
