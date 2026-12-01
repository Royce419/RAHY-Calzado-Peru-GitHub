import {activePromotion,parsePromotion,PROMOTION_DURATION_MS} from "../lib/promotions.ts";
import {manualOrderCatalog} from "../lib/manual-order-catalog.ts";
import {catalogPrice,baseProductId} from "../lib/catalog-prices.ts";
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
const dependencies = { "./infi-catalog": load("../lib/infi-catalog.ts"), "./botin-028-catalog": load("../lib/botin-028-catalog.ts"), "./k3-catalog": load("../lib/k3-catalog.ts"), "./keneddy-catalog": load("../lib/keneddy-catalog.ts"), "./botin-versage-556-catalog": load("../lib/botin-versage-556-catalog.ts"), "./versage-525-catalog": load("../lib/versage-525-catalog.ts"), "./cat-original-catalog": load("../lib/cat-original-catalog.ts"), "./maxus-catalog": load("../lib/maxus-catalog.ts"), "./ecot-485-catalog": load("../lib/ecot-485-catalog.ts"), "./tundra-catalog": tundra, "./raptor-dama-catalog": load("../lib/raptor-dama-catalog.ts"), "./raptor-pro-dama-catalog": load("../lib/raptor-pro-dama-catalog.ts"), "./raptor-851-dama-catalog": load("../lib/raptor-851-dama-catalog.ts"), "./maxus-886-dama-catalog": load("../lib/maxus-886-dama-catalog.ts"), "./blezz-852-dama-catalog": load("../lib/blezz-852-dama-catalog.ts") };
for (const file of ["tim-tbr-dama-catalog","catalog-color","oufusen-catalog","invader-colors","flex-hombre-colors","crail-low-colors","tim-tbr-colors","botin-intruder-colors","chelse-083-colors","chelse-050-colors","intruder-blanco-rojo"]) dependencies["./"+file]=await import("../lib/"+file+".ts");



test("EQT adds beige and habano after the six existing color identities", () => {
  const product = manualOrderCatalog.find(item => item.id === 12);
  assert.equal(product.code, "505");
  assert.equal(product.price, 169);
  assert.equal(Array.from(product.colors, color => color.name).join(","), "Arena,Negro,Marrón,Plomo,Gris claro,Amarillo,Beige,Habano");
  for (const [index, name] of ["beige", "habano"].entries()) {
    assert.equal(product.colors[6 + index].image, `/catalog/eqt/${name}.webp`);
    assert.ok(existsSync(new URL(`../public${product.colors[6 + index].image}`, import.meta.url)));
    assert.equal(baseProductId(2245 + index), 12);
    assert.equal(catalogPrice(2245 + index), 169);
  }
});

test("RAPTOR dama keeps its own code and discounted price for all variants", () => {
  const { raptorDamaCatalog } = dependencies["./raptor-dama-catalog"];
  const product = manualOrderCatalog.find(item => item.id === raptorDamaCatalog.id);
  assert.equal(product.code, "070 D");
  assert.equal(product.gender, "Dama");
  assert.equal(product.price, 209);
  assert.equal(raptorDamaCatalog.originalPrice, 219);
  assert.equal(new Set(product.colors.map(color => color.name)).size, product.colors.length);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 4000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), 209);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
    assert.equal(color.name, raptorDamaCatalog.colors[index].name);
  });
  assert.equal(catalogPrice(2), 199, "RAPTOR hombre conserva su precio");
});

test("RAPTOR PRO dama offers five colors under 850 D with the discounted checkout price", () => {
  const { raptorProDamaCatalog: catalog } = dependencies["./raptor-pro-dama-catalog"];
  const product = manualOrderCatalog.find(item => item.id === catalog.id);
  assert.equal(product.code, "850 D");
  assert.equal(product.model, "RAPTOR PRO");
  assert.equal(product.gender, "Dama");
  assert.equal(product.price, 209);
  assert.equal(catalog.originalPrice, 219);
  assert.equal(product.colors.length, 5);
  assert.equal(new Set(product.colors.map(color => color.image)).size, 5);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 4000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), 209);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
    assert.equal(color.name, catalog.colors[index].name);
  });
  assert.notEqual(product.id, dependencies["./raptor-dama-catalog"].raptorDamaCatalog.id);
});

