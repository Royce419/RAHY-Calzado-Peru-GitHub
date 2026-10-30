import {NextResponse} from 'next/server';
import {readGoogleCookie,GOOGLE_FLOW_COOKIE,GOOGLE_PROFILE_COOKIE,googleCookieOptions,matchingGoogleState,exchangeGoogleCode,sealGoogleCookie} from '../../../../../lib/google-auth';
import {findGoogleCustomer} from '../../../../../db/google-customers';
import {googleCustomerSession} from '../../../../../lib/google-customer-session';
import {isReservedOwnerEmail} from '../../../../../lib/owner-access';
import {logServerError} from '../../../../../lib/security-log';
export async function GET(request:Request){
 const url=new URL(request.url);
 const fail=(reason:string)=>{
  const response=NextResponse.redirect(new URL('/mi-cuenta?google='+reason,request.url),303);
  response.headers.set('Cache-Control','no-store');
  for(const name of [GOOGLE_FLOW_COOKIE,GOOGLE_PROFILE_COOKIE])response.cookies.set(name,'',{...googleCookieOptions,maxAge:0});
  return response;
 };
 const flow=readGoogleCookie<{state:string;verifier:string}>(request,GOOGLE_FLOW_COOKIE);
 if(!flow||typeof flow.state!=='string'||!matchingGoogleState(flow.state,url.searchParams.get('state')||''))return fail('expired');
 if(url.searchParams.has('error'))return fail('cancelled');
 const code=url.searchParams.get('code');if(!code||code.length>4096)return fail('failed');
 try{
  const profile=await exchangeGoogleCode(code,flow.verifier);
  const customer=await findGoogleCustomer(profile);
  if(customer)return await googleCustomerSession(request,customer);
  if(isReservedOwnerEmail(profile.email))return fail('password');
  const response=NextResponse.redirect(new URL('/mi-cuenta/completar-google',request.url),303);
  response.headers.set('Cache-Control','no-store');
  response.cookies.set(GOOGLE_FLOW_COOKIE,'',{...googleCookieOptions,maxAge:0});
  response.cookies.set(GOOGLE_PROFILE_COOKIE,sealGoogleCookie(GOOGLE_PROFILE_COOKIE,profile),googleCookieOptions);
  return response;
 }catch(cause){logServerError('Google sign in failed',cause);return fail('failed');}
}
