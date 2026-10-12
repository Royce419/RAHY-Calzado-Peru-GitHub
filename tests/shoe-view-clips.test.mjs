import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const clips = JSON.parse(fs.readFileSync('lib/shoe-view-clips.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('lib/generated-shoe-views.json', 'utf8'));
test('every registered atlas has valid display crops for its four views', () => {
  for (const { atlas } of Object.values(entries)) {
    assert.equal(clips[atlas]?.length, 4, atlas);
    for (const [top, right, bottom, left] of clips[atlas]) {
      assert.ok([top, right, bottom, left].every(value => value >= 0 && value < 100), atlas);
      assert.ok(top + bottom < 100 && left + right < 100, atlas);
    }
  }
});
test('ECOT brown hides the lateral toe from the front and the sole from the heel', () => {
  const frames = clips['/catalog/hombre-vistas/5624-v1.png'];
  assert.ok(frames[1][3] > 9);
  assert.ok(frames[2][1] > 0);
});
