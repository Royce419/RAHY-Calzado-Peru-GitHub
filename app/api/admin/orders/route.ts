import {staffFromRequest} from "../../../../lib/staff-auth";
import { del, put } from "@vercel/blob";
import { findOrder, ensureCustomersTable, ensureInventoryTable, ensureOrdersTable, getDb, type OrderRow } from "../../../../db";
import { isAdminRequest } from "../../../../lib/admin-auth";
import { manualOrderCatalog } from "../../../../lib/manual-order-catalog";
import { isValidShoeSize } from "../../../../lib/shoe-size";

const PAYMENT_STATUSES = new Set(["Debe", "Pago concluido"]);
const SHIPPING_STATUSES = new Set(["Empacado", "Enviado", "En destino", "Retornado"]);
const BALANCE_STATUSES = new Set(["Pendiente", "En revisión", "Confirmado"]);

async function orderId(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim().slice(0, 80) || "";
  return id ? (await findOrder(id))?.id || id : "";
}

function formText(form: FormData, name: string, maxLength: number) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

type StockItem = { productId: number; color: string; size: number; quantity: number };
function stockItems(value: string): StockItem[] {
  try {
    const parsed = JSON.parse(value) as Array<Partial<StockItem>>;
    return Array.isArray(parsed) ? parsed.map((item)=>({productId:Number(item.productId),color:String(item.color||""),size:Number(item.size),quantity:Number(item.quantity)||1})).filter((item)=>Number.isInteger(item.productId)&&item.color&&isValidShoeSize(item.size)&&item.quantity>0) : [];
  } catch { return []; }
}
function stockTotals(items: StockItem[]) {
  const totals = new Map<string,StockItem>();
  for (const item of items) { const key=`${item.productId}|${item.color}|${item.size}`; const current=totals.get(key); totals.set(key,current?{...current,quantity:current.quantity+item.quantity}:{...item}); }
  return totals;
}

