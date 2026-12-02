import test from 'node:test';
import assert from 'node:assert/strict';
import {customerAccessAlert, newOrderAlert, ownerAlertEmail, PRIMARY_OWNER_EMAIL, NEW_CUSTOMER_WINDOW_MS} from '../lib/owner-alert-message.ts';
import {OWNER_EMAILS} from '../lib/owner-access.ts';

const now = new Date('2026-12-02T15:00:00Z');
const customer = {full_name: 'Ana Pérez', email: 'ana@example.com'};

test('a fresh account is reported as a new customer and an older one as a login', () => {
  const fresh = customerAccessAlert({...customer, created_at: new Date(now.getTime() - 60_000)}, 'Chrome · Android', now);
  assert.equal(fresh.subject, 'Cliente nuevo: Ana Pérez');
  assert.deepEqual(fresh.lines.slice(0, 3), [['Cliente', 'Ana Pérez'], ['Correo', 'ana@example.com'], ['Dispositivo', 'Chrome · Android']]);
  const older = customerAccessAlert({...customer, created_at: new Date(now.getTime() - NEW_CUSTOMER_WINDOW_MS - 1)}, 'Safari · iPhone', now);
  assert.equal(older.subject, 'Inicio de sesión: Ana Pérez');
  assert.equal(customerAccessAlert({...customer, created_at: 'invalid'}, '', now).subject, 'Inicio de sesión: Ana Pérez');
});

test('owner accounts never trigger alerts', () => {
  for (const email of OWNER_EMAILS) assert.equal(customerAccessAlert({full_name: 'Propietario', email: email.toUpperCase(), created_at: now}, 'Mac', now), null);
});

test('alerts go only to the primary owner and escape customer-controlled text', () => {
  const alert = customerAccessAlert({full_name: '<img src=x onerror=alert(1)>', email: 'x@example.com', created_at: now}, 'Chrome', now);
  const email = ownerAlertEmail(alert);
  assert.equal(email.to, PRIMARY_OWNER_EMAIL);
  assert.equal(PRIMARY_OWNER_EMAIL, 'royceramirez0409@gmail.com');
  assert.doesNotMatch(email.html, /<img/);
  assert.match(email.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(email.subject, /^RAHY · Cliente nuevo:/);
});

test('new order alerts summarize products and total without the customer prefix twice', () => {
  const alert = newOrderAlert({id: '701500', full_name: 'Ana\nPérez', total_cents: 11900, items_json: JSON.stringify([{quantity: 1, model: 'MAXUS CARUBI', color: 'Negro', size: 37}])}, now);
  assert.equal(alert.subject, 'Pedido nuevo 701500: Ana Pérez');
  const lines = Object.fromEntries(alert.lines);
  assert.match(lines.Detalle, /^Compró: 1× MAXUS CARUBI · Negro · talla 37/);
  assert.match(lines.Total, /119/);
  assert.equal(alert.href, 'https://rahy-peru.com/admin-pedidos?pedido=701500');
});
