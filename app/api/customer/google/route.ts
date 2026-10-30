import {NextResponse} from 'next/server';
import {googleConfig,newGoogleFlow,sealGoogleCookie,GOOGLE_FLOW_COOKIE,GOOGLE_PROFILE_COOKIE,googleCookieOptions} from '../../../../lib/google-auth';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){
 const config=googleConfig();
 if(new URL(request.url).searchParams.has('status'))return Response.json({enabled:Boolean(config)},{headers});
 if(request.headers.get('sec-fetch-site')==='cross-site')return Response.json({error:'Origen no permitido.'},{status:403,headers});
 if(!config)return NextResponse.redirect(new URL('/mi-cuenta?google=unavailable',request.url),303);
 const origin=new URL(config.redirectUri).origin;
 if(new URL(request.url).origin!==origin)return NextResponse.redirect(new URL('/api/customer/google',origin),303);
 const flow=newGoogleFlow(),url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',scope:'openid email profile',state:flow.state,code_challenge:flow.challenge,code_challenge_method:'S256',prompt:'select_account'}).toString();
 const response=NextResponse.redirect(url,303);response.headers.set('Cache-Control','no-store');
 response.cookies.set(GOOGLE_FLOW_COOKIE,sealGoogleCookie(GOOGLE_FLOW_COOKIE,{state:flow.state,verifier:flow.verifier}),googleCookieOptions);
 response.cookies.set(GOOGLE_PROFILE_COOKIE,'',{...googleCookieOptions,maxAge:0});
 return response;
}
