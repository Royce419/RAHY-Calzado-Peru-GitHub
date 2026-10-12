import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitFromPointer, orbitFromDrag, orbitFramePosition } from '../lib/ai-shoe-orbit.ts';

test('mouse reaches every horizontal and vertical view, including complete top and bottom', () => {
  const frames = new Set();
  for (let row = 0; row < 6; row++) for (let col = 0; col < 6; col++) {
    const orbit = orbitFromPointer(col * 50 + 25, row * 50 + 25, 300, 300);
    frames.add(orbit.elevation * 6 + orbit.angle);
  }
  assert.equal(frames.size, 36);
  assert.deepEqual(orbitFromPointer(0, 0, 300, 300), {angle: 0, elevation: 5});
  assert.deepEqual(orbitFromPointer(300, 300, 300, 300), {angle: 5, elevation: 0});
  assert.equal(orbitFramePosition(0), '0% 0%');
  assert.equal(orbitFramePosition(35), '100% 100%');
});
test('touch drag wraps around the shoe and tilts between sole and top', () => {
  assert.deepEqual(orbitFromDrag(0, 3, -32, 120), {angle: 5, elevation: 0});
  assert.deepEqual(orbitFromDrag(5, 3, 32, -80), {angle: 0, elevation: 5});
});

test('rendering selects one crisp frame and follows the shortest path around the shoe', async () => {
  const { orbitFrame, smoothOrbitStep, continuousOrbitFromPointer, continuousOrbitFromDrag } = await import('../lib/ai-shoe-orbit.ts');
  assert.equal(orbitFrame(5.5, 3.5), 24);
  for (let angle = -6; angle <= 12; angle += .07) {
    for (let elevation = -1; elevation <= 6; elevation += .13) {
      const tile = orbitFrame(angle, elevation);
      assert.ok(Number.isInteger(tile) && tile >= 0 && tile < 36);
    }
  }
  const next = smoothOrbitStep({angle: 5.9, elevation: 3}, {angle: .1, elevation: 5}, 16);
  assert.ok(next.angle > 5.9 || next.angle < .1);
  assert.ok(next.elevation > 3 && next.elevation < 5);
  assert.equal(orbitFrame(0, 5), 30);
  assert.equal(orbitFrame(5.99, 0), 0);
  const pointer = continuousOrbitFromPointer(110,100,300,300);
  assert.ok(pointer.angle > 2 && pointer.angle < 3);
  const drag = continuousOrbitFromDrag(0,3,1,1);
  assert.ok(drag.angle > 0 && drag.angle < 1);
  assert.ok(drag.elevation < 3 && drag.elevation > 2);
});
