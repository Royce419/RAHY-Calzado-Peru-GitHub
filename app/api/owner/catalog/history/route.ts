import {getDb} from '../../../../../db';
import {ensureCatalogAudit} from '../../../../../lib/catalog-audit';
import {ownerRequest} from '../../../../../lib/owner-request';
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
 try{
  if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers});
  await ensureCatalogAudit();const sql=getDb();
  const history=await sql`SELECT id::text,product_id,at,actor,action,before_data,after_data FROM rahy_catalog_audit ORDER BY id DESC LIMIT 100`;
  return Response.json({history},{headers});
 }catch{return Response.json({error:'No se pudo consultar el historial del catálogo.'},{status:503,headers});}
}
