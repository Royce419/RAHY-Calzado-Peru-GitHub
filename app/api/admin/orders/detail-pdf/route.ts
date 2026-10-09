import { logServerError } from "../../../../../lib/security-log";
import { checkMutationRequest, readBytesBody } from "../../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Recibe un PDF generado y lo almacena para obtener su dirección de acceso.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { get } from "@vercel/blob";
import { putReceipt, receiptToken } from "../../../../../lib/receipt-storage";
import { createPdfLink, validPdfLink } from "../../../../../lib/private-pdf-link";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim().slice(0, 80) || "pedido";
  if(!/^[A-Za-z0-9-]{1,80}$/.test(id))return Response.json({error:"Pedido inválido."},{status:400});
  try {
    const bytes = await readBytesBody(request);
    if (!bytes.byteLength) return Response.json({ error: "No se recibió el PDF." }, { status: 400 });
    if (bytes.byteLength > 5 * 1024 * 1024) return Response.json({ error: "El PDF supera el límite de 5 MB." }, { status: 400 });
    if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")return Response.json({error:"El archivo no contiene un PDF válido."},{status:400});
    const key = `order-pdf/${new Date().toISOString().slice(0, 10)}/${id}-${crypto.randomUUID()}.pdf`;
    await putReceipt(key, new Blob([bytes], { type: "application/pdf" }));
    const url = new URL(request.url);
    url.search = createPdfLink(key, receiptToken()).toString();
    return Response.json({ url: url.toString(), expiresIn: 86400 }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (cause) {
    logServerError("Unable to upload order PDF",cause);
    return Response.json({ error: "No se pudo subir el PDF." }, { status: 500 });
  }
}

// A shared link grants access to this PDF only and expires after 24 hours.
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams, token = receiptToken();
    if (!validPdfLink(params, token)) return new Response("Enlace inválido o vencido", { status: 403, headers: { "Cache-Control": "no-store" } });
    const object = await get(params.get("key")!, { access: "private", token, useCache: false, abortSignal: AbortSignal.timeout(10000) });
    if (!object?.stream) return new Response("Archivo no encontrado", { status: 404 });
    return new Response(object.stream, { headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline; filename=pedido.pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Referrer-Policy": "no-referrer" } });
  } catch { return new Response("Archivo no disponible", { status: 404 }); }
}
