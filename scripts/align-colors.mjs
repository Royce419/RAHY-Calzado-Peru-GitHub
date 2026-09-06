import { neon } from "@neondatabase/serverless";
import { manualOrderCatalog } from "../lib/manual-order-catalog.ts";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DRY_RUN = process.argv.includes("--dry-run");

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = fileURLToPath(new URL("../.env.local", import.meta.url));
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split("\n")) {
      const match = /^\s*DATABASE_URL\s*=\s*(.*)\s*$/.exec(line);
      if (match) return match[1].replace(/^["']|["']$/g, "").trim();
    }
  }
  throw new Error("Falta DATABASE_URL (variable de entorno o .env.local).");
}

function normalize(value) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function stripQuery(url) {
  return String(url || "").split("?")[0];
}

const PALETTE = [
  { hex: "#315b86", keys: ["AZUL"] },
  { hex: "#92b6d9", keys: ["AZULINO", "AZULIN", "CELEST", "SKY"] },
  { hex: "#4e7a3a", keys: ["VERD", "GREEN"] },
  { hex: "#a8b83a", keys: ["VERDELIMON", "LIMON"] },
  { hex: "#59613a", keys: ["CAMUF", "CAMO", "OLIV", "VERDEOLIVO"] },
  { hex: "#e5ae21", keys: ["AMARILL", "YELLOW", "DORAD"] },
  { hex: "#e66f32", keys: ["NARANJ", "ORANGE"] },
  { hex: "#b3222a", keys: ["ROJ", "RED", "BORDO", "GUINDA", "VINO", "BURDE"] },
  { hex: "#d07f84", keys: ["ROS", "PINK"] },
  { hex: "#242424", keys: ["NEGR", "BLACK"] },
  { hex: "#e7e4df", keys: ["BLANC", "WHITE"] },
  { hex: "#f1e8d8", keys: ["HUES", "BONE"] },
  { hex: "#f5f0e8", keys: ["MARFIL"] },
  { hex: "#9a6a45", keys: ["HABAN", "TOBACCO"] },
  { hex: "#704e3d", keys: ["MARR", "CAFE", "CASTA", "NUEZ", "CHOC", "COCO", "CACAO", "MADER", "TOFFY", "ALAMO", "BROWN"] },
  { hex: "#8a684f", keys: ["VISCACHA"] },
  { hex: "#666a6d", keys: ["PLOM", "GRIS", "GRAY", "GREY"] },
  { hex: "#d8d8d6", keys: ["GRISCLARO", "PLOMOCLARO"] },
  { hex: "#cbb994", keys: ["BEIG", "BEIS"] },
  { hex: "#efe6d2", keys: ["CREMA", "CREAM"] },
  { hex: "#b58a54", keys: ["ARENA", "SAND"] },
  { hex: "#b49ac4", keys: ["LILA"] },
  { hex: "#7b5e9e", keys: ["MORAD", "PURP"] },
];

function tonesOf(value) {
  const norm = normalize(value);
  const tones = new Set();
  for (const { keys } of PALETTE) {
    const matched = keys.find((key) => norm.includes(key));
    if (matched) tones.add(matched);
  }
  return tones;
}

function canonicalHex(color) {
  const raw = normalize(color);
  if (!raw) return null;
  let best = null;
  for (const { hex, keys } of PALETTE) {
    for (const key of keys) {
      const idx = raw.indexOf(key);
      if (idx === -1) continue;
      if (!best || idx < best.idx || (idx === best.idx && key.length > best.len)) {
        best = { hex, idx, len: key.length };
      }
    }
  }
  return best ? best.hex : null;
}

const productById = new Map(manualOrderCatalog.map((p) => [p.id, p]));

