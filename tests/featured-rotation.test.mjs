import test from "node:test";
import assert from "node:assert/strict";
import {featuredRotationIndex, millisecondsUntilFeaturedRotation, rotatingFeaturedSelection} from "../lib/featured-rotation.ts";

test("featured models change every three Peru calendar days", () => {
  assert.equal(featuredRotationIndex(Date.parse("2026-11-12T05:00:00Z")), 0);
  assert.equal(featuredRotationIndex(Date.parse("2026-11-15T04:59:59Z")), 0);
  assert.equal(featuredRotationIndex(Date.parse("2026-11-15T05:00:00Z")), 1);
  assert.equal(millisecondsUntilFeaturedRotation(Date.parse("2026-11-14T05:00:00Z")), 24 * 60 * 60 * 1000);
});

test("consecutive rotations show other models and alternate men and women", () => {
  const products = [
    ...Array.from({length: 9}, (_, index) => ({key:`h-${index}`, gender:"Hombre", featured:index < 2})),
    ...Array.from({length: 9}, (_, index) => ({key:`d-${index}`, gender:"Dama", featured:index < 2})),
  ];
  const first = rotatingFeaturedSelection(products, 0);
  const second = rotatingFeaturedSelection(products, 1);
  assert.equal(first.length, 5);
  assert.equal(first.filter((product) => product.gender === "Hombre").length, 3);
  assert.equal(first.filter((product) => product.gender === "Dama").length, 2);
  assert.equal(second.filter((product) => product.gender === "Hombre").length, 2);
  assert.equal(second.filter((product) => product.gender === "Dama").length, 3);
  assert.deepEqual(first.map((product) => product.key).filter((key) => second.some((product) => product.key === key)), []);
});
