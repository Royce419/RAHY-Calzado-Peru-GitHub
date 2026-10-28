import {invalidatePublicCatalog} from "../../../../lib/public-catalog-cache";
import {ensureCatalogAudit,catalogActor} from '../../../../lib/catalog-audit';
import { checkMutationRequest, readFormBody } from "../../../../lib/request-security";
/**
 * FUNCIÓN PRINCIPAL: Publicación y administración del catálogo dinámico, con autorización del propietario o encargado y validación de fotos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { put, del } from "@vercel/blob";
import { catalogRequest } from "../../../../lib/catalog-access";
import { parseCatalogBatch } from "../../../../lib/dynamic-catalog";
import { validateCatalogPhoto } from "../../../../lib/catalog-photo-server";
import { manualOrderCatalog } from "../../../../lib/manual-order-catalog";
import { ensureCatalogTable, publishedCatalog } from "../../../../db/catalog";
import { getDb } from "../../../../db";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await catalogRequest(request)) return Response.json({error: "Acceso del propietario y encargados."}, {status: 403});
  const uploaded: string[] = [];
  let committed = false;
  let transactionStarted = false;
  let batchId = "";
  try {
    if (Number(request.headers.get("content-length")) > 85 * 1024 * 1024) return Response.json({error: "El lote de fotos es demasiado grande."}, {status: 413});
    const form = await readFormBody(request), id = String(form.get("id") || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return Response.json({error: "Actualiza el formulario."}, {status: 400});
    batchId = id;
    await ensureCatalogTable(); const sql = getDb();
    if ((await sql`SELECT id FROM rahy_catalog_batches WHERE id=${id}::uuid`).length) return Response.json({products: await publishedCatalog(), alreadySaved: true});
    const files = form.getAll("photos");
    let products;
    try {
      products = parseCatalogBatch(JSON.parse(String(form.get("data"))), files.length);
      if (products.some(product => manualOrderCatalog.some(existing => existing.gender === product.gender && existing.code.toUpperCase() === product.code.toUpperCase()))) throw new Error("Ese código ya existe para este género. Usa un código nuevo para evitar confundir los modelos.");
      for (const file of files) {if (!(file instanceof File)) throw new Error("Adjunta fotos válidas."); await validateCatalogPhoto(file);}
    } catch (cause) {return Response.json({error: cause instanceof Error ? cause.message : "Revisa los calzados."}, {status: 400});}
    if (!process.env.BLOB_PUBLIC_READ_WRITE_TOKEN) return Response.json({error: "No está disponible el almacenamiento de fotos."}, {status: 503});
    const images: string[] = [];
    for (const file of files as File[]) {
      const blob = await put(`catalogo/${id}/${crypto.randomUUID()}.png`, file, {access: "public", addRandomSuffix: false, token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN, abortSignal: AbortSignal.timeout(25000)});
      uploaded.push(blob.url); images.push(blob.url);
    }
    await ensureCatalogAudit();const actor=await catalogActor(request);
    transactionStarted = true;
    await sql.transaction([
      sql`SELECT set_config('rahy.catalog_actor',${JSON.stringify(actor)},true)`,
      sql`INSERT INTO rahy_catalog_batches(id) VALUES(${id}::uuid)`,
      ...products.map((product, index) => sql`INSERT INTO rahy_catalog_products(batch_id,position,code,model,gender,category,price_cents,original_price_cents,description,colors)
        VALUES(${id}::uuid,${index},${product.code},${product.model},${product.gender},${product.category},${Math.round(product.price * 100)},${Math.round(product.originalPrice * 100)},${product.description},${JSON.stringify(product.photos.map(photo => ({name: photo.name, hex: photo.hex, image: images[photo.index]})))}::jsonb)`)
    ]);
    committed = true;
    await invalidatePublicCatalog(request);
    return Response.json({products: await publishedCatalog()}, {status: 201});
  } catch (cause) {
    let safeToDelete = !transactionStarted;
    if (transactionStarted && !committed) {
      // A network error can arrive after COMMIT. Check the saved image URLs
      // before deleting anything so a retry cannot break published pictures.
      try {
        const sql = getDb();
        const rows = await sql`SELECT colors FROM rahy_catalog_products WHERE batch_id=${batchId}::uuid`;
        const saved = JSON.stringify(rows);
        committed = uploaded.some(url => saved.includes(url));
        safeToDelete = !committed;
        if (committed) await invalidatePublicCatalog(request);
        if (committed) return Response.json({products: await publishedCatalog(), alreadySaved: true});
      } catch { safeToDelete = false; }
    }
    if (safeToDelete && uploaded.length) await del(uploaded, {token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN}).catch(() => undefined);
    const conflict = (cause as {code?: string}).code === "23505";
    return Response.json({error: conflict ? "El código ya existe o el lote ya se publicó. Actualiza la página antes de volver a intentarlo." : "No se pudo completar la publicación. Conservamos el formulario; vuelve a intentarlo."}, {status: conflict ? 409 : 500});
  }
}
