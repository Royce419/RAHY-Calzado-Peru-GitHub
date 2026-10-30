import {NextResponse} from 'next/server';
import {microsoftConfig} from '../../../../lib/microsoft-auth';
import {newGoogleFlow} from '../../../../lib/google-auth';
import {MICROSOFT_FLOW_COOKIE,MICROSOFT_PROFILE_COOKIE,accessCookieOptions,sealAccessCookie} from '../../../../lib/customer-access';
export async function GET(request:Request){
 const config=microsoftConfig(),headers={'Cache-Control':'no-store'};
 if(new URL(request.url).searchParams.has('status'))return Response.json({enabled:Boolean(config)},{headers});
 if(request.headers.get('sec-fetch-site')==='cross-site')return Response.json({error:'Origen no permitido.'},{status:403,headers});
 if(!config)return NextResponse.redirect(new URL('/mi-cuenta?microsoft=unavailable',request.url),303);
 const origin=new URL(config.redirectUri).origin;
 if(new URL(request.url).origin!==origin)return NextResponse.redirect(new URL('/api/customer/microsoft',origin),303);
 const flow=newGoogleFlow(),url=new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
 url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',response_mode:'query',scope:'openid email profile',state:flow.state,code_challenge:flow.challenge,code_challenge_method:'S256',prompt:'select_account'}).toString();
 const response=NextResponse.redirect(url,303);response.headers.set('Cache-Control','no-store');
 response.cookies.set(MICROSOFT_FLOW_COOKIE,sealAccessCookie(MICROSOFT_FLOW_COOKIE,{state:flow.state,verifier:flow.verifier}),accessCookieOptions);
 response.cookies.set(MICROSOFT_PROFILE_COOKIE,'',{...accessCookieOptions,maxAge:0});return response;
}
