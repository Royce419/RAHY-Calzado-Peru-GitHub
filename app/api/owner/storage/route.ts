import {ownerRequest} from '../../../../lib/owner-request';
import {getDb} from '../../../../db';
import {storageCapacity} from '../../../../lib/storage-capacity';
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 try{
  if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers});
  const sql=getDb();
  const [row]=await sql`SELECT pg_database_size(current_database()) AS bytes,(SELECT count(*) FROM rahy_orders) AS orders,(SELECT count(*) FROM rahy_customers) AS customers`;
  return Response.json({...storageCapacity(Number(row.bytes),process.env.DATABASE_STORAGE_QUOTA_GB),orders:Number(row.orders),customers:Number(row.customers),updatedAt:new Date().toISOString()}, {headers});
 }catch{return Response.json({error:'No se pudo consultar el almacenamiento.'},{status:503,headers});}
}
