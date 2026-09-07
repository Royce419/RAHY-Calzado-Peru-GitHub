import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { ORDER_NUMBERING_MIGRATION } from '../db/order-numbering.ts';

function loadDatabase(sql) {
  const code = ts.transpileModule(readFileSync(new URL('../db/index.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  sql.query = async () => [];
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env: { DATABASE_URL: 'test' } }, require: name => name === "./order-numbering" ? { ORDER_NUMBERING_MIGRATION } : ({ neon: () => sql }) });
  return exports;
}

test('a ready database lists orders in one request', async () => {
  const queries = [];
  const rows = [{ id: 'RAHY-TEST' }];
  const db = loadDatabase(async (parts) => { queries.push(parts.join('')); return rows; });
  assert.equal(await db.listOrders(), rows);
  assert.equal(queries.length, 1);
  assert.match(queries[0], /ORDER BY created_at DESC, id DESC/);
});

test('an older schema is prepared before retrying the order query', async () => {
  let reads = 0;
  const queries = [];
  const db = loadDatabase(async (parts) => {
    const query = parts.join(''); queries.push(query);
    if (query.includes('ORDER BY')) {
      if (++reads === 1) throw { code: '42703' };
      return [{ id: 'RAHY-TEST' }];
    }
    if (query.includes('LIMIT 0')) throw { code: '42703' };
    return [];
  });
  assert.equal((await db.listOrders())[0].id, 'RAHY-TEST');
  assert.equal(reads, 2);
  assert.ok(queries.some(query => query.includes('ALTER TABLE')));
});

test('connection errors are not mistaken for missing schema', async () => {
  let calls = 0;
  const error = { code: '08006' };
  const db = loadDatabase(async () => { calls++; throw error; });
  await assert.rejects(db.listOrders(), cause => cause === error);
  assert.equal(calls, 1);
});
