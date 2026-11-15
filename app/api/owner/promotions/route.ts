import {invalidatePublicCatalog} from "../../../../lib/public-catalog-cache";
import {catalogRequest} from '../../../../lib/catalog-access';
import {checkMutationRequest, readJsonBody} from '../../../../lib/request-security';
import {parsePromotion} from '../../../../lib/promotions';
import {managedCatalog, ensureCatalogSettingsTable} from '../../../../db/catalog';
import {ensureCatalogAudit, catalogActor} from '../../../../lib/catalog-audit';
import {getDb} from '../../../../db';

export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await catalogRequest(request)) return Response.json({error: 'Acceso del propietario y encargados.'}, {status: 403});
  let input: Record<string, unknown>;
  try {input = await readJsonBody(request) as Record<string, unknown>;
    if (!input || !Number.isSafeInteger(input.id) || Number(input.id) <= 0 || (input.cancel !== undefined && input.cancel !== true)) throw new Error('Selecciona un calzado válido.');
  } catch (cause) {return Response.json({error: cause instanceof Error ? cause.message : 'Revisa la promoción.'}, {status: 400});}
  try {
    const product = (await managedCatalog(true)).find(product => product.id === input.id);
    if (!product) return Response.json({error: 'El modelo ya no existe.'}, {status: 404});
    if ((product.deleted || product.hidden) && !input.cancel) return Response.json({error: product.deleted ? 'Restaura el modelo antes de promocionarlo.' : 'Muestra el modelo en la tienda antes de promocionarlo.'}, {status: 400});
    let promotion;
    try {promotion = input.cancel ? null : parsePromotion(input, product);}
    catch (cause) {return Response.json({error: (cause as Error).message}, {status: 400});}
    await ensureCatalogSettingsTable(); await ensureCatalogAudit();
    const sql = getDb(), actor = await catalogActor(request);
    await sql.transaction([
      sql`SELECT set_config('rahy.catalog_actor',${JSON.stringify(actor)},true)`,
      sql`INSERT INTO rahy_catalog_settings(product_id,settings) VALUES(${product.id},${JSON.stringify({promotion})}::jsonb)
        ON CONFLICT(product_id) DO UPDATE SET settings=rahy_catalog_settings.settings || EXCLUDED.settings`,
    ]);
    await invalidatePublicCatalog(request);
    return Response.json({products: await managedCatalog(true)}, {headers: {'Cache-Control': 'private, no-store'}});
  } catch {return Response.json({error: 'No se pudo guardar la promoción. Vuelve a intentarlo.'}, {status: 503});}
}
