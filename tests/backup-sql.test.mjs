import assert from "node:assert/strict";
import test from "node:test";
import { stripNeonColumnOptions } from "../scripts/helpers/backup-sql.mjs";

test("quita la opción interna pg_attver de Neon para restaurar en PostgreSQL normal", () => {
  const dump = [
    "CREATE TABLE public.rahy_customer_views (customer_id uuid NOT NULL);",
    "ALTER TABLE ONLY public.rahy_customer_views ALTER COLUMN customer_id SET (pg_attver=1261999152);",
    "ALTER TABLE ONLY public.rahy_orders ALTER COLUMN dni SET (n_distinct=-1, pg_attver=7);",
    "ALTER TABLE ONLY public.rahy_orders ALTER COLUMN total_cents SET (n_distinct=100);",
  ].join("\n");
  const { sql, removed } = stripNeonColumnOptions(dump);
  assert.equal(removed, 2);
  assert.doesNotMatch(sql, /pg_attver/);
  assert.match(sql, /CREATE TABLE public\.rahy_customer_views/);
  assert.match(sql, /ALTER COLUMN dni SET \(n_distinct=-1\);/);
  assert.match(sql, /ALTER COLUMN total_cents SET \(n_distinct=100\);/);
});

test("no cambia un volcado sin opciones de Neon", () => {
  const dump = "CREATE TABLE public.t (id int);\nCOPY public.t (id) FROM stdin;\n1\n\\.\n";
  assert.deepEqual(stripNeonColumnOptions(dump), { sql: dump, removed: 0 });
});
