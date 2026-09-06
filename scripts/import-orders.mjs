import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const DEFAULT_CSV = process.env.CSV_PATH || "/Users/rk/Downloads/R A H Y - WhatsApp Bussines - 2026 - PEDIDOS 2026.csv";
const args = process.argv.slice(2);
const csvPath = args.find((arg) => !arg.startsWith("--")) || DEFAULT_CSV;
const DRY_RUN = args.includes("--dry-run");

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = new URL("../.env.local", import.meta.url).pathname;
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split("\n")) {
      const match = /^\s*DATABASE_URL\s*=\s*(.*)\s*$/.exec(line);
      if (match) return match[1].replace(/^["']|["']$/g, "").trim();
    }
  }
  throw new Error(
    "Falta DATABASE_URL. Pásala como variable de entorno o crea .env.local con DATABASE_URL=postgres://... "
    + `(también puedes llamar: DATABASE_URL=... node scripts/import-orders.mjs "${csvPath}")`
  );
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n") {
      row.push(field); rows.push(row); row = []; field = "";
    } else if (ch === "\r") {
      // ignore
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => String(cell).trim()));
}

function parseMoney(value) {
  if (value == null) return null;
  let s = String(value).replace(/S\s*\/\s*/i, "").replace(/\s+/g, "").trim();
  if (!s) return null;
  if (s === "0" || /^0+$/.test(s)) return 0;
  let negative = false;
  if (s.startsWith("(") && s.endsWith(")")) { negative = true; s = s.slice(1, -1); }
  if (s.startsWith("-")) { negative = true; s = s.slice(1); }
  let n;
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
    n = Number(s);
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
    n = Number(s);
  } else {
    n = Number(s);
  }
  if (!Number.isFinite(n)) return null;
  return Math.round((negative ? -n : n) * 100);
}

function parseDate(d, t) {
  const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(String(d || "").trim());
  if (!dm) return null;
  const [, dd, mm, yyyy] = dm;
  let h = 12, mi = 0, se = 0;
  const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(String(t || "").trim());
  if (tm) { h = +tm[1]; mi = +tm[2]; se = +(tm[3] || "0"); }
  const hh = Math.min(23, Math.max(0, h));
  const minutes = Math.min(59, Math.max(0, mi));
  // El horario del CSV es hora de Perú (UTC-5, sin DST). Convertimos a UTC.
  const utc = Date.UTC(+yyyy, +mm - 1, +dd, hh, minutes, se) + 5 * 3600 * 1000;
  return new Date(utc).toISOString();
}

const COLORS = ["NEGRO HUESO", "BLANCO AMARILLO", "NEGRO/MARRON", "NEGRO/HUESO", "TOTAL BLACK", "TOTAL BIANCO", "AZULINO", "HABANO", "MADERA", "CELESTE", "AMARILLO", "MARRON", "PLOMO", "NEGRO", "BLANCO", "VERDE", "AZUL", "ROSADO", "BEIGE", "GRIS", "NARANJA", "ROJO", "PLATEADO", "BORDO", "CREMA", "CAMEL", "HUESO"];

function cleanBlock(block) {
  return block.replace(/\s+/g, " ").replace(/[:\-–—]+$/, "").replace(/^[:\-–—\s]+/, "").trim();
}

function extractCode(modelPart) {
  const m = /^([A-Z0-9]{2,6})([-–—]?\s*|\s)/.exec(modelPart);
  if (!m) return { code: "", rest: modelPart };
  const token = m[1];
  if (/^\d{2,4}$/.test(token)) {
    return { code: token, rest: modelPart.slice(token.length).replace(/^[-–—\s:]+/, "") };
  }
  if (/^[A-Z]{2,6}$/.test(token)) {
    const after = modelPart.slice(token.length).trim();
    if (after.startsWith("-") || after.startsWith("- ")) {
      return { code: token, rest: modelPart.slice(token.length).replace(/^[-–—\s:]+/, "") };
    }
  }
  return { code: "", rest: modelPart };
}

function findColor(text) {
  for (const name of COLORS) {
    if (text.includes(name)) return name;
  }
  return "";
}

