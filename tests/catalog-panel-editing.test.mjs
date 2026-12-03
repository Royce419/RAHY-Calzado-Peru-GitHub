import assert from "node:assert/strict";
import test from "node:test";
import { manualOrderCatalog } from "../lib/manual-order-catalog.ts";
import { applyCatalogSettings, parseCatalogSetting } from "../lib/catalog-management.ts";
import { MAX_PUBLISHED_COLORS, parseNewCatalogColors } from "../lib/dynamic-catalog.ts";
import { storeBaseDetails } from "../lib/store-base-products.ts";
import { productOffer } from "../lib/product-pages.ts";

test("los modelos base llevan su precio real y descripción de la tienda", () => {
  const raptor = manualOrderCatalog.find(product => product.code === "850 D");
  const details = storeBaseDetails(raptor.id, raptor.price);
  assert.equal(details.originalPrice, 229);
  assert.ok(details.description.length > 20);
  assert.deepEqual(productOffer({ ...raptor, ...details }), { price: 119, before: 229, promotionEndsAt: undefined });
  // Sin precio tachado, el precio real es el mismo precio de venta.
  assert.equal(storeBaseDetails(raptor.id, 999).originalPrice, 999);
  assert.deepEqual(storeBaseDetails(987654, 50), { originalPrice: 50, description: "" });
  for (const product of manualOrderCatalog) assert.ok(storeBaseDetails(product.id, product.price).originalPrice >= product.price);
});

test("el panel guarda la descripción y vacía vuelve a la original", () => {
  assert.deepEqual(parseCatalogSetting({ id: 5, description: "  Nueva ficha  " }), { id: 5, description: "Nueva ficha" });
  assert.deepEqual(parseCatalogSetting({ id: 5, description: "" }), { id: 5, description: "" });
  assert.throws(() => parseCatalogSetting({ id: 5, description: "x".repeat(1001) }), /1000/);
  assert.throws(() => parseCatalogSetting({ id: 5, description: 7 }), /1000/);
  const products = [{ id: 5, price: 10, description: "Original" }, { id: 6, price: 10, description: "Otra" }];
  const [edited, reverted] = applyCatalogSettings(products, [{ id: 5, description: "Nueva" }, { id: 6, description: "", price: 12 }]);
  assert.equal(edited.description, "Nueva");
  assert.equal(reverted.description, "Otra");
  assert.equal(reverted.price, 12);
});

test("los colores nuevos se validan sin tocar los existentes", () => {
  const existing = [{ name: "Negro" }, { name: "Miel" }];
  const ok = { whiteBackgroundConfirmed: true, colors: [{ name: " Azul ", hex: "#112233" }, { name: "Rojo", hex: "#aa0000" }] };
  assert.deepEqual(parseNewCatalogColors(ok, 2, existing), [{ index: 0, name: "Azul", hex: "#112233" }, { index: 1, name: "Rojo", hex: "#aa0000" }]);
  assert.throws(() => parseNewCatalogColors({ ...ok, whiteBackgroundConfirmed: false }, 2, existing), /fondo blanco/);
  assert.throws(() => parseNewCatalogColors(ok, 3, existing), /una por color/);
  assert.throws(() => parseNewCatalogColors({ ...ok, colors: [{ name: "negro", hex: "#000000" }] }, 1, existing), /ya existe/);
  assert.throws(() => parseNewCatalogColors({ ...ok, colors: [{ name: "A", hex: "#000000" }, { name: "a", hex: "#000000" }] }, 2, []), /ya existe/);
  assert.throws(() => parseNewCatalogColors({ ...ok, colors: [{ name: "Azul", hex: "azul" }] }, 1, existing), /tono/);
  const full = Array.from({ length: MAX_PUBLISHED_COLORS }, (_, i) => ({ name: `C${i}` }));
  assert.throws(() => parseNewCatalogColors({ ...ok, colors: [{ name: "Azul", hex: "#112233" }] }, 1, full), /hasta/);
  assert.ok(MAX_PUBLISHED_COLORS < 100, "las variantes de un modelo no pueden alcanzar el id del siguiente");
});
