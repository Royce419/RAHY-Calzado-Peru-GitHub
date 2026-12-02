import {createCipheriv,createDecipheriv,createHash,createHmac,randomBytes} from 'node:crypto';
export const ACCESS_CHALLENGE_COOKIE='rahy_access_challenge';
export const ACCESS_PROFILE_COOKIE='rahy_access_profile';
export const MICROSOFT_FLOW_COOKIE='rahy_microsoft_flow';
export const MICROSOFT_PROFILE_COOKIE='rahy_microsoft_profile';
export const accessCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:600};
export type AccessProfile={email:string;name:string;microsoftSub?:string};
function secret(){const value=process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_PASSWORD;if(!value)throw new Error('Access unavailable');return value;}
function key(){return createHash('sha256').update('rahy-customer-access-v1:'+secret()).digest();}
export function sealAccessCookie(purpose:string,data:unknown){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(Buffer.from(purpose));
 const encrypted=Buffer.concat([cipher.update(JSON.stringify({data,expires:Date.now()+600000}),'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64url');
}
export function readAccessCookie<T>(request:Request,name:string):T|null{
 try{
  const value=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
  if(!value||value.length>4096)return null;
  const bytes=Buffer.from(value,'base64url'),cipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12),{authTagLength:16});
  cipher.setAAD(Buffer.from(name));cipher.setAuthTag(bytes.subarray(12,28));
  const payload=JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString());
  return Number.isFinite(payload.expires)&&payload.expires>Date.now()?payload.data as T:null;
 }catch{return null;}
}
export function emailAccessHash(id:string,email:string,code:string){return createHmac('sha256',secret()).update(`email-access:${id}:${email}:${code}`).digest('hex');}
