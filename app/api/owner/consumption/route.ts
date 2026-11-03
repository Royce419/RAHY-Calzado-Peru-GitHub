import {ownerRequest} from '../../../../lib/owner-request';
import {readNeonConsumption} from '../../../../lib/neon-consumption';
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 try{
  if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers});
  const report=await readNeonConsumption();
  if(!report)return Response.json({configured:false},{headers});
  return Response.json({configured:true,report},{headers});
 }catch{return Response.json({error:'No se pudo consultar el consumo de Neon. Revisa el importe en Neon.'},{status:503,headers});}
}
