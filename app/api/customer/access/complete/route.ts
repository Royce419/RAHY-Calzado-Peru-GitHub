import {randomBytes} from 'node:crypto';
import {NextResponse} from 'next/server';
import {checkMutationRequest,readFormBody} from '../../../../../lib/request-security';
import {readAccessCookie,ACCESS_PROFILE_COOKIE,accessCookieOptions,type AccessProfile} from '../../../../../lib/customer-access';
import {hashCustomerPassword} from '../../../../../lib/customer-auth';
import {createAccessCustomer} from '../../../../../db/customer-access';
import {googleCustomerSession} from '../../../../../lib/google-customer-session';
import {reserveLoginAttempt} from '../../../../../lib/login-rate-limit';
import {logServerError} from '../../../../../lib/security-log';
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 const profile=readAccessCookie<AccessProfile>(request,ACCESS_PROFILE_COOKIE);
 if(!profile)return NextResponse.redirect(new URL('/mi-cuenta/acceso',request.url),303);
 const fail=(reason:string)=>NextResponse.redirect(new URL('/mi-cuenta/completar-acceso?error='+reason,request.url),303);
 const rate=await reserveLoginAttempt(request,'customer');
 if(rate.blocked)return Response.json({error:'Demasiados intentos. Espera cinco minutos.'},{status:429,headers:{'Cache-Control':'no-store','Retry-After':String(rate.retryAfter)}});
 const form=await readFormBody(request),name=String(form.get('name')||'').trim().slice(0,120),dni=String(form.get('dni')||'').trim(),phone=String(form.get('phone')||'').trim();
 if(name.length<3||!/^\d{8}$/.test(dni)||!/^\+?\d[\d\s-]{7,14}$/.test(phone))return fail('fields');
 try{
  const customer=await createAccessCustomer(profile,name,dni,phone,hashCustomerPassword(randomBytes(48).toString('base64url')));
  const response=await googleCustomerSession(request,customer);response.cookies.set(ACCESS_PROFILE_COOKIE,'',{...accessCookieOptions,maxAge:0});return response;
 }catch(cause){logServerError('Verified email registration failed',cause);return fail((cause as {code?:string}).code==='23505'?'exists':'failed');}
}
