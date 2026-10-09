import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDER_NUMBERING_MIGRATION } from '../db/order-numbering.ts';

const moduleUrl = process.env.PGLITE_MODULE_URL || process.env.PGLITE_TEST_MODULE || '@electric-sql/pglite';
test('migration, numbering, rollback, retries and legacy lookup in PostgreSQL', async () => {
  const { PGlite } = await import(moduleUrl);
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE rahy_orders(id TEXT PRIMARY KEY, created_at TIMESTAMPTZ DEFAULT NOW(), request_key TEXT UNIQUE, proof_key TEXT, payments JSONB);
      INSERT INTO rahy_orders VALUES
      ('701288','2026-09-04',NULL,'proof-288','[]'),
      ('701289','2026-09-05',NULL,'proof-289','[]'),
      ('RAHY-OLD','2026-09-01',NULL,'old-proof','[]'),
      ('RAHY-B','2026-09-07',NULL,'proof-b','[]'),
      ('RAHY-A','2026-09-06',NULL,'proof-a','[{"amount":50}]');`);
    await db.exec(ORDER_NUMBERING_MIGRATION);
    const rows = (await db.query('SELECT id,legacy_id,proof_key,payments FROM rahy_orders ORDER BY id')).rows;
    assert.equal(rows.find(r => r.legacy_id === 'RAHY-A').id, '701290');
    assert.equal(rows.find(r => r.legacy_id === 'RAHY-B').id, '701291');
    assert.deepEqual(rows.find(r => r.id === '701290').payments, [{ amount: 50 }]);
    assert.equal(rows.find(r => r.id === '701290').proof_key, 'proof-a');
    assert.ok(rows.some(r => r.id === 'RAHY-OLD' && r.legacy_id === null));
    assert.ok(rows.some(r => r.id === '701289' && r.legacy_id === null));
    await db.exec(ORDER_NUMBERING_MIGRATION);
    assert.deepEqual((await db.query('SELECT id,legacy_id,proof_key,payments FROM rahy_orders ORDER BY id')).rows, rows);
    const insert = (code,key,proof) => db.query('INSERT INTO rahy_orders(id,request_key,proof_key) VALUES ($1,$2,$3) ON CONFLICT (request_key) DO NOTHING RETURNING id', [code,key,proof]);
    assert.equal((await insert('RAHY-NEW','request-1','proof-1')).rows[0].id, '701292');
    assert.equal((await insert('RAHY-RETRY','request-1','retry-proof')).rows.length, 0);
    await db.exec('BEGIN');
    assert.equal((await insert('RAHY-ROLLBACK','request-2','proof-2')).rows[0].id, '701293');
    await db.exec('ROLLBACK');
    assert.equal((await insert('RAHY-NEXT','request-3','proof-3')).rows[0].id, '701293');
    const legacy = await db.query('SELECT id FROM rahy_orders WHERE id=$1 OR legacy_id=$1', ['RAHY-A']);
    assert.equal(legacy.rows[0].id, '701290');
    await db.exec("DELETE FROM rahy_orders WHERE id='701293'");
    assert.equal((await insert('RAHY-AFTER-DELETE','request-4','proof-4')).rows[0].id, '701294');
    await db.exec("INSERT INTO rahy_orders(id) VALUES ('701400')");
    assert.equal((await insert('RAHY-AFTER-IMPORT','request-5','proof-5')).rows[0].id, '701401');
    await db.exec('CREATE TABLE stock(units INTEGER); INSERT INTO stock VALUES(10)');
    await insert('RAHY-RETRY-2','request-1','retry-proof-2');
    await db.exec("UPDATE stock SET units=units-1 WHERE EXISTS (SELECT 1 FROM rahy_orders WHERE request_key='request-1' AND proof_key='retry-proof-2')");
    assert.equal((await db.query('SELECT units FROM stock')).rows[0].units, 10);
  } finally { await db.close(); }
});
