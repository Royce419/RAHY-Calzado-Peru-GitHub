import {checkMutationRequest, readJsonBody} from '../../../../../lib/request-security';
import {ownerRequest} from '../../../../../lib/owner-request';
import {parseCatalogSetting} from '../../../../../lib/catalog-management';
import {catalogSettings, ensureCatalogSettingsTable, managedCatalog} from '../../../../../db/catalog';
import {getDb} from '../../../../../db';
export async function PATCH(request: Request) {
  const blocked = checkMutationRequest(request); if (blocked) return blocked;
  if (!await ownerRequest(request)) return Response.json({error: 'Acceso exclusivo del propietario.'}, {status: 403});
  let setting;
  try {setting = parseCatalogSetting(await readJsonBody(request));}
  catch (cause) {return Response.json({error: cause instanceof Error ? cause.message : 'Revisa los cambios.'}, {status: 400});}
  try {
    if (!(await managedCatalog(true)).some(product => product.id === setting.id)) return Response.json({error: 'El modelo ya no existe.'}, {status: 404});
    await ensureCatalogSettingsTable();
    const sql = getDb();
    await sql`INSERT INTO rahy_catalog_settings(product_id,settings) VALUES(${setting.id},${JSON.stringify(setting)}::jsonb) ON CONFLICT(product_id) DO UPDATE SET settings=rahy_catalog_settings.settings || EXCLUDED.settings`;
    return Response.json({products: await managedCatalog(true), settings: await catalogSettings()});
  } catch {return Response.json({error: 'No se guardaron los cambios. Comprueba la conexión y la migración de la base de datos.'}, {status: 503});}
}
export async function GET(request: Request) {
  if (!await ownerRequest(request)) return Response.json({error: 'Acceso exclusivo del propietario.'}, {status: 403});
  try {return Response.json({products: await managedCatalog(true)}, {headers: {'Cache-Control': 'no-store'}});}
  catch {return Response.json({error: 'No se pudo cargar el catálogo.'}, {status: 503});}
}
