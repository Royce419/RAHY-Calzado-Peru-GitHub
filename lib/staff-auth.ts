import { randomBytes, createHash } from "node:crypto";
import { getDb } from "../db";
export const STAFF_COOKIE="rahy_staff_session";
export type Staff={id:string;name:string;email:string;role:"operator"|"manager"};
export async function ensureStaff(){
 const sql=getDb();
 await sql`CREATE TABLE IF NOT EXISTS rahy_staff(id UUID PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('operator','manager')),active BOOLEAN NOT NULL DEFAULT TRUE)`;
 await sql`CREATE TABLE IF NOT EXISTS rahy_staff_sessions(token_hash TEXT PRIMARY KEY,staff_id UUID NOT NULL REFERENCES rahy_staff(id),expires_at TIMESTAMPTZ NOT NULL)`;
}
export function tokenHash(token:string){return createHash("sha256").update(token).digest("hex");}
export async function staffFromRequest(request:Request):Promise<Staff|null>{
 const token=(request.headers.get("cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(STAFF_COOKIE+"="))?.slice(STAFF_COOKIE.length+1);
 if(!token)return null;
 await ensureStaff();const sql=getDb();
 const rows=await sql`SELECT s.id,s.name,s.email,s.role FROM rahy_staff s JOIN rahy_staff_sessions t ON t.staff_id=s.id WHERE t.token_hash=${tokenHash(token)} AND t.expires_at>NOW() AND s.active=TRUE LIMIT 1`;
 return rows[0] as Staff||null;
}
export async function newStaffSession(id:string){
 const token=randomBytes(32).toString("hex");const sql=getDb();
 await sql`INSERT INTO rahy_staff_sessions(token_hash,staff_id,expires_at) VALUES(${tokenHash(token)},${id},NOW()+INTERVAL '8 hours')`;
 return token;
}
export async function revokeStaffSessions(id:string){
 const sql=getDb();
 await sql`DELETE FROM rahy_staff_sessions WHERE staff_id=${id}`;
}
