import { neon } from "@neondatabase/serverless";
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

const norm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const wordNorm = (t) => norm(t).replace(/[^a-z0-9]/gi, "");
const buildSet = (s) => new Set(s.toUpperCase().split(/\s+/).filter(Boolean).map(wordNorm));

const COLOR_NAMES = buildSet("NEGRO HABANO MARRON AMARILLO AZUL VERDE PLOMO HUESO BLANCO ROSADO AZULINO VARIADOS MARROM MADERA BEIGE GRIS ANARANJADO CAMUFLADO CARBON ALAMO MOSTAZA CORAL BORDO ROJO CREPE TURQUESA OLIVO ROSA TINTO GALLETA ABANO NUEZ NARANJA PLATA ROSADO AZULINO OLIVO LILA");

const NON_COLOR = buildSet("BOTIN BOTINES BOTINA ZAPATILLA ZAPATILLAS CAMPERA CAMPERO SPORT INDUSTRIAL INDUSTIRAL CALZADO CHELSE CHELSEE CHELSEA BBOTS BOOTS BOOTST BOT BOTS RENCAUCHADO RENCAUCHDO MODELO MISMO QUIT LIMPIPEZA COMPLETO PARES PAR PACK DE INVADER INTRUDER ZAPATO CAT VERSAGE ECOT CRAZY COLOR TALLA TALLAS TALLAL ALLA TALA NRO NROD COD SIZES PUNTA ACERO CON PASADOR AGREGAR EL TIM TEMPLES TEMPLO");
const IGNORED = buildSet("T TALLA TALLAS TALLAL ALLA TALA NRO NROD COD SIZES COLOR DE PARES");

const ALPHA_CODES = ["ATUK", "AJA", "TBR", "CROSS", "CRAIL", "CRAIN", "TEMPLES", "TEMPLO", "RENCAUCHADO", "RENCAUCHDO", "MODELO", "WOLFI"];

function beginsWithCode(str) {
  return /^\d{3,4}[Dd]?\b/.test(str);
}

function splitAt(str, positions) {
  if (!positions.length) return [str];
  const out = [];
  let prev = 0;
  for (const at of positions) { out.push(str.slice(prev, at).trim()); prev = at; }
  out.push(str.slice(prev).trim());
  return out.filter(Boolean);
}

function numericBoundaries(chunk) {
  const out = [];
  const re = /\s(\d{3,4}[Dd]?)\b/g;
  let m;
  while ((m = re.exec(chunk))) {
    const at = m.index + 1;
    const nxt = chunk.slice(at + m[1].length).replace(/^[\s\-–—:.,]+/, "");
    if (/^[A-Z]/.test(nxt) && !out.includes(at)) out.push(at);
  }
  return out;
}

function alphaBoundaries(chunk) {
  const out = [];
  const colorAlt = [...COLOR_NAMES].sort((a, b) => b.length - a.length).join("|");
  const generic = new RegExp(`(\\s)(${ALPHA_CODES.join("|")})(?=[\\s\\-–—:=]+(?:${colorAlt})\\b)`, "g");
  let m;
  while ((m = generic.exec(chunk))) {
    const at = m.index + 1;
    if (at > 0 && !out.includes(at)) out.push(at);
  }
  const modelo = /(\s)(MODELO)(?= *[-–—:.]* *[A-ZÑÁÉÍÓÚ0-9])/g;
  while ((m = modelo.exec(chunk))) {
    const at = m.index + 1;
    if (at > 0 && !out.includes(at)) out.push(at);
  }
  const repeat = /\s(?:(?:BOTIN)\s+)?(INVADER|INTRUDER|ECOT|VERSAGE)\s*[-–—]?\s*\d+(?=\s+(?:BOTIN\s+)?(?:INVADER|INTRUDER|ECOT|VERSAGE)\b)/g;
  while ((m = repeat.exec(chunk))) {
    const at = m.index + 1;
    if (at > 0 && !out.includes(at)) out.push(at);
  }
  return out.sort((a, b) => a - b);
}

function splitChunk(chunk) {
  const pieces = splitAt(chunk, numericBoundaries(chunk));
  const out = [];
  for (const piece of pieces) {
    out.push(...splitAt(piece, alphaBoundaries(piece)));
  }
  return out;
}

function isSizeToken(tok) {
  return /^\d{1,2}(?:\.5)?$/.test(tok) || /^T-?\s*\d{1,2}(?:\.5)?$/.test(tok);
}

