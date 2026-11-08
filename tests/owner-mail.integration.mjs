import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {tsLoader} from "./helpers/load-ts.mjs";

test("owner mailbox schema stores one replaceable connection and deletes no mail data", async t => {
  const db = new PGlite(); t.after(() => db.close());
  const sql = async (parts, ...values) => (await db.query(parts.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values)).rows;
  sql.query = statement => db.exec(statement);
  const api = tsLoader({"./index": {getDb: () => sql}})("db/owner-mail.ts");
  await db.exec(api.OWNER_MAIL_SCHEMA); await db.exec(api.OWNER_MAIL_SCHEMA);
  assert.equal(await api.ownerMailConnection(), undefined);
  const first = randomUUID(); await api.saveOwnerMailConnection(first, "sales@example.test", "encrypted-one");
  assert.equal((await api.ownerMailConnection()).connection_id, first);
  const second = randomUUID(); await api.saveOwnerMailConnection(second, "other@example.test", "encrypted-two");
  assert.equal((await api.ownerMailConnection()).connection_id, second);
  assert.equal((await db.query("SELECT count(*) FROM rahy_owner_mail")).rows[0].count, 1);
  await api.deleteOwnerMailConnection(); assert.equal(await api.ownerMailConnection(), undefined);
});

test("mailbox migration accepts the new Gmail contact and preserves the previous encrypted connection", async t => {
  const db = new PGlite(); t.after(() => db.close());
  await db.exec(`CREATE TABLE rahy_owner_mail (
    mailbox TEXT PRIMARY KEY CHECK(mailbox='ventas@rahy-peru.com'),connection_id UUID NOT NULL,
    account_email TEXT NOT NULL,refresh_ciphertext TEXT NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  await db.query("INSERT INTO rahy_owner_mail VALUES($1,$2,$3,$4,NOW())", ["ventas@rahy-peru.com", randomUUID(), "previous@example.test", "encrypted-previous"]);
  const sql = async (parts, ...values) => (await db.query(parts.reduce((text, part, index) => text + (index ? `$${index}` : "") + part, ""), values)).rows;
  sql.query = statement => db.exec(statement);
  const api = tsLoader({"./index": {getDb: () => sql}})("db/owner-mail.ts");
  await api.ensureOwnerMailTable();
  assert.equal(await api.ownerMailConnection(), undefined);
  await api.saveOwnerMailConnection(randomUUID(), "rahystyle.pe@gmail.com", "encrypted-current");
  assert.equal((await api.ownerMailConnection()).account_email, "rahystyle.pe@gmail.com");
  assert.equal((await db.query("SELECT refresh_ciphertext FROM rahy_owner_mail WHERE mailbox=$1", ["ventas@rahy-peru.com"])).rows[0].refresh_ciphertext, "encrypted-previous");
});
