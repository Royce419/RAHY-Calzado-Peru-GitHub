import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {manualCatalogModels} from '../lib/manual-catalog-models.ts';

function load(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const exports = {};
  vm.runInNewContext(code, {exports, require: name => {
    assert.ok(dependencies[name], `Unexpected dependency: ${name}`);
    return dependencies[name];
  }});
  return exports;
}
const tundra = load('../lib/tundra-catalog.ts');
const {manualOrderCatalog: catalog} = load('../lib/manual-order-catalog.ts', {'./catalog-color': load('../lib/catalog-color.ts'), './k3-catalog': load('../lib/k3-catalog.ts'), './keneddy-catalog': load('../lib/keneddy-catalog.ts'), './botin-versage-556-catalog': load('../lib/botin-versage-556-catalog.ts'), './versage-525-catalog': load('../lib/versage-525-catalog.ts'), './cat-original-catalog': load('../lib/cat-original-catalog.ts'), './maxus-catalog': load('../lib/maxus-catalog.ts'), './ecot-485-catalog': load('../lib/ecot-485-catalog.ts'), './tundra-catalog': tundra, './raptor-dama-catalog': load('../lib/raptor-dama-catalog.ts'), './raptor-pro-dama-catalog': load('../lib/raptor-pro-dama-catalog.ts')});

test('255 D is one model with every original variant available for registration', () => {
  const before = JSON.stringify(catalog);
  const matches = manualCatalogModels(catalog).filter(p => p.code === '255 D');
  assert.equal(matches.length, 1);
  const [model] = matches;
  assert.deepEqual(model.productIds, [37,38,39,40,41,43]);
  assert.equal(model.colors.length, 32);
  assert.equal(new Set(model.colors.map(color => color.label)).size, 32);
  assert.equal(JSON.stringify(catalog), before, 'Grouping must not mutate server catalog or stock keys');
  for (const color of model.colors) {
    const original = catalog.find(p => p.id === color.productId);
    const originalColor = original.colors.find(c => c.name === color.name);
    assert.ok(originalColor, 'Selected color must pass server validation with its original ID');
    assert.equal(originalColor.image, color.image);
    assert.equal(originalColor.hex, color.hex);
    assert.equal(original.price, 149);
  }
});

test('equal color names on distinct designs preserve distinct inventory identities', () => {
  const model = manualCatalogModels(catalog).find(p => p.code === '255 D');
  const pinks = model.colors.filter(c => ['Palo rosa', 'Rosado'].includes(c.name));
  assert.deepEqual(pinks.map(c => c.productId), [37,38]);
  assert.notEqual(pinks[0].image, pinks[1].image);
  assert.notEqual(pinks[0].label, pinks[1].label);
  for (const id of [37,38,39,40,41,43]) {
    assert.equal(manualCatalogModels(catalog).find(p => p.productIds.includes(id)).id, 37);
  }
});

test('same code does not combine different models, genders, categories or prices', () => {
  const product = catalog.find(p => p.id === 37);
  const variants = [product, {...product,id:100,model:'Otro modelo'}, {...product,id:101,gender:'Hombre'}, {...product,id:102,category:'Botines'}, {...product,id:103,price:159}];
  assert.equal(manualCatalogModels(variants).length, 5);
  assert.equal(manualCatalogModels(catalog).filter(p => p.code === '500').length, 1);
  assert.equal(manualCatalogModels(catalog).filter(p => p.code === '255').length, 1);
});

test('Invader I and II share one 500 model while preserving every stock identity', () => {
  const before = JSON.stringify(catalog);
  const models = manualCatalogModels(catalog);
  const model = models.find(p => p.code === '500');
  assert.equal(model.model, 'Invader');
  assert.deepEqual(model.productIds, [26, 27]);
  const originals = catalog.filter(p => [26, 27].includes(p.id));
  assert.equal(model.colors.length, originals.reduce((count, p) => count + p.colors.length, 0));
  assert.equal(new Set(model.colors.map(c => c.label)).size, model.colors.length);
  for (const color of model.colors) {
    const original = originals.find(p => p.id === color.productId);
    const matching = original.colors.find(c => c.name === color.name);
    assert.ok(matching);
    assert.equal(matching.image, color.image);
    assert.equal(original.price, model.price);
  }
  for (const id of [28, 30]) {
    assert.deepEqual(models.find(p => p.productIds.includes(id)).productIds, [id]);
  }
  assert.equal(JSON.stringify(catalog), before);
});


