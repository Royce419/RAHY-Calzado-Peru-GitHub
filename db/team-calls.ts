import {getDb} from "./index";

export const TEAM_CALLS_SCHEMA = `
CREATE TABLE IF NOT EXISTS rahy_team_calls (
  room_id TEXT PRIMARY KEY CHECK(room_id IN ('equipo','ventas','reunion')),
  meeting_url TEXT NOT NULL DEFAULT '' CHECK(char_length(meeting_url)<=4096),
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

let ready: Promise<void> | null = null;
export async function ensureTeamCallsTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") {
      await sql`SELECT room_id,meeting_url,version,updated_at FROM rahy_team_calls LIMIT 0`;
    } else await sql.query(TEAM_CALLS_SCHEMA);
  })();
  try {await ready;} catch (error) {ready = null; throw error;}
}

export type TeamCallRow = {room_id: string; meeting_url: string; version: number; updated_at: Date | string};

export async function listTeamCalls() {
  await ensureTeamCallsTable();
  const sql = getDb();
  return await sql`SELECT room_id,meeting_url,version,updated_at FROM rahy_team_calls ORDER BY room_id LIMIT 3` as TeamCallRow[];
}

export async function findTeamCall(roomId: string) {
  await ensureTeamCallsTable();
  const sql = getDb();
  const [row] = await sql`SELECT room_id,meeting_url,version,updated_at FROM rahy_team_calls WHERE room_id=${roomId} LIMIT 1`;
  return row as TeamCallRow | undefined;
}

export async function saveTeamCall(roomId: string, meetingUrl: string, version: number) {
  await ensureTeamCallsTable();
  const sql = getDb();
  const rows = version === 0
    ? await sql`INSERT INTO rahy_team_calls(room_id,meeting_url) VALUES(${roomId},${meetingUrl}) ON CONFLICT(room_id) DO NOTHING RETURNING room_id,meeting_url,version,updated_at`
    : await sql`UPDATE rahy_team_calls SET meeting_url=${meetingUrl},version=version+1,updated_at=NOW()
        WHERE room_id=${roomId} AND version=${version} RETURNING room_id,meeting_url,version,updated_at`;
  return rows[0] as TeamCallRow | undefined;
}