export async function POST(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  let proofKey = "";
  try {
    const form = await request.formData();
    const fullName = formText(form, "fullName", 120);
    const dni = formText(form, "dni", 8);
    const phone = formText(form, "phone", 15);
    const shalomAgency = formText(form, "shalomAgency", 160);
    const itemsJson = formText(form, "items", 20_000);
    const productId = Number(formText(form, "productId", 10));
    const colorName = formText(form, "color", 60);
    const size = Number(formText(form, "size", 2));
    const quantity = Number(formText(form, "quantity", 3) || "1");
    const paymentStatus = formText(form, "paymentStatus", 30) || "Debe";
    const shippingStatus = formText(form, "shippingStatus", 30) || "Empacado";
    const allowDuplicate = formText(form, "allowDuplicate", 5) === "yes";
    const requestKey = formText(form, "requestKey", 80);
    const staff=await staffFromRequest(request);
    const seller = staff?.name || formText(form, "seller", 120);
    const proof = form.get("yapeProof");
    let submittedItems: Array<{productId:number;color:string;size:number;quantity:number}> = [];
    try { submittedItems = itemsJson ? JSON.parse(itemsJson) : [{ productId, color:colorName, size, quantity }]; }
    catch { return Response.json({ error:"La lista de calzados no es válida." }, { status:400 }); }
    if (!Array.isArray(submittedItems) || !submittedItems.length || submittedItems.length > 30) return Response.json({ error:"Agrega entre 1 y 30 calzados diferentes." }, { status:400 });
    const items = [];
    for (const submitted of submittedItems) {
      const product = manualOrderCatalog.find((entry) => entry.id === Number(submitted.productId));
      const color = product?.colors.find((entry) => entry.name === String(submitted.color));
      const itemSize = Number(submitted.size); const itemQuantity = Number(submitted.quantity);
      if (!product || !color || !isValidShoeSize(itemSize) || !Number.isInteger(itemQuantity) || itemQuantity < 1 || itemQuantity > 100)
        return Response.json({ error:"Revisa el modelo, color, talla y cantidad de todos los calzados." }, { status:400 });
      items.push({ productId:product.id, code:product.code, model:product.model, size:itemSize, color:color.name, colorHex:color.hex, gender:product.gender, category:product.category, image:color.image||product.image, quantity:itemQuantity, price:product.price });
    }
    if (fullName.length < 3) return Response.json({ error: "Ingresa el nombre completo." }, { status: 400 });
    if (!/^\d{8}$/.test(dni)) return Response.json({ error: "El DNI debe tener 8 números." }, { status: 400 });
    if (!/^\+?\d[\d\s-]{7,14}$/.test(phone)) return Response.json({ error: "Ingresa un teléfono válido." }, { status: 400 });
    if (shalomAgency.length < 3) return Response.json({ error: "Ingresa la agencia Shalom." }, { status: 400 });
    if (!PAYMENT_STATUSES.has(paymentStatus) || !SHIPPING_STATUSES.has(shippingStatus)) return Response.json({ error: "Selecciona estados válidos." }, { status: 400 });
    if (!(proof instanceof File) || !proof.size) return Response.json({ error: "Adjunta la foto del Yape." }, { status: 400 });
    if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestKey)) return Response.json({error:"Actualiza la página e intenta registrar nuevamente."},{status:400});
    if (!["image/jpeg", "image/png", "image/webp"].includes(proof.type) || proof.size > 5 * 1024 * 1024) return Response.json({ error: "La foto debe ser JPG, PNG o WEBP y pesar hasta 5 MB." }, { status: 400 });

    await ensureOrdersTable();
    const sql = getDb();
    const previous = await sql`SELECT * FROM rahy_orders WHERE request_key=${requestKey} LIMIT 1` as OrderRow[];
    if (previous.length) return Response.json({ error:`Este formulario ya registró el pedido ${previous[0].id}.`, duplicateRequest:true }, {status:409});
    if (!allowDuplicate) {
      const duplicates = await sql`SELECT id, full_name FROM rahy_orders WHERE (dni=${dni} OR phone=${phone}) AND created_at > NOW() - INTERVAL '30 days' LIMIT 3`;
      if (duplicates.length) return Response.json({ error: `Ya existe un pedido reciente para este DNI o teléfono: ${duplicates.map((item)=>item.id).join(", ")}`, duplicate: true }, { status: 409 });
    }
    await ensureInventoryTable();
    const stockRecords: Array<{productId:number;color:string;size:number;quantity:number;tracked:boolean}> = [];
    for (const item of items) {
      const stockRows = await sql`SELECT stock FROM rahy_inventory WHERE product_id=${item.productId} AND color=${item.color} AND size=${item.size} LIMIT 1` as Array<{stock:number}>;
      if (stockRows.length && stockRows[0].stock < item.quantity) return Response.json({ error:`Solo quedan ${stockRows[0].stock} unidades de ${item.model}, color ${item.color}, talla ${item.size}.` }, { status:409 });
      stockRecords.push({productId:item.productId,color:item.color,size:item.size,quantity:item.quantity,tracked:Boolean(stockRows.length)});
    }
    const id = crypto.randomUUID();
    const orderCode = `RAHY-${id.slice(0, 8).toUpperCase()}`;
    const extension = proof.type === "image/png" ? "png" : proof.type === "image/webp" ? "webp" : "jpg";
    proofKey = `yape/${new Date().toISOString().slice(0, 10)}/${id}.${extension}`;
    const blob = await put(proofKey, proof, { access: "public", addRandomSuffix: false, token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN });
    const totalCents = Math.round(items.reduce((sum,item)=>sum+item.price*item.quantity,0) * 100);
    const balanceCents = Math.max(0, totalCents - 5000);
    const initialHistory = JSON.stringify([{ status: `Pedido registrado · ${paymentStatus} · ${shippingStatus}`, at: new Date().toISOString() }]);
    await ensureCustomersTable();
    const customers=await sql`SELECT id FROM rahy_customers WHERE dni=${dni} LIMIT 1` as Array<{id:string}>;
    const customerId=customers[0]?.id||null;
    const queries=[sql`INSERT INTO rahy_orders
      (id, full_name, dni, phone, shalom_agency, proof_url, proof_key, proof_name, proof_type, items_json, total_cents, status, shipping_status, balance_cents, status_history, request_key, customer_id, seller)
      VALUES (${orderCode}, ${fullName}, ${dni}, ${phone}, ${shalomAgency}, ${blob.url}, ${proofKey}, ${proof.name.slice(0, 180)}, ${proof.type}, ${JSON.stringify(items)}, ${totalCents}, ${paymentStatus}, ${shippingStatus}, ${balanceCents}, ${initialHistory}::jsonb, ${requestKey}, ${customerId}, ${seller})
      ON CONFLICT (request_key) WHERE request_key IS NOT NULL DO NOTHING RETURNING id`,...stockRecords.filter(stock=>stock.tracked).map(stock=>sql`UPDATE rahy_inventory SET stock=CASE WHEN stock>=${stock.quantity} THEN stock-${stock.quantity} ELSE stock/0 END,updated_at=NOW() WHERE product_id=${stock.productId} AND color=${stock.color} AND size=${stock.size} AND EXISTS (SELECT 1 FROM rahy_orders WHERE request_key=${requestKey} AND proof_key=${proofKey})`)];
    const results=await sql.transaction(queries);
    const inserted = results[0] as Array<{id:string}>;
    if (!inserted.length) { await del(proofKey,{token:process.env.BLOB_PUBLIC_READ_WRITE_TOKEN}).catch(()=>undefined); proofKey=""; return Response.json({error:"Este formulario ya fue registrado.",duplicateRequest:true},{status:409}); }
    const itemSummary = items.map((item)=>`${item.quantity}× ${item.model}`).join(", ");
    return Response.json({ order: { id: inserted[0].id, createdAt: new Date().toISOString(), fullName, dni, phone, shalomAgency, items:itemSummary, products:items, total:totalCents/100, paymentStatus, shippingStatus, balance: balanceCents / 100, pickupCode: "", balanceProofReceived: false, balanceStatus: "Pendiente", trackingNumber: "", statusHistory: [{ status: `Pedido registrado · ${paymentStatus} · ${shippingStatus}`, at: new Date().toISOString() }], adminNotes: "", seller, payments: [] } }, { status: 201 });
  } catch (cause) {
    if (proofKey) await del(proofKey, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch(() => undefined);
    console.error("Unable to create admin order", cause);
    return Response.json({ error: "No se pudo registrar el pedido." }, { status: 500 });
  }
}