test("RAPTOR CARUBI dama 851 D is a separate product from 850 D with its own price and five colors", () => {
  const { raptor851DamaCatalog: catalog } = dependencies["./raptor-851-dama-catalog"];
  const product = manualOrderCatalog.find(item => item.id === catalog.id);
  assert.equal(product.code, "851 D");
  assert.equal(product.model, "RAPTOR CARUBI");
  assert.equal(product.gender, "Dama");
  assert.equal(product.price, 119);
  assert.equal(catalog.originalPrice, 229);
  assert.equal(product.colors.length, 5);
  assert.equal(new Set(product.colors.map(color => color.image)).size, 5);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 4000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), 119);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
    assert.equal(color.name, catalog.colors[index].name);
  });
  const raptorPro = dependencies["./raptor-pro-dama-catalog"].raptorProDamaCatalog;
  assert.notEqual(product.id, raptorPro.id);
  assert.notEqual(product.code, raptorPro.code);
  assert.equal(manualOrderCatalog.filter(item => item.code === "851 D").length, 1);
});

test("MAXUS CARUBI dama 886 D has its own product, discounted price and four colors", () => {
  const { maxus886DamaCatalog: catalog } = dependencies["./maxus-886-dama-catalog"];
  const product = manualOrderCatalog.find(item => item.id === catalog.id);
  assert.equal(product.code, "886 D");
  assert.equal(product.model, "MAXUS CARUBI");
  assert.equal(product.gender, "Dama");
  assert.equal(product.price, 119);
  assert.equal(catalog.originalPrice, 229);
  assert.equal(product.colors.length, 4);
  assert.equal(new Set(product.colors.map(color => color.image)).size, 4);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 4000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), 119);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
  });
  assert.notEqual(product.id, dependencies["./maxus-catalog"].maxusCatalog.id);
  assert.equal(manualOrderCatalog.filter(item => item.code === "886 D").length, 1);
});

test("BLEZZ CARUBI dama 852 D has its own product, discounted price and three colors", () => {
  const { blezz852DamaCatalog: catalog } = dependencies["./blezz-852-dama-catalog"];
  const product = manualOrderCatalog.find(item => item.id === catalog.id);
  assert.equal(product.code, "852 D");
  assert.equal(product.model, "BLEZZ CARUBI");
  assert.equal(product.gender, "Dama");
  assert.equal(product.price, 119);
  assert.equal(catalog.originalPrice, 229);
  assert.equal(product.colors.length, 3);
  assert.equal(new Set(product.colors.map(color => color.image)).size, 3);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 4000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), 119);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)), color.image);
  });
  assert.equal(manualOrderCatalog.filter(item => item.code === "852 D").length, 1);
});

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


test("050 and 030 add Habano without changing their existing color identities", () => {
  for (const [id,code] of [[5,"050"],[8,"030"]]) {
    const product = manualOrderCatalog.find(p => p.id === id);
    assert.equal(product.code, code);
    assert.equal(Array.from(product.colors, c=>c.name).join(","), (id === 5 ? "Arena,Negro,Marrón,Plomo,Gris claro,Amarillo,Habano,Marrón claro,Verde olivo" : "Arena,Negro,Marrón,Plomo,Gris claro,Amarillo,Habano"));
    assert.equal(product.colors.find(color=>color.name=== "Habano").hex, "#b7753c");
    product.colors.forEach(c=>assert.ok(existsSync(new URL(`../public${c.image}`, import.meta.url)), c.image));
  }
});

test("Tacoma offers all four requested colors with distinct photos and valid checkout IDs", () => {
  const product = manualOrderCatalog.find(p=>p.id === 3);
  assert.equal(product.code, "010");
  assert.equal(Array.from(product.colors,c=>c.name).join(","), "Habano,Negro,Marrón claro,Amarillo");
  assert.equal(new Set(product.colors.map(c=>c.image)).size,4);
  product.colors.forEach((c,i)=>{
    assert.ok(existsSync(new URL(`../public${c.image}`, import.meta.url)), c.image);
    assert.equal(catalogPrice(i === 0 ? 3 : 2060+i-1),179);
  });
  assert.equal(catalogPrice(29),undefined);
  assert.equal(catalogPrice(2580),undefined);
});


