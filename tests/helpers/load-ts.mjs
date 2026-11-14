import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const nativeRequire = createRequire(import.meta.url);
export function tsLoader(overrides = {}) {
  const cache = new Map();
  function load(filename) {
    filename = resolve(filename);
    if (cache.has(filename)) return cache.get(filename);
    const exports = {}; cache.set(filename, exports);
    const code = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    vm.runInNewContext(code, { exports, module: { exports }, process, Buffer, Request, Response, Headers, FormData, File, URL, URLSearchParams, AbortController, AbortSignal, TextEncoder, TextDecoder, ReadableStream, setTimeout, clearTimeout, crypto, console, fetch: (...args) => globalThis.fetch(...args),
      require(name) {
        if (Object.hasOwn(overrides, name)) return overrides[name];
        if (name.endsWith("/db") && Object.hasOwn(overrides, "db")) return overrides.db;
        if (!name.startsWith(".")) return nativeRequire(name);
        const path = resolve(dirname(filename), name);
        if (existsSync(path) && path.endsWith(".json")) return nativeRequire(path);
        return load(existsSync(path + ".ts") ? path + ".ts" : resolve(path, "index.ts"));
      },
    }, { filename });
    return exports;
  }
  return load;
}
