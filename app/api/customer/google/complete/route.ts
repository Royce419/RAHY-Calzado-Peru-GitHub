import {randomBytes} from 'node:crypto';
import {NextResponse} from 'next/server';
import {checkMutationRequest,readFormBody} from '../../../../../lib/request-security';
import {readGoogleCookie,GOOGLE_PROFILE_COOKIE,type GoogleProfile} from '../../../../../lib/google-auth';
import {hashCustomerPassword} from '../../../../../lib/customer-auth';
import {createGoogleCustomer} from '../../../../../db/google-customers';
import {googleCustomerSession} from '../../../../../lib/google-customer-session';
import {logServerError} from '../../../../../lib/security-log';
import {reserveLoginAttempt} from '../../../../../lib/login-rate-limit';
export async function POST(request:Request){
 const blocked=checkMutationRequest(request);if(blocked)return blocked;
 const fail=(reason:string)=>NextResponse.redirect(new URL('/mi-cuenta/completar-google?error='+reason,request.url),303);
 const profile=readGoogleCookie<GoogleProfile>(request,GOOGLE_PROFILE_COOKIE);
 if(!profile)return NextResponse.redirect(new URL('/mi-cuenta?google=expired',request.url),303);
 const rate=await reserveLoginAttempt(request,'customer');
 if(rate.blocked)return Response.json({error:'Demasiados intentos. Espera cinco minutos.'},{status:429,headers:{'Cache-Control':'no-store','Retry-After':String(rate.retryAfter)}});
 const form=await readFormBody(request);
 const name=String(form.get('name')||'').trim().slice(0,120),dni=String(form.get('dni')||'').trim(),phone=String(form.get('phone')||'').trim();
 if(name.length<3||!/^\d{8}$/.test(dni)||!/^\+?\d[\d\s-]{7,14}$/.test(phone))return fail('fields');
 try{
  // A random, undisclosed password keeps existing session fingerprints and
  // password recovery compatible; Google never supplies a local password.
  const customer=await createGoogleCustomer(profile,name,dni,phone,hashCustomerPassword(randomBytes(48).toString('base64url')));
  return await googleCustomerSession(request,customer);
 }catch(cause){
  logServerError('Google registration failed',cause);
  return fail((cause as {code?:string}).code==='23505'?'exists':'failed');
 }
}
