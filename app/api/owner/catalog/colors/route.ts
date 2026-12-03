/**
 * FUNCIÓN PRINCIPAL: Agrega colores con foto a un modelo publicado desde el panel, sin cambiar los colores que ya tiene.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { put, del } from "@vercel/blob";
import { invalidatePublicCatalog } from "../../../../../lib/public-catalog-cache";
import { ensureCatalogAudit, catalogActor } from "../../../../../lib/catalog-audit";
import { checkMutationRequest, readFormBody } from "../../../../../lib/request-security";
import { catalogRequest } from "../../../../../lib/catalog-access";
import { DYNAMIC_CATALOG_START, parseNewCatalogColors, type PublishedProduct } from "../../../../../lib/dynamic-catalog";
import { validateCatalogPhoto } from "../../../../../lib/catalog-photo-server";
import { ensureCatalogTable, managedCatalog } from "../../../../../db/catalog";
import { getDb } from "../../../../../db";

export async function POST(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await catalogRequest(request)) return Response.json({error: "Acceso del propietario y encargados."}, {status: 403});
  if (Number(request.headers.get("content-length")) > 45 * 1024 * 1024) return Response.json({error: "Las fotos son demasiado grandes."}, {status: 413});
  const uploaded: string[] = [];
  let productId = 0, sent = false;
  try {
    const form = await readFormBody(request);
    productId = Number(form.get("productId"));
    if (!Number.isSafeInteger(productId) || productId < DYNAMIC_CATALOG_START) return Response.json({error: "Solo se pueden agregar colores a modelos publicados desde el panel."}, {status: 400});
    await ensureCatalogTable(); const sql = getDb();
    const [row] = await sql`SELECT colors FROM rahy_catalog_products WHERE id=${productId}`;
    if (!row) return Response.json({error: "El modelo ya no existe."}, {status: 404});
    const existing = (typeof row.colors === "string" ? JSON.parse(row.colors) : row.colors) as PublishedProduct["colors"];
    const files = form.getAll("photos");
    let colors;
    try {
      colors = parseNewCatalogColors(JSON.parse(String(form.get("data"))), files.length, existing);
      for (const file of files) {if (!(file instanceof File)) throw new Error("Adjunta fotos válidas."); await validateCatalogPhoto(file);}
    } catch (cause) {return Response.json({error: cause instanceof Error ? cause.message : "Revisa los colores."}, {status: 400});}
    if (!process.env.BLOB_PUBLIC_READ_WRITE_TOKEN) return Response.json({error: "No está disponible el almacenamiento de fotos."}, {status: 503});
    for (const file of files as File[]) {
      const blob = await put(`catalogo/colores/${productId}/${crypto.randomUUID()}.png`, file, {access: "public", addRandomSuffix: false, token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN, abortSignal: AbortSignal.timeout(25000)});
      uploaded.push(blob.url);
    }
    const added = colors.map(color => ({name: color.name, hex: color.hex, image: uploaded[color.index]}));
    await ensureCatalogAudit(); const actor = await catalogActor(request);
    sent = true;
    // Solo se guarda si nadie cambió los colores mientras se subían las fotos.
    const [, updated] = await sql.transaction([
      sql`SELECT set_config('rahy.catalog_actor',${JSON.stringify(actor)},true)`,
      sql`UPDATE rahy_catalog_products SET colors=colors || ${JSON.stringify(added)}::jsonb WHERE id=${productId} AND jsonb_array_length(colors)=${existing.length} RETURNING id`,
    ]);
    if (!updated.length) {
      await del(uploaded, {token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN}).catch(() => undefined);
      return Response.json({error: "Otra persona cambió este modelo al mismo tiempo. Actualiza la página y vuelve a intentarlo."}, {status: 409});
    }
    await invalidatePublicCatalog(request);
    return Response.json({products: await managedCatalog(true)}, {status: 201});
  } catch {
    let saved: boolean | null = false;
    if (sent && uploaded.length) {
      // Un error de red puede llegar después de guardar: solo se borran las fotos que no quedaron en el modelo.
      try { saved = JSON.stringify(await getDb()`SELECT colors FROM rahy_catalog_products WHERE id=${productId}`).includes(uploaded[0]); }
      catch { saved = null; }
    }
    if (saved === null) return Response.json({error: "No se pudo confirmar si los colores se guardaron. Actualiza la página antes de volver a intentarlo."}, {status: 503});
    if (saved) { await invalidatePublicCatalog(request).catch(() => undefined); return Response.json({products: await managedCatalog(true).catch(() => undefined), alreadySaved: true}, {status: 201}); }
    if (uploaded.length) await del(uploaded, {token: process.env.BLOB_PUBLIC_READ_WRITE_TOKEN}).catch(() => undefined);
    return Response.json({error: "No se pudieron agregar los colores. Vuelve a intentarlo."}, {status: 500});
  }
}
