import assert from 'node:assert/strict';
import test from 'node:test';
import { scheduleStoreScroll } from '../lib/store-navigation.ts';

test('mobile navigation measures the closed header and newly rendered destination', () => {
  const frames = new Map();
  const scrolls = [];
  let nextFrame = 0, headerBottom = 360, targetTop = 1200, reduced = false;
  let revealed = false;
  const oldWindow = globalThis.window, oldDocument = globalThis.document;
  globalThis.window = {
    requestAnimationFrame: fn => { frames.set(++nextFrame, fn); return nextFrame; },
    cancelAnimationFrame: id => frames.delete(id),
    scrollY: 200,
    scrollTo: options => scrolls.push(options),
    matchMedia: () => ({matches: reduced}),
  };
  globalThis.document = {
    getElementById: () => ({
      getBoundingClientRect: () => ({top: targetTop}),
      querySelectorAll: () => [{classList: {add: () => { revealed = true; }}}],
    }),
    querySelector: () => ({getBoundingClientRect: () => ({bottom: headerBottom})}),
  };
  const tick = () => {
    const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn());
  };
  try {
    scheduleStoreScroll('catalogo');
    assert.equal(scrolls.length, 0);
    tick();
    assert.equal(scrolls.length, 0);
    headerBottom = 64; targetTop = 900;
    tick();
    assert.deepEqual(scrolls.pop(), {top: 1024, left: 0, behavior: 'smooth'});
    assert.equal(revealed, true);

    // Rapidly switching to another category cancels the older destination.
    const cancel = scheduleStoreScroll('catalogo');
    tick(); cancel();
    reduced = true;
    scheduleStoreScroll('productos'); tick(); tick();
    assert.deepEqual(scrolls, [{top: 1024, left: 0, behavior: 'auto'}]);
    scrolls.length = 0;

    // Pressing the same destination again must still navigate.
    scheduleStoreScroll('catalogo'); tick(); tick();
    assert.equal(scrolls.length, 1);
    scheduleStoreScroll('inicio'); tick(); tick();
    assert.equal(scrolls.at(-1).top, 0);
  } finally {
    globalThis.window = oldWindow;
    globalThis.document = oldDocument;
  }
});
