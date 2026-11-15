import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCatalogSetting, applyCatalogSettings} from '../lib/catalog-management.ts';
test('price edits require valid money and an original price at least as high as sale price', () => {
  assert.deepEqual(parseCatalogSetting({id: 2, price: '199.50', originalPrice: '220'}), {id: 2, price: 199.5, originalPrice: 220});
  for (const price of [0, -1, 'NaN', '1.234', 100000]) assert.throws(() => parseCatalogSetting({id: 2, price, originalPrice: 220}));
  assert.throws(() => parseCatalogSetting({id: 2, price: 230, originalPrice: 220}));
  assert.throws(() => parseCatalogSetting({id: 2, featured: 'true'}));
  assert.deepEqual(parseCatalogSetting({id: 2, hidden: true}), {id: 2, hidden: true});
  assert.throws(() => parseCatalogSetting({id: 2, hidden: 'true'}));
  assert.throws(() => parseCatalogSetting({id: 2}));
});
test('hidden models disappear from public catalogs but remain available to administration', () => {
  const products = [{id: 2, price: 199}, {id: 3, price: 180}];
  const settings = [{id: 2, hidden: true}];
  assert.deepEqual(applyCatalogSettings(products, settings), [{id: 3, price: 180}]);
  assert.deepEqual(applyCatalogSettings(products, settings, true), [{id: 2, price: 199, hidden: true}, {id: 3, price: 180}]);
});
test('base and new models receive prices, featured selections and reversible deletion', () => {
  const products = [{id: 2, price: 199}, {id: 1000000, price: 180}];
  const settings = [{id: 2, price: 209, originalPrice: 229, featured: true}, {id: 1000000, deleted: true}];
  assert.deepEqual(applyCatalogSettings(products, settings), [{id: 2, price: 209, originalPrice: 229, featured: true}]);
  assert.equal(applyCatalogSettings(products, settings, true).length, 2);
  assert.equal(products[0].price, 199);
  assert.equal(applyCatalogSettings(products, [{id: 1000000, deleted: false}]).length, 2);
});