test("storefront colors, codes and images agree with registration for the corrected models", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const source = page.slice(page.indexOf("const co ="), page.indexOf("function FeaturedProducts"));
  const code = ts.transpileModule(source + "\nglobalThis.result = {ps, productCode, customerColor, variantsFor, pricedProduct};", {compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
  const context = {activePromotion,...Object.assign({},...Object.values(dependencies)),...dependencies["./k3-catalog"],...dependencies["./keneddy-catalog"],...dependencies["./botin-versage-556-catalog"],...dependencies["./versage-525-catalog"],...dependencies["./cat-original-catalog"],...dependencies["./maxus-catalog"],...dependencies["./ecot-485-catalog"], baseProductId, ...tundra, ...dependencies["./raptor-dama-catalog"], ...dependencies["./raptor-pro-dama-catalog"], ...dependencies["./raptor-851-dama-catalog"], ...dependencies["./maxus-886-dama-catalog"], ...dependencies["./blezz-852-dama-catalog"]};
  vm.runInNewContext(code, context);
  const {ps, productCode, customerColor, variantsFor, pricedProduct} = context.result;
  const k3=ps.find(p=>p.id===186);
  const promotion=parsePromotion({price:149,colors:["Negro"],sizes:[38]},manualOrderCatalog.find(p=>p.id===186));
  const promoVariants=variantsFor({...k3,regularPrice:169,promotion});
  const black=promoVariants.find(p=>customerColor(p)==="Negro");
  const other=promoVariants.find(p=>customerColor(p)!=="Negro");
  assert.equal(pricedProduct(black,38).p,149);assert.equal(pricedProduct(black,39).p,169);assert.equal(pricedProduct(other,38).p,169);
  assert.equal(pricedProduct(black,38,Date.parse(promotion.endsAt)).p,169);
  assert.equal(ps.some(p=>baseProductId(p.id) === 29), false);
  assert.equal(new Set(ps.map(p=>p.id)).size, ps.length, "Storefront variant IDs must be unique");
  for (const id of [3,5,8,30,181,183,184,185,186,188,189,190,191,53,111,172]) {
    const product = manualOrderCatalog.find(p=>p.id === id);
    const variants = variantsFor(ps.find(p=>baseProductId(p.id) === id)).filter(variant=>baseProductId(variant.id)===id);
    const expectedColors=id===30?product.colors.slice(1):product.colors;
    assert.equal(variants.length,expectedColors.length);
    variants.forEach((variant,index)=>{
      assert.equal(productCode(variant),product.code);
      assert.equal(customerColor(variant),expectedColors[index].name);
      assert.equal(variant.im.split("?")[0],expectedColors[index].image.split("?")[0]);
      assert.equal(catalogPrice(variant.id),product.price);
    });
  }
});

test("ECOT 485 is a separate model at the same price as ECOT 325, with six available images", () => {
  const product = manualOrderCatalog.find(p => p.code === '485');
  const existing = manualOrderCatalog.find(p => p.id === 11);
  assert.ok(product);
  assert.equal(product.id,181);
  assert.equal(product.model,'ECOT');
  assert.equal(product.price,existing.price);
  assert.equal(product.price,169);
  assert.equal(existing.code,'325');
  assert.equal(product.colors.length,6);
  assert.equal(new Set(product.colors.map(c=>c.name)).size,6);
  assert.equal(new Set(product.colors.map(c=>c.image)).size,6);
  product.colors.forEach((color,index)=>{
    const id=index===0 ? product.id : 2000+product.id*20+index-1;
    assert.equal(baseProductId(id),181);
    assert.equal(catalogPrice(id),169);
    assert.ok(existsSync(new URL(`../public${color.image}`,import.meta.url)),color.image);
    const data=readFileSync(new URL(`../public${color.image}`,import.meta.url));
    assert.equal(data.subarray(0,4).toString(),'RIFF');
    assert.equal(data.subarray(8,12).toString(),'WEBP');
  });
});


test("MAXUS 900 keeps discounted checkout prices and distinct photos for every variant", () => {
  const { maxusCatalog } = dependencies["./maxus-catalog"];
  const product = manualOrderCatalog.find(item => item.id === maxusCatalog.id);
  assert.equal(product.code, "900");
  assert.equal(product.gender, "Hombre");
  assert.equal(product.price, 210);
  assert.equal(maxusCatalog.originalPrice, 220);
  assert.equal(new Set(product.colors.map(color => color.image)).size, product.colors.length);
  product.colors.forEach((color, index) => {
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)));
    const id = index === 0 ? maxusCatalog.id : 2000 + maxusCatalog.id * 20 + index - 1;
    assert.equal(baseProductId(id), maxusCatalog.id);
    assert.equal(catalogPrice(id), 210);
  });
});


