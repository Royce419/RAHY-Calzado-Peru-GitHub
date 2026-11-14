import {scheduleOwnerPush} from '../../../../lib/schedule-owner-push';
import { logServerError } from "../../../../lib/security-log";
import { checkMutationRequest, readJsonBody, readFormBody } from "../../../../lib/request-security";
import { validReceiptImage } from "../../../../lib/receipt-validation";
/**
 * FUNCIÓN PRINCIPAL: Registra y modifica pedidos administrativos; valida importes, variantes, stock, estados y reintentos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { orderColorName, catalogInputColorName, inventoryColorKey } from "../../../../lib/catalog-color";
import { registrationItemsKey } from "../../../../lib/order-registration";
import { ownerRequest } from "../../../../lib/owner-request";
import { findQuote } from "../../../../db/quotes";
import { quoteId,quoteState,type Quote } from "../../../../lib/quotes";
import { dispatchReady } from "../../../../lib/order-operations";
import {auditedOrderDb} from "../../../../lib/order-audit";
import { adminOrderData } from "../../../../lib/admin-order-data";
import {staffFromRequest} from "../../../../lib/staff-auth";
import { deleteReceipt, putReceipt } from "../../../../lib/receipt-storage";
import { findOrder, ensureCustomersTable, ensureInventoryTable, ensureOrdersTable, type OrderRow } from "../../../../db";
import { isAdminRequest } from "../../../../lib/admin-auth";
import { fullCatalog } from "../../../../db/catalog";
import { isValidShoeSize } from "../../../../lib/shoe-size";
import {orderDestination} from "../../../../lib/order-destination";

const PAYMENT_STATUSES = new Set(["Debe", "Pago concluido"]);
const SHIPPING_STATUSES = new Set(["Empacado", "Enviado", "En destino", "Entregado", "Retornado"]);
const BALANCE_STATUSES = new Set(["Pendiente", "En revisión", "Confirmado"]);

async function orderId(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim().slice(0, 80) || "";
  return id ? (await findOrder(id))?.id || id : "";
}

function formText(form: FormData, name: string, maxLength: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

type StockItem = { image?: string; productId: number; color: string; size: number; quantity: number };
function stockItems(value: string): StockItem[] {
  try {
    const parsed = JSON.parse(value) as Array<Partial<StockItem>>;
    return Array.isArray(parsed) ? parsed.map((item)=>({productId:Number(item.productId),color:orderColorName(Number(item.productId),String(item.color||""),item.image),size:Number(item.size),quantity:Number(item.quantity)||1})).filter((item)=>Number.isInteger(item.productId)&&item.color&&isValidShoeSize(item.size)&&item.quantity>0) : [];
  } catch { return []; }
}
function stockTotals(items: StockItem[]) {
  const totals = new Map<string,StockItem>();
  for (const original of items) { const item={...original,color:inventoryColorKey(original.productId,original.color)}; const key=`${item.productId}|${item.color}|${item.size}`; const current=totals.get(key); totals.set(key,current?{...current,quantity:current.quantity+item.quantity}:{...item}); }
  return totals;
}

// ALTA DE PEDIDO: valida los datos y el comprobante; reserva stock junto con la inserción.
export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  let proofKey = "";
  const uploadedKeys:string[]=[];
  try {
    const form = await readFormBody(request);
    const catalog = await fullCatalog();
    let quote:Quote|null=null;
    const requestedQuote=formText(form,"quoteId",80);
    if(requestedQuote){
      if(!await ownerRequest(request))return Response.json({error:"Solo el propietario puede convertir cotizaciones."},{status:403});
      if(!quoteId(requestedQuote))return Response.json({error:"Cotización inválida."},{status:400});
      quote=await findQuote(requestedQuote);
      if(!quote)return Response.json({error:"Cotización no encontrada."},{status:404});
      if(quote.items.some(item=>item.kind==="custom"))return Response.json({error:"Solo las cotizaciones de calzado del catálogo se pueden convertir en pedidos."},{status:400});
      if(quote.orderId)return Response.json({error:`La cotización ya tiene el pedido ${quote.orderId}.`,orderId:quote.orderId},{status:409});
      if(quoteState(quote)!=="Aceptada"||quote.version!==Number(formText(form,"quoteVersion",12)))return Response.json({error:"La cotización debe estar aceptada, vigente y actualizada antes de convertirla."},{status:409});
    }
    const fullName = formText(form, "fullName", 120);
    const dni = formText(form, "dni", 8);
    const phone = formText(form, "phone", 15);
    const shalomAgency = formText(form, "shalomAgency", 160);
    const itemsJson = formText(form, "items", 20_000);
    const productId = Number(formText(form, "productId", 10));
    const colorName = formText(form, "color", 60);
    const size = Number(formText(form, "size", 2));
    const quantity = Number(formText(form, "quantity", 3) || "1");
    const requestedPaymentStatus = formText(form, "paymentStatus", 30) || "Debe";
    const shippingStatus = formText(form, "shippingStatus", 30) || "Empacado";
    const allowDuplicate = formText(form, "allowDuplicate", 5) === "yes";
    const requestKey = quote?.id || formText(form, "requestKey", 80);
    const staff=await staffFromRequest(request);
    const seller = staff?.name || formText(form, "seller", 120);
    const proofs = form.getAll("yapeProof");
    const proof = proofs[0];
    let submittedItems: Array<{productId:number;color:string;size:number;quantity:number;price?:unknown}> = [];
    try { submittedItems = quote ? quote.items : itemsJson ? JSON.parse(itemsJson) : [{ productId, color:colorName, size, quantity }]; }
    catch { return Response.json({ error:"La lista de calzados no es válida." }, { status:400 }); }
    if (!Array.isArray(submittedItems) || !submittedItems.length || submittedItems.length > 30) return Response.json({ error:"Agrega entre 1 y 30 calzados diferentes." }, { status:400 });
    const items = [];
    for (const [index,submitted] of submittedItems.entries()) {
      const product = catalog.find((entry) => entry.id === Number(submitted.productId));
      const color = product?.colors.find((entry) => entry.name === catalogInputColorName(Number(submitted.productId),String(submitted.color)));
      const itemSize = Number(submitted.size); const itemQuantity = Number(submitted.quantity);
      if (!product || !color || !isValidShoeSize(itemSize) || !Number.isInteger(itemQuantity) || itemQuantity < 1 || itemQuantity > 100)
        return Response.json({ error:"Revisa el modelo, color, talla y cantidad de todos los calzados." }, { status:400 });
      const rawPrice = quote ? quote.items[index].price : submitted.price === undefined ? product.price : submitted.price;
      const price = Number(rawPrice);
      if (!["number", "string"].includes(typeof rawPrice) || !Number.isFinite(price) || price <= 0 || price > 1000000 || Math.abs(price * 100 - Math.round(price * 100)) > 0.000001)
        return Response.json({error:"Ingresa un precio por par válido, mayor que cero y con hasta dos decimales."},{status:400});
      items.push({ productId:product.id, code:product.code, model:product.model, size:itemSize, color:color.name, colorHex:color.hex, gender:product.gender, category:product.category, image:color.image||product.image, quantity:itemQuantity, price:Math.round(price*100)/100 });
    }
    if (fullName.length < 3) return Response.json({ error: "Ingresa el nombre completo." }, { status: 400 });
    if (!/^\d{8}$/.test(dni)) return Response.json({ error: "El DNI debe tener 8 números." }, { status: 400 });
    if (!/^\+?\d[\d\s-]{7,14}$/.test(phone)) return Response.json({ error: "Ingresa un teléfono válido." }, { status: 400 });
    if (shalomAgency.length < 3) return Response.json({ error: "Ingresa la agencia de envío." }, { status: 400 });
    if (!PAYMENT_STATUSES.has(requestedPaymentStatus) || !SHIPPING_STATUSES.has(shippingStatus)) return Response.json({ error: "Selecciona estados válidos." }, { status: 400 });
    if (shippingStatus !== "Empacado") return Response.json({error:"Registra el pedido como Empacado y completa la revisión de calzados antes de enviarlo."},{status:400});
    if(proofs.length>10 || proofs.some(file=>!(file instanceof File)||!file.size||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)) return Response.json({error:"Adjunta entre 1 y 10 capturas JPG, PNG o WEBP de hasta 5 MB cada una."},{status:400});
    if ((await Promise.all((proofs as File[]).map(validReceiptImage))).some(valid=>!valid)) return Response.json({error:"Una captura no contiene una imagen válida. Adjunta JPG, PNG o WEBP."},{status:400});
    if (!(proof instanceof File) || !proof.size) return Response.json({ error: "Adjunta la foto del Yape." }, { status: 400 });
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestKey)) return Response.json({error:"Actualiza la página e intenta registrar nuevamente."},{status:400});
    if (!["image/jpeg", "image/png", "image/webp"].includes(proof.type) || proof.size > 5 * 1024 * 1024) return Response.json({ error: "La foto debe ser JPG, PNG o WEBP y pesar hasta 5 MB." }, { status: 400 });

    const totalCents = items.reduce((sum,item)=>sum+Math.round(item.price*100)*item.quantity,0);
    if (!Number.isSafeInteger(totalCents) || totalCents > 2147483647) return Response.json({error:"El total del pedido supera el importe permitido."},{status:400});
    if(quote&&quote.totalCents!==totalCents)return Response.json({error:"Revisa los importes de la cotización antes de convertirla."},{status:409});
    const submittedAdvance = formText(form, "initialPayment", 20);
    const advanceCents = submittedAdvance ? Math.round(Number(submittedAdvance) * 100) : requestedPaymentStatus === "Pago concluido" ? totalCents : Math.min(5000,totalCents);
    if (!Number.isFinite(advanceCents) || advanceCents <= 0 || advanceCents > totalCents)
      return Response.json({error:"El monto recibido debe ser mayor que cero y no superar el total del pedido."},{status:400});
    const balanceCents = totalCents - advanceCents;
    const paymentStatus = balanceCents === 0 ? "Pago concluido" : "Debe";
    await ensureOrdersTable();
    const sql = await auditedOrderDb(request);
    // REINTENTOS: devuelve el pedido existente si esta misma solicitud ya se guardó.
    const previous = await sql`SELECT * FROM rahy_orders WHERE request_key=${requestKey} LIMIT 1` as OrderRow[];
    if (previous.length) {
      const order = adminOrderData(previous)[0];
      return order ? Response.json({order,replayed:true}) : Response.json({error:`El pedido ${previous[0].id} ya fue registrado y anulado. Abre un registro nuevo.`,duplicateRequest:true},{status:409});
    }
    if (!allowDuplicate) {
      const recent = await sql`SELECT id, items_json FROM rahy_orders WHERE cancelled_at IS NULL AND status <> 'Anulado' AND (dni=${dni} OR regexp_replace(phone,'[^0-9]','','g')=${phone.replace(/\D/g, "")}) AND created_at > NOW() - INTERVAL '24 hours' ORDER BY created_at DESC`;
      const signature = registrationItemsKey(items);
      const duplicates = recent.filter(item=>registrationItemsKey(item.items_json)===signature);
      if (duplicates.length) return Response.json({ error: `Ya registraste estos mismos calzados, colores, tallas y cantidades para este cliente en las últimas 24 horas. Pedido: ${duplicates.map((item)=>item.id).join(", ")}`, duplicate: true }, { status: 409 });
    }
    await ensureInventoryTable();
    const stockRecords: Array<{productId:number;color:string;size:number;quantity:number;tracked:boolean}> = [];
    for (const item of stockTotals(items).values()) {
      const stockRows = await sql`SELECT stock FROM rahy_inventory WHERE product_id=${item.productId} AND color=${item.color} AND size=${item.size} LIMIT 1` as Array<{stock:number}>;
      if (stockRows.length && stockRows[0].stock < item.quantity) return Response.json({ error:`Solo quedan ${stockRows[0].stock} unidades de ${catalog.find(product=>product.id===item.productId)?.model || "este calzado"}, color ${item.color}, talla ${item.size}.` }, { status:409 });
      stockRecords.push({productId:item.productId,color:item.color,size:item.size,quantity:item.quantity,tracked:Boolean(stockRows.length)});
    }
    const id = crypto.randomUUID();
    const orderCode = `RAHY-${id.slice(0, 8).toUpperCase()}`;
    const attachments:Array<{proofKey:string;proofUrl:string;proofType:string}>=[];
    for(const [index,file] of (proofs as File[]).entries()){
      const extension=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const key=`yape/${new Date().toISOString().slice(0,10)}/${id}-${index}.${extension}`;
      uploadedKeys.push(key);
      const uploaded=await putReceipt(key, file);
      attachments.push({proofKey:key,proofUrl:uploaded.url,proofType:file.type});
    }
    proofKey=attachments[0].proofKey;
    const blob={url:attachments[0].proofUrl};
    const payments = [{id:crypto.randomUUID(),amount:advanceCents/100,at:new Date().toISOString(),kind:"Adelanto",...attachments[0],proofs:attachments}];
    const initialHistory = JSON.stringify([{ status: `Pedido registrado · ${paymentStatus} · ${shippingStatus}${quote?` · Cotización ${quote.number}`:""}`, at: new Date().toISOString() }]);
    await ensureCustomersTable();
    const customers=await sql`SELECT id FROM rahy_customers WHERE dni=${dni} LIMIT 1` as Array<{id:string}>;
    const customerId=customers[0]?.id||null;
    const destination=orderDestination(shalomAgency);
    const queries=[sql`INSERT INTO rahy_orders
      (id,full_name,dni,phone,shalom_agency,destination_country,destination_department,destination_province,destination_district,destination_agency_id,destination_latitude,destination_longitude,destination_source,proof_url,proof_key,proof_name,proof_type,items_json,total_cents,status,shipping_status,balance_cents,status_history,request_key,customer_id,seller,payments)
      VALUES (${orderCode},${fullName},${dni},${phone},${shalomAgency},${destination.country},${destination.department},${destination.province},${destination.district},${destination.agencyId},${destination.latitude},${destination.longitude},${destination.source},${blob.url},${proofKey},${proof.name.slice(0, 180)},${proof.type},${JSON.stringify(items)},${totalCents},${paymentStatus},${shippingStatus},${balanceCents},${initialHistory}::jsonb,${requestKey},${customerId},${seller},${JSON.stringify(payments)}::jsonb)
      ON CONFLICT (request_key) WHERE request_key IS NOT NULL DO NOTHING RETURNING id`,...stockRecords.filter(stock=>stock.tracked).map(stock=>sql`UPDATE rahy_inventory SET stock=CASE WHEN stock>=${stock.quantity} THEN stock-${stock.quantity} ELSE stock/0 END,updated_at=NOW() WHERE product_id=${stock.productId} AND color=${stock.color} AND size=${stock.size} AND EXISTS (SELECT 1 FROM rahy_orders WHERE request_key=${requestKey} AND proof_key=${proofKey})`)];
    // Lock the quote and link it in the same transaction as the order and stock changes.
    const results=await sql.transaction(quote ? [
      sql`SELECT CASE WHEN version=${quote.version} AND status='Aceptada' AND order_id IS NULL AND valid_until >= (NOW() AT TIME ZONE 'America/Lima')::date THEN 1 ELSE 1/(version-version) END FROM rahy_quotes WHERE id=${quote.id}::uuid FOR UPDATE`,
      ...queries,
      sql`UPDATE rahy_quotes SET order_id=(SELECT id FROM rahy_orders WHERE request_key=${requestKey} AND proof_key=${proofKey}),status='Convertida',version=version+1,updated_at=NOW() WHERE id=${quote.id}::uuid`
    ] : queries);
    const inserted = results[quote?1:0] as Array<{id:string}>;
    if (!inserted.length) {
      await Promise.all(uploadedKeys.map(key=>deleteReceipt(key).catch(()=>undefined))); uploadedKeys.length=0; proofKey="";
      const saved = await sql`SELECT * FROM rahy_orders WHERE request_key=${requestKey} LIMIT 1` as OrderRow[];
      const order = adminOrderData(saved)[0];
      return order ? Response.json({order,replayed:true}) : Response.json({error:"Este formulario ya fue registrado. Revisa el listado de pedidos.",duplicateRequest:true},{status:409});
    }
    const itemSummary = items.map((item)=>`${item.quantity}× ${item.model}`).join(", ");
    scheduleOwnerPush(inserted[0].id,'order');
    return Response.json({ order: { id: inserted[0].id, createdAt: new Date().toISOString(), fullName, dni, phone, shalomAgency, items:itemSummary, products:items, total:totalCents/100, paymentStatus, shippingStatus, balance: balanceCents / 100, pickupCode: "", balanceProofReceived: false, balanceStatus: "Pendiente", trackingNumber: "", statusHistory: [{ status: `Pedido registrado · ${paymentStatus} · ${shippingStatus}`, at: new Date().toISOString() }], adminNotes: "", seller, payments, initialProofReceived:true, preparation:{} } }, { status: 201 });
  } catch (cause) {
    await Promise.all(uploadedKeys.map(key=>deleteReceipt(key).catch(()=>undefined)));
    if((cause as {code?:string})?.code==="22012")return Response.json({error:"El stock o la cotización cambió durante el registro. Actualiza los datos y vuelve a intentarlo."},{status:409});
    logServerError("Unable to create admin order",cause);
    return Response.json({ error: "No se pudo registrar el pedido." }, { status: 500 });
  }
}

// MODIFICACIONES: valida cambios del pedido y ajusta existencias cuando cambian sus productos.
async function patchOrder(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = await orderId(request);
  if (!id) return Response.json({ error: "Pedido inválido" }, { status: 400 });

  const body = await readJsonBody(request).catch(() => null) as { amounts?: {total?:unknown;received?:unknown;balance?:unknown;expectedTotal?:unknown;expectedBalance?:unknown}; paymentStatus?: string; shippingStatus?: string; balanceStatus?: string; balance?: number; partialPayment?: number; pickupCode?: string; trackingNumber?: string; seller?: string; edit?: { fullName?: unknown; dni?: unknown; phone?: unknown; shalomAgency?: unknown; items?: unknown; adminNotes?: unknown; seller?: unknown }; recolor?: { productId?: unknown; color?: unknown; size?: unknown; toColor?: unknown } } | null;
  await ensureOrdersTable();
  const sql = await auditedOrderDb(request);
  let rows: OrderRow[] = [];

  const catalog = body?.edit || body?.recolor ? await fullCatalog() : [];
  if(body?.amounts){
    const {total,received,balance,expectedTotal,expectedBalance}=body.amounts;
    const values=[total,received,balance,expectedTotal,expectedBalance];
    if(values.some(value=>typeof value!=="number"||!Number.isFinite(value)||value<0||value>21474836.47||Math.abs(value*100-Math.round(value*100))>0.000001))return Response.json({error:"Ingresa importes válidos, sin negativos y con hasta dos decimales."},{status:400});
    const [totalCents,receivedCents,balanceCents,previousTotal,previousBalance]=values.map(value=>Math.round(Number(value)*100));
    if(totalCents!==receivedCents+balanceCents)return Response.json({error:"El total debe ser igual al monto recibido más el saldo."},{status:400});
    const label=`Importes corregidos · Total S/ ${(totalCents/100).toFixed(2)} · Recibido S/ ${(receivedCents/100).toFixed(2)} · Saldo S/ ${(balanceCents/100).toFixed(2)}`;
    rows=await sql`UPDATE rahy_orders SET total_cents=${totalCents},balance_cents=${balanceCents},status=CASE WHEN ${balanceCents}=0 THEN 'Pago concluido' ELSE 'Debe' END,status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${label}::text,'at',NOW()::text)) WHERE id=${id} AND cancelled_at IS NULL AND total_cents=${previousTotal} AND balance_cents=${previousBalance} RETURNING *` as OrderRow[];
    if(!rows.length)return Response.json({error:"El pedido cambió, fue anulado o ya no existe. Actualiza los pedidos antes de corregir los importes."},{status:409});
    scheduleOwnerPush(id);
    return Response.json({order:adminOrderData(rows)[0]});
  }
  if (body?.edit) {
    const fullName = typeof body.edit.fullName === "string" ? body.edit.fullName.trim().slice(0, 120) : "";
    const dni = typeof body.edit.dni === "string" ? body.edit.dni.trim() : "";
    const phone = typeof body.edit.phone === "string" ? body.edit.phone.trim().slice(0, 15) : "";
    const shalomAgency = typeof body.edit.shalomAgency === "string" ? body.edit.shalomAgency.trim().slice(0, 160) : "";
    const adminNotes = typeof body.edit.adminNotes === "string" ? body.edit.adminNotes.trim().slice(0, 1000) : "";
    const seller = typeof body.edit.seller === "string" ? body.edit.seller.trim().slice(0, 120) : "";
    if (fullName.length < 3 || !/^\d{8}$/.test(dni) || !/^\+?\d[\d\s-]{7,14}$/.test(phone) || shalomAgency.length < 3 || !Array.isArray(body.edit.items) || !body.edit.items.length || body.edit.items.length > 30)
      return Response.json({ error: "Revisa los datos y agrega entre 1 y 30 calzados." }, { status: 400 });
    const items = [];
    for (const submitted of body.edit.items as Array<{productId?:unknown;color?:unknown;size?:unknown;quantity?:unknown;price?:unknown}>) {
      const product = catalog.find((entry) => entry.id === Number(submitted.productId));
      const color = product?.colors.find((entry) => entry.name === catalogInputColorName(Number(submitted.productId),String(submitted.color)));
      const size = Number(submitted.size); const quantity = Number(submitted.quantity);
      if (!product || !color || !isValidShoeSize(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100)
        return Response.json({ error: "Revisa el modelo, color, talla y cantidad de todos los calzados." }, { status: 400 });
      const price = submitted.price === undefined ? product.price : Number(submitted.price);
      if ((submitted.price !== undefined && !["number", "string"].includes(typeof submitted.price)) || !Number.isFinite(price) || price <= 0 || price > 1000000 || Math.abs(price * 100 - Math.round(price * 100)) > 0.000001)
        return Response.json({ error: "Ingresa un precio por par válido, mayor que cero y con hasta dos decimales." }, { status: 400 });
      items.push({ productId:product.id, code:product.code, model:product.model, size, color:color.name, colorHex:color.hex, gender:product.gender, category:product.category, image:color.image||product.image, quantity, price:Math.round(price*100)/100 });
    }
    let totalCents = Math.round(items.reduce((sum,item)=>sum+item.price*item.quantity,0)*100);
    const historyLabel = `Pedido editado · ${items.reduce((sum,item)=>sum+item.quantity,0)} unidades`;
    await ensureInventoryTable();
    const previousRows = await sql`SELECT items_json,total_cents,balance_cents FROM rahy_orders WHERE id=${id} LIMIT 1` as Array<{items_json:string;total_cents:number;balance_cents:number}>;
    if (!previousRows.length) return Response.json({ error:"Pedido no encontrado" }, { status:404 });
    // Customer-only corrections retain the agreed prices saved on each unchanged row.
    let savedItems:Array<{image?:string;productId?:number;color?:string;size?:number;quantity?:number;price?:number}>=[];
    try{const parsed=JSON.parse(previousRows[0].items_json);if(Array.isArray(parsed))savedItems=parsed;}catch{}
    items.forEach((item,index)=>{const saved=savedItems[index];if((body.edit!.items as Array<{price?:unknown}>)[index].price===undefined&&saved&&Number(saved.productId)===item.productId&&orderColorName(item.productId,String(saved.color),saved.image)===item.color&&Number(saved.size)===item.size&&Number(saved.quantity)===item.quantity&&typeof saved.price==="number"&&Number.isFinite(saved.price)&&saved.price>0)item.price=saved.price;});
    totalCents=items.reduce((sum,item)=>sum+Math.round(item.price*100)*item.quantity,0);
    if (!Number.isSafeInteger(totalCents) || totalCents > 2147483647) return Response.json({error:"El total del pedido supera el importe permitido."},{status:400});
    if (totalCents < previousRows[0].total_cents - previousRows[0].balance_cents) return Response.json({error:"El total no puede ser menor que los pagos ya recibidos."},{status:400});
    const previousStock = stockTotals(stockItems(previousRows[0].items_json));
    const nextStock = stockTotals(items);
    // Review counts follow product rows; a reordered or regrouped list needs a new review too.
    const productsChanged = JSON.stringify(stockItems(previousRows[0].items_json)) !== JSON.stringify(items.map(({productId,color,size,quantity})=>({productId,color,size,quantity})));
    const keys = new Set([...previousStock.keys(),...nextStock.keys()]);
    for (const key of keys) {
      const oldItem=previousStock.get(key); const newItem=nextStock.get(key); const sample=newItem||oldItem!;
      const available = await sql`SELECT stock FROM rahy_inventory WHERE product_id=${sample.productId} AND color=${sample.color} AND size=${sample.size} LIMIT 1` as Array<{stock:number}>;
      if (available.length && available[0].stock+(oldItem?.quantity||0)<(newItem?.quantity||0)) return Response.json({error:`No hay stock suficiente de ${sample.color}, talla ${sample.size}.`},{status:409});
    }
    const inventoryChanges=[];
    for (const key of keys) {
      const oldItem=previousStock.get(key); const newItem=nextStock.get(key); const sample=newItem||oldItem!; const delta=(oldItem?.quantity||0)-(newItem?.quantity||0);
      if (delta) inventoryChanges.push(sql`UPDATE rahy_inventory SET stock=CASE WHEN stock+${delta}>=0 THEN stock+${delta} ELSE stock/0 END,updated_at=NOW() WHERE product_id=${sample.productId} AND color=${sample.color} AND size=${sample.size}`);
    }
    await ensureCustomersTable();
    const matchedCustomers=await sql`SELECT id FROM rahy_customers WHERE dni=${dni} LIMIT 1` as Array<{id:string}>;
    const destination=orderDestination(shalomAgency);
    const orderChange = sql`UPDATE rahy_orders SET full_name=${fullName},dni=${dni},phone=${phone},shalom_agency=${shalomAgency},destination_country=${destination.country},destination_department=${destination.department},destination_province=${destination.province},destination_district=${destination.district},destination_agency_id=${destination.agencyId},destination_latitude=${destination.latitude},destination_longitude=${destination.longitude},destination_source=${destination.source},customer_id=${matchedCustomers[0]?.id||null},preparation=CASE WHEN ${productsChanged}::boolean THEN jsonb_build_object('separated',false,'version',COALESCE((preparation->>'version')::integer,0)+1,'at',NOW(),'by','Cambio de calzados') ELSE preparation END,items_json=${JSON.stringify(items)},balance_cents=GREATEST(0,${totalCents}-(total_cents-balance_cents)),total_cents=${totalCents},admin_notes=${adminNotes},seller=${seller},status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} AND items_json=${previousRows[0].items_json} RETURNING *`;
    // Lock and verify the source before changing inventory; a stale edit rolls back.
    const changes=await sql.transaction([sql`SELECT CASE WHEN items_json=${previousRows[0].items_json} AND cancelled_at IS NULL AND total_cents-balance_cents<=${totalCents} THEN 1 ELSE 1/(length(id)-length(id)) END FROM rahy_orders WHERE id=${id} FOR UPDATE`,...inventoryChanges,orderChange]);
    rows=changes[changes.length-1] as OrderRow[];
    if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
    const order = rows[0];
    return Response.json({ order: adminOrderData([order])[0] });
  } else if (body?.paymentStatus && PAYMENT_STATUSES.has(body.paymentStatus)) {
    const historyLabel = `Pago: ${body.paymentStatus}`;
    const completed = body.paymentStatus === "Pago concluido";
    rows = await sql`UPDATE rahy_orders SET status=${body.paymentStatus},
      payments=CASE WHEN ${completed}::boolean AND balance_cents>0 THEN COALESCE(payments,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',${crypto.randomUUID()}::text,'amount',balance_cents/100.0,'kind','Abono','at',NOW(),'source','pago-concluido')) ELSE payments END,
      balance_cents=CASE WHEN ${completed}::boolean THEN 0 ELSE balance_cents END,
      status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text))
      WHERE id=${id} AND cancelled_at IS NULL AND status<>'Anulado' RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido no existe o está anulado."},{status:409});
    scheduleOwnerPush(id);
    return Response.json({ok:true,order:adminOrderData(rows)[0]});
  } else if (body?.shippingStatus && SHIPPING_STATUSES.has(body.shippingStatus)) {
    const previous = await findOrder(id);
    if (!previous) return Response.json({error:"Pedido no encontrado."},{status:404});
    if (previous.cancelled_at || previous.status === "Anulado") return Response.json({error:"El pedido está anulado."},{status:409});
    if (previous.shipping_status === body.shippingStatus) return Response.json({ok:true,order:adminOrderData([previous])[0]});
    if (body.shippingStatus === "Entregado" && previous.shipping_status !== "En destino")
      return Response.json({error:"Primero registra la llegada a destino. Marca Entregado cuando el cliente haya recibido el calzado."},{status:409});
    if (["Enviado","En destino"].includes(body.shippingStatus) && !["Enviado","En destino","Entregado"].includes(previous.shipping_status)) {
      let products = [];
      try { products = JSON.parse(previous.items_json); } catch { /* incomplete legacy order */ }
      if (!Array.isArray(products) || !dispatchReady(products,previous.preparation))
        return Response.json({error:"Marca el pedido como separado y revisa todos los pares antes de despacharlo."},{status:409});
    }
    const historyLabel = `Envío: ${body.shippingStatus}`;
    const reset = body.shippingStatus === "Retornado" || (body.shippingStatus === "Empacado" && previous.shipping_status !== "Empacado");
    rows = await sql`UPDATE rahy_orders SET shipping_status=${body.shippingStatus},
      preparation=CASE WHEN ${reset}::boolean THEN jsonb_build_object('separated',false,'version',COALESCE((preparation->>'version')::integer,0)+1,'at',NOW(),'by','Revisión por cambio de envío') ELSE preparation END,
      status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()))
      WHERE id=${id} AND shipping_status=${previous.shipping_status} AND items_json=${previous.items_json}
      AND COALESCE((preparation->>'version')::integer,0)=${previous.preparation?.version||0} AND cancelled_at IS NULL RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido cambió durante la revisión. Actualiza la lista."},{status:409});
    return Response.json({ok:true,order:adminOrderData(rows)[0]});
  } else if (body?.balanceStatus && BALANCE_STATUSES.has(body.balanceStatus)) {
    const historyLabel = `Saldo: ${body.balanceStatus}`;
    try { rows = await sql`UPDATE rahy_orders SET balance_status = ${body.balanceStatus}, status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', ${historyLabel}::text, 'at', NOW()::text)) WHERE id = ${id} RETURNING *` as OrderRow[]; }
    catch { rows = await sql`UPDATE rahy_orders SET balance_status = ${body.balanceStatus} WHERE id = ${id} RETURNING *` as OrderRow[]; }
  } else if (typeof body?.balance === "number" && Number.isFinite(body.balance) && body.balance >= 0 && body.balance <= 100000) {
    const balanceCents = Math.round(body.balance * 100);
    const historyLabel = `Saldo actualizado: S/ ${body.balance.toFixed(2)}`;
    try { rows = await sql`UPDATE rahy_orders SET balance_cents = ${balanceCents}, status = CASE WHEN ${balanceCents} <= 0 THEN 'Pago concluido' ELSE 'Debe' END, status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', ${historyLabel}::text, 'at', NOW()::text)) WHERE id = ${id} RETURNING *` as OrderRow[]; }
    catch { rows = await sql`UPDATE rahy_orders SET balance_cents = ${balanceCents}, status = CASE WHEN ${balanceCents} <= 0 THEN 'Pago concluido' ELSE 'Debe' END WHERE id = ${id} RETURNING *` as OrderRow[]; }
  } else if (typeof body?.partialPayment === "number" && Number.isFinite(body.partialPayment) && body.partialPayment > 0) {
    const paymentCents = Math.round(body.partialPayment * 100);
    if (paymentCents < 1) return Response.json({error:"El abono mínimo es S/ 0.01."},{status:400});
    const historyLabel = `Pago parcial recibido: S/ ${body.partialPayment.toFixed(2)}`;
    rows = await sql`UPDATE rahy_orders SET payments=COALESCE(payments,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('id',${crypto.randomUUID()}::text,'amount',${paymentCents/100}::numeric,'kind','Abono','at',NOW())),balance_cents=balance_cents-${paymentCents},status=CASE WHEN balance_cents-${paymentCents}<=0 THEN 'Pago concluido' ELSE 'Debe' END,balance_status='Confirmado',status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} AND balance_cents>=${paymentCents} AND cancelled_at IS NULL RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido no tiene saldo pendiente o no existe."},{status:400});
    const order=rows[0];
    scheduleOwnerPush(id);
    return Response.json({ok:true,balance:order.balance_cents/100,paymentStatus:order.status,statusHistory:Array.isArray(order.status_history)?order.status_history:[]});
  } else if (typeof body?.pickupCode === "string") {
    const pickupCode = body.pickupCode.trim().slice(0, 80);
    rows = await sql`UPDATE rahy_orders SET pickup_code = ${pickupCode} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (typeof body?.trackingNumber === "string") {
    const trackingNumber = body.trackingNumber.trim().slice(0, 100);
    rows = await sql`UPDATE rahy_orders SET tracking_number = ${trackingNumber} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (typeof body?.seller === "string") {
    const seller = body.seller.trim().slice(0, 120);
    rows = await sql`UPDATE rahy_orders SET seller = ${seller} WHERE id = ${id} RETURNING *` as OrderRow[];
  } else if (body?.recolor && typeof body.recolor === "object" && !Array.isArray(body.recolor)) {
    const recolor = body.recolor as { productId?: unknown; color?: unknown; size?: unknown; toColor?: unknown };
    const product = catalog.find((entry) => entry.id === Number(recolor.productId));
    const toColorName = typeof recolor.toColor === "string" ? recolor.toColor.trim() : "";
    const targetColor = product?.colors.find((entry) => entry.name === catalogInputColorName(Number(recolor.productId),toColorName));
    const fromColor = typeof recolor.color === "string" ? recolor.color : "";
    const recolorSize = Number(recolor.size);
    if (!product || !targetColor || !fromColor || !Number.isFinite(recolorSize) || recolorSize < 30 || recolorSize > 50)
      return Response.json({ error: "Selecciona un modelo y un color válidos." }, { status: 400 });
    const existingRows = await sql`SELECT items_json FROM rahy_orders WHERE id=${id} LIMIT 1` as Array<{ items_json: string }>;
    if (!existingRows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
    let recolorItems: Array<Record<string, unknown>> = [];
    try { recolorItems = JSON.parse(existingRows[0].items_json) as Array<Record<string, unknown>>; } catch { return Response.json({ error: "Pedido inválido" }, { status: 400 }); }
    const targetIndex = recolorItems.findIndex((item) => Number(item.productId) === product.id && String(item.color) === fromColor && Number(item.size) === recolorSize && Number(item.quantity) > 0);
    if (targetIndex === -1) return Response.json({ error: "No se encontró el calzado indicado." }, { status: 404 });
    const quantity = Number(recolorItems[targetIndex].quantity) || 1;
    recolorItems[targetIndex] = { productId: product.id, code: product.code, model: product.model, size: recolorSize, color: targetColor.name, colorHex: targetColor.hex, gender: product.gender, category: product.category, image: targetColor.image || product.image, quantity, price: product.price };
    await ensureInventoryTable();
    const restoreColor=sql`UPDATE rahy_inventory SET stock=stock+${quantity},updated_at=NOW() WHERE product_id=${product.id} AND color=${inventoryColorKey(product.id,fromColor)} AND size=${recolorSize}`;
    const reserveColor=sql`UPDATE rahy_inventory SET stock=CASE WHEN stock>=${quantity} THEN stock-${quantity} ELSE stock/0 END,updated_at=NOW() WHERE product_id=${product.id} AND color=${inventoryColorKey(product.id,targetColor.name)} AND size=${recolorSize}`;
    const historyLabel = `Color de ${product.model} (${fromColor}) cambiado a ${targetColor.name}`;
    const colorChange=sql`UPDATE rahy_orders SET preparation=jsonb_build_object('separated',false,'version',COALESCE((preparation->>'version')::integer,0)+1,'at',NOW(),'by','Cambio de color'), items_json=${JSON.stringify(recolorItems)}, status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} RETURNING *`;
    const colorChanges=await sql.transaction([sql`SELECT CASE WHEN items_json=${existingRows[0].items_json} AND cancelled_at IS NULL THEN 1 ELSE 1/(length(id)-length(id)) END FROM rahy_orders WHERE id=${id} FOR UPDATE`,restoreColor,reserveColor,colorChange]);
    rows=colorChanges[colorChanges.length-1] as OrderRow[];
    if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
    const recolorOrder = rows[0];
    return Response.json({ order: adminOrderData([recolorOrder])[0] });
  } else {
    return Response.json({ error: "Estado inválido" }, { status: 400 });
  }

  if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
  if(body?.balanceStatus||typeof body?.balance==='number')scheduleOwnerPush(id);
  return Response.json({ ok: true });
}

export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  try {
    return await patchOrder(request);
  } catch (cause) {
    if ((cause as {constraint?:string})?.constraint === "rahy_post_sale_order_lock") return Response.json({error:"El pedido tiene una postventa resuelta. Conserva la venta original y utiliza Cambios y devoluciones."},{status:409});
    logServerError("Unable to update admin order",cause);
    const code = typeof cause === "object" && cause && "code" in cause ? String(cause.code) : "";
    return Response.json({ error: `No se pudo actualizar el pedido${code ? ` (código ${code})` : ""}. Inténtalo nuevamente.` }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
 if(!await isAdminRequest(request))return Response.json({error:"No autorizado"},{status:403});
 return Response.json({error:"La eliminación permanente está deshabilitada. Usa Anular pedido."},{status:409});
}
