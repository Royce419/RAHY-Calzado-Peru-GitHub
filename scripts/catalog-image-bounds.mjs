// Read-only image analysis: record the shoe's framing without changing source photos.
// Run again after adding catalog photos: node scripts/catalog-image-bounds.mjs
import sharp from "sharp";
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

// Optional: read committed originals from Git when macOS has offloaded local files.
const fromGit = process.argv.includes("--from-git");

const root = path.resolve("public/catalog");
const bounds = {};
async function visit(directory) {
  console.log(`Measuring ${path.relative(root, directory) || "catalog"}...`);
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { await visit(file); continue; }
    if (!/\.(png|webp|jpe?g)$/i.test(entry.name)) continue;
    let input = file;
    if (fromGit) {
      try { input = execFileSync("git", ["show", `HEAD:${path.relative(process.cwd(), file)}`], { maxBuffer: 30 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }); }
      catch { /* New uncommitted photos are read from the workspace. */ }
    }
    const { data, info } = await sharp(input).rotate().flatten({ background: "#fff" })
      .resize(240, 240, { fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    const dark = (x, y) => {
      const offset = (y * width + x) * channels;
      return Math.min(data[offset], data[offset + 1], data[offset + 2]) < 220;
    };
    // Only frame isolated products on a light background, not lifestyle photos.
    const corners = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]];
    if (corners.some(([x, y]) => dark(x, y))) continue;
    const columns = new Uint16Array(width), rows = new Uint16Array(height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (dark(x, y)) { columns[x]++; rows[y]++; }
    }
    const xs = [...columns.keys()].filter(x => columns[x] >= 3);
    const ys = [...rows.keys()].filter(y => rows[y] >= 3);
    if (!xs.length || !ys.length) continue;
    // A little padding retains thin laces, pull tabs and the contact shadow.
    const left = Math.max(0, xs[0] - 5), top = Math.max(0, ys[0] - 5);
    const right = Math.min(width, xs.at(-1) + 6), bottom = Math.min(height, ys.at(-1) + 6);
    const w = right - left, h = bottom - top;
    if (w < width * .15 || h < height * .15) continue;
    bounds[`/catalog/${path.relative(root, file).split(path.sep).join("/")}`] =
      [left / width, top / height, w / width, h / height, w / h].map(n => +n.toFixed(5));
  }
}
await visit(root);
await writeFile("lib/catalog-image-bounds.json", JSON.stringify(bounds) + "\n");
console.log(`Measured ${Object.keys(bounds).length} catalog photos. Originals unchanged.`);
