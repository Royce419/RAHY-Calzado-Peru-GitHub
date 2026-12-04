import { guestOrderAccessCode } from "../../../lib/guest-order-access";
import { createHash } from "node:crypto";
import { reserveLoginAttempt } from "../../../lib/login-rate-limit";
import { quickOrderItems } from "../../../lib/quick-purchase";
import {scheduleOwnerPush} from '../../../lib/schedule-owner-push';
import { checkMutationRequest, readFormBody } from "../../../lib/request-security";
import { validReceiptImage } from "../../../lib/receipt-validation";
/**
 * FUNCIÓN PRINCIPAL: Registra compras desde la tienda: valida cliente, productos, comprobante, importe y existencias.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { publishedCatalog, catalogSettings } from "../../../db/catalog";
import type { CatalogSetting } from "../../../lib/catalog-management";
import type { PublishedProduct } from "../../../lib/dynamic-catalog";
import { uploadErrorCode } from "../../../lib/upload-error";
import { reportServerError } from "../../../lib/security-log";
import { deleteReceipt, putReceipt } from "../../../lib/receipt-storage";
import { ensureCustomersTable, ensureInventoryTable, ensureOrdersTable, getDb } from "../../../db";
import { baseProductId, catalogPrice } from "../../../lib/catalog-prices";
import { customerIdFromRequest } from "../../../lib/customer-auth";
import { isValidShoeSize } from "../../../lib/shoe-size";
import { catalogInputColorName, inventoryColorKey } from "../../../lib/catalog-color";
import {promotionPrice} from '../../../lib/promotions';
import {orderDestination} from '../../../lib/order-destination';

const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ACCEPTED_PROOF_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function field(form: FormData, name: string, maxLength: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function error(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

type SubmittedItem = {
  productId?: unknown; model?: unknown; size?: unknown; color?: unknown;
  colorHex?: unknown; gender?: unknown; category?: unknown; image?: unknown;
  quantity?: unknown; price?: unknown;
};

function text(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validatedItems(value: string, published: PublishedProduct[], settings: CatalogSetting[] = []) {
  let submitted: unknown;
  try { submitted = JSON.parse(value); } catch { throw new Error("El pedido contiene datos inválidos."); }
  if (!Array.isArray(submitted) || submitted.length < 1 || submitted.length > 30)
    throw new Error("El pedido debe contener entre 1 y 30 productos.");
  return (submitted as SubmittedItem[]).map((item) => {
    const productId = Number(item.productId);
    if (productId === 30 || (baseProductId(productId) === 30 && text(item.color, 60).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === "marron y azul marino"))
      throw new Error("El color Marrón y azul marino del modelo 083 ya no está disponible. Elige otro color.");
    const dynamic = productId >= 1_000_000 ? published.find(product => product.id === baseProductId(productId)) : undefined;
    const variant = dynamic?.colors[productId - dynamic.id];
    const setting = settings.find(setting => setting.id === baseProductId(productId));
    if (setting?.deleted) throw new Error("Este modelo fue retirado de la tienda. Quítalo del carrito.");
    const regularPrice = setting?.price ?? (dynamic ? dynamic.price : catalogPrice(productId));
    const colorName = variant?.name ?? catalogInputColorName(productId,text(item.color, 60));
    const price = regularPrice === undefined ? undefined : promotionPrice(regularPrice, setting?.promotion, Date.now(), {color: colorName, size: Number(item.size)});
    if (productId >= 1_000_000 && (!dynamic || !variant || variant.name !== item.color)) throw new Error("El modelo o color cambió. Quita el producto y vuelve a seleccionarlo en la tienda.");
    const quantity = Number(item.quantity);
    const size = Number(item.size);
    if (!Number.isInteger(productId) || price === undefined || price <= 0)
      throw new Error("Uno de los productos no está disponible para compra en línea.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10)
      throw new Error("La cantidad de un producto no es válida.");
    if (!isValidShoeSize(size))
      throw new Error("La talla de un producto no es válida.");
    if (item.price !== undefined && (!Number.isFinite(Number(item.price)) || Math.round(Number(item.price) * 100) !== Math.round(price * 100)))
      throw new Error('El precio de un producto cambió o su promoción terminó. Actualiza la tienda y revisa tu bolsa antes de confirmar.');
    return {
      productId: dynamic?.id ?? productId, code: dynamic?.code, model: dynamic?.model ?? text(item.model, 120), size, color: variant?.name ?? catalogInputColorName(productId,text(item.color, 60)),
      colorHex: variant?.hex ?? (/^#[0-9a-f]{3,8}$/i.test(text(item.colorHex, 9)) ? text(item.colorHex, 9) : "#111111"),
      gender: dynamic?.gender ?? text(item.gender, 30), category: dynamic?.category ?? text(item.category, 80),
      image: variant?.image ?? text(item.image, 300), quantity, price,
    };
  });
}

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  let proofKey = "";
  let stage = "form";
  const reference = crypto.randomUUID().slice(0, 8);
  try {
    const quick = new URL(request.url).pathname === "/api/orders/quick";
    const customerId = quick ? null : await customerIdFromRequest(request);
    if (!quick && !customerId) return error("Tu sesión venció. Inicia sesión nuevamente antes de guardar el pedido.", 401);
    if (quick) {
      const rate = await reserveLoginAttempt(request, "quick-order");
      if (rate.blocked) return Response.json({error:"Has realizado varios intentos. Espera cinco minutos antes de volver a intentar."}, {status:429,headers:{"Retry-After":String(rate.retryAfter),"Cache-Control":"no-store"}});
    }
    const form = await readFormBody(request);
    if (quick && field(form,"website",200)) return error("No se pudo registrar la solicitud.");
    let fullName = field(form, "fullName", 120);
    let dni = field(form, "dni", 8);
    let phone = field(form, "phone", 15);
    const shalomAgency = field(form, "shalomAgency", 160);
    const itemsJson = field(form, "items", 80_000);
    let requestKey = field(form, "requestKey", 80);
    const proof = form.get("yapeProof");

    stage = "database";
    if (!process.env.BLOB_PRIVATE_READ_WRITE_TOKEN?.trim()) return error("No está disponible la subida del comprobante. Comunícate con la tienda.", 503);
    await Promise.all([ensureCustomersTable(), ensureOrdersTable(), ensureInventoryTable()]);
    const customerRows = quick ? [] : await getDb()`SELECT full_name,dni,phone FROM rahy_customers WHERE id=${customerId} LIMIT 1` as Array<{full_name:string;dni:string;phone:string}>;
    if (!quick && !customerRows[0]) return error("No encontramos tu cuenta. Inicia sesión nuevamente.", 401);
    if (customerRows[0]) ({ full_name:fullName, dni, phone } = customerRows[0]);
    if (fullName.length < 3) return error("Ingresa el nombre completo.");
    if (!/^\d{8}$/.test(dni)) return error("El DNI debe tener 8 números.");
    if (!/^\+?\d[\d\s-]{7,14}$/.test(phone)) return error("Ingresa un teléfono válido.");
    if (shalomAgency.length < 3) return error("Ingresa la agencia de envío.");
    const destination=orderDestination(shalomAgency);
    if(destination.source==="generic") return error("Selecciona una agencia específica e indica su ciudad o distrito.");
    if (!itemsJson) return error("El pedido no contiene productos.");
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestKey)) return error("Actualiza la página e intenta registrar nuevamente.");
    if (quick) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) return error("Actualiza la página e intenta nuevamente.");
      requestKey = "q-" + createHash("sha256").update(`${requestKey}|${dni}|${phone}`).digest("hex");
    }
    let items;
    try {
      const published = await publishedCatalog(), settings = await catalogSettings();
      const canonical = quick ? quickOrderItems(itemsJson, published, settings) : null;
      const submitted = canonical ? JSON.stringify(canonical) : itemsJson;
      items = validatedItems(submitted, published, settings).map((item,index)=>canonical ? {...item,code:canonical[index].code} : item);
    }
    catch (cause) { return error(cause instanceof Error ? cause.message : "El pedido es inválido."); }
    if (!(proof instanceof File) || proof.size === 0) return error("Adjunta la foto del pago por Yape.");
    if (!ACCEPTED_PROOF_TYPES.has(proof.type)) return error("La foto debe ser JPG, PNG o WEBP.");
    if (proof.size > MAX_PROOF_BYTES) return error("La foto no debe superar 5 MB.");
    if (!await validReceiptImage(proof)) return error("El comprobante no contiene una imagen válida. Adjunta JPG, PNG o WEBP.");

    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    const id = crypto.randomUUID();
    const orderCode = `RAHY-${id.slice(0, 8).toUpperCase()}`;
    proofKey = `yape/${new Date().toISOString().slice(0, 10)}/${id}.${extension}`;

    const sql = getDb();
    const previous = quick ? await sql`SELECT id FROM rahy_orders WHERE request_key=${requestKey} AND customer_id IS NULL LIMIT 1` : await sql`SELECT id FROM rahy_orders WHERE request_key=${requestKey} AND customer_id=${customerId} LIMIT 1` as Array<{id:string}>;
    if (previous.length) return Response.json({ orderCode:previous[0].id, ...(quick ? {accessCode:guestOrderAccessCode(previous[0].id,requestKey)} : {}), duplicate:true }, { status:200,headers:{"Cache-Control":"private, no-store"} });

    stage = "receipt";
   const blob = await putReceipt(proofKey, proof);
    stage = "database";
    const proofName = proof.name.slice(0, 180) || `yape-${orderCode}.${extension}`;
    const verifiedItemsJson = JSON.stringify(items);
    const totalCents = items.reduce((sum, item) => sum + item.price * item.quantity * 100, 0);
    const balanceCents = Math.max(0, totalCents - 5000);
    const stockMap = new Map<string,{ productId: number; color: string; size: number; quantity: number; model:string }>();
    for (const item of items) {
      const productId = baseProductId(item.productId);
      const color=inventoryColorKey(productId,item.color);
      const key=`${productId}|${color}|${item.size}`, existing=stockMap.get(key);
      stockMap.set(key,existing?{...existing,quantity:existing.quantity+item.quantity}:{productId,color,size:item.size,quantity:item.quantity,model:item.model});
    }
    const stockRecords: Array<{ productId: number; color: string; size: number; quantity: number; tracked: boolean }> = [];
    for (const item of stockMap.values()) { const stockRows=await sql`SELECT stock FROM rahy_inventory WHERE product_id=${item.productId} AND color=${item.color} AND size=${item.size} LIMIT 1` as Array<{stock:number}>; if(stockRows.length&&stockRows[0].stock<item.quantity){await deleteReceipt(proofKey).catch(()=>undefined);proofKey="";return error(`No hay stock suficiente de ${item.model}, ${item.color}, talla ${item.size}.`);} stockRecords.push({...item,tracked:Boolean(stockRows.length)}); }
    const initialPayments = JSON.stringify([{id:crypto.randomUUID(),kind:"Adelanto",amount:(totalCents-balanceCents)/100,at:new Date().toISOString(),proofKey,proofUrl:blob.url,proofType:proof.type}]);
    const initialHistory = JSON.stringify([{ status: quick ? "Pedido registrado · Compra rápida · Debe · Empacado" : "Pedido registrado · Debe · Empacado", at: new Date().toISOString() }]);
    const queries=[sql`INSERT INTO rahy_orders
      (id,full_name,dni,phone,shalom_agency,destination_country,destination_department,destination_province,destination_district,destination_agency_id,destination_latitude,destination_longitude,destination_source,proof_url,proof_key,proof_name,proof_type,items_json,total_cents,status,shipping_status,balance_cents,status_history,request_key,customer_id,payments)
      VALUES (${orderCode},${fullName},${dni},${phone},${shalomAgency},${destination.country},${destination.department},${destination.province},${destination.district},${destination.agencyId},${destination.latitude},${destination.longitude},${destination.source},${blob.url},${proofKey},${proofName},${proof.type},${verifiedItemsJson},${totalCents},'Debe','Empacado',${balanceCents},${initialHistory}::jsonb,${requestKey},${customerId},${initialPayments}::jsonb)
      ON CONFLICT (request_key) WHERE request_key IS NOT NULL DO NOTHING RETURNING id`,...stockRecords.filter(item=>item.tracked).map(item=>sql`UPDATE rahy_inventory SET stock=CASE WHEN stock>=${item.quantity} THEN stock-${item.quantity} ELSE stock/0 END,updated_at=NOW() WHERE product_id=${item.productId} AND color=${item.color} AND size=${item.size} AND EXISTS (SELECT 1 FROM rahy_orders WHERE request_key=${requestKey} AND proof_key=${proofKey})`)];
    const results=await sql.transaction(queries);
    const inserted = results[0] as Array<{id:string}>;
    if (!inserted.length) { await deleteReceipt(proofKey).catch(()=>undefined); proofKey=""; const existing=quick ? await sql`SELECT id FROM rahy_orders WHERE request_key=${requestKey} AND customer_id IS NULL LIMIT 1` : await sql`SELECT id FROM rahy_orders WHERE request_key=${requestKey} AND customer_id=${customerId} LIMIT 1` as Array<{id:string}>; if (!existing.length) return error("No se pudo confirmar este intento. Actualiza la página y vuelve a registrar el pedido.", 409); return Response.json({orderCode:existing[0].id,...(quick ? {accessCode:guestOrderAccessCode(existing[0].id,requestKey)} : {}),duplicate:true},{headers:{"Cache-Control":"private, no-store"}}); }
    scheduleOwnerPush(inserted[0].id,'order');
    return Response.json({ orderCode: inserted[0].id, ...(quick ? {accessCode:guestOrderAccessCode(inserted[0].id,requestKey)} : {}) }, { status: 201, headers:{"Cache-Control":"private, no-store"} });
  } catch (cause) {
    const rawCode = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
    const code = stage === "receipt" ? uploadErrorCode(cause) : /^[A-Z0-9_]{2,40}$/.test(rawCode) ? rawCode : "UNKNOWN";
    console.error("order_save_failed", { reference, stage, code });
    // Un formulario ilegible suele venir de bots; los fallos al guardar sí se avisan al propietario.
    if (stage !== "form") reportServerError({ event: `order_save_failed:${stage}`, code, route: "/api/orders" });
    if (proofKey) await deleteReceipt(proofKey).catch(() => undefined);
    const message = stage === "receipt"
      ? "No se pudo subir el comprobante."
      : stage === "database" ? "No se pudo confirmar el pedido en la base de datos. Revisa Mis pedidos antes de reintentar."
      : "No se pudo leer el formulario del pedido.";
    return error(`${message} Referencia: ${stage}-${reference} (${code}).`, 500);
  }
}
