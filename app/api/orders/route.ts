import { env } from "cloudflare:workers";
import { getDb } from "../../../db";
import { orders } from "../../../db/schema";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ACCEPTED_PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function field(form: FormData, name: string, maxLength: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let proofKey = "";
  try {
    const form = await request.formData();
    const fullName = field(form, "fullName", 120);
    const dni = field(form, "dni", 8);
    const phone = field(form, "phone", 15);
    const shalomAgency = field(form, "shalomAgency", 160);
    const itemsJson = field(form, "items", 80_000);
    const total = Number(field(form, "total", 20));
    const proof = form.get("yapeProof");

    if (fullName.length < 3) return error("Ingresa el nombre completo.");
    if (!/^\d{8}$/.test(dni)) return error("El DNI debe tener 8 números.");
    if (!/^\+?\d[\d\s-]{7,14}$/.test(phone)) return error("Ingresa un teléfono válido.");
    if (shalomAgency.length < 3) return error("Ingresa la agencia Shalom.");
    if (!itemsJson) return error("El pedido no contiene productos.");
    if (!(proof instanceof File) || proof.size === 0) return error("Adjunta la foto del pago por Yape.");
    if (!ACCEPTED_PROOF_TYPES.has(proof.type)) return error("La foto debe ser JPG, PNG o WEBP.");
    if (proof.size > MAX_PROOF_BYTES) return error("La foto no debe superar 5 MB.");

    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    const id = crypto.randomUUID();
    const orderCode = `RAHY-${id.slice(0, 8).toUpperCase()}`;
    proofKey = `yape/${new Date().toISOString().slice(0, 10)}/${id}.${extension}`;

    await env.BUCKET.put(proofKey, await proof.arrayBuffer(), {
      httpMetadata: { contentType: proof.type },
      customMetadata: { orderCode, dni },
    });

    await getDb().insert(orders).values({
      id: orderCode,
      createdAt: new Date(),
      fullName,
      dni,
      phone,
      shalomAgency,
      proofKey,
      proofName: proof.name.slice(0, 180) || `yape-${orderCode}.${extension}`,
      proofType: proof.type,
      itemsJson,
      totalCents: Number.isFinite(total) ? Math.max(0, Math.round(total * 100)) : 0,
      status: "Pendiente",
    });

    return Response.json({ orderCode }, { status: 201 });
  } catch (cause) {
    if (proofKey) await env.BUCKET.delete(proofKey).catch(() => undefined);
    console.error("Unable to save order", cause);
    return error("No se pudo guardar el pedido. Inténtalo nuevamente.", 500);
  }
}
