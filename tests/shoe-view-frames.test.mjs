import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shoeFrameStyle } from '../lib/shoe-view-frame.ts';
const frames = JSON.parse(fs.readFileSync('lib/shoe-view-frames.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('lib/generated-shoe-views.json', 'utf8'));
test('all registered views fit completely with equal margins around the product', () => {
  for (const { atlas } of Object.values(entries)) {
    assert.equal(frames[atlas]?.length, 4, atlas);
    for (let tile = 1; tile < 4; tile++) {
      const [x,y,w,h] = frames[atlas][tile];
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= 1 && y+h <= 1, atlas);
      const style = shoeFrameStyle(atlas,tile);
      const dw = parseFloat(style.width), dh = parseFloat(style.height);
      assert.ok(Math.abs(Math.max(dw,dh)-90) < .00001, atlas);
      assert.ok(Math.abs(dw/dh-w/h) < .00001, atlas);
      assert.ok(Math.abs(parseFloat(style.backgroundPosition)*(1-w)/100-x) < .00001, atlas);
    }
  }
});
test('ECOT sole includes the heel extending across the atlas midpoint', () => {
  const atlas = '/catalog/hombre-vistas/5624-v1.webp';
  const [x,y,w,h] = frames[atlas][3];
  assert.ok(x < .5);
  assert.ok(x+w > .97);
  assert.ok(y > .6 && h < .3);
});
test('white uppers and white heel soles remain inside the frame', () => {
  for (const id of [20, 176]) {
    const views = frames[`/catalog/hombre-vistas/${id}-v1.webp`];
    assert.ok(views[1][1] < .08, `Missing white upper: ${id}`);
    assert.ok(views[1][3] > .38, `Incomplete front: ${id}`);
    assert.ok(views[2][3] > .4, `Incomplete heel: ${id}`);
  }
  for (const id of [34, 2222, 2342]) {
    const [, y, , height] = frames[`/catalog/hombre-vistas/${id}-v1.webp`][2];
    assert.ok(y + height > .92, `Missing heel sole: ${id}`);
  }
});
