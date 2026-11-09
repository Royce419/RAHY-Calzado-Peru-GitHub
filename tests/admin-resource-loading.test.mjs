import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {createRequire} from "node:module";
import vm from "node:vm";
import ts from "typescript";
import {tsLoader} from "./helpers/load-ts.mjs";

const nativeRequire = createRequire(import.meta.url);
const root = process.env.RAHY_SOURCE_ROOT || process.cwd();
const flush = () => new Promise(done => setImmediate(done));
const rooms = [{id: "equipo", name: "Equipo", description: "Equipo de pruebas"}];
const panels = [
  {name: "meetings", file: "app/admin-pedidos/llamadas/CallCenter.tsx", button: "Actualizar reuniones", data: {meetings: []}, props: {rooms, isHost: true, initialRoomId: "equipo"}},
  {name: "files", file: "app/admin-pedidos/llamadas/TeamFiles.tsx", button: "Actualizar", data: {items: [], nextCursor: null}, props: {}},
  {name: "consumption", file: "app/administrador/DatabaseConsumption.tsx", button: "Actualizar consumo", data: {configured: false, report: null}, props: {}},
];

function text(node) {
  if (node == null || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(text).join("");
  return typeof node === "object" ? text(node.props?.children) : String(node);
}
function find(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(item => find(item, predicate));
  if (!tree || typeof tree !== "object") return [];
  return [...(predicate(tree) ? [tree] : []), ...find(tree.props?.children, predicate)];
}

// Controlled hooks exercise real component callbacks and asynchronous transitions.
// They do not simulate DOM layout, a browser, or React's complete scheduler.
function mount(panel) {
  const states = [], effects = [], requests = [];
  let cursor = 0, writes = 0, collecting = true;
  const react = {
    useState(initial) {
      const slot = cursor++;
      if (!(slot in states)) states[slot] = typeof initial === "function" ? initial() : initial;
      return [states[slot], next => {writes++; states[slot] = typeof next === "function" ? next(states[slot]) : next;}];
    },
    useRef(initial) {
      const slot = cursor++;
      if (!(slot in states)) states[slot] = {current: initial};
      return states[slot];
    },
    useCallback: fn => fn,
    useEffect: fn => {if (collecting) effects.push(fn);},
  };
  const source = readFileSync(resolve(root, panel.file), "utf8");
  const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true}}).outputText;
  const componentModule = {exports: {}};
  vm.runInNewContext(code, {module: componentModule, exports: componentModule.exports, AbortController, AbortSignal, console,
    fetch(url, options) {
      let accept, reject;
      const promise = new Promise((a, r) => {accept = a; reject = r;});
      requests.push({url, options, accept, reject});
      return promise;
    },
    require(name) {
      if (name === "react") return react;
      if (name.endsWith(".css")) return {};
      if (name.startsWith(".")) return tsLoader()(resolve(root, panel.file, "..", name + ".ts"));
      return nativeRequire(name);
    },
  }, {filename: panel.file});
  const render = () => {cursor = 0; return componentModule.exports.default(panel.props);};
  render(); collecting = false;
  let cleanup = effects[0]();
  return {
    requests, render,
    get writes() {return writes;},
    button(label = panel.button) {return find(render(), n => n.type === "button" && text(n) === label)[0];},
    alerts() {return find(render(), n => n.props?.role === "alert");},
    respond(index, data = panel.data, ok = true) {requests[index].accept({ok, json: async () => data});},
    unmount() {cleanup?.();},
    replayEffect() {cleanup?.(); cleanup = effects[0]();},
  };
}

for (const [index, panel] of panels.entries()) {
  test(`S12-${String(6 + index * 4).padStart(2, "0")} ${panel.name} starts loading without synchronous state updates in its effect`, async t => {
    const view = mount(panel); t.after(() => view.unmount());
    assert.equal(view.writes, 0);
    assert.equal(view.requests.length, 1);
    assert.equal(view.requests[0].options.cache, "no-store");
    view.respond(0); await flush();
    assert.equal(view.button().props.disabled, false);
    assert.equal(view.alerts().length, 0);
  });

  test(`S12-${String(7 + index * 4).padStart(2, "0")} ${panel.name} clears an HTTP error and recovers on manual retry`, async t => {
    const view = mount(panel); t.after(() => view.unmount());
    view.respond(0, {error: "Controlled HTTP failure"}, false); await flush();
    assert.equal(view.alerts().length, 1);
    view.button().props.onClick();
    assert.equal(view.requests.length, 2);
    assert.equal(view.alerts().length, 0);
    assert.equal(find(view.render(), n => n.type === "button")[0].props.disabled, true);
    view.respond(1); await flush();
    assert.equal(view.button().props.disabled, false);
    assert.equal(view.alerts().length, 0);
  });

  test(`S12-${String(8 + index * 4).padStart(2, "0")} ${panel.name} ignores a manual response after unmount`, async () => {
    const view = mount(panel);
    view.respond(0); await flush();
    view.button().props.onClick();
    const before = view.writes;
    view.unmount();
    assert.equal(view.requests[1].options.signal.aborted, true);
    view.respond(1); await flush();
    assert.equal(view.writes, before);
  });

  test(`S12-${String(9 + index * 4).padStart(2, "0")} ${panel.name} ignores an obsolete rejection after effect cleanup and restart`, async t => {
    const view = mount(panel); t.after(() => view.unmount());
    view.replayEffect();
    assert.equal(view.requests[0].options.signal.aborted, true);
    view.respond(1); await flush();
    const before = view.writes;
    view.requests[0].reject(new Error("Obsolete request")); await flush();
    assert.equal(view.writes, before);
    assert.equal(view.alerts().length, 0);
    assert.equal(view.button().props.disabled, false);
  });
}

test("S12-18 file pagination encodes its cursor and appends overlapping records only once", async t => {
  const view = mount(panels[1]); t.after(() => view.unmount());
  const item = id => ({id, authorName: `Author ${id}`, createdAt: "2026-11-08T12:00:00Z", message: `Message ${id}`});
  view.respond(0, {items: [item("a")], nextCursor: "cursor/+?"}); await flush();
  view.button("Ver envíos anteriores").props.onClick();
  assert.equal(view.requests[1].url, "/api/admin/team-files?before=cursor%2F%2B%3F");
  view.respond(1, {items: [item("a"), item("b")], nextCursor: null}); await flush();
  assert.equal(find(view.render(), n => n.type === "li").length, 2);
  assert.equal(find(view.render(), n => n.type === "button" && text(n) === "Ver envíos anteriores").length, 0);
  assert.equal(view.alerts().length, 0);
});