test('083 keeps existing identities, renames beige to Arena and adds black/white without restoring brown/navy', () => {
  assert.equal(catalog.some(p => p.id === 29), false);
  const model = catalog.find(p => p.id === 30);
  assert.equal(model.code, '083');
  assert.equal(model.model, 'CHELSE BOOST');
  assert.equal(model.colors.length, 8);
  assert.equal(model.colors[6].name, "Arena");
  assert.equal(model.colors[6].image, "/catalog/invader-v/beige.png");
  assert.equal(model.colors[7].name, "Negro y blanco");
  assert.equal(model.colors[7].image, "/catalog/invader-v/negro-blanco.webp");
  assert.equal(model.colors.some(c => c.name === "Marrón y azul marino"), false);
  assert.equal(model.colors[0].name, "Negro y rojo");
  assert.equal(model.colors[0].image, "/catalog/hombre-sport-white/p12-v2.webp");
  assert.equal(catalog.filter(p => p.code === '083').length, 1);
});

test('Intruder Dama photo names preserve all 26 existing inventory keys', () => {
  const { intruderDamaPhotoColor, catalogColorName, inventoryColorKey } = load('../lib/catalog-color.ts');
  const ids = [37,39,40,41,43];
  const variants = catalog.filter(p => ids.includes(p.id)).flatMap(p => p.colors.map(c => ({...c, productId:p.id})));
  assert.equal(variants.length,26);
  for (const color of variants) {
    assert.equal(intruderDamaPhotoColor(color.image).name,color.name);
    const original = inventoryColorKey(color.productId,color.name);
    assert.equal(catalogColorName(color.productId,original),color.name);
    assert.equal(catalogColorName(color.productId,color.name),color.name);
    assert.equal(inventoryColorKey(color.productId,original),original);
  }
  for (const [id,oldName,newName] of [[37,'Rosado','Palo rosa'],[39,'Azul','Azulino'],[40,'Camuflado verde','Verde camuflado'],[41,'Negro y blanco','Negro hueso']]) {
    assert.equal(inventoryColorKey(id,newName),oldName);
    assert.equal(catalogColorName(id,oldName),newName);
  }
  assert.equal(intruderDamaPhotoColor('/catalog/dama-intruder-botin/pink.png'),undefined);
  assert.equal(catalogColorName(177,'Rosado'),'Rosado');
});

test('TIM AJA D has eight photo variants and distinct stock for both grey soles', () => {
  const {timAjaDImages,timAjaDPhotoColor,catalogColorName,catalogInputColorName,inventoryColorKey,orderColorName} = load('../lib/catalog-color.ts');
  const product = catalog.find(p => p.id === 45);
  assert.equal(product.model,'TIM AJA D');
  assert.equal(product.code,'AJÁ D');
  assert.deepEqual(Array.from(product.colors,c => c.name),['Rosado','Plomo crepé','Hueso rosa','Negro naranja','Plomo','Plomo lila','Negro hade','Negro rosa']);
  for (const [index,color] of product.colors.entries()) {
    assert.equal(color.image,timAjaDImages[index]);
    assert.equal(timAjaDPhotoColor(color.image).name,color.name);
    assert.ok(readFileSync(new URL('../public'+color.image,import.meta.url)).length);
    assert.equal(catalogInputColorName(45,color.name),color.name);
    assert.equal(catalogColorName(45,inventoryColorKey(45,color.name)),color.name);
    assert.equal(orderColorName(45,color.name,color.image),color.name);
  }
  assert.equal(inventoryColorKey(45,'Plomo crepé'),'Plomo');
  assert.equal(inventoryColorKey(45,'Plomo'),'Plomo suela negra');
  assert.equal(orderColorName(45,'Plomo'), 'Plomo crepé');
  assert.equal(orderColorName(45,'Plomo',timAjaDImages[1]), 'Plomo crepé');
  assert.equal(orderColorName(45,'Plomo',timAjaDImages[4]), 'Plomo');
});
