import { del } from "@vercel/blob";
import { ensureOrdersTable, getDb, type OrderRow } from "../../../../db";
import { isAdminRequest } from "../../../../lib/admin-auth";

const PAYMENT_STATUSES = new Set(["Debe", "Pago concluido"]);
const SHIPPING_STATUSES = new Set(["Empacando", "Enviado", "En destino"]);
const BALANCE_STATUSES = new Set(["Pendiente", "En revisión", "Confirmado"]);

function orderId(request: Request) {
  return new URL(request.url).searchParams.get("id")?.trim().slice(0, 80) || "";
}

export async function PATCH(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = orderId(request);
  if (!id) return Response.json({ error: "Pedido inválido" }, { status: 400 });

  const body = await request.json().catch(() => null) as { paymentStatus?: string; shippingStatus?: string; balanceStatus?: string; balance?: number; pickupCode?: string } | null;
  await ensureOrdersTable();
  const sql = getDb();
  let rows: OrderRow[] = [];

  if (body?.paymentStatus && PAYMENT_STATUSES.has(body.paymentStatus)) {
    rows = await sql`UPDATE rahy_orders SET status = ${body.paymentStatus} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (body?.shippingStatus && SHIPPING_STATUSES.has(body.shippingStatus)) {
    rows = await sql`UPDATE rahy_orders SET shipping_status = ${body.shippingStatus} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (body?.balanceStatus && BALANCE_STATUSES.has(body.balanceStatus)) {
    rows = await sql`UPDATE rahy_orders SET balance_status = ${body.balanceStatus} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (typeof body?.balance === "number" && Number.isFinite(body.balance) && body.balance >= 0 && body.balance <= 100000) {
    const balanceCents = Math.round(body.balance * 100);
    rows = await sql`UPDATE rahy_orders SET balance_cents = ${balanceCents} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (typeof body?.pickupCode === "string") {
    const pickupCode = body.pickupCode.trim().slice(0, 80);
    rows = await sql`UPDATE rahy_orders SET pickup_code = ${pickupCode} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else {
    return Response.json({ error: "Estado inválido" }, { status: 400 });
  }

  if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = orderId(request);
  if (!id) return Response.json({ error: "Pedido inválido" }, { status: 400 });

  await ensureOrdersTable();
  const sql = getDb();
  const rows = await sql`DELETE FROM rahy_orders WHERE id = ${id} RETURNING proof_key, balance_proof_key` as Pick<OrderRow, "proof_key" | "balance_proof_key">[];
  if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });

  if (rows[0].proof_key) {
    await del(rows[0].proof_key, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch((cause) => {
      console.error("Unable to delete order proof", cause);
    });
  }
  if (rows[0].balance_proof_key) await del(rows[0].balance_proof_key, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch(() => undefined);
  return Response.json({ ok: true });
}
