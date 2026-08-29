import { del, put } from "@vercel/blob";
import { ensureOrdersTable, getDb } from "../../../db";
import { catalogPrice } from "../../../lib/catalog-prices";

// Keep the complete multipart request below Vercel Functions' body limit.
const MAX_PROOF_BYTES = 4 * 1024 * 1024;
const ACCEPTED_PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function field(form: FormData, name: string, maxLength: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function serverError(cause: unknown, requestId: string) {
  const message = cause instanceof Error ? cause.message : String(cause);
  if (/BLOB_READ_WRITE_TOKEN|token|unauthorized|forbidden/i.test(message)) {
    return error(`El almacenamiento de comprobantes no está configurado (código ${requestId}).`, 503);
  }
  if (/DATABASE_URL|database|connect|postgres|neon/i.test(message)) {
    return error(`La base de datos no está disponible (código ${requestId}).`, 503);
  }
  return error(`El servidor no pudo guardar el pedido (código ${requestId}).`, 500);
}

type SubmittedItem = {
  productId?: unknown; model?: unknown; size?: unknown; color?: unknown;
  colorHex?: unknown; gender?: unknown; category?: unknown; image?: unknown;
  quantity?: unknown;
};

function text(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validatedItems(value: string) {
  let submitted: unknown;
  try { submitted = JSON.parse(value); } catch { throw new Error("El pedido contiene datos inválidos."); }
  if (!Array.isArray(submitted) || submitted.length < 1 || submitted.length > 30)
    throw new Error("El pedido debe contener entre 1 y 30 productos.");
  return (submitted as SubmittedItem[]).map((item) => {
    const productId = Number(item.productId);
    const price = catalogPrice(productId);
    const quantity = Number(item.quantity);
    const size = Number(item.size);
    if (!Number.isInteger(productId) || price === undefined || price <= 0)
      throw new Error("Uno de los productos no está disponible para compra en línea.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10)
      throw new Error("La cantidad de un producto no es válida.");
    if (!Number.isInteger(size) || size < 30 || size > 50)
      throw new Error("La talla de un producto no es válida.");
    return {
      productId, model: text(item.model, 120), size, color: text(item.color, 60),
      colorHex: /^#[0-9a-f]{3,8}$/i.test(text(item.colorHex, 9)) ? text(item.colorHex, 9) : "#111111",
      gender: text(item.gender, 30), category: text(item.category, 80),
      image: text(item.image, 300), quantity, price,
    };
  });
}

export async function POST(request: Request) {
  let proofKey = "";
  const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data"))
      return error("El pedido debe enviarse como multipart/form-data.", 415);
    const form = await request.formData();
    const fullName = field(form, "fullName", 120);
    const dni = field(form, "dni", 8);
    const phone = field(form, "phone", 15);
    const shalomAgency = field(form, "shalomAgency", 160);
    const itemsJson = field(form, "items", 80_000);
    const proof = form.get("yapeProof");

    if (fullName.length < 3) return error("Ingresa el nombre completo.");
    if (!/^\d{8}$/.test(dni)) return error("El DNI debe tener 8 números.");
    if (!/^\+?\d[\d\s-]{7,14}$/.test(phone)) return error("Ingresa un teléfono válido.");
    if (shalomAgency.length < 3) return error("Ingresa la agencia Shalom.");
    if (!itemsJson) return error("El pedido no contiene productos.");
    let items;
    try { items = validatedItems(itemsJson); }
    catch (cause) { return error(cause instanceof Error ? cause.message : "El pedido es inválido."); }
    if (!(proof instanceof File) || proof.size === 0) return error("Adjunta la foto del pago por Yape.");
    if (!ACCEPTED_PROOF_TYPES.has(proof.type)) return error("La foto debe ser JPG, PNG o WEBP.");
    if (proof.size > MAX_PROOF_BYTES) return error("La foto procesada no debe superar 4 MB.", 413);

    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    const id = crypto.randomUUID();
    const orderCode = `RAHY-${id.slice(0, 8).toUpperCase()}`;
    proofKey = `yape/${new Date().toISOString().slice(0, 10)}/${id}.${extension}`;

    const blob = await put(proofKey, proof, {
      access: "private",
      addRandomSuffix: false,
      contentType: proof.type,
    });
    await ensureOrdersTable();
    const sql = getDb();
    const proofName = proof.name.slice(0, 180) || `yape-${orderCode}.${extension}`;
    const verifiedItemsJson = JSON.stringify(items);
    const totalCents = items.reduce((sum, item) => sum + item.price * item.quantity * 100, 0);
    await sql`INSERT INTO rahy_orders
      (id, full_name, dni, phone, shalom_agency, proof_url, proof_key, proof_name, proof_type, items_json, total_cents, status)
      VALUES (${orderCode}, ${fullName}, ${dni}, ${phone}, ${shalomAgency}, ${blob.url}, ${proofKey}, ${proofName}, ${proof.type}, ${verifiedItemsJson}, ${totalCents}, 'Debe')`;

    return Response.json({ orderCode }, { status: 201 });
  } catch (cause) {
    if (proofKey) await del(proofKey).catch(() => undefined);
    console.error("Unable to save order", { requestId, cause });
    return serverError(cause, requestId);
  }
}