async function patchOrder(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = await orderId(request);
  if (!id) return Response.json({ error: "Pedido inválido" }, { status: 400 });

  const body = await request.json().catch(() => null) as { paymentStatus?: string; shippingStatus?: string; balanceStatus?: string; balance?: number; partialPayment?: number; pickupCode?: string; trackingNumber?: string; seller?: string; edit?: { fullName?: unknown; dni?: unknown; phone?: unknown; shalomAgency?: unknown; items?: unknown; adminNotes?: unknown; seller?: unknown }; recolor?: { productId?: unknown; color?: unknown; size?: unknown; toColor?: unknown } } | null;
  await ensureOrdersTable();
  const sql = getDb();
  let rows: OrderRow[] = [];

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
    for (const submitted of body.edit.items as Array<{productId?:unknown;color?:unknown;size?:unknown;quantity?:unknown}>) {
      const product = manualOrderCatalog.find((entry) => entry.id === Number(submitted.productId));
      const color = product?.colors.find((entry) => entry.name === submitted.color);
      const size = Number(submitted.size); const quantity = Number(submitted.quantity);
      if (!product || !color || !isValidShoeSize(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100)
        return Response.json({ error: "Revisa el modelo, color, talla y cantidad de todos los calzados." }, { status: 400 });
      items.push({ productId:product.id, code:product.code, model:product.model, size, color:color.name, colorHex:color.hex, gender:product.gender, category:product.category, image:color.image||product.image, quantity, price:product.price });
    }
    const totalCents = Math.round(items.reduce((sum,item)=>sum+item.price*item.quantity,0)*100);
    const historyLabel = `Pedido editado · ${items.reduce((sum,item)=>sum+item.quantity,0)} unidades`;
    await ensureInventoryTable();
    const previousRows = await sql`SELECT items_json FROM rahy_orders WHERE id=${id} LIMIT 1` as Array<{items_json:string}>;
    if (!previousRows.length) return Response.json({ error:"Pedido no encontrado" }, { status:404 });
    const previousStock = stockTotals(stockItems(previousRows[0].items_json));
    const nextStock = stockTotals(items);
    const keys = new Set([...previousStock.keys(),...nextStock.keys()]);
    for (const key of keys) {
      const oldItem=previousStock.get(key); const newItem=nextStock.get(key); const sample=newItem||oldItem!;
      const available = await sql`SELECT stock FROM rahy_inventory WHERE product_id=${sample.productId} AND color=${sample.color} AND size=${sample.size} LIMIT 1` as Array<{stock:number}>;
      if (available.length && available[0].stock+(oldItem?.quantity||0)<(newItem?.quantity||0)) return Response.json({error:`No hay stock suficiente de ${sample.color}, talla ${sample.size}.`},{status:409});
    }
    for (const key of keys) {
      const oldItem=previousStock.get(key); const newItem=nextStock.get(key); const sample=newItem||oldItem!; const delta=(oldItem?.quantity||0)-(newItem?.quantity||0);
      if (delta) await sql`UPDATE rahy_inventory SET stock=stock+${delta},updated_at=NOW() WHERE product_id=${sample.productId} AND color=${sample.color} AND size=${sample.size}`;
    }
    rows = await sql`UPDATE rahy_orders SET full_name=${fullName}, dni=${dni}, phone=${phone}, shalom_agency=${shalomAgency}, items_json=${JSON.stringify(items)}, balance_cents=GREATEST(0,${totalCents}-(total_cents-balance_cents)), total_cents=${totalCents}, admin_notes=${adminNotes}, seller=${seller}, status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
    const order = rows[0];
    return Response.json({ order: { id: order.id, createdAt: new Date(order.created_at).toISOString(), fullName: order.full_name, dni: order.dni, phone: order.phone, shalomAgency: order.shalom_agency, items: items.map((item)=>`${item.quantity}× ${item.model}`).join(", "), products: items, total: order.total_cents / 100, paymentStatus: order.status === "Pago concluido" ? "Pago concluido" : "Debe", shippingStatus: order.shipping_status === "Retornado" ? "Retornado" : order.shipping_status === "Enviado" ? "Enviado" : order.shipping_status === "En destino" ? "En destino" : "Empacado", balance: order.balance_cents / 100, pickupCode: order.pickup_code, balanceProofReceived: Boolean(order.balance_proof_key), balanceStatus: order.balance_status === "Confirmado" ? "Confirmado" : order.balance_status === "En revisión" ? "En revisión" : "Pendiente", trackingNumber: order.tracking_number || "", statusHistory: Array.isArray(order.status_history) ? order.status_history : [], adminNotes: order.admin_notes || "", seller: order.seller || "", payments: Array.isArray(order.payments) ? order.payments : [] } });
  } else if (body?.paymentStatus && PAYMENT_STATUSES.has(body.paymentStatus)) {
    const historyLabel = `Pago: ${body.paymentStatus}`;
    try { rows = await sql`UPDATE rahy_orders SET status = ${body.paymentStatus}, status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', ${historyLabel}::text, 'at', NOW()::text)) WHERE id = ${id} RETURNING *` as OrderRow[]; }
    catch { rows = await sql`UPDATE rahy_orders SET status = ${body.paymentStatus} WHERE id = ${id} RETURNING *` as OrderRow[]; }
  } else if (body?.shippingStatus && SHIPPING_STATUSES.has(body.shippingStatus)) {
    const historyLabel = `Envío: ${body.shippingStatus}`;
    try { rows = await sql`UPDATE rahy_orders SET shipping_status = ${body.shippingStatus}, status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', ${historyLabel}::text, 'at', NOW()::text)) WHERE id = ${id} RETURNING *` as OrderRow[]; }
    catch { rows = await sql`UPDATE rahy_orders SET shipping_status = ${body.shippingStatus} WHERE id = ${id} RETURNING *` as OrderRow[]; }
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
    const historyLabel = `Pago parcial recibido: S/ ${body.partialPayment.toFixed(2)}`;
    rows = await sql`UPDATE rahy_orders SET balance_cents=GREATEST(0,balance_cents-${paymentCents}),status=CASE WHEN balance_cents-${paymentCents}<=0 THEN 'Pago concluido' ELSE 'Debe' END,balance_status='Confirmado',status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} AND balance_cents>0 RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({error:"El pedido no tiene saldo pendiente o no existe."},{status:400});
    const order=rows[0];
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
    const product = manualOrderCatalog.find((entry) => entry.id === Number(recolor.productId));
    const toColorName = typeof recolor.toColor === "string" ? recolor.toColor.trim() : "";
    const targetColor = product?.colors.find((entry) => entry.name === toColorName);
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
    await sql`UPDATE rahy_inventory SET stock=stock-${quantity},updated_at=NOW() WHERE product_id=${product.id} AND color=${fromColor} AND size=${recolorSize}`;
    await sql`UPDATE rahy_inventory SET stock=stock+${quantity},updated_at=NOW() WHERE product_id=${product.id} AND color=${targetColor.name} AND size=${recolorSize}`;
    const historyLabel = `Color de ${product.model} (${fromColor}) cambiado a ${targetColor.name}`;
    rows = await sql`UPDATE rahy_orders SET items_json=${JSON.stringify(recolorItems)}, status_history=COALESCE(status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('status',${historyLabel}::text,'at',NOW()::text)) WHERE id=${id} RETURNING *` as OrderRow[];
    if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
    const recolorOrder = rows[0];
    return Response.json({ order: { id: recolorOrder.id, createdAt: new Date(recolorOrder.created_at).toISOString(), fullName: recolorOrder.full_name, dni: recolorOrder.dni, phone: recolorOrder.phone, shalomAgency: recolorOrder.shalom_agency, items: recolorItems.map((item) => `${item.quantity}× ${item.model}`).join(", "), products: recolorItems, total: recolorOrder.total_cents / 100, paymentStatus: recolorOrder.status === "Pago concluido" ? "Pago concluido" : "Debe", shippingStatus: recolorOrder.shipping_status === "Retornado" ? "Retornado" : recolorOrder.shipping_status === "Enviado" ? "Enviado" : recolorOrder.shipping_status === "En destino" ? "En destino" : "Empacado", balance: recolorOrder.balance_cents / 100, pickupCode: recolorOrder.pickup_code, balanceProofReceived: Boolean(recolorOrder.balance_proof_key), balanceStatus: recolorOrder.balance_status === "Confirmado" ? "Confirmado" : recolorOrder.balance_status === "En revisión" ? "En revisión" : "Pendiente", trackingNumber: recolorOrder.tracking_number || "", statusHistory: Array.isArray(recolorOrder.status_history) ? recolorOrder.status_history : [], adminNotes: recolorOrder.admin_notes || "", seller: recolorOrder.seller || "", payments: Array.isArray(recolorOrder.payments) ? recolorOrder.payments : [] } });
  } else {
    return Response.json({ error: "Estado inválido" }, { status: 400 });
  }

  if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
  return Response.json({ ok: true });
}

export async function PATCH(request: Request) {
  try {
    return await patchOrder(request);
  } catch (cause) {
    console.error("Unable to update admin order", cause);
    const code = typeof cause === "object" && cause && "code" in cause ? String(cause.code) : "";
    return Response.json({ error: `No se pudo actualizar el pedido${code ? ` (código ${code})` : ""}. Inténtalo nuevamente.` }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!await isAdminRequest(request)) return Response.json({ error: "No autorizado" }, { status: 403 });
  const id = await orderId(request);
  if (!id) return Response.json({ error: "Pedido inválido" }, { status: 400 });

  await ensureOrdersTable();
  const sql = getDb();
  await ensureInventoryTable();
  const rows = await sql`DELETE FROM rahy_orders WHERE id = ${id} RETURNING proof_key, balance_proof_key, items_json` as Pick<OrderRow, "proof_key" | "balance_proof_key" | "items_json">[];
  if (!rows.length) return Response.json({ error: "Pedido no encontrado" }, { status: 404 });
  for (const item of stockTotals(stockItems(rows[0].items_json)).values())
    await sql`UPDATE rahy_inventory SET stock=stock+${item.quantity},updated_at=NOW() WHERE product_id=${item.productId} AND color=${item.color} AND size=${item.size}`;

  if (rows[0].proof_key) {
    await del(rows[0].proof_key, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch((cause) => {
      console.error("Unable to delete order proof", cause);
    });
  }
  if (rows[0].balance_proof_key) await del(rows[0].balance_proof_key, { token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN }).catch(() => undefined);
  return Response.json({ ok: true });
}
