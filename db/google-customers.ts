import {getDb} from './index';
import {isReservedOwnerEmail} from '../lib/owner-access';
import type {GoogleProfile} from '../lib/google-auth';
export const GOOGLE_CUSTOMERS_SCHEMA=`ALTER TABLE rahy_customers ADD COLUMN IF NOT EXISTS google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS rahy_customers_google_sub_idx ON rahy_customers(google_sub) WHERE google_sub IS NOT NULL;`;
export type GoogleCustomer={id:string;email:string;full_name:string;password_hash:string};
export async function findGoogleCustomer(profile:GoogleProfile):Promise<GoogleCustomer|null>{
 const sql=getDb();
 const linked=await sql`SELECT id,email,full_name,password_hash FROM rahy_customers WHERE google_sub=${profile.sub} LIMIT 1`;
 if(linked[0])return linked[0] as GoogleCustomer;
 // Only Google-authoritative emails may link an existing password account.
 const existing=await sql`SELECT id FROM rahy_customers WHERE LOWER(email)=${profile.email} LIMIT 1`;
 if(!existing.length)return null;
 if(!profile.authoritative)throw new Error('Use password for existing account');
 const rows=await sql`UPDATE rahy_customers SET google_sub=${profile.sub} WHERE id=${existing[0].id} AND (google_sub IS NULL OR google_sub=${profile.sub}) RETURNING id,email,full_name,password_hash`;
 if(!rows[0])throw new Error('Google account already linked');
 return rows[0] as GoogleCustomer;
}
export async function createGoogleCustomer(profile:GoogleProfile,name:string,dni:string,phone:string,password:{hash:string;salt:string}){
 if(isReservedOwnerEmail(profile.email))throw new Error('Reserved owner account');
 const sql=getDb();
 const rows=await sql`INSERT INTO rahy_customers(id,full_name,email,dni,phone,password_hash,password_salt,google_sub)
 VALUES(${crypto.randomUUID()},${name},${profile.email},${dni},${phone},${password.hash},${password.salt},${profile.sub}) RETURNING id,email,full_name,password_hash`;
 return rows[0] as GoogleCustomer;
}
