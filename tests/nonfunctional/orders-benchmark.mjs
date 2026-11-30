import fs from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { PGlite } from '@electric-sql/pglite';

const output = process.argv[2] || 'outputs/nonfunctional/cp-rp-057.json';
const db = new PGlite();

await db.exec(`
  CREATE TABLE rahy_orders(
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL,
    full_name TEXT NOT NULL,
    dni TEXT NOT NULL,
    total_cents INTEGER NOT NULL,
    status TEXT NOT NULL
  );
  CREATE INDEX rahy_orders_created_idx ON rahy_orders(created_at DESC,id DESC);
  INSERT INTO rahy_orders(id,created_at,full_name,dni,total_cents,status)
  SELECT 'RAHY-' || lpad(value::text,8,'0'), NOW() - (value || ' minutes')::interval,
    'Cliente ' || value, lpad((10000000 + value)::text,8,'0'), 18900 + value, 'Debe'
  FROM generate_series(1,822) AS value;
`);

const pageSize = 50;
const pages = Math.ceil(822 / pageSize);
const samples = [];
let errors = 0;
for (let index = 0; index < 100; index += 1) {
  const page = index % pages;
  const started = performance.now();
  try {
    const result = await db.query(
      'SELECT id,created_at,full_name,dni,total_cents,status FROM rahy_orders ORDER BY created_at DESC,id DESC LIMIT $1 OFFSET $2',
      [pageSize, page * pageSize],
    );
    const expected = page === pages - 1 ? 822 - page * pageSize : pageSize;
    if (result.rows.length !== expected) throw new Error(`Página ${page + 1}: ${result.rows.length} registros, se esperaban ${expected}`);
  } catch {
    errors += 1;
  }
  samples.push(performance.now() - started);
}

const ids = new Set();
for (let page = 0; page < pages; page += 1) {
  const result = await db.query('SELECT id FROM rahy_orders ORDER BY created_at DESC,id DESC LIMIT $1 OFFSET $2', [pageSize,page * pageSize]);
  for (const row of result.rows) ids.add(row.id);
}
const plan = await db.query('EXPLAIN SELECT id FROM rahy_orders ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET 400');

samples.sort((a,b) => a - b);
const percentile = value => samples[Math.min(samples.length - 1, Math.ceil(samples.length * value) - 1)];
const report = {
  caseId:'CP-RP-106',
  executedAt:new Date().toISOString(),
  engine:'PGlite PostgreSQL aislado',
  ordersSeeded:822,
  pageSize,
  pages,
  queries:100,
  uniqueOrdersRead:ids.size,
  errors,
  latencyMs:{p50:percentile(0.50),p95:percentile(0.95),p99:percentile(0.99),max:samples.at(-1)},
  thresholdMs:300,
  approved:errors === 0 && ids.size === 822 && percentile(0.95) <= 300,
  queryPlan:plan.rows.map(row => row['QUERY PLAN']),
};

await fs.mkdir(path.dirname(output), {recursive:true});
await fs.writeFile(output, JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
await db.close();
