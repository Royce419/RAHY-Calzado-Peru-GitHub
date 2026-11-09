import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createLatestRequestGroup} from "../lib/latest-request.ts";

test("S12-01 a newer read cancels the previous signal and alone may update the view", () => {
  const group = createLatestRequestGroup(20000);
  const first = group.start();
  assert.equal(first.isCurrent(), true);
  const second = group.start();
  assert.equal(first.signal.aborted, true);
  assert.equal(first.isCurrent(), false);
  assert.equal(second.signal.aborted, false);
  assert.equal(second.isCurrent(), true);
  group.cancel();
});

test("S12-02 disposal invalidates a read even when the transport ignores cancellation", async () => {
  const group = createLatestRequestGroup(20000);
  const request = group.start();
  let release;
  const updates = [];
  const work = new Promise(resolve => {release = resolve;}).then(data => {
    if (request.isCurrent()) updates.push(data);
  });
  group.cancel();
  release("late response");
  await work;
  assert.equal(request.signal.aborted, true);
  assert.deepEqual(updates, []);
});

test("S12-03 a timeout remains current so the view can show an error and stop loading", {timeout: 2000}, async () => {
  const group = createLatestRequestGroup(10);
  const request = group.start();
  // AbortSignal.timeout uses an unref'ed timer; keep this test alive until its event.
  const keepAlive = setInterval(() => {}, 1000);
  try {
    await once(request.signal, "abort");
    assert.equal(request.signal.reason.name, "TimeoutError");
    assert.equal(request.isCurrent(), true);
  } finally {
    clearInterval(keepAlive);
    group.cancel();
  }
});

test("S12-04 reads can restart after cleanup without reviving an obsolete response", () => {
  const group = createLatestRequestGroup(20000);
  const old = group.start();
  group.cancel();
  group.cancel();
  const fresh = group.start();
  assert.equal(old.isCurrent(), false);
  assert.equal(fresh.isCurrent(), true);
  assert.equal(fresh.signal.aborted, false);
  group.cancel();
});

test("S12-05 cancelling one panel never cancels another panel's read", () => {
  const meetings = createLatestRequestGroup(20000);
  const files = createLatestRequestGroup(20000);
  const a = meetings.start(), b = files.start();
  meetings.cancel();
  assert.equal(a.isCurrent(), false);
  assert.equal(b.isCurrent(), true);
  assert.equal(b.signal.aborted, false);
  files.cancel();
});
