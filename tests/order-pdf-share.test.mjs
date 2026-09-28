import assert from 'node:assert/strict';
import test from 'node:test';
import { shareOrderPdf } from '../lib/order-pdf.ts';
import { EXCHANGE_POLICY_SUMMARY, SHIPPING_POLICY_SUMMARY } from '../lib/store-policies.ts';

const order = {
  id: 'RAHY-TEST', createdAt: '2026-09-07T01:45:00Z',
  fullName: 'María Pérez', dni: '12345678', phone: '+51 900 000 000',
  shalomAgency: 'Atahualpa', total: 179, balance: 129,
  items: [{ code: '055', model: 'Holton', color: 'Amarillo', size: 42, quantity: 1, price: 179 }],
  pickupCode: 'PRIVATE-PICKUP-9876', adminNotes: 'PRIVATE-NOTES',
};

function browser(t, navigator, blocked = false) {
  const events = [];
  const chat = { opener: {}, location: { replace(url) { events.push(['chat', url]); } } };
  const globals = {
    navigator,
    fetch() { assert.fail('Sharing a PDF must not depend on uploading it'); },
    window: {
      open() { events.push(['open']); return blocked ? null : chat; },
      setTimeout(callback) { callback(); },
    },
    document: {
      createElement() { return { click() { events.push(['download', this.download]); }, remove() {} }; },
      body: { appendChild() {} },
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  return { events, chat };
}

test('shares the actual PDF within the click, without uploads or a download', async (t) => {
  let shared;
  const { events } = browser(t, {
    canShare: ({ files }) => files[0].type === 'application/pdf',
    share(data) { shared = data; return Promise.resolve(); },
  });
  const pending = shareOrderPdf(order);
  assert.ok(shared, 'native share must be invoked before yielding user activation');
  assert.deepEqual(Object.keys(shared), ['files']);
  assert.equal(shared.files[0].name, 'RAHY-TEST.pdf');
  const pdf = Buffer.from(await shared.files[0].arrayBuffer()).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('RAHY PERÚ'));
  const text = [...pdf.matchAll(/\((.*?)\) Tj ET/g)].map(match => match[1].replace(/\\([\\()])/g, '$1')).join(' ');
  for (const value of ['POLÍTICA DE CAMBIOS', EXCHANGE_POLICY_SUMMARY, 'POLÍTICA DE ENVÍOS', SHIPPING_POLICY_SUMMARY]) {
    assert.ok(text.includes(value), `Missing shared PDF policy: ${value}`);
  }
  assert.ok(!pdf.includes(order.pickupCode));
  assert.ok(!pdf.includes(order.adminNotes));
  assert.equal(await pending, 'shared');
  assert.deepEqual(events, []);
});

test('cancelling the share sheet does not download or open WhatsApp', async (t) => {
  const { events } = browser(t, { canShare: () => true, share: () => Promise.reject(new DOMException('Cancelled', 'AbortError')) });
  assert.equal(await shareOrderPdf(order), 'cancelled');
  assert.deepEqual(events, []);
});

test('desktop fallback opens the customer chat and downloads a document', async (t) => {
  const { events, chat } = browser(t, {});
  assert.equal(await shareOrderPdf(order), 'manual');
  assert.equal(chat.opener, null);
  const url = new URL(events.find(([kind]) => kind === 'chat')[1]);
  assert.equal(url.pathname, '/51900000000');
  assert.match(url.searchParams.get('text'), /María.*RAHY-TEST/);
  assert.ok(url.searchParams.get('text').includes(EXCHANGE_POLICY_SUMMARY));
  assert.ok(url.searchParams.get('text').includes(SHIPPING_POLICY_SUMMARY));
  assert.deepEqual(events.at(-1), ['download', 'RAHY-TEST.pdf']);
});

test('unsupported PDF sharing and blocked popups still allow downloading', async (t) => {
  const { events } = browser(t, { canShare: () => false, share() { assert.fail('Unsupported file'); } }, true);
  assert.equal(await shareOrderPdf(order), 'popup-blocked');
  assert.deepEqual(events.at(-1), ['download', 'RAHY-TEST.pdf']);
});

test('a native share failure does not attempt a popup after activation expires', async (t) => {
  const { events } = browser(t, { canShare: () => true, share: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')) });
  await assert.rejects(shareOrderPdf(order), { name: 'NotAllowedError' });
  assert.deepEqual(events, []);
});
