// Temporary compatibility fix for Next.js 16.4 until OpenNext PR #1356 ships:
// https://github.com/opennextjs/opennextjs-cloudflare/pull/1356
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

const require = createRequire(import.meta.url);
const packageRoot = resolve(dirname(require.resolve("@opennextjs/cloudflare")), "../..");
const file = resolve(packageRoot, "dist/cli/build/patches/plugins/load-manifest.js");
const source = readFileSync(file, "utf8");
const original = "**/{*-manifest,required-server-files,prefetch-hints}.json";
const patched = "**/{*-manifest,required-server-files,prefetch-hints,preview-props}.json";
if (source.includes(patched)) {
  console.log("OpenNext preview-props compatibility fix already applied.");
} else if (source.includes(original)) {
  writeFileSync(file, source.replace(original, patched));
  console.log("Applied OpenNext preview-props compatibility fix.");
} else {
  throw new Error("OpenNext manifest loader changed; review the compatibility fix before building.");
}
