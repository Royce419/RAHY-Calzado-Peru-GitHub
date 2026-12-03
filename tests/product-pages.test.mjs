import assert from "node:assert/strict";
import test from "node:test";
import { manualOrderCatalog } from "../lib/manual-order-catalog.ts";
import {
  groupProductPages, productIdFromSlug, productJsonLd, productOffer, productPath, safeJsonForScript, slugify,
} from "../lib/product-pages.ts";

const raptor = { id: 185, code: "850 D", model: "RAPTOR CARUBI", gender: "Dama", category: "Industrial dama", price: 119, originalPrice: 229, image: "/catalog/raptor-pro-dama/lila.webp", colors: [{ name: "Lila", hex: "#a08bc0", image: "/catalog/raptor-pro-dama/lila.webp" }] };

test("cada modelo tiene una dirección legible, única y que vuelve a su id", () => {
  assert.equal(slugify("BOTÍN 028 D"), "botin-028-d");
  assert.equal(productPath(raptor), "/modelo/185-raptor-carubi-850-d-dama");
  const paths = manualOrderCatalog.map(productPath);
  assert.equal(new Set(paths).size, paths.length, "dos modelos comparten dirección");
  for (const product of manualOrderCatalog) {
    const slug = productPath(product).slice("/modelo/".length);
    assert.match(slug, /^[a-z0-9-]+$/);
    assert.equal(productIdFromSlug(slug), product.id);
  }
});

test("no repite el código si ya está en el nombre del modelo", () => {
  assert.equal(productPath({ id: 189, code: "028", model: "BOTÍN 028", gender: "Hombre" }), "/modelo/189-botin-028-hombre");
});

test("rechaza direcciones sin id válido", () => {
  for (const slug of ["", "abc", "-5-x", "0-nada", "99999999999-x"]) assert.equal(productIdFromSlug(slug), null);
});

test("el precio muestra el precio anterior solo cuando es mayor", () => {
  assert.deepEqual(productOffer(raptor), { price: 119, before: 229, promotionEndsAt: undefined });
  assert.deepEqual(productOffer({ ...raptor, originalPrice: 119 }), { price: 119, before: undefined, promotionEndsAt: undefined });
});

test("una promoción general activa baja el precio; una limitada a colores no", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const promotion = { price: 99, startsAt: "2026-12-03T00:00:00.000Z", endsAt: "2026-12-04T00:00:00.000Z", colors: [], sizes: [] };
  assert.deepEqual(productOffer({ ...raptor, promotion }, now), { price: 99, before: 119, promotionEndsAt: promotion.endsAt });
  assert.equal(productOffer({ ...raptor, promotion: { ...promotion, colors: ["Lila"] } }, now).price, 119);
});

test("los datos para Google describen el producto en soles", () => {
  const data = productJsonLd(raptor);
  assert.equal(data["@type"], "Product");
  assert.equal(data.sku, "850 D");
  assert.equal(data.offers.priceCurrency, "PEN");
  assert.equal(data.offers.price, "119.00");
  assert.equal(data.offers.url, "https://rahy-peru.com/modelo/185-raptor-carubi-850-d-dama");
  assert.equal(data.image[0], "https://rahy-peru.com/catalog/raptor-pro-dama/lila.webp");
});

test("el JSON incrustado no puede cerrar la etiqueta script", () => {
  const json = safeJsonForScript({ name: "</script><script>alert(1)</script>" });
  assert.doesNotMatch(json, /<\/script/i);
  assert.equal(JSON.parse(json).name, "</script><script>alert(1)</script>");
});

test("los colores registrados como productos aparte comparten una sola página", () => {
  const { pages, canonicalId } = groupProductPages(manualOrderCatalog);
  const intruder = pages.filter((page) => page.code === "255 D" && page.gender === "Dama");
  assert.equal(intruder.length, 1, "INTRUDER DAMA debe tener una sola página");
  assert.equal(canonicalId.get(38), intruder[0].id);
  assert.ok(intruder[0].colors.length > 7, "la página reúne los colores de todas las entradas");
  const names = intruder[0].colors.map((color) => slugify(color.name));
  assert.equal(new Set(names).size, names.length, "un color no se repite con otra foto");
  // Modelos distintos que comparten código (Jaguar y Renur 18K) conservan su página.
  assert.notEqual(canonicalId.get(4), canonicalId.get(9));
  for (const product of manualOrderCatalog) assert.ok(pages.some((page) => page.id === canonicalId.get(product.id)));
});