test("all CAT originals share store IDs, codes and prices and preserve their catalog photos", () => {
 const originals=dependencies["./cat-original-catalog"].catOriginalProducts;
 assert.equal(originals.length,123);
 for(const original of originals){
  const product=manualOrderCatalog.find(p=>p.id===original.id);
  assert.ok(product);assert.equal(product.category,"Originales CAT");
  assert.equal(product.code,original.d.match(/código\s+([A-Z]*\d[A-Z0-9]*)\b/i)?.[1]||"");
  assert.equal(product.image,original.im);assert.equal(product.price,catalogPrice(original.id));
  assert.ok(existsSync(new URL(`../public${product.image}`,import.meta.url)));
 }
});


for (const [moduleName, exportName, code, model, price, originalPrice, count = 7] of [
  ["versage-525-catalog", "versage525Catalog", "525", "VERSAGE", 159, 179],
  ["k3-catalog", "k3Catalog", "K3", "K3", 169, 189, 5],
  ["keneddy-catalog", "keneddyCatalog", "KENEDDY", "KENEDDY", 179, 199],
  ["botin-versage-556-catalog", "botinVersage556Catalog", "556", "BOTIN VERSAGE", 169, 189],
]) test(`${model} ${code} has ${count} sellable Sport variants at the discounted price and catalog photos`, () => {
  const source = dependencies[`./${moduleName}`][exportName];
  const product = manualOrderCatalog.find(p => p.code === code);
  assert.equal(product.model, model);
  assert.equal(product.category, "Sport");
  assert.equal(product.gender, "Hombre");
  assert.equal(product.price, price);
  assert.equal(source.originalPrice, originalPrice);
  assert.equal(product.colors.length, count);
  assert.equal(new Set(product.colors.map(c => c.image)).size, count);
  for (const [index, color] of product.colors.entries()) {
    const id = index === 0 ? product.id : 2000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.equal(catalogPrice(id), price);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)));
  }
});


test("INFI keeps five distinct colors and the discounted price across checkout variants", () => {
  const source = dependencies["./infi-catalog"].infiCatalog;
  const product = manualOrderCatalog.find(p => p.code === "INFI" && p.gender === "Hombre");
  assert.equal(product.id, source.id);
  assert.equal(product.price, 119);
  assert.equal(source.originalPrice, 229);
  assert.equal(product.colors.length, 5);
  assert.equal(new Set(product.colors.map(c => c.image)).size, 5);
  product.colors.forEach((color, index) => {
    const id = index === 0 ? source.id : 2000 + source.id * 20 + index - 1;
    assert.equal(baseProductId(id), source.id);
    assert.equal(catalogPrice(id), 119);
    assert.ok(existsSync(new URL(`../public${color.image}`, import.meta.url)));
  });
});


test("INFI dama shares photos and prices while keeping separate inventory IDs", () => {
  const { infiCatalog, infiDamaCatalog } = dependencies["./infi-catalog"];
  const product = manualOrderCatalog.find(p => p.id === infiDamaCatalog.id);
  assert.equal(product.gender, "Dama");
  assert.equal(product.code, "INFI");
  assert.equal(product.price, 119);
  assert.equal(infiDamaCatalog.originalPrice, 229);
  assert.deepEqual(Array.from(product.colors, c => c.image), Array.from(infiCatalog.colors, c => c.image));
  product.colors.forEach((color, index) => {
    const id = index === 0 ? product.id : 3000 + product.id * 20 + index - 1;
    assert.equal(baseProductId(id), product.id);
    assert.notEqual(baseProductId(id), infiCatalog.id);
    assert.equal(catalogPrice(id), 119);
  });
});
