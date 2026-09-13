/**
 * FUNCIÓN PRINCIPAL: Recibe un PDF generado y lo almacena para obtener su dirección de acceso.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { put } from "@vercel/blob";
import { isAdminRequest } from "../../../../../lib/admin-auth";

export async function POST(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = new URL(request.url).searchParams.get("id")?.trim().slice(0, 80) || "pedido";
  try {
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) return Response.json({ error: "No se recibió el PDF." }, { status: 400 });
    if (bytes.byteLength > 5 * 1024 * 1024) return Response.json({ error: "El PDF supera el límite de 5 MB." }, { status: 400 });
    const key = `order-pdf/${new Date().toISOString().slice(0, 10)}/${id.replace(/\s+/g, "-")}.pdf`;
    const blob = await put(key, new Blob([bytes], { type: "application/pdf" }), { access: "public", addRandomSuffix: false, token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
    return Response.json({ url: blob.url });
  } catch (cause) {
    console.error("Unable to upload order PDF", cause);
    return Response.json({ error: "No se pudo subir el PDF." }, { status: 500 });
  }
}