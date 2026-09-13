/**
 * FUNCIÓN PRINCIPAL: Recibe el comprobante de saldo del titular para un pedido que se encuentra en destino.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { customerIdFromRequest } from "../../../../lib/customer-auth";
import { del, put } from "@vercel/blob";
import { ensureOrdersTable, getDb, type OrderRow } from "../../../../db";

const types = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const customerId = customerIdFromRequest(request);
  if (!customerId) return Response.json({error:"Inicia sesión en tu cuenta para consultar o actualizar tus pedidos."},{status:401});
  let uploadedKey = "";
  try {
    const form = await request.formData();
    const dni = typeof form.get("dni") === "string" ? String(form.get("dni")).trim() : "";
    const id = typeof form.get("orderId") === "string" ? String(form.get("orderId")).trim().slice(0, 80) : "";
    const proof = form.get("proof");
    if (!/^\d{8}$/.test(dni) || !id) return Response.json({ error: "Datos del pedido inválidos." }, { status: 400 });
    if (!(proof instanceof File) || !proof.size) return Response.json({ error: "Selecciona la foto de tu comprobante." }, { status: 400 });
    if (!types.has(proof.type) || proof.size > 5 * 1024 * 1024) return Response.json({ error: "La foto debe ser JPG, PNG o WEBP y pesar máximo 5 MB." }, { status: 400 });

    await ensureOrdersTable();
    const sql = getDb();
    const matches = await sql`SELECT * FROM rahy_orders WHERE (id = ${id} OR legacy_id = ${id}) AND dni = ${dni} AND EXISTS (SELECT 1 FROM rahy_customers c WHERE c.id=${customerId} AND c.dni=rahy_orders.dni) AND shipping_status = 'En destino' LIMIT 1` as OrderRow[];
    const order = matches[0];
    if (!order) return Response.json({ error: "No se encontró un pedido en destino con esos datos." }, { status: 404 });

    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    uploadedKey = `saldo/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${extension}`;
    const blob = await put(uploadedKey, proof, { access: "public", addRandomSuffix: false, token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
    await sql`UPDATE rahy_orders SET balance_proof_url = ${blob.url}, balance_proof_key = ${uploadedKey}, balance_proof_type = ${proof.type}, balance_status = 'En revisión' WHERE id = ${order.id}`;
    if (order.balance_proof_key) await del(order.balance_proof_key, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch(() => undefined);
    return Response.json({ ok: true });
  } catch (cause) {
    if (uploadedKey) await del(uploadedKey, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch(() => undefined);
    console.error("Unable to upload balance proof", cause);
    return Response.json({ error: "No pudimos guardar el comprobante. Inténtalo nuevamente." }, { status: 500 });
  }
}
