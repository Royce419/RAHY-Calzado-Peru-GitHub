import test from "node:test";
import assert from "node:assert/strict";
import {PGlite} from "@electric-sql/pglite";
import {tsLoader} from "./helpers/load-ts.mjs";

test("Teams meeting settings persist per room and reject stale or concurrent writes", async t => {
  const db = new PGlite(); t.after(() => db.close());
  const sql = async (parts, ...values) => (await db.query(parts.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values)).rows;
  sql.query = statement => db.exec(statement);
  const api = tsLoader({"./index": {getDb: () => sql}})("db/team-calls.ts");
  await db.exec(api.TEAM_CALLS_SCHEMA); await db.exec(api.TEAM_CALLS_SCHEMA);
  assert.equal((await api.listTeamCalls()).length, 0);
  const first = await api.saveTeamCall("equipo", "https://teams.live.com/meet/123", 0);
  assert.equal(first.version, 1);
  assert.equal(await api.saveTeamCall("equipo", "https://teams.live.com/meet/456", 0), undefined);
  const results = await Promise.all([api.saveTeamCall("equipo", "https://teams.live.com/meet/456", 1), api.saveTeamCall("equipo", "https://teams.live.com/meet/789", 1)]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal((await api.findTeamCall("equipo")).version, 2);
  assert.equal((await api.saveTeamCall("equipo", "", 2)).meeting_url, "");
  assert.equal((await api.findTeamCall("equipo")).version, 3);
  assert.equal(await api.findTeamCall("ventas"), undefined);
  await api.saveTeamCall("ventas", "https://teams.live.com/meet/222", 0);
  assert.equal((await api.listTeamCalls()).length, 2);
  await assert.rejects(api.saveTeamCall("unknown", "https://teams.live.com/meet/111", 0));
});
