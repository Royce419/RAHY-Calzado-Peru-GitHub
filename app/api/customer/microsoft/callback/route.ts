import {NextResponse} from 'next/server';
import {exchangeMicrosoftCode} from '../../../../../lib/microsoft-auth';
import {matchingGoogleState} from '../../../../../lib/google-auth';
import {MICROSOFT_FLOW_COOKIE,MICROSOFT_PROFILE_COOKIE,readAccessCookie,sealAccessCookie,accessCookieOptions} from '../../../../../lib/customer-access';
import {getDb} from '../../../../../db';
import {googleCustomerSession} from '../../../../../lib/google-customer-session';
import type {AccessCustomer} from '../../../../../db/customer-access';
import {logServerError} from '../../../../../lib/security-log';
export async function GET(request:Request){
 const url=new URL(request.url);
 const fail=(reason:string)=>{const response=NextResponse.redirect(new URL('/mi-cuenta?microsoft='+reason,request.url),303);response.headers.set('Cache-Control','no-store');for(const name of [MICROSOFT_FLOW_COOKIE,MICROSOFT_PROFILE_COOKIE])response.cookies.set(name,'',{...accessCookieOptions,maxAge:0});return response;};
 const flow=readAccessCookie<{state:string;verifier:string}>(request,MICROSOFT_FLOW_COOKIE);
 if(!flow||typeof flow.state!=='string'||!matchingGoogleState(flow.state,url.searchParams.get('state')||''))return fail('expired');
 if(url.searchParams.has('error'))return fail('cancelled');
 const code=url.searchParams.get('code');if(!code||code.length>4096)return fail('failed');
 try{
  const profile=await exchangeMicrosoftCode(code,flow.verifier),sql=getDb();
  const rows=await sql`SELECT id,email,full_name,password_hash FROM rahy_customers WHERE microsoft_sub=${profile.sub} LIMIT 1`;
  if(rows[0]){const response=await googleCustomerSession(request,rows[0] as AccessCustomer);for(const name of [MICROSOFT_FLOW_COOKIE,MICROSOFT_PROFILE_COOKIE])response.cookies.set(name,'',{...accessCookieOptions,maxAge:0});return response;}
  const response=NextResponse.redirect(new URL('/mi-cuenta/acceso',request.url),303);response.headers.set('Cache-Control','no-store');
  response.cookies.set(MICROSOFT_FLOW_COOKIE,'',{...accessCookieOptions,maxAge:0});response.cookies.set(MICROSOFT_PROFILE_COOKIE,sealAccessCookie(MICROSOFT_PROFILE_COOKIE,profile),accessCookieOptions);return response;
 }catch(cause){logServerError('Microsoft sign in failed',cause);return fail('failed');}
}
