// CP-RP-106 · Rendimiento: la lista administrativa pagina 822 pedidos (RNF-03). Ejecuta: npm run test:nonfunctional
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {evidenceDir} from './k6-runner.mjs';

test('CP-RP-106 · Rendimiento: paginación de 822 pedidos con p95 ≤ 300 ms y sin pérdida de registros', {timeout: 5 * 60 * 1000}, async () => {
  const output = join(evidenceDir, 'cp-rp-106.json');
  await promisify(execFile)(process.execPath, ['tests/nonfunctional/orders-benchmark.mjs', output], {cwd: new URL('../..', import.meta.url), maxBuffer: 10 * 1024 * 1024});
  const report = JSON.parse(await readFile(output, 'utf8'));
  assert.equal(report.errors, 0, 'Hubo consultas de paginación con error');
  assert.equal(report.uniqueOrdersRead, 822, 'La paginación perdió o duplicó pedidos');
  assert.ok(report.latencyMs.p95 <= report.thresholdMs, `p95 ${report.latencyMs.p95} ms supera ${report.thresholdMs} ms`);
  assert.equal(report.approved, true);
});
