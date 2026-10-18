import webpush from 'web-push';
import {createHash} from 'node:crypto';
import {ensureDeviceSessions} from './device-sessions';
import {orderPushMessage,type OrderPushKind} from './push-order-message';
import {getDb} from '../db';
import {isOwnerCustomer} from './owner-access';
export const PUSH_SCHEMA=`CREATE TABLE IF NOT EXISTS rahy_owner_push(endpoint TEXT PRIMARY KEY,customer_id UUID NOT NULL REFERENCES rahy_customers(id) ON DELETE CASCADE,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS rahy_owner_push_customer ON rahy_owner_push(customer_id);
CREATE TABLE IF NOT EXISTS rahy_team_push(endpoint TEXT PRIMARY KEY,subject_kind TEXT NOT NULL CHECK(subject_kind IN ('owner','staff')),subject_id UUID NOT NULL,session_id UUID NOT NULL REFERENCES rahy_device_sessions(id) ON DELETE CASCADE,p256dh TEXT NOT NULL,auth TEXT NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS rahy_team_push_subject ON rahy_team_push(subject_kind,subject_id);`;
export function validPushKeys(value:unknown):value is {p256dh:string;auth:string}{
 if(!value||typeof value!=='object')return false;
 const keys=value as Record<string,unknown>;
 if(typeof keys.p256dh!=='string'||typeof keys.auth!=='string'||!/^[A-Za-z0-9_-]{87}=?$/.test(keys.p256dh)||!/^[A-Za-z0-9_-]{22}={0,2}$/.test(keys.auth))return false;
 const publicBytes=Buffer.from(keys.p256dh,'base64url');
 return publicBytes.length===65&&publicBytes[0]===4&&Buffer.from(keys.auth,'base64url').length===16;
}
let ready:Promise<void>|null=null;
export async function ensureOwnerPush(){
 if(!ready)ready=(async()=>{await ensureDeviceSessions();const sql=getDb();if(process.env.DATABASE_SCHEMA_MODE==='provisioned')await sql`SELECT endpoint,subject_kind,subject_id,session_id,p256dh,auth,updated_at FROM rahy_team_push LIMIT 0`;else await sql.transaction(PUSH_SCHEMA.split(';').filter(statement=>statement.trim()).map(statement=>sql.query(statement)));})();
 try{await ready;}catch(cause){ready=null;throw cause;}
}
/** A push endpoint is a secret capability URL; never log it or follow redirects. */
export function validPushEndpoint(value:unknown):value is string{
 if(typeof value!=='string'||value.length>2048)return false;
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&url.pathname.length>1&&(
  url.hostname==='fcm.googleapis.com'||url.hostname==='updates.push.services.mozilla.com'||url.hostname.endsWith('.notify.windows.com')||url.hostname==='web.push.apple.com');}catch{return false;}
}
function encode(value:Uint8Array|string){return Buffer.from(value).toString('base64url');}
export function pushPublicKey(){
 try{const key=JSON.parse(process.env.WEB_PUSH_PRIVATE_JWK||'null') as JsonWebKey|null;
  if(!key||key.kty!=='EC'||key.crv!=='P-256'||!key.x||!key.y||!key.d)return null;
  const bytes=Buffer.concat([Buffer.from([4]),Buffer.from(key.x,'base64url'),Buffer.from(key.y,'base64url')]);
  return bytes.length===65?bytes.toString('base64url'):null;
 }catch{return null;}
}
/** RFC 8292 VAPID with an empty RFC 8030 message: no customer data leaves the site. */
export async function pushAuthorization(endpoint:string,privateJwk:JsonWebKey,subject:string,now=Date.now()){
 if(!validPushEndpoint(endpoint)||!/^mailto:[^\s@]+@[^\s@]+$/.test(subject))throw new Error('Configuración push inválida');
 const key=await crypto.subtle.importKey('jwk',privateJwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const token=`${encode(JSON.stringify({typ:'JWT',alg:'ES256'}))}.${encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:subject}))}`;
 const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(token));
 const publicKey=encode(Buffer.concat([Buffer.from([4]),Buffer.from(privateJwk.x!,'base64url'),Buffer.from(privateJwk.y!,'base64url')]));
 return `vapid t=${token}.${encode(new Uint8Array(signature))}, k=${publicKey}`;
}
/** Read the committed order; never construct purchase details from the incoming checkout form. */
export async function sendOwnerPush(orderId:string,kind:OrderPushKind='payment'){
 const publicKey=pushPublicKey();if(!publicKey)return;
 await ensureOwnerPush();const sql=getDb();
 const orders=await sql`SELECT id,full_name,items_json FROM rahy_orders WHERE id=${orderId} AND status<>'Anulado' LIMIT 1`;
 if(!orders.length)return;
 const payload=JSON.stringify(orderPushMessage(orders[0] as {id:string;full_name:string;items_json:unknown},kind));
 const rows=await sql`SELECT p.endpoint,p.subject_kind,p.session_id,p.p256dh,p.auth,s.credential_hash,
 c.id,c.email,c.password_hash AS owner_password,t.active,t.role,t.password_hash AS staff_password
 FROM rahy_team_push p JOIN rahy_device_sessions s ON s.id=p.session_id AND s.subject=p.subject_id::text
 LEFT JOIN rahy_customers c ON p.subject_kind='owner' AND c.id=p.subject_id AND s.kind='customer'
 LEFT JOIN rahy_staff t ON p.subject_kind='staff' AND t.id=p.subject_id AND s.kind='staff'
 WHERE s.expires_at>NOW() AND p.updated_at>NOW()-INTERVAL '180 days'`;
 const privateKey=JSON.parse(process.env.WEB_PUSH_PRIVATE_JWK!) as JsonWebKey;
 const eligible=rows.filter(row=>{
  const owner=row.subject_kind==='owner'&&typeof row.email==='string'&&isOwnerCustomer(row as {id:string;email:string});
  const staff=row.subject_kind==='staff'&&row.active===true&&['operator','manager'].includes(row.role);
  const password=owner?row.owner_password:staff?row.staff_password:null;
  return typeof password==='string'&&createHash('sha256').update(password).digest('hex')===row.credential_hash;
 });
 let failed=false;
 for(let offset=0;offset<eligible.length;offset+=10){
 const results=await Promise.allSettled(eligible.slice(offset,offset+10).map(async row=>{
  const endpoint=String(row.endpoint),keys={p256dh:String(row.p256dh),auth:String(row.auth)};
  if(!validPushEndpoint(endpoint)||!validPushKeys(keys))return;
  const details=webpush.generateRequestDetails({endpoint,keys},payload,{vapidDetails:{subject:process.env.WEB_PUSH_SUBJECT||'mailto:seguridad@rahy-peru.com',publicKey,privateKey:privateKey.d!},TTL:300,urgency:'normal',contentEncoding:'aes128gcm'});
  const response=await fetch(endpoint,{method:'POST',headers:details.headers as Record<string,string>,body:new Uint8Array(details.body!),redirect:'error',signal:AbortSignal.timeout(10000)});
  if(response.status===404||response.status===410)await sql`DELETE FROM rahy_team_push WHERE endpoint=${endpoint} AND session_id=${row.session_id}`;
  else if(!response.ok)throw new Error('El proveedor push rechazó el aviso');
 }));
 if(results.some(result=>result.status==='rejected'))failed=true;
 }
 if(failed)throw new Error('No se pudo entregar algún aviso push');
}
