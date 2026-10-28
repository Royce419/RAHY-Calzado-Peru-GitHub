import {invalidatePublicCatalog} from "../../../../../lib/public-catalog-cache";
import {ensureCatalogAudit,catalogActor} from '../../../../../lib/catalog-audit';
import {checkMutationRequest, readJsonBody} from '../../../../../lib/request-security';
import {catalogRequest} from '../../../../../lib/catalog-access';
import {parseCatalogSetting} from '../../../../../lib/catalog-management';
import {catalogSettings, ensureCatalogSettingsTable, managedCatalog} from '../../../../../db/catalog';
import {getDb} from '../../../../../db';
export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await catalogRequest(request)) return Response.json({error: 'Acceso del propietario y encargados.'}, {status: 403});
  let setting;
  try {setting = parseCatalogSetting(await readJsonBody(request));}
  catch (cause) {return Response.json({error: cause instanceof Error ? cause.message : 'Revisa los cambios.'}, {status: 400});}
  try {
    if (!(await managedCatalog(true)).some(product => product.id === setting.id)) return Response.json({error: 'El modelo ya no existe.'}, {status: 404});
    await ensureCatalogSettingsTable();
    await ensureCatalogAudit();const actor=await catalogActor(request);
    const sql = getDb();
    await sql.transaction([sql`SELECT set_config('rahy.catalog_actor',${JSON.stringify(actor)},true)`,sql`INSERT INTO rahy_catalog_settings(product_id,settings) VALUES(${setting.id},${JSON.stringify(setting)}::jsonb) ON CONFLICT(product_id) DO UPDATE SET settings=rahy_catalog_settings.settings || EXCLUDED.settings`]);
    await invalidatePublicCatalog(request);
    return Response.json({products: await managedCatalog(true), settings: await catalogSettings()});
  } catch {return Response.json({error: 'No se guardaron los cambios. Comprueba la conexión y la migración de la base de datos.'}, {status: 503});}
}
export async function GET(request: Request) {
  if (!await catalogRequest(request)) return Response.json({error: 'Acceso del propietario y encargados.'}, {status: 403});
  try {return Response.json({products: await managedCatalog(true)}, {headers: {'Cache-Control': 'no-store'}});}
  catch {return Response.json({error: 'No se pudo cargar el catálogo.'}, {status: 503});}
}
