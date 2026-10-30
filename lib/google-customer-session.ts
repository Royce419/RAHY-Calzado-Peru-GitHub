import {NextResponse} from 'next/server';
import {isOwnerCustomer} from './owner-access';
import {ADMIN_SESSION_MAX_AGE} from './admin-session';
import {CUSTOMER_COOKIE,customerCookieOptions,customerSessionValue} from './customer-auth';
import {revokeRequestSessions,SESSION_COOKIES} from './device-sessions';
import {GOOGLE_PROFILE_COOKIE,GOOGLE_FLOW_COOKIE,googleCookieOptions} from './google-auth';
import type {GoogleCustomer} from '../db/google-customers';
export async function googleCustomerSession(request:Request,customer:GoogleCustomer){
 await revokeRequestSessions(request);
 const maxAge=isOwnerCustomer(customer)?ADMIN_SESSION_MAX_AGE:customerCookieOptions.maxAge;
 const token=await customerSessionValue(customer.id,maxAge,request,customer.password_hash);
 const response=NextResponse.redirect(new URL('/mi-cuenta',request.url),303);
 response.headers.set('Cache-Control','no-store');
 for(const name of Object.values(SESSION_COOKIES))response.cookies.set(name,'',{...customerCookieOptions,maxAge:0});
 for(const name of [GOOGLE_FLOW_COOKIE,GOOGLE_PROFILE_COOKIE])response.cookies.set(name,'',{...googleCookieOptions,maxAge:0});
 response.cookies.set(CUSTOMER_COOKIE,token,{...customerCookieOptions,maxAge});
 return response;
}
