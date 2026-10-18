import {NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {checkMutationRequest,readJsonBody} from '../../../lib/request-security';
import {deviceSessionFromRequest} from '../../../lib/device-sessions';
import {recordPresence} from '../../../db/presence';
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 try{
  const body=await readJsonBody(request);
  const area=['Tienda','Registro y cuenta','Pedidos','Administración'].includes(body?.area)?body.area:'Tienda';
  const cookie=(request.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('rahy_presence='))?.slice(14);
  const visitor=cookie&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cookie)?cookie:randomUUID();
  const session=await deviceSessionFromRequest(request,'staff')||await deviceSessionFromRequest(request,'customer')||await deviceSessionFromRequest(request,'admin');
  await recordPresence(visitor,session?.id||null,area);
  const response=NextResponse.json({ok:true},{headers:{'Cache-Control':'private, no-store'}});
  response.cookies.set('rahy_presence',visitor,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:86400});
  return response;
 }catch{return Response.json({error:'Presencia no disponible.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
