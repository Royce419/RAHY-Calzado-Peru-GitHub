import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function endpoint(authorized, listOrders) {
  const source = readFileSync(new URL('../app/api/admin/orders/list/route.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, Response, require: name => name.endsWith('/db') ? { listOrders } : name.endsWith('/admin-auth') ? { isAdminRequest: () => authorized } : { adminOrderData: rows => rows } });
  return exports.GET;
}

test('order refresh rejects unauthorized requests before reading data', async () => {
  const response = await endpoint(false, () => assert.fail('Unauthorized database access'))(new Request('https://example.test/api/admin/orders/list'));
  assert.equal(response.status, 403);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
});

test('refresh returns uncached current orders', async () => {
  const response = await endpoint(true, async () => [{ id: 'RAHY-TEST' }])(new Request('https://example.test/api/admin/orders/list'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await response.json(), { orders: [{ id: 'RAHY-TEST' }] });
});

test('refresh errors do not leak database details', async () => {
  const response = await endpoint(true, async () => { throw new Error('private connection details'); })(new Request('https://example.test/api/admin/orders/list'));
  assert.equal(response.status, 500);
  assert.ok(!(await response.text()).includes('private connection details'));
});
