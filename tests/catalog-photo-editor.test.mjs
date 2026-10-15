import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanCatalogBackground, catalogSubjectBounds} from '../lib/catalog-photo-editor.ts';

test('cleans connected background while preserving enclosed details with the same color', () => {
  const size = 100, pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const shoe = x >= 20 && x <= 80 && y >= 30 && y <= 70;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = shoe ? 30 : 180;
  }
  const detail = (50 * size + 50) * 4;
  pixels[detail] = pixels[detail + 1] = pixels[detail + 2] = 180;
  const result = cleanCatalogBackground(pixels, size, size, 20);
  assert.equal(result[3], 0);
  assert.equal(result[detail + 3], 255);
  assert.equal(result[(40 * size + 30) * 4 + 3], 255);
  assert.equal(pixels[3], 255, 'original remains available to undo');
  assert.deepEqual(catalogSubjectBounds(result, size, size), {left: 16, top: 26, right: 84, bottom: 74});
});
test('reports an empty subject instead of publishing an empty image', () => {
  assert.throws(() => catalogSubjectBounds(new Uint8ClampedArray(400).fill(255), 10, 10), /No se distingue/);
});