function findSize(text) {
  const trailing = /(?:^|[,/\s-])(?:T)?(\d{2})\s*$/.exec(text);
  if (trailing) return +trailing[1];
  const any = /\b(?:T)?(\d{2})\b/.exec(text);
  return any ? +any[1] : "-";
}

function parseProducts(text) {
  const raw = String(text || "").toUpperCase().replace(/[ \t]+/g, " ").trim();
  if (!raw) return [{ model: "Calzado (sin detalle)", color: "No especificado", size: "-", quantity: 1 }];

  const items = [];
  const tallaRe = /TALLA\s*:?\s*(\d{1,2})/gi;
  const sizes = [];
  let match;
  while ((match = tallaRe.exec(raw))) sizes.push({ size: +match[1], start: match.index, end: tallaRe.lastIndex });

  if (sizes.length) {
    for (let i = 0; i < sizes.length; i++) {
      const blockStart = i === 0 ? 0 : sizes[i - 1].end;
      let block = cleanBlock(raw.slice(blockStart, sizes[i].start));
      if (!block) continue;

      let color = "No especificado";
      const ci = block.lastIndexOf("COLOR");
      let modelPart = block;
      if (ci >= 0) {
        let colorStr = block.slice(ci + 5).replace(/^[: ]+/, "").trim();
        colorStr = colorStr.replace(/\d{1,2}\s*$/, "").trim();
        if (colorStr) color = colorStr;
        modelPart = block.slice(0, ci).trim();
      } else {
        const detected = findColor(block);
        if (detected) { color = detected; modelPart = block.replace(detected, "").trim(); }
      }

      const { code, rest } = extractCode(modelPart);
      let model = cleanBlock(rest || modelPart);
      if (!model) model = "Calzado";
      items.push({ code, model, color, size: sizes[i].size, quantity: 1 });
    }
  } else {
    const size = findSize(raw);
    const color = findColor(raw) || "No especificado";
    const { code, rest } = extractCode(raw);
    items.push({ code, model: cleanBlock(rest) || raw, color, size, quantity: 1 });
  }

  const merged = [];
  for (const item of items) {
    const key = `${item.code}|${item.color}|${item.model}|${item.size}`;
    const found = merged.find((entry) => `${entry.code}|${entry.color}|${entry.model}|${entry.size}` === key);
    if (found) found.quantity += 1;
    else merged.push(item);
  }
  return merged;
}

