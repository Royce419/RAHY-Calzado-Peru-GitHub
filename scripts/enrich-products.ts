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

function normalize(value: string) {
  return String(value || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "").toUpperCase();
}

function isDama(item: { code?: string; model: string }) {
  const model = String(item.model || "").toUpperCase();
  const code = normalize(item.code || "");
  return /DAMA/.test(model) || code.includes("DAMA") || /^[A-Z0-9]+D$/.test(code);
}

const keywordToIds: Array<[RegExp, number[]]> = [
  [/ANTI\s*CLAVO|ANTICLAVO/, [1]],
  [/RAYKER/, [2]],
  [/TACOMA/, [3]],
  [/JAGUAR|JAGUR/, [4]],
  [/HOLTON/, [13]],
  [/RENUR/, [9]],
  [/RAICHU|18\s?K/, [8]],
  [/DIELECTRIC|DIELECTRICO/, [8, 9]],
  [/COLORADO/, [7]],
  [/ROBOT/, [10]],
  [/TEMPLARIOS|TNT|SANDER/, [18]],
  [/TEMPEST/, [19]],
  [/STRING|STRONG/, [46]],
  [/WOLFI|TREKKING/, [52]],
  [/BUDU/, [49]],
  [/WINNI|WINIE/, [50]],
  [/RBT/, [48]],
  [/FLEX/, [42]],
  [/WULDU/, [16]],
  [/CALU/, [17]],
  [/EXPIES/, [14]],
  [/KEN(\s|$)/, [15]],
  [/EQT/, [12]],
  [/ECOT/, [11]],
  [/OUFUSEN/, [25]],
  [/INVADER/, [26]],
  [/CRAIL/, [32]],
  [/CROSS/, [31, 44]],
  [/CRAZY/, [31]],
  [/TBR/, [36]],
  [/AJ[ÁA]/, [33, 45]],
  [/CHELSE|CHELSEE|CHELSEA/, [5, 47]],
  [/INTRUDER|INTUDER|INTRU/, [20, 37]],
  [/CAMPERA|CAMPERAA|CAMPERO|CAMPEROO/, [5, 47]],
  [/(^|\W)TIM\b/, [5, 46]],
  [/TEMPLES|TEMPLO|TEMPLAR/, [18]],
  [/^ATU\b/, [52]],
];

const codeToIds: Record<string, number[]> = {
  "090": [1], "070": [2], "010": [3], "040": [4], "050": [5, 47], "156": [7], "030": [8],
  "325": [10, 46], "505": [12], "055": [13], "770": [14, 49], "RBT": [48], "080": [15], "775": [16], "450": [17, 50],
  "154D": [46], "154": [46], "050D": [47], "326D": [48], "770D": [49], "450D": [50], "084D": [51],
  "ATUKD": [52], "ATUK": [52],
  "255": [20, 37], "255D": [37],
  "250": [176, 177], "250D": [177],
  "430": [25], "500": [26], "405": [28, 42], "083": [29, 5],
  "CROSS": [31, 44], "CROSSD": [44], "CRAIL": [32],
  "AJA": [33, 45], "AJ": [33, 45], "AJAD": [45], "TBR": [36],
  "020": [2], "485": [17], "515": [12], "406": [28], "526": [25], "CRAZY": [31],
  "TIM": [5], "TIMD": [46], "325D": [46], "775D": [16], "070D": [46],
  "084": [5, 51], "051": [5, 47], "EQT": [12], "ROBOT": [10],
  "JAGURA": [4], "JAGUARA": [4], "160": [9, 8], "405D": [42], "156D": [7],
};

function pickId(candidates: number[], dama: boolean) {
  const list = dama && candidates.length > 1 ? candidates.slice(1) : candidates;
  return list[0];
}

function matchColor(product: (typeof manualOrderCatalog)[number], colorName: string) {
  const b = normalize(colorName);
  if (!b || b === "NOESPECIFICADO") return product.colors[0];
  const found = product.colors.find((c) => {
    const a = normalize(c.name);
    return a === b || (a.includes(b) && b.length >= 5) || (b.includes(a) && a.length >= 5);
  });
  return found || product.colors[0];
}

