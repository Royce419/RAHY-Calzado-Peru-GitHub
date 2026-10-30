import {getDb} from './index';
import type {AccessProfile} from '../lib/customer-access';
import {isReservedOwnerEmail} from '../lib/owner-access';
export const CUSTOMER_ACCESS_SCHEMA=`
ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS microsoft_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS rahy_customers_microsoft_sub_idx ON rahy_customers(microsoft_sub) WHERE microsoft_sub IS NOT NULL;
CREATE TABLE IF NOT EXISTS rahy_email_access_codes (
 email TEXT PRIMARY KEY,id UUID NOT NULL UNIQUE,code_hash TEXT NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL,sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 attempts INTEGER NOT NULL DEFAULT 0,microsoft_sub TEXT,full_name TEXT NOT NULL DEFAULT ''
);`;
export type AccessCustomer={id:string;full_name:string;email:string;password_hash:string};
export async function reserveEmailCode(id:string,email:string,hash:string,profile:{sub:string;name:string}|null){
 const sql=getDb();
 const rows=await sql`INSERT INTO rahy_email_access_codes(email,id,code_hash,expires_at,microsoft_sub,full_name)
 VALUES(${email},${id},${hash},NOW()+INTERVAL '10 minutes',${profile?.sub||null},${profile?.name||''})
 ON CONFLICT(email) DO UPDATE SET id=EXCLUDED.id,code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,
 sent_at=NOW(),attempts=0,microsoft_sub=EXCLUDED.microsoft_sub,full_name=EXCLUDED.full_name
 WHERE rahy_email_access_codes.sent_at<=NOW()-INTERVAL '1 minute' RETURNING id`;
 return Boolean(rows.length);
}
export async function cancelEmailCode(id:string){const sql=getDb();await sql`DELETE FROM rahy_email_access_codes WHERE id=${id}`;}
export async function consumeEmailCode(id:string,email:string,hash:string):Promise<AccessProfile|null>{
 const sql=getDb();
 // Increment attempts atomically, then delete with RETURNING to consume once.
 // Concurrent submissions share the attempt limit and only one can succeed.
 const rows=await sql`WITH attempt AS (
 UPDATE rahy_email_access_codes SET attempts=attempts+1
 WHERE id=${id} AND email=${email} AND expires_at>NOW() AND attempts<5
 RETURNING email,full_name,microsoft_sub,code_hash
 ) SELECT email,full_name,microsoft_sub FROM attempt WHERE code_hash=${hash}`;
 if(!rows.length)return null;
 const consumed=await sql`DELETE FROM rahy_email_access_codes WHERE id=${id} AND code_hash=${hash} AND expires_at>NOW() AND attempts<=5 RETURNING email,full_name,microsoft_sub`;
 if(!consumed.length)return null;
 const row=consumed[0];return {email:row.email,name:row.full_name,microsoftSub:row.microsoft_sub||undefined};
}
export async function customerForVerifiedEmail(profile:AccessProfile):Promise<AccessCustomer|null>{
 const sql=getDb();
 if(profile.microsoftSub){
  const linked=await sql`SELECT id FROM rahy_customers WHERE microsoft_sub=${profile.microsoftSub} LIMIT 1`;
  if(linked[0])throw new Error('Microsoft identity already linked');
 }
 const rows=profile.microsoftSub
 ?await sql`UPDATE rahy_customers SET microsoft_sub=${profile.microsoftSub} WHERE LOWER(email)=${profile.email} AND (microsoft_sub IS NULL OR microsoft_sub=${profile.microsoftSub}) RETURNING id,full_name,email,password_hash`
 :await sql`SELECT id,full_name,email,password_hash FROM rahy_customers WHERE LOWER(email)=${profile.email} LIMIT 1`;
 if(!rows.length&&profile.microsoftSub){
  const exists=await sql`SELECT id FROM rahy_customers WHERE LOWER(email)=${profile.email} LIMIT 1`;
  if(exists.length)throw new Error('Another Microsoft account is linked');
 }
 return rows[0] as AccessCustomer||null;
}
export async function createAccessCustomer(profile:AccessProfile,name:string,dni:string,phone:string,password:{hash:string;salt:string}){
 if(isReservedOwnerEmail(profile.email))throw new Error('Reserved owner account');
 const sql=getDb();
 const rows=await sql`INSERT INTO rahy_customers(id,full_name,email,dni,phone,password_hash,password_salt,microsoft_sub)
 VALUES(${crypto.randomUUID()},${name},${profile.email},${dni},${phone},${password.hash},${password.salt},${profile.microsoftSub||null}) RETURNING id,full_name,email,password_hash`;
 return rows[0] as AccessCustomer;
}
