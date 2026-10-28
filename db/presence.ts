/** Presencia reciente por navegador; nombres resueltos desde las cuentas del servidor. */
import {getDb} from './index';
export const PRESENCE_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_presence (
 visitor_id UUID PRIMARY KEY, session_id UUID REFERENCES rahy_device_sessions(id) ON DELETE SET NULL,
 area TEXT NOT NULL, last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
export async function recordPresence(visitor: string, session: string | null, area: string) {
 const sql=getDb();
 // One statement per heartbeat. Expired rows are cleaned on about 1% of beats,
 // instead of scanning for cleanup on every visitor's update.
 await sql`WITH cleanup AS (
 DELETE FROM rahy_presence WHERE (SELECT random() < 0.01) AND last_seen < NOW()-INTERVAL '1 day' AND visitor_id <> ${visitor}::uuid
 ) INSERT INTO rahy_presence(visitor_id,session_id,area) VALUES(${visitor}::uuid,${session}::uuid,${area})
 ON CONFLICT(visitor_id) DO UPDATE SET session_id=EXCLUDED.session_id,area=EXCLUDED.area,last_seen=NOW()
 WHERE rahy_presence.last_seen < NOW()-INTERVAL '20 seconds' OR rahy_presence.session_id IS DISTINCT FROM EXCLUDED.session_id OR rahy_presence.area<>EXCLUDED.area`;
}
export async function recentPresence() {
 const sql=getDb();
 const rows=await sql`SELECT p.visitor_id,p.area,p.last_seen,s.kind,s.subject,
 CASE WHEN s.kind='customer' THEN c.full_name WHEN s.kind='staff' THEN t.name WHEN s.kind='admin' THEN 'Administración' END AS name
 FROM rahy_presence p LEFT JOIN rahy_device_sessions s ON s.id=p.session_id AND s.expires_at>NOW()
 LEFT JOIN rahy_customers c ON s.kind='customer' AND c.id::text=s.subject
 LEFT JOIN rahy_staff t ON s.kind='staff' AND t.id::text=s.subject AND t.active=TRUE
 WHERE p.last_seen>NOW()-INTERVAL '2 minutes' ORDER BY p.last_seen DESC`;
 const users=new Map<string,{name:string;kind:string;lastSeen:string;area:string;devices:number}>();
 let visitors=0;
 for(const row of rows){
  if(!row.name){visitors++;continue;}
  const key=`${row.kind}:${row.subject}`, previous=users.get(key);
  if(previous){previous.devices++;continue;}
  users.set(key,{name:String(row.name),kind:String(row.kind),lastSeen:new Date(String(row.last_seen)).toISOString(),area:String(row.area),devices:1});
 }
 return {visitors,identified:users.size,total:visitors+users.size,users:[...users.values()],updatedAt:new Date().toISOString()};
}