type Item = {
  code?: string; model?: string; color?: string; size?: number | string; quantity?: number;
  productId?: number; image?: string; colorHex?: string; gender?: string; category?: string; price?: number;
};

function enrichItem(raw: Item): { enriched: Item; ok: boolean } {
  if (raw.image) return { enriched: raw, ok: true };
  const modelUpper = String(raw.model || "").toUpperCase();
  const dama = isDama(raw);
  let code = normalize(raw.code || "");

  if (!code) {
    const scan = modelUpper.replace(/^\s*\([^)]*\)\s*/, "");
    const tm = /^[\s*:.#()]*(\d{2,4}[Dd]?|[A-Z]{2,6})\s*[-–—]\s*/.exec(scan);
    if (tm && (/^\d/.test(tm[1]) || !/^(BOTIN|ZAPATILLA|CAMPERA|SPORT|INDUSTRIAL|CALZADO|COLOR|TALLA|MODELO|DAMA|HOMBRE)/.test(tm[1]))) {
      code = normalize(tm[1]);
    }
  }

  let productId = 0;
  for (const [re, ids] of keywordToIds) {
    if (re.test(modelUpper)) { productId = pickId(ids, dama); break; }
  }
  if (!productId && codeToIds[code]) {
    productId = pickId(codeToIds[code], dama);
  }
  if (!productId) return { enriched: raw, ok: false };

  const product = manualOrderCatalog.find((p) => p.id === productId);
  if (!product) return { enriched: raw, ok: false };

  const color = matchColor(product, String(raw.color || ""));
  const enriched = {
    ...raw,
    productId: product.id,
    image: color.image || product.image,
    colorHex: color.hex,
    gender: product.gender,
    category: product.category,
    price: product.price,
  };
  return { enriched, ok: true };
}

async function main() {
  const databaseUrl = loadDatabaseUrl();
  const sql = neon(databaseUrl);
  console.log("Conectando a la base de datos…");
  const rows = (await sql`SELECT id, request_key, items_json FROM rahy_orders`) as Array<{ id: string; request_key: string | null; items_json: string }>;
  const target = rows.filter((row) => (row.request_key && String(row.request_key).startsWith("csv-")) || row.id.startsWith("IMP-") || row.id.startsWith("700") || row.id.startsWith("701"));
  console.log(`Pedidos a enriquecer: ${target.length}`);

  let updated = 0;
  let itemsTotal = 0;
  let itemsOk = 0;
  let itemsFail = 0;
  const missingCodes = new Map<string, number>();
  const queries: Array<ReturnType<typeof sql>> = [];

  for (const row of target) {
    let items: Item[];
    try { items = JSON.parse(row.items_json); } catch { continue; }
    if (!Array.isArray(items) || !items.length) continue;

    let changed = false;
    for (let i = 0; i < items.length; i++) {
      const { enriched, ok } = enrichItem(items[i]);
      itemsTotal++;
      if (ok) { itemsOk++; items[i] = enriched; changed = true; }
      else {
        itemsFail++;
        const key = `${normalize(items[i].code || "")} · ${String(items[i].model || "").slice(0, 30)}`.trim();
        missingCodes.set(key, (missingCodes.get(key) || 0) + 1);
      }
    }
    if (changed) {
      updated++;
      if (!DRY_RUN) queries.push(sql`UPDATE rahy_orders SET items_json=${JSON.stringify(items)} WHERE id=${row.id}`);
    }
  }

  if (!DRY_RUN) {
    const BATCH = 40;
    for (let i = 0; i < queries.length; i += BATCH) {
      await sql.transaction(queries.slice(i, i + BATCH));
    }
  }

  console.log(`Pedidos actualizados: ${updated}`);
  console.log(`Calzados procesados: ${itemsTotal} → con foto: ${itemsOk} · sin foto: ${itemsFail}`);
  if (itemsFail) {
    console.log("\nCódigos/modelos sin foto (top 25):");
    const sorted = [...missingCodes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
    for (const [key, n] of sorted) console.log(`  ${n}×  ${key}`);
  }
  console.log(DRY_RUN ? "\nSolo análisis (--dry-run): no se guardó nada." : "\nListo. Refresca /admin-pedidos para ver las fotos.");
}

main().catch((cause) => {
  console.error("\nError:", cause?.message || cause);
  process.exit(1);
});