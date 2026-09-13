/**
 * FUNCIÓN PRINCIPAL: Identificación y autenticación de integrantes del equipo administrativo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { randomBytes, createHash } from "node:crypto";
import { getDb } from "../db";
export const STAFF_COOKIE="rahy_staff_session";
export type Staff={id:string;name:string;email:string;role:"operator"|"manager"};
let staffSchemaReady:Promise<void>|null=null;
export async function ensureStaff(){
 if(!staffSchemaReady)staffSchemaReady=(async()=>{
 const sql=getDb();
 try {
  await sql`SELECT s.id,s.name,s.email,s.password_hash,s.password_salt,s.role,s.active,
   t.token_hash,t.staff_id,t.expires_at FROM rahy_staff s CROSS JOIN rahy_staff_sessions t LIMIT 0`;
  return;
 } catch(error) {
  if(!['42P01','42703'].includes(String((error as {code?:string}).code)))throw error;
 }
 await sql`CREATE TABLE IF NOT EXISTS rahy_staff(id UUID PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('operator','manager')),active BOOLEAN NOT NULL DEFAULT TRUE)`;
 await sql`CREATE TABLE IF NOT EXISTS rahy_staff_sessions(token_hash TEXT PRIMARY KEY,staff_id UUID NOT NULL REFERENCES rahy_staff(id),expires_at TIMESTAMPTZ NOT NULL)`;
 })();
 try{await staffSchemaReady;}catch(error){staffSchemaReady=null;throw error;}
}
export function tokenHash(token:string){return createHash("sha256").update(token).digest("hex");}
async function readStaff(request:Request):Promise<Staff|null>{
 const token=(request.headers.get("cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(STAFF_COOKIE+"="))?.slice(STAFF_COOKIE.length+1);
 if(!token)return null;
 const sql=getDb();
 const read=()=>sql`SELECT s.id,s.name,s.email,s.role FROM rahy_staff s JOIN rahy_staff_sessions t ON t.staff_id=s.id WHERE t.token_hash=${tokenHash(token)} AND t.expires_at>NOW() AND s.active=TRUE LIMIT 1`;
 const rows=await read().catch(async(error:{code?:string})=>{
 if(!["42P01","42703"].includes(error.code||""))throw error;
 await ensureStaff();return read();
 });
 return rows[0] as Staff||null;
}
export async function newStaffSession(id:string){
 const token=randomBytes(32).toString("hex");const sql=getDb();
 const insert=()=>sql`INSERT INTO rahy_staff_sessions(token_hash,staff_id,expires_at) VALUES(${tokenHash(token)},${id},NOW()+INTERVAL '8 hours')`;
 await insert().catch(async(error: {code?:string})=>{
  if(error.code!=="42P01")throw error;
  await ensureStaff();return insert();
 });
 return token;
}
export async function revokeStaffSessions(id:string){
 const sql=getDb();
 await sql`DELETE FROM rahy_staff_sessions WHERE staff_id=${id}`;
}

// Authentication is shared only within one request, never across users or requests.
const requestStaff=new WeakMap<Request,Promise<Staff|null>>();
export function staffFromRequest(request:Request){
 let result=requestStaff.get(request);
 if(!result){result=readStaff(request);requestStaff.set(request,result);}
 return result;
}