function capitalize(s) {
  return String(s || "").split(/\s+/).map((w) => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(" ");
}

function hashId(input) {
  return createHash("sha256").update(input).digest("hex").slice(0, 8).toUpperCase();
}

function buildOrders(rows) {
  const orders = [];
  const seenIds = new Map();
  for (const r of rows) {
    const numero = String(r[0] || "").trim();
    const totalCents = parseMoney(r[15]);
    const precioCents = parseMoney(r[11]);
    const saldoCents = parseMoney(r[13]);
    const adelantoCents = parseMoney(r[12]);
    if (totalCents == null || totalCents <= 0) continue;

    let id = numero;
    if (!id) {
      id = `IMP-${hashId(`${r[3]}|${r[4]}|${totalCents}`)}`;
    } else {
      const count = seenIds.get(id) || 0;
      if (count > 0) id = `${id}-${count + 1}`;
      seenIds.set(numero, count + 1);
    }

    const rawPayment = String(r[17] || "").trim().toUpperCase();
    const rawShipping = String(r[18] || "").trim().toUpperCase();
    const paymentStatus = rawPayment === "PAGO CONCLUIDO" ? "Pago concluido" : "Debe";
    let shippingStatus = "Empacado";
    let retornado = false;
    if (rawShipping === "ENVIADO") shippingStatus = "Enviado";
    else if (rawShipping === "ENTREGADO") shippingStatus = "En destino";
    else if (rawShipping === "RETORNADO") { shippingStatus = "Empacado"; retornado = true; }

    const createdAt = parseDate(r[2], r[1]) || new Date().toISOString();
    let agency = String(r[7] || "").trim();
    if (!agency) agency = String(r[6] || "").trim();
    if (!agency) agency = "SHALOM";

    const items = parseProducts(r[8]);
    const vendedor = String(r[10] || "").trim();
    const clave = String(r[9] || "").trim();
    const medioPago = String(r[16] || "").trim();

    const notes = ["Importado de WhatsApp."];
    if (retornado) notes.push("Pedido retornado.");
    if (vendedor && vendedor !== "RAHY") notes.push(`Vendedor: ${vendedor}.`);
    if (medioPago) notes.push(`Pago: ${medioPago}.`);
    if (clave && clave !== "0") notes.push(`Clave: ${clave}.`);
    if (!String(r[0] || "").trim()) notes.push("Sin N° de pedido original.");

    orders.push({
      id,
      created_at: createdAt,
      full_name: String(r[4] || "").trim().slice(0, 120) || "Cliente",
      dni: String(r[3] || "").trim().slice(0, 20),
      phone: String(r[5] || "").trim().slice(0, 20),
      shalom_agency: agency.slice(0, 160),
      items_json: JSON.stringify(items),
      total_cents: Math.max(precioCents || 0, totalCents),
      status: paymentStatus,
      shipping_status: shippingStatus,
      balance_cents: saldoCents ?? Math.max(0, (precioCents || totalCents) - (adelantoCents || 0)),
      balance_status: paymentStatus === "Pago concluido" ? "Confirmado" : "Pendiente",
      status_history: JSON.stringify([{
        status: `Importado de WhatsApp · ${paymentStatus}${retornado ? " · Retornado" : ""} · ${shippingStatus}`,
        at: createdAt,
      }]),
      admin_notes: notes.join(" ").slice(0, 1000),
      request_key: `csv-${id}`,
    });
  }
  return orders;
}

function ensureTableSql() {
  return [
    `CREATE TABLE IF NOT EXISTS rahy_orders (
      id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      full_name TEXT NOT NULL, dni TEXT NOT NULL, phone TEXT NOT NULL,
      shalom_agency TEXT NOT NULL, proof_url TEXT NOT NULL, proof_key TEXT NOT NULL,
      proof_name TEXT NOT NULL, proof_type TEXT NOT NULL, items_json TEXT NOT NULL,
      total_cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'Debe',
      shipping_status TEXT NOT NULL DEFAULT 'Empacado',
      balance_cents INTEGER NOT NULL DEFAULT 0, pickup_code TEXT NOT NULL DEFAULT ''
    )`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS shipping_status TEXT NOT NULL DEFAULT 'Pendiente envío'`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_cents INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS pickup_code TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_url TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_key TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_proof_type TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS balance_status TEXT NOT NULL DEFAULT 'Pendiente'`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS tracking_number TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS admin_notes TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS payments JSONB NOT NULL DEFAULT '[]'::jsonb`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS request_key TEXT`,
    `ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS customer_id UUID`,
    `CREATE UNIQUE INDEX IF NOT EXISTS rahy_orders_request_key_idx ON rahy_orders (request_key) WHERE request_key IS NOT NULL`,
  ];
}

async function main() {
  const text = readFileSync(csvPath, "utf8");
  const rows = parseCsv(text);
  console.log(`CSV: ${csvPath}`);
  console.log(`Filas leídas del CSV: ${rows.length}`);

  if (rows[0] && String(rows[0][0]).trim().toUpperCase().startsWith("N° PEDIDO")) rows.shift();

  const orders = buildOrders(rows);
  console.log(`Pedidos a importar: ${orders.length}`);

  if (DRY_RUN) {
    const statuses = {};
    for (const order of orders) {
      statuses[`${order.status} / ${order.shipping_status}`] = (statuses[`${order.status} / ${order.shipping_status}`] || 0) + 1;
    }
    console.log("Estados:", statuses);
    const ids = orders.map((o) => o.id);
    console.log("IDs únicos:", new Set(ids).size);
    console.log("\nEjemplo de pedidos generados (5):");
    for (const order of orders.slice(0, 5)) {
      console.log(" ", order.id, `| ${order.created_at}`, `| ${order.full_name}`, `| DNI ${order.dni}`, `| ${order.shalom_agency}`, `| S/ ${(order.total_cents / 100).toFixed(2)}`, `| saldo S/ ${(order.balance_cents / 100).toFixed(2)}`, `| ${order.status} / ${order.shipping_status}`);
      console.log("     items:", order.items_json.slice(0, 220));
    }
    console.log("\nEjemplos de PRODUCTOS difíciles parseados:");
    const hard = ["3 AZUL CHELSEE BBOTS 40,41,42                             2  HABANO CHELSEE BBOTS 40,42                           BEIGE  CHELSEE BBOTS 41       MODELO CRAZY MARRON 42", ": INTRUDER AZULINO TALLA 40", " INTRUDER TOTAL BLACK  TALLA 40", "083- BOTIN CHELSE SPORT                     COLOR: HABANO                    TALLA: 44                                         083- BOTIN CHELSE SPORT                 COLOR: HABANO                           TALLA: 44                                     083 - BOTINES CHELSE SPORT            COLOR: HABANO                             TALLA: 40", "255-P ZAPATILLAS INTRUDER                                                          COLOR: NEGRO HUESO                                     TALLA: 40"];
    for (const h of hard) console.log("   ", JSON.stringify(parseProducts(h)));
    console.log("\nPedidos especiales:");
    for (const order of orders) {
      const isDup = order.id.startsWith("701233");
      const isOrphan = order.id.startsWith("IMP-");
      const multi = JSON.parse(order.items_json).length > 1;
      if (isDup || isOrphan || multi) {
        console.log("   ", order.id, `| ${order.full_name}`, `| ${order.shalom_agency}`, `| S/ ${(order.total_cents / 100).toFixed(2)}`, `| saldo S/ ${(order.balance_cents / 100).toFixed(2)}`, `| ${order.status}/${order.shipping_status}`);
        console.log("       items:", order.items_json.slice(0, 260));
        if (isOrphan || isDup) console.log("       notas:", order.admin_notes);
      }
    }
    return;
  }

  const databaseUrl = loadDatabaseUrl();

  const sql = neon(databaseUrl);
  console.log("Conectando a la base de datos…");
  for (const statement of ensureTableSql()) await sql.query(statement);

  let customerMap = {};
  try {
    const customers = await sql`SELECT id, dni FROM rahy_customers WHERE dni IS NOT NULL`;
    customerMap = Object.fromEntries(customers.map((c) => [String(c.dni).trim(), c.id]));
  } catch { /* la tabla de clientes no existe todavía */ }

  for (const order of orders) order.customer_id = customerMap[order.dni] || null;

  let inserted = 0;
  let skipped = 0;
  const BATCH = 50;
  for (let i = 0; i < orders.length; i += BATCH) {
    const batch = orders.slice(i, i + BATCH);
    const queries = batch.map((order) => sql`
      INSERT INTO rahy_orders
        (id, created_at, full_name, dni, phone, shalom_agency, proof_url, proof_key, proof_name, proof_type,
         items_json, total_cents, status, shipping_status, balance_cents, pickup_code,
         balance_proof_url, balance_proof_key, balance_proof_type, balance_status,
         tracking_number, status_history, admin_notes, payments, request_key, customer_id)
      VALUES
        (${order.id}, ${order.created_at}::timestamptz, ${order.full_name}, ${order.dni}, ${order.phone},
         ${order.shalom_agency}, '', '', '', '',
         ${order.items_json}, ${order.total_cents}, ${order.status}, ${order.shipping_status}, ${order.balance_cents}, '',
         '', '', '', ${order.balance_status},
         '', ${order.status_history}::jsonb, ${order.admin_notes}, '[]'::jsonb, ${order.request_key}, ${order.customer_id})
      ON CONFLICT (id) DO NOTHING RETURNING id`);
    const results = await sql.transaction(queries);
    inserted += results.reduce((sum, res) => sum + (res?.length || 0), 0);
    skipped += queries.length - results.reduce((sum, res) => sum + (res?.length || 0), 0);
    console.log(`  lote ${Math.floor(i / BATCH) + 1}/${Math.ceil(orders.length / BATCH)} → insertados: ${inserted}, ya existentes (omitidos): ${skipped}`);
  }

  console.log("");
  console.log(`RESULTADO: ${inserted} pedidos importados${skipped ? ` · ${skipped} ya existían (omitidos)` : ""}`);
  if (inserted > 0) console.log("Revisa el panel en /admin-pedidos. Si vuelves a ejecutarlo, no duplicará pedidos.");
}

main().catch((cause) => {
  console.error("\nError en la importación:", cause?.message || cause);
  process.exit(1);
});