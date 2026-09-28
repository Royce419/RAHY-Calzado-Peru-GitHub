import assert from 'node:assert/strict';
import test from 'node:test';
import { copyOrderImage, renderOrderImage } from '../lib/order-image.ts';
import { EXCHANGE_POLICY_SUMMARY, SHIPPING_POLICY_SUMMARY } from '../lib/store-policies.ts';
const order = { id: '123', createdAt: '2026-09-20T12:00:00Z', fullName: 'Cliente de prueba', dni: '12345678', phone: '900000000', shalomAgency: 'Agencia de prueba', total: 159, balance: 109, items: [{ image: '/shoe.jpg', model: 'Botín', color: 'Negro', size: 40, quantity: 1, price: 159 }], adminNotes: 'PRIVATE-NOTE', pickupCode: 'PRIVATE-CODE' };
function globals(t, values) {
 for (const [key, value] of Object.entries(values)) {
  const old = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
 }
}
function canvas(t) {
 const text = [], photos = [], positions = [];
 const ctx = { measureText: s => ({ width: s.length * 13 }), fillRect() {}, fillText(s, x, y) { text.push(s); positions.push({ x, y }); }, drawImage(...args) { photos.push(args); } };
 const surface = { getContext: () => ctx, toBlob: cb => cb(new Blob(['png'], {type:'image/png'})) };
 globals(t, { document: { createElement: () => surface }, Image: class { naturalWidth = 360; naturalHeight = 200; async decode() {} } });
 return { text, photos, positions, surface };
}
const photos = new Map([['/shoe.jpg', { hex: 'ffd8ffd9', width: 360, height: 200 }]]);
test('copies PNG immediately within click activation, before photos finish', async t => {
 canvas(t);
 let finish, data, called = false;
 globals(t, { navigator: { clipboard: { write(items) { called = true; data = items[0].data; return data['image/png'].then(() => {}); } } }, ClipboardItem: class { static supports() { return true; } constructor(data) { this.data = data; } } });
 const pending = copyOrderImage(order, () => new Promise(resolve => { finish = resolve; }));
 assert.equal(called, true);
 assert.deepEqual(Object.keys(data), ['image/png']);
 finish(photos); await pending;
 assert.equal((await data['image/png']).type, 'image/png');
});
test('image includes customer totals and photos but excludes internal data', async t => {
 const drawn = canvas(t);
 await renderOrderImage(order, photos);
 assert.equal(drawn.photos.length, 1);
 const content = drawn.text.join('\n');
 for (const value of ['Cliente de prueba','S/ 159.00','S/ 50.00','S/ 109.00','Negro','Talla: 40']) assert.ok(content.includes(value));
  assert.ok(!content.includes('PRIVATE'));
  for (const value of ['POLÍTICA DE CAMBIOS', EXCHANGE_POLICY_SUMMARY, 'POLÍTICA DE ENVÍOS', SHIPPING_POLICY_SUMMARY]) {
    assert.ok(drawn.text.join(' ').includes(value), `Missing image policy: ${value}`);
  }
  assert.ok(drawn.positions.every(({ y }) => y > 0 && y < drawn.surface.height), 'Both policies and the footer must fit inside the image');
});
test('missing photos abort instead of copying an incomplete order', async t => {
 canvas(t);
 await assert.rejects(renderOrderImage(order, new Map()), /todas las fotos/);
});
test('unsupported clipboard stops before loading photos', async t => {
 globals(t, { navigator: {} });
 await assert.rejects(copyOrderImage(order, () => assert.fail('Should not load')), /no permite copiar/);
});
test('clipboard denial is propagated', async t => {
 canvas(t);
 globals(t, { navigator: { clipboard: { write() { return Promise.reject(new DOMException('Denied', 'NotAllowedError')); } } }, ClipboardItem: class { constructor() {} } });
 await assert.rejects(copyOrderImage(order, async () => photos), { name: 'NotAllowedError' });
});
