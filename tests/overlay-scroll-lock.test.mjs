import assert from 'node:assert/strict';
import test from 'node:test';
import {watchOverlayScroll} from '../lib/overlay-scroll-lock.ts';

function environment(t) {
  let notify;
  let overlays = 0;
  let queriedSelector = '';
  const values = new Map([['position', ['relative', '']], ['top', ['3px', 'important']]]);
  const attributes = new Set();
  const calls = [];
  let disconnected = false;
  const previousObserver = globalThis.MutationObserver;
  t.after(() => { if (previousObserver) globalThis.MutationObserver = previousObserver; else delete globalThis.MutationObserver; });
  globalThis.MutationObserver = class {
    constructor(callback) { notify = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  const document = {
    querySelector: selector => {
      queriedSelector = selector;
      return overlays > 0 ? {} : null;
    },
    body: {style: {
      getPropertyValue: key => values.get(key)?.[0] ?? '',
      getPropertyPriority: key => values.get(key)?.[1] ?? '',
      setProperty: (key, value, priority) => values.set(key, [value, priority]),
      removeProperty: key => values.delete(key),
    }},
    documentElement: {
      setAttribute: key => attributes.add(key),
      removeAttribute: key => attributes.delete(key),
    },
  };
  const view = {scrollX: 0, scrollY: 1240, scrollTo: options => calls.push(options)};
  return {document, view, values, attributes, calls,
    change(count) { overlays = count; notify(); },
    queriedSelector: () => queriedSelector,
    disconnected: () => disconnected,
  };
}

test('navigation disclosures never freeze the document scroll', t => {
  const env = environment(t);
  const stop = watchOverlayScroll(env.document, env.view);
  assert.doesNotMatch(env.queriedSelector(), /mobileMenuOpen|megaMenuBackdrop|categoryMegaMenu/);
  assert.match(env.queriedSelector(), /dialog\[open\]|aria-modal|cart\.show/);
  assert.equal(env.values.get('position')[0], 'relative');
  stop();
});

test('nested panels retain the initial position until the final panel closes', t => {
  const env = environment(t);
  const stop = watchOverlayScroll(env.document, env.view);
  assert.equal(env.values.get('position')[0], 'relative');
  env.change(1);
  assert.equal(env.values.get('position')[0], 'fixed');
  assert.equal(env.values.get('top')[0], '-1240px');
  env.view.scrollY = 0;
  env.change(2);
  env.change(1);
  assert.equal(env.values.get('position')[0], 'fixed');
  assert.equal(env.calls.length, 0);
  env.change(0);
  assert.deepEqual(env.calls, [{left: 0, top: 1240, behavior: 'instant'}]);
  assert.deepEqual(env.values.get('top'), ['3px', 'important']);
  assert.equal(env.values.get('position')[0], 'relative');
  assert.equal(env.values.has('overflow'), false);
  assert.equal(env.attributes.size, 0);
  stop();
  assert.equal(env.calls.length, 1);
});

test('cleanup releases an active lock and subsequent openings capture a new position', t => {
  const env = environment(t);
  const stop = watchOverlayScroll(env.document, env.view);
  env.change(1);
  env.change(0);
  env.view.scrollY = 480;
  env.change(1);
  assert.equal(env.values.get('top')[0], '-480px');
  stop();
  assert.equal(env.disconnected(), true);
  assert.deepEqual(env.calls.at(-1), {left: 0, top: 480, behavior: 'instant'});
  assert.equal(env.values.get('position')[0], 'relative');
});