function parseSegment(raw) {
  let s = String(raw || "").toUpperCase().trim();
  if (!s) return null;
  let quantity = 1;
  s = s.replace(/\(\s*(\d+)\s*\)/g, (_, d) => { quantity = parseInt(d, 10); return " "; });
  s = s.replace(/^PARES?\s+/i, "").trim();

  let m = /^(\d{2,4}[Dd]?|[A-Z]{2,6})(?=[\s\-–—:=])(?:[ -]*[-–—]?\s*)?(.*)$/.exec(s);
  let code = "";
  let rest = s;
  if (m && !COLOR_NAMES.has(norm(m[1])) && !NON_COLOR.has(norm(m[1]))) {
    code = m[1];
    rest = m[2];
  }
  rest = rest.replace(/^D\s*[-–—]?\s*/i, "");

  const tokens = rest.replace(/[-,/]/g, " ").replace(/\s+/g, " ").split(" ").filter(Boolean);
  const sizes = [];
  const words = [];
  for (const tok of tokens) {
    if (isSizeToken(tok)) { const sz = tok.match(/\d{1,2}(?:\.5)?/)[0]; sizes.push(sz); continue; }
    let n = wordNorm(tok);
    if (COLOR_NAMES.has(n)) { words.push(tok); continue; }
    if (n.length > 4 && n.endsWith("T") && COLOR_NAMES.has(n.slice(0, -1))) { words.push(tok.slice(0, -1)); continue; }
    if (NON_COLOR.has(n) || IGNORED.has(n)) continue;
    words.push(tok);
  }
  const color = words.join(" ").trim().replace(/[()]/g, "") || (code ? "" : "No especificado");
  return { code, color, sizes: sizes.length ? sizes : ["-"], quantity, model: s };
}

function splitModels(text) {
  const s = String(text || "").toUpperCase().replace(/\s+/g, " ").trim();
  if (!s) return [];
  const chunks = s.replace(/\s*\*\s*/g, " * ").split(" * ").map((c) => c.trim()).filter(Boolean);
  const segments = [];
  for (const chunk of chunks) {
    const pieces = splitChunk(chunk);
    for (const piece of pieces) {
      const seg = parseSegment(piece);
      if (seg) segments.push(seg);
    }
  }
  return segments.filter(Boolean);
}

async function main() {
  const sql = neon(loadDatabaseUrl());
  const rows = await sql`SELECT id, request_key, items_json FROM rahy_orders`;
  const target = rows.filter((row) => String(row.request_key || "").startsWith("csv-"));

  const queries = [];
  let ordersChanged = 0;
  let segmentsGenerated = 0;

  for (const row of target) {
    let items;
    try { items = JSON.parse(row.items_json); } catch { continue; }
    if (!Array.isArray(items) || !items.length) continue;

    let changed = false;
    const nextItems = [];
    for (const item of items) {
      const segs = splitModels(String(item.model || ""));
      if (segs.length > 1) {
        changed = true;
        for (const seg of segs) {
          for (const size of seg.sizes) {
            nextItems.push({ code: seg.code, model: seg.model, color: seg.color, size: size === "-" ? "-" : parseFloat(size), quantity: seg.quantity });
            segmentsGenerated++;
          }
        }
      } else {
        nextItems.push(item);
      }
    }
    if (!changed) continue;
    const merged = [];
    for (const it of nextItems) {
      const key = `${it.code}|${it.color}|${it.size}`;
      const existing = merged.find((e) => `${e.code}|${e.color}|${e.size}` === key);
      if (existing) existing.quantity += it.quantity;
      else merged.push(it);
    }
    ordersChanged++;
    if (DRY_RUN) {
      console.log(`\n#${row.id} ${row.request_key} ORIG: ${JSON.stringify(JSON.parse(row.items_json).map((i) => i.model))}`);
      for (const it of merged) console.log(`    * code=${it.code || "-"} color="${it.color}" size=${it.size} qty=${it.quantity}`);
    } else {
      queries.push(sql`UPDATE rahy_orders SET items_json=${JSON.stringify(merged)} WHERE id=${row.id}`);
    }
  }

  if (DRY_RUN) {
    console.log(`\nÓrdenes impactadas: ${ordersChanged} · segmentos generados: ${segmentsGenerated}`);
    return;
  }
  const BATCH = 40;
  for (let i = 0; i < queries.length; i += BATCH) {
    await sql.transaction(queries.slice(i, i + BATCH));
  }
  console.log(`Pedidos actualizados: ${queries.length} · segmentos generados: ${segmentsGenerated}`);
}

main().catch((cause) => {
  console.error("\nError:", cause?.message || cause);
  process.exit(1);
});