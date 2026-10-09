import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { del, get, list, put } from "@vercel/blob";
import { encryptBackup, decryptBackup } from "./helpers/backup-crypto.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const folder = join(root, ".local-security/receipt-migration");
const journalFile = join(folder, "journal.json");
const publicUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/i.test(url.hostname) ? url : null;
  } catch { return null; }
};
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const safeCode = error => /^[A-Z_]{2,40}$/.test(error?.message || "") ? error.message : /^[A-Za-z]{2,60}$/.test(error?.constructor?.name || "") ? error.constructor.name : "UNKNOWN";
async function bytesFrom(stream) {
  if (!stream) throw new Error("EMPTY");
  const reader = stream.getReader(), chunks = []; let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      length += value.byteLength;
      if (length > 5 * 1024 * 1024) { await reader.cancel(); throw new Error("SIZE"); }
      chunks.push(value);
    }
    if (!length) throw new Error("EMPTY");
    return Buffer.concat(chunks);
  } finally { reader.releaseLock(); }
}
function references(rows) {
  const refs = new Map();
  const add = (url, key) => { if (publicUrl(url) && key) refs.set(url, key); };
  for (const row of rows) {
    add(row.proof_url, row.proof_key); add(row.balance_proof_url, row.balance_proof_key);
    for (const payment of row.payments || []) {
      add(payment.proofUrl, payment.proofKey);
      for (const attachment of payment.proofs || []) add(attachment.proofUrl, attachment.proofKey);
    }
  }
  return refs;
}
async function main() {
  process.loadEnvFile(join(root, ".env.local"));
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  if (!token || !process.env.DATABASE_URL) throw new Error("CONFIG");
  const sql = neon(process.env.DATABASE_URL);
  const rows = () => sql`SELECT id,cancelled_at,proof_url,proof_key,balance_proof_url,balance_proof_key,payments FROM rahy_orders`;
  await mkdir(folder, { recursive: true, mode: 0o700 }); await chmod(folder, 0o700);
  let journal;
  try { journal = JSON.parse(await readFile(journalFile, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; journal = { version: 1, entries: {} }; }
  const key = await readFile(join(root, ".local-security/keys/database.key"));
  let saving = Promise.resolve();
  const save = () => {
    saving = saving.then(async () => {
      await writeFile(journalFile + ".tmp", JSON.stringify(journal, null, 2) + "\n", { mode: 0o600 });
      await rename(journalFile + ".tmp", journalFile);
    });
    return saving;
  };
  try {
    const refs = references(await rows());
    if (process.argv.includes("--include-unreferenced")) {
      const publicToken = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
      if (!publicToken) throw new Error("PUBLIC_TOKEN_REQUIRED");
      let cursor;
      do {
        const result = await list({ token: publicToken, limit: 1000, cursor });
        for (const blob of result.blobs) {
          if (/^(yape|pagos|saldo|order-pdf)\//.test(blob.pathname) && publicUrl(blob.url)) refs.set(blob.url, blob.pathname);
        }
        cursor = result.hasMore ? result.cursor : undefined;
      } while (cursor);
    }
    if (!process.argv.includes("--copy") && !process.argv.includes("--switch") && !process.argv.includes("--retire-public")) {
      console.log(JSON.stringify({ pendingPublicReceipts: refs.size, copied: Object.keys(journal.entries).length })); return;
    }
    if (process.argv.includes("--copy")) {
      const queue = [...refs.entries()]; let completed = 0;
      const results = await Promise.allSettled(Array.from({ length: 3 }, async () => {
        while (queue.length) {
          const [source, sourceKey] = queue.shift();
          if (journal.entries[source]) { completed++; continue; }
          const url = publicUrl(source);
          const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000) });
          const type = (response.headers.get("content-type") || "").split(";")[0].toLowerCase().trim();
          if (!response.ok || !["image/jpeg", "image/png", "image/webp", ...(sourceKey.startsWith("order-pdf/") ? ["application/pdf"] : [])].includes(type)) throw new Error("SOURCE");
          const bytes = await bytesFrom(response.body), hash = digest(bytes);
          const archive = join(folder, `${hash}.aes`);
          try { await writeFile(archive, encryptBackup(bytes, key), { mode: 0o600, flag: "wx" }); }
          catch (error) { if (error.code !== "EEXIST") throw error; }
          if (!decryptBackup(await readFile(archive), key).equals(bytes)) throw new Error("ARCHIVE");
          const privateKey = `receipts-migrated/${url.hostname.split(".")[0]}/${decodeURIComponent(url.pathname.slice(1))}`;
          let object = await get(privateKey, { access: "private", token, useCache: false }).catch(() => null);
          let privateUrl;
          if (object?.stream) {
            if (digest(await bytesFrom(object.stream)) !== hash) throw new Error("COLLISION");
            privateUrl = object.blob.url;
          } else {
            const uploaded = await put(privateKey, bytes, { access: "private", token, contentType: type, addRandomSuffix: false, abortSignal: AbortSignal.timeout(20000) });
            privateUrl = uploaded.url;
            object = await get(privateKey, { access: "private", token, useCache: false });
            if (digest(await bytesFrom(object?.stream)) !== hash) throw new Error("VERIFY");
          }
          journal.entries[source] = { sourceKey, privateKey, privateUrl, sha256: hash, bytes: bytes.length, copiedAt: new Date().toISOString() };
          await save();
          if (++completed % 25 === 0) console.log(JSON.stringify({ copied: completed, total: refs.size }));
        }
      }));
      if (results.some(result => result.status === "rejected")) {
        console.error(JSON.stringify({ copyFailures: results.filter(result => result.status === "rejected").map(result => safeCode(result.reason)) }));
        throw new Error("COPY_INCOMPLETE");
      }
      console.log(JSON.stringify({ copied: completed, publicCopiesRetained: true }));
    }
    if (process.argv.includes("--switch")) {
      let updated = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        const current = await rows(), updates = [];
        for (const row of current) {
          if (row.cancelled_at) continue;
          const initial = journal.entries[row.proof_url], balance = journal.entries[row.balance_proof_url];
          const payments = structuredClone(row.payments);
          let changed = Boolean(initial || balance);
          for (const payment of payments || []) {
            for (const attachment of [payment, ...(payment.proofs || [])]) {
              const entry = journal.entries[attachment.proofUrl];
              if (entry) { attachment.proofUrl = entry.privateUrl; attachment.proofKey = entry.privateKey; changed = true; }
            }
          }
          if (!changed) continue;
          updates.push(sql`UPDATE rahy_orders SET proof_url=${initial?.privateUrl || row.proof_url},proof_key=${initial?.privateKey || row.proof_key},balance_proof_url=${balance?.privateUrl || row.balance_proof_url},balance_proof_key=${balance?.privateKey || row.balance_proof_key},payments=${JSON.stringify(payments)}::jsonb WHERE id=${row.id} AND proof_url=${row.proof_url} AND proof_key=${row.proof_key} AND balance_proof_url=${row.balance_proof_url} AND balance_proof_key=${row.balance_proof_key} AND payments IS NOT DISTINCT FROM ${JSON.stringify(row.payments)}::jsonb RETURNING id`);
        }
        for (let index = 0; index < updates.length; index += 30) {
          const results = await sql.transaction(updates.slice(index, index + 30));
          updated += results.reduce((sum, result) => sum + result.length, 0);
        }
        if (!references((await rows()).filter(row => !row.cancelled_at)).size) break;
      }
      const current = await rows();
      const remaining = references(current.filter(row => !row.cancelled_at)).size;
      console.log(JSON.stringify({ updatedOrders: updated, remainingActivePublicReferences: remaining, immutableCancelledReferences: references(current.filter(row => row.cancelled_at)).size }));
      if (remaining) throw new Error("CONCURRENT_OR_UNCOPIED");
    }
    if (process.argv.includes("--retire-public")) {
      const publicToken = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
      if (!publicToken || [...references(await rows()).keys()].some(url => !journal.entries[url])) throw new Error("RETIRE_NOT_READY");
      let retired = 0;
      const queue = Object.entries(journal.entries);
      const results = await Promise.allSettled(Array.from({ length: 3 }, async () => {
        while (queue.length) {
        const [source, entry] = queue.shift();
        if (entry.retiredAt) { retired++; continue; }
        const object = await get(entry.privateKey, { access: "private", token, useCache: false });
        if (digest(await bytesFrom(object?.stream)) !== entry.sha256) throw new Error("PRIVATE_VERIFY");
        if (digest(decryptBackup(await readFile(join(folder, `${entry.sha256}.aes`)), key)) !== entry.sha256) throw new Error("ARCHIVE_VERIFY");
        await del(source, { token: publicToken, abortSignal: AbortSignal.timeout(10000) });
        entry.retiredAt = new Date().toISOString(); await save(); retired++;
        if (retired % 25 === 0) console.log(JSON.stringify({ retired }));
        }
      }));
      if (results.some(result => result.status === "rejected")) {
        console.error(JSON.stringify({ retireFailures: results.filter(result => result.status === "rejected").map(result => safeCode(result.reason)) }));
        throw new Error("RETIRE_INCOMPLETE");
      }
      console.log(JSON.stringify({ retiredPublicCopies: retired }));
    }
  } finally { key.fill(0); await saving; }
}
main().catch(error => { console.error(`La migración se detuvo (${safeCode(error)}). No se muestran credenciales ni datos de clientes. Revisa configuración y diario local antes de reintentar.`); process.exitCode = 1; });
