import {ownerRequest} from '../../../../lib/owner-request';
import {recentPresence} from '../../../../db/presence';
export async function GET(request:Request){
 if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers:{'Cache-Control':'no-store'}});
 try{return Response.json(await recentPresence(),{headers:{'Cache-Control':'private, no-store'}});}
 catch{return Response.json({error:'No se pudo consultar los conectados.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
