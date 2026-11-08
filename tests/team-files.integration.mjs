import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {tsLoader} from "./helpers/load-ts.mjs";

test("team sharing schema persists messages, paginates tied timestamps and keeps storage keys private", async t => {
  const db = new PGlite(); t.after(() => db.close());
  const sql = async (parts, ...values) => (await db.query(parts.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values)).rows;
  sql.query = statement => db.exec(statement);
  const api = tsLoader({db: {getDb: () => sql}, "./index": {getDb: () => sql}})("db/team-files.ts");
  await db.exec(api.TEAM_FILES_SCHEMA); await db.exec(api.TEAM_FILES_SCHEMA);
  const ids = [];
  for (let index = 0; index < 32; index++) {
    const id = randomUUID(); ids.push(id);
    await api.saveTeamFile({id, authorName: "Equipo", message: `Mensaje ${index}`, fileName: "", fileKey: "", fileSize: 0});
  }
  await db.exec("UPDATE rahy_team_files SET created_at='2026-11-08T12:00:00Z'");
  const first = await api.listTeamFiles(null), second = await api.listTeamFiles(first.nextCursor);
  assert.equal(first.items.length, 30); assert.equal(second.items.length, 2); assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.items, ...second.items].map(item => item.id)).size, 32);
  const id = randomUUID();
  const item = await api.saveTeamFile({id, authorName: "Equipo", message: "", fileName: "plan.pdf", fileKey: `team-files/${id}`, fileSize: 20});
  assert.equal(Object.hasOwn(item, "fileKey"), false);
  assert.equal((await api.findTeamFile(id)).file_key, `team-files/${id}`);
  assert.equal(await api.findTeamFile(randomUUID()), undefined);
  for (const values of ["'', '', '', 0", "'', 'plan.pdf', 'public/file', 20", "'', 'plan.pdf', 'team-files/test', 20971521"]) {
    await assert.rejects(db.exec(`INSERT INTO rahy_team_files(id,author_name,message,file_name,file_key,file_size) VALUES('${randomUUID()}', 'Equipo', ${values})`));
  }
});
