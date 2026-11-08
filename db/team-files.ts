import {getDb} from "./index";
import type {TeamSharedItem} from "../lib/team-files";

export const TEAM_FILES_SCHEMA = `
CREATE TABLE IF NOT EXISTS rahy_team_files (
  id UUID PRIMARY KEY,
  author_name TEXT NOT NULL CHECK(char_length(author_name) BETWEEN 1 AND 120),
  message TEXT NOT NULL DEFAULT '' CHECK(char_length(message)<=2000),
  file_name TEXT NOT NULL DEFAULT '',
  file_key TEXT NOT NULL DEFAULT '',
  file_size INTEGER NOT NULL DEFAULT 0 CHECK(file_size BETWEEN 0 AND 20971520),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (message<>'' OR file_key<>''),
  CHECK ((file_key='' AND file_name='' AND file_size=0) OR
         (file_key LIKE 'team-files/%' AND file_name<>'' AND file_size>0))
);
CREATE INDEX IF NOT EXISTS rahy_team_files_created_idx ON rahy_team_files(created_at DESC,id DESC);
`;

let ready: Promise<void> | null = null;
export async function ensureTeamFilesTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") {
      await sql`SELECT id,author_name,message,file_name,file_key,file_size,created_at FROM rahy_team_files LIMIT 0`;
    } else {
      for (const statement of TEAM_FILES_SCHEMA.split(";").filter(value => value.trim())) await sql.query(statement);
    }
  })();
  try {await ready;} catch (error) {ready = null; throw error;}
}

type TeamFileRow = {id: string; author_name: string; message: string; file_name: string; file_size: number; created_at: Date | string};
function sharedItem(row: TeamFileRow): TeamSharedItem {
  return {id: row.id, authorName: row.author_name, message: row.message, fileName: row.file_name,
    fileSize: Number(row.file_size), createdAt: new Date(row.created_at).toISOString()};
}

export async function listTeamFiles(before: string | null) {
  await ensureTeamFilesTable();
  const sql = getDb();
  const rows = await sql`SELECT id,author_name,message,file_name,file_size,created_at FROM rahy_team_files
    WHERE (${before}::uuid IS NULL OR (created_at,id)<(SELECT created_at,id FROM rahy_team_files WHERE id=${before}::uuid))
    ORDER BY created_at DESC,id DESC LIMIT 31` as TeamFileRow[];
  return {items: rows.slice(0, 30).map(sharedItem), nextCursor: rows.length > 30 ? rows[29].id : null};
}

export async function saveTeamFile(item: {id: string; authorName: string; message: string; fileName: string; fileKey: string; fileSize: number}) {
  await ensureTeamFilesTable();
  const sql = getDb();
  const [row] = await sql`INSERT INTO rahy_team_files(id,author_name,message,file_name,file_key,file_size)
    VALUES(${item.id},${item.authorName},${item.message},${item.fileName},${item.fileKey},${item.fileSize})
    RETURNING id,author_name,message,file_name,file_size,created_at` as TeamFileRow[];
  return sharedItem(row);
}

export async function findTeamFile(id: string) {
  await ensureTeamFilesTable();
  const sql = getDb();
  const [row] = await sql`SELECT file_name,file_key FROM rahy_team_files WHERE id=${id}::uuid LIMIT 1`;
  return row as {file_name: string; file_key: string} | undefined;
}
