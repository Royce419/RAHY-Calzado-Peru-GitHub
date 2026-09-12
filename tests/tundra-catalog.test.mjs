import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: name => {
    assert.ok(dependencies[name], `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return exports;
}
const tundra = load("../lib/tundra-catalog.ts");
const dependencies = { "./tundra-catalog": tundra };
const { catalogPrice, baseProductId } = load("../lib/catalog-prices.ts", dependencies);
const { manualOrderCatalog } = load("../lib/manual-order-catalog.ts", dependencies);

test("TUNDRA variants retain their own product and discounted checkout price", () => {
  for (const id of [178, 5560, 5561, 5562, 5563, 5564]) {
    assert.equal(baseProductId(id), 178);
    assert.equal(catalogPrice(id), 189);
  }
  assert.equal(tundra.tundraCatalog.originalPrice, 199);
  assert.equal(baseProductId(5520), 176);
  assert.equal(baseProductId(6540), 177);
  assert.equal(baseProductId(2400), 20);
});

test("manual orders offer all six TUNDRA colors with existing photos", () => {
  const product = manualOrderCatalog.find(item => item.id === 178);
  assert.equal(product.model, "TUNDRA");
  assert.equal(product.gender, "Hombre");
  assert.equal(product.category, "Construcción");
  assert.equal(product.price, 189);
  assert.equal(product.colors.length, 6);
  assert.equal(product.colors.at(-1).name, "Nuez");
  for (const color of product.colors) {
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
  }
});
