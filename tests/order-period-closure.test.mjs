import assert from 'node:assert/strict';
import test from 'node:test';
import { isClosedPeriod, matchesOperationalPeriod } from '../lib/admin-order-view.ts';

test('August closure includes all August 31 in Peru, without closing September orders', () => {
  assert.equal(isClosedPeriod('2026-09-01T04:59:59.999Z'), true);
  assert.equal(isClosedPeriod('2026-09-01T05:00:00Z'), false);
  assert.equal(isClosedPeriod('2025-12-31T12:00:00Z'), true);
  assert.equal(isClosedPeriod('invalid'), false);
});

test('closed orders stay searchable and available by sale date, outside the default panel', () => {
  const old = '2026-09-01T04:30:00Z';
  assert.equal(matchesOperationalPeriod(old, ''), false);
  assert.equal(matchesOperationalPeriod(old, '', '701289'), true);
  assert.equal(matchesOperationalPeriod(old, '2026-08-31'), true);
  assert.equal(matchesOperationalPeriod(old, '2026-09-01'), false);
  assert.equal(matchesOperationalPeriod('2026-09-01T05:00:00Z', ''), true);
});