function matchVariant(product, colorText) {
  const raw = normalize(colorText);
  if (!raw || raw === "NOESPECIFICADO") return null;
  const exact = product.colors.find((v) => normalize(v.name) === raw);
  if (exact) return exact;
  const rawTones = tonesOf(raw);
  if (!rawTones.size) return null;
  if (rawTones.size === 1) {
    const tone = [...rawTones][0];
    const withTone = product.colors.filter((v) => tonesOf(v.name).has(tone));
    if (!withTone.length) return null;
    const pure = withTone.filter((v) => tonesOf(v.name).size === 1);
    if (pure.length === 1) return pure[0];
    if (pure.length > 1) return pure.find((v) => normalize(v.name).startsWith(tone)) || pure[0];
    if (tone === "AMARILL") {
      const multicolor = withTone.find((v) => normalize(v.name).includes("MULTICOLOR"));
      if (multicolor) return multicolor;
    }
    withTone.sort((a, b) => normalize(a.name).length - normalize(b.name).length);
    return withTone[0];
  }
  const sameSet = product.colors.filter((v) => {
    const variantTones = tonesOf(v.name);
    if (variantTones.size !== rawTones.size) return false;
    for (const tone of rawTones) if (!variantTones.has(tone)) return false;
    return true;
  });
  if (sameSet.length) {
    sameSet.sort((a, b) => normalize(a.name).length - normalize(b.name).length || a.image.localeCompare(b.image));
    return sameSet[0];
  }
  return null;
}

async function main() {
  const sql = neon(loadDatabaseUrl());
  const rows = await sql`SELECT id, request_key, items_json FROM rahy_orders`;
  const target = rows.filter((row) => String(row.request_key || "").startsWith("csv-"));

  let changedOrders = 0;
  let changedItems = 0;
  let readyItems = 0;
  let unmatched = 0;
  const lines = [];
  const queries = [];

  for (const row of target) {
    let items;
    try { items = JSON.parse(row.items_json); } catch { continue; }
    if (!Array.isArray(items) || !items.length) continue;

    let changed = false;
    for (const item of items) {
      if (!item || !item.productId) continue;
      const product = productById.get(item.productId);
      if (!product || !product.colors.length) continue;
      const variant = matchVariant(product, item.color);
      if (!variant) { unmatched++; continue; }
      const image = variant.image || product.image;
      if (stripQuery(image) === stripQuery(item.image)) { readyItems++; continue; }
      const hex = canonicalHex(item.color) || variant.hex || item.colorHex;
      changed = true;
      changedItems++;
      if (lines.length < 40) {
        const painted = (value) => value || "(sin foto)";
        lines.push(`${row.id} · ${product.code} ${product.model} · '${item.color}' @ ${painted(item.image)} -> @ ${painted(image)} · círculo ${item.colorHex || "-"} -> ${hex}`);
      }
      item.image = image;
      item.colorHex = hex;
    }
    if (changed) {
      changedOrders++;
      if (!DRY_RUN) queries.push(sql`UPDATE rahy_orders SET items_json=${JSON.stringify(items)} WHERE id=${row.id}`);
    }
  }

  if (!DRY_RUN && queries.length) {
    const BATCH = 40;
    for (let i = 0; i < queries.length; i += BATCH) {
      await sql.transaction(queries.slice(i, i + BATCH));
    }
  }

  console.log(`Pedidos: ${target.length} · con cambios: ${changedOrders} · ítems realineados: ${changedItems} · ya consistentes: ${readyItems} · sin variante encontrada: ${unmatched}`);
  if (lines.length) {
    console.log("\nEjemplos de cambios:");
    for (const line of lines) console.log(`  ${line}`);
  }
  if (unmatched) console.log(`\nNota: ${unmatched} ítems sin variante coincidente mantienen su foto/círculo actuales.`);
  console.log(DRY_RUN ? "\nSolo análisis (--dry-run)." : "\nListo. Refresca /admin-pedidos.");
}

main().catch((cause) => {
  console.error("\nError:", cause?.message || cause);
  process.exit(1);
});