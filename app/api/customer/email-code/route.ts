import {randomInt} from 'node:crypto';
import {NextResponse} from 'next/server';
import {checkMutationRequest,readJsonBody} from '../../../../lib/request-security';
import {reserveLoginAttempt,clearLoginFailures} from '../../../../lib/login-rate-limit';
import {recoveryEmailConfigured,sendRecoveryEmail} from '../../../../lib/customer-email';
import {ACCESS_CHALLENGE_COOKIE,ACCESS_PROFILE_COOKIE,MICROSOFT_PROFILE_COOKIE,accessCookieOptions,sealAccessCookie,readAccessCookie,emailAccessHash} from '../../../../lib/customer-access';
import {reserveEmailCode,cancelEmailCode,consumeEmailCode,customerForVerifiedEmail} from '../../../../db/customer-access';
import {googleCustomerSession} from '../../../../lib/google-customer-session';
import {logServerError} from '../../../../lib/security-log';
const headers={'Cache-Control':'no-store'};
const error=(message:string,status=400)=>Response.json({error:message},{status,headers});
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 try{
  const body=await readJsonBody(request).catch(()=>null) as {action?:unknown;email?:unknown;code?:unknown}|null;
  if(!body||!['request','verify'].includes(String(body.action)))return error('Solicitud inválida.');
  const rate=await reserveLoginAttempt(request,'email-access-'+body.action);
  if(rate.blocked)return Response.json({error:'Demasiados intentos. Espera cinco minutos.'},{status:429,headers:{...headers,'Retry-After':String(rate.retryAfter)}});
  if(body.action==='request'){
   const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
   if(email.length>160||!/^\S+@\S+\.\S+$/.test(email))return error('Ingresa un correo válido.');
   if(!recoveryEmailConfigured())return error('El envío de códigos no está disponible por el momento.',503);
   const microsoft=readAccessCookie<{sub:string;name:string}>(request,MICROSOFT_PROFILE_COOKIE);
   const id=crypto.randomUUID(),code=String(randomInt(100000,1000000));
   if(!await reserveEmailCode(id,email,emailAccessHash(id,email,code),microsoft))return error('Espera un minuto antes de solicitar otro código.',429);
   try{await sendRecoveryEmail({to:email,subject:'Tu código para entrar a RAHY',text:`Tu código para entrar a RAHY es ${code}. Vence en 10 minutos y solo puede usarse una vez. Si no lo solicitaste, ignora este mensaje.`,html:`<div style="font-family:Arial;padding:24px"><h2>Accede a RAHY Perú</h2><p>Tu código para entrar es:</p><p style="font-size:34px;font-weight:bold;letter-spacing:8px">${code}</p><p>Vence en 10 minutos y solo puede usarse una vez. Si no lo solicitaste, ignora este mensaje.</p></div>`});}
   catch(cause){await cancelEmailCode(id);logServerError('Email access delivery failed',cause);return error('No pudimos enviar el código. Inténtalo nuevamente.',502);}
   const response=NextResponse.json({ok:true,message:'Te enviamos un código de 6 números. Revisa también spam.'},{headers});
   response.cookies.set(ACCESS_CHALLENGE_COOKIE,sealAccessCookie(ACCESS_CHALLENGE_COOKIE,{id,email}),accessCookieOptions);return response;
  }
  const challenge=readAccessCookie<{id:string;email:string}>(request,ACCESS_CHALLENGE_COOKIE);
  const code=typeof body.code==='string'?body.code.trim():'';
  if(!challenge||!/^\d{6}$/.test(code))return error('El código es incorrecto o ya venció.');
  const profile=await consumeEmailCode(challenge.id,challenge.email,emailAccessHash(challenge.id,challenge.email,code));
  if(!profile)return error('El código es incorrecto o ya venció.');
  const customer=await customerForVerifiedEmail(profile);
  await clearLoginFailures(rate.key);
  const response=customer?await googleCustomerSession(request,customer):NextResponse.json({ok:true,redirect:'/mi-cuenta/completar-acceso'},{headers});
  if(!customer)response.cookies.set(ACCESS_PROFILE_COOKIE,sealAccessCookie(ACCESS_PROFILE_COOKIE,profile),accessCookieOptions);
  for(const name of [ACCESS_CHALLENGE_COOKIE,MICROSOFT_PROFILE_COOKIE])response.cookies.set(name,'',{...accessCookieOptions,maxAge:0});
  // Fetch clients need a destination rather than following an HTML redirect.
  if(customer){const json=NextResponse.json({ok:true,redirect:'/mi-cuenta'},{headers});for(const cookie of response.cookies.getAll())json.cookies.set(cookie);return json;}
  return response;
 }catch(cause){logServerError('Email access failed',cause);return error('No se pudo completar el acceso. Inténtalo más tarde.',503);}
}
