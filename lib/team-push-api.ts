import {getDb} from '../db';
import {checkMutationRequest,readJsonBody} from './request-security';
import {ensureOwnerPush,pushPublicKey,validPushEndpoint,validPushKeys} from './push-notifications';
import type {PushRecipient} from './push-recipient';
const headers={'Cache-Control':'private, no-store',Vary:'Cookie'};
export function pushHandlers(resolveRecipient:(request:Request)=>Promise<PushRecipient|null>){
 async function GET(request:Request){
  try{
   const actor=await resolveRecipient(request);if(!actor)return Response.json({error:'Inicia sesión con una cuenta de propietario o trabajador activo.'},{status:403,headers});
   const publicKey=pushPublicKey();if(!publicKey)return Response.json({publicKey:null,endpoints:[]},{headers});
   await ensureOwnerPush();const sql=getDb();
   const rows=await sql`SELECT endpoint FROM rahy_team_push WHERE subject_kind=${actor.kind} AND subject_id=${actor.id}::uuid AND session_id=${actor.sessionId}::uuid`;
   return Response.json({publicKey,endpoints:rows.map(row=>row.endpoint)},{headers});
  }catch{return Response.json({error:'No se pudo consultar la configuración de avisos.'},{status:503,headers});}
 }
 async function mutate(request:Request,remove=false){
  const blocked=checkMutationRequest(request);if(blocked)return blocked;
  try{
   const actor=await resolveRecipient(request);if(!actor)return Response.json({error:'Inicia sesión con una cuenta de propietario o trabajador activo.'},{status:403,headers});
   const body=await readJsonBody(request) as {endpoint?:unknown;keys?:unknown};
   if(!validPushEndpoint(body?.endpoint)||(!remove&&!validPushKeys(body?.keys)))return Response.json({error:'La suscripción del dispositivo no es válida. Activa nuevamente los avisos.'},{status:400,headers});
   if(!remove&&!pushPublicKey())return Response.json({error:'Falta configurar las claves de avisos en el servidor.'},{status:503,headers});
   await ensureOwnerPush();const sql=getDb();
   if(remove)await sql`DELETE FROM rahy_team_push WHERE endpoint=${body.endpoint} AND subject_kind=${actor.kind} AND subject_id=${actor.id}::uuid`;
   else{
    const keys=body.keys as {p256dh:string;auth:string};
    await sql.transaction([
     sql`SELECT pg_advisory_xact_lock(hashtext(${actor.kind+':'+actor.id}))`,
     sql`DELETE FROM rahy_team_push WHERE subject_kind=${actor.kind} AND subject_id=${actor.id}::uuid AND endpoint<>${body.endpoint} AND endpoint NOT IN (SELECT endpoint FROM rahy_team_push WHERE subject_kind=${actor.kind} AND subject_id=${actor.id}::uuid AND endpoint<>${body.endpoint} ORDER BY updated_at DESC LIMIT 4)`,
     sql`INSERT INTO rahy_team_push(endpoint,subject_kind,subject_id,session_id,p256dh,auth) VALUES(${body.endpoint},${actor.kind},${actor.id}::uuid,${actor.sessionId}::uuid,${keys.p256dh},${keys.auth}) ON CONFLICT(endpoint) DO UPDATE SET subject_kind=EXCLUDED.subject_kind,subject_id=EXCLUDED.subject_id,session_id=EXCLUDED.session_id,p256dh=EXCLUDED.p256dh,auth=EXCLUDED.auth,updated_at=NOW()`,
    ]);
   }
   return Response.json({ok:true},{headers});
  }catch{return Response.json({error:'No se pudo guardar la suscripción. Comprueba tu sesión y vuelve a intentar.'},{status:503,headers});}
 }
 return {GET,POST:(request:Request)=>mutate(request),DELETE:(request:Request)=>mutate(request,true)};
}
