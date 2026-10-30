import {getDb} from './index';

export const SESSION_RESETS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_session_resets (
 id UUID PRIMARY KEY, owner_id UUID NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 session_count INTEGER NOT NULL CHECK(session_count>=0)
)`;

export async function resetAllSessions(ownerId:string) {
 const sql=getDb();
 // The audit and revocation commit together; a failed audit leaves sessions intact.
 const rows=await sql`WITH revoked AS (
  DELETE FROM rahy_device_sessions RETURNING id
 ) INSERT INTO rahy_session_resets(id,owner_id,session_count)
 VALUES(${crypto.randomUUID()},${ownerId},(SELECT COUNT(*)::int FROM revoked))
 RETURNING session_count,at`;
 return {count:Number(rows[0].session_count),at:new Date(rows[0].at).toISOString()};
}

export async function latestSessionReset() {
 const sql=getDb();
 const rows=await sql`SELECT session_count,at FROM rahy_session_resets ORDER BY at DESC LIMIT 1`;
 return rows[0]?{count:Number(rows[0].session_count),at:new Date(rows[0].at).toISOString()}:null;
}
