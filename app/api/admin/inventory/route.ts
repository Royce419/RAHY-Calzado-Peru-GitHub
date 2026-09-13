/**
 * FUNCIÓN PRINCIPAL: Consulta, registra, modifica o elimina existencias por producto, color y talla.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { ensureInventoryTable, getDb } from "../../../../db";
import { isAdminRequest } from "../../../../lib/admin-auth";
import { fullCatalog } from "../../../../db/catalog";
import { isValidShoeSize } from "../../../../lib/shoe-size";

export async function GET(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const rawId = new URL(request.url).searchParams.get("productId");
  const productId = rawId === null ? null : Number(rawId);
  if (productId !== null && (!Number.isInteger(productId) || productId <= 0)) return Response.json({error:"Modelo inválido."},{status:400});
  try {
    await ensureInventoryTable(); const sql = getDb();
    const rows = productId === null
      ? await sql`SELECT product_id, color, size::float8 AS size, stock, updated_at FROM rahy_inventory ORDER BY updated_at DESC LIMIT 500`
      : await sql`SELECT product_id, color, size::float8 AS size, stock, updated_at FROM rahy_inventory WHERE product_id=${productId} ORDER BY color,size`;
    return Response.json({ inventory: rows },{headers:{"Cache-Control":"private, no-store"}});
  }
  catch (cause) { console.error("Unable to load inventory", cause); return Response.json({ error: "No se pudo conectar con el inventario." }, { status: 500 }); }
}

export async function PUT(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const body = await request.json().catch(() => null) as { productId?: unknown; color?: unknown; size?: unknown; stock?: unknown } | null;
  const product = (await fullCatalog()).find((item) => item.id === Number(body?.productId));
  const color = typeof body?.color === "string" && product?.colors.some((item) => item.name === body.color) ? body.color : "";
  const size = Number(body?.size), stock = Number(body?.stock);
  if (!product || !color || !isValidShoeSize(size) || !Number.isInteger(stock) || stock < 0 || stock > 10000)
    return Response.json({ error: "Datos de inventario inválidos." }, { status: 400 });
  try { await ensureInventoryTable(); const sql = getDb(); const rows = await sql`INSERT INTO rahy_inventory (product_id,color,size,stock) VALUES (${product.id},${color},${size},${stock})
    ON CONFLICT (product_id,color,size) DO UPDATE SET stock=${stock},updated_at=NOW() RETURNING product_id,color,size::float8 AS size,stock,updated_at`; return Response.json({ item: rows[0] }); }
  catch (cause) { console.error("Unable to save inventory", cause); return Response.json({ error: "No se pudo guardar el inventario." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const url = new URL(request.url);
  const productId = Number(url.searchParams.get("productId"));
  const color = url.searchParams.get("color") || "";
  const size = Number(url.searchParams.get("size"));
  if (!Number.isInteger(productId) || !color || !isValidShoeSize(size)) return Response.json({ error: "Registro inválido." }, { status: 400 });
  try {
    await ensureInventoryTable(); const sql = getDb();
    await sql`DELETE FROM rahy_inventory WHERE product_id=${productId} AND color=${color} AND size=${size}`;
    return Response.json({ ok: true });
  } catch (cause) {
    console.error("Unable to delete inventory", cause);
    return Response.json({ error: "No se pudo eliminar el registro." }, { status: 500 });
  }
}
