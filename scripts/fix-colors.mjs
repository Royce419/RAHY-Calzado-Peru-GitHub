import { neon } from "@neondatabase/serverless";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DRY_RUN = process.argv.includes("--dry-run");
const AUDIT = process.argv.includes("--audit");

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

export const PALETTE = [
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

const NEUTRAL = "#c8c8c8";

export function canonicalHex(color) {
  const raw = normalize(color);
  if (!raw) return null;
  if (raw === "NOESPECIFICADO" || /SINCOLOR|SINCOLOR/.test(raw)) return NEUTRAL;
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

async function main() {
  const sql = neon(loadDatabaseUrl());
  const rows = await sql`SELECT id, request_key, items_json FROM rahy_orders`;
  const target = rows.filter((row) => String(row.request_key || "").startsWith("csv-"));

  const mismatches = new Map();
  let noMatch = new Map();
  let updated = 0;
  let fixed = 0;
  const queries = [];

  for (const row of target) {
    let items;
    try { items = JSON.parse(row.items_json); } catch { continue; }
    if (!Array.isArray(items) || !items.length) continue;
    let changed = false;
    for (const item of items) {
      if (!item || typeof item.color !== "string") continue;
      const hex = canonicalHex(item.color);
      if (hex === null) {
        const key = `${item.color} (${item.model})`;
        noMatch.set(key, (noMatch.get(key) || 0) + 1);
        continue;
      }
      if (item.colorHex !== hex) {
        const key = `${item.color}  ${item.colorHex} -> ${hex}`;
        mismatches.set(key, (mismatches.get(key) || 0) + 1);
        item.colorHex = hex;
        fixed++;
        changed = true;
      }
    }
    if (changed) {
      updated++;
      if (!DRY_RUN) queries.push(sql`UPDATE rahy_orders SET items_json=${JSON.stringify(items)} WHERE id=${row.id}`);
    }
  }

  if (!DRY_RUN && queries.length) {
    const BATCH = 40;
    for (let i = 0; i < queries.length; i += BATCH) {
      await sql.transaction(queries.slice(i, i + BATCH));
    }
  }

  console.log(`Pedidos revisados: ${target.length}`);
  console.log(`Ítems corregidos (círculo → descripción): ${fixed} en ${updated} pedidos`);
  if (mismatches.size) {
    console.log(`\nCambios (top 40):`);
    for (const [k, n] of [...mismatches.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
      console.log(`  ${String(n).padStart(4)}  ${k}`);
    }
  }
  if (noMatch.size) {
    console.log(`\nColores sin correspondencia (sin corregir):`);
    for (const [k, n] of [...noMatch.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)) {
      console.log(`  ${String(n).padStart(4)}  ${k}`);
    }
  }
  console.log(DRY_RUN ? "\nSolo análisis (--dry-run)." : "\nListo. Refresca /admin-pedidos.");
}

if (!AUDIT) {
  main().catch((cause) => {
    console.error("\nError:", cause?.message || cause);
    process.exit(1);
  });
}