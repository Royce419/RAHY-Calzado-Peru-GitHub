import {NextResponse} from 'next/server';
import {ownerRequest} from '../../../../../lib/owner-request';
import {deviceSessionFromRequest,SESSION_COOKIES,sessionCookieOptions} from '../../../../../lib/device-sessions';
import {verifySessionPassword} from '../../../../../lib/session-access';
import {checkMutationRequest,readJsonBody} from '../../../../../lib/request-security';
import {reserveLoginAttempt,clearLoginFailures} from '../../../../../lib/login-rate-limit';
import {resetAllSessions} from '../../../../../db/session-resets';
import {logServerError} from '../../../../../lib/security-log';

const headers={'Cache-Control':'private, no-store'};
export async function POST(request:Request) {
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 if(!await ownerRequest(request))return Response.json({error:'Acceso exclusivo del propietario.'},{status:403,headers});
 const session=await deviceSessionFromRequest(request,'customer');
 if(!session)return Response.json({error:'Inicia sesión nuevamente.'},{status:401,headers});
 const body=await readJsonBody(request).catch(()=>null) as {confirm?:unknown;password?:unknown}|null;
 if(body?.confirm!=='close-all-sessions'||typeof body.password!=='string'||!body.password||body.password.length>1000)
  return Response.json({error:'Confirma el cierre e ingresa tu contraseña.'},{status:400,headers});
 const rate=await reserveLoginAttempt(request,'session-management');
 if(rate.blocked)return Response.json({error:'Demasiados intentos. Espera cinco minutos.'},{status:429,headers:{...headers,'Retry-After':String(rate.retryAfter)}});
 if(!await verifySessionPassword(session,body.password))return Response.json({error:'Contraseña incorrecta.'},{status:401,headers});
 try {
  await clearLoginFailures(rate.key);
  const result=await resetAllSessions(session.subject);
  const response=NextResponse.json({ok:true,...result},{headers});
  for(const name of Object.values(SESSION_COOKIES))response.cookies.set(name,'',{...sessionCookieOptions,maxAge:0});
  return response;
 } catch(cause) {
  logServerError('Unable to reset all sessions',cause);
  return Response.json({error:'No se pudo completar el cierre total. Vuelve a intentarlo.'},{status:500,headers});
 }
}
