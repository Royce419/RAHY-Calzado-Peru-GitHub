import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
export const GOOGLE_FLOW_COOKIE='rahy_google_flow';
export const GOOGLE_PROFILE_COOKIE='rahy_google_profile';
export const googleCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:600};
export type GoogleProfile={sub:string;email:string;name:string;authoritative:boolean};
export function googleConfig(){
 const clientId=process.env.GOOGLE_CLIENT_ID?.trim(),clientSecret=process.env.GOOGLE_CLIENT_SECRET?.trim();
 if(!clientId||!clientSecret)return null;
 return {clientId,clientSecret,redirectUri:process.env.GOOGLE_REDIRECT_URI?.trim()||'https://rahy-peru.com/api/customer/google/callback'};
}
function key(){
 const secret=process.env.GOOGLE_CLIENT_SECRET;
 if(!secret)throw new Error('Google unavailable');
 return createHash('sha256').update('rahy-google-cookie-v1:'+secret).digest();
}
export function sealGoogleCookie(purpose:string,data:unknown){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
 cipher.setAAD(Buffer.from(purpose));
 const encrypted=Buffer.concat([cipher.update(JSON.stringify({data,expires:Date.now()+600000}),'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url');
}
export function readGoogleCookie<T>(request:Request,name:string):T|null{
 try{
  const value=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
  if(!value||value.length>4096)return null;
  const bytes=Buffer.from(value,'base64url'),decipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12),{authTagLength:16});
  decipher.setAAD(Buffer.from(name));decipher.setAuthTag(bytes.subarray(12,28));
  const payload=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString());
  return Number.isFinite(payload.expires)&&payload.expires>Date.now()?payload.data as T:null;
 }catch{return null;}
}
export function newGoogleFlow(){const verifier=randomBytes(32).toString('base64url');return {state:randomBytes(32).toString('hex'),verifier,challenge:createHash('sha256').update(verifier).digest('base64url')};}
export function matchingGoogleState(expected:string,actual:string){return /^[a-f0-9]{64}$/.test(actual)&&expected.length===actual.length&&timingSafeEqual(Buffer.from(expected),Buffer.from(actual));}
export async function exchangeGoogleCode(code:string,verifier:string):Promise<GoogleProfile>{
 const config=googleConfig();if(!config)throw new Error('Google unavailable');
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.redirectUri,grant_type:'authorization_code',code_verifier:verifier}),signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('Google token rejected');
 const token=await response.json();
 if(typeof token.access_token!=='string'||token.token_type?.toLowerCase()!=='bearer')throw new Error('Invalid Google token');
 const identity=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:`Bearer ${token.access_token}`},cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!identity.ok)throw new Error('Google profile rejected');
 const profile=await identity.json();
 if(typeof profile.sub!=='string'||!profile.sub||profile.sub.length>255||profile.email_verified!==true||typeof profile.email!=='string'||!/^\S+@\S+\.\S+$/.test(profile.email)||profile.email.length>160)throw new Error('Unverified Google identity');
 const email=profile.email.toLowerCase();
 return {sub:profile.sub,email,name:typeof profile.name==='string'?profile.name.trim().slice(0,120):'',authoritative:email.endsWith('@gmail.com')||typeof profile.hd==='string'&&profile.hd.length>0};
}
