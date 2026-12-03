import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { uploadVerifiedBackup } from "./helpers/backup-offsite.mjs";
import { startNeonBackupTunnel } from "./helpers/neon-backup-tunnel.mjs";
import { decryptBackup, encryptBackup } from "./helpers/backup-crypto.mjs";
import { stripNeonColumnOptions } from "./helpers/backup-sql.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const storage = join(root, ".local-security");
const bin = process.env.PG_BINDIR || join(storage, "tools/pgsql/bin");
const keyFile = process.env.RAHY_BACKUP_KEY_FILE || join(storage, "keys/database.key");
const output = process.env.RAHY_BACKUP_DIR || join(storage, "backups");
const verify = process.argv.includes("--verify");

async function run(name, args, env = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(join(bin, name), args, { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [], stderr = [];
    child.stdout.on("data", chunk => stdout.push(chunk));
    child.stderr.on("data", chunk => stderr.push(chunk));
    child.on("error", () => reject(new Error(`No se pudo iniciar ${name}.`)));
    child.on("close", code => code === 0 ? resolveRun(Buffer.concat(stdout).toString()) : reject(new Error(`${name} falló (código ${code}).`)));
  });
}

async function freePort() {
  const server = createServer();
  await new Promise((resolvePort, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolvePort);
  });
  const port = server.address().port;
  await new Promise(resolveClose => server.close(resolveClose));
  return port;
}

async function restoreLocally(archive, work) {
  const cluster = join(work, "cluster"), port = await freePort();
  const env = { PGHOST: "127.0.0.1", PGPORT: String(port), PGUSER: "backup_verify", PGDATABASE: "postgres", PGSSLMODE: "disable", PGOPTIONS: "", PGPASSFILE: join(work, "unused-password") };
  await run("initdb", ["-D", cluster, "-A", "trust", "--no-locale", "-U", "backup_verify"]);
  let started = false;
  try {
    await run("pg_ctl", ["-D", cluster, "-l", join(work, "server.log"), "-o", `-h 127.0.0.1 -p ${port} -k ${work}`, "-w", "start"]);
    started = true;
    // Restore through a SQL script so Neon-only column options can be removed first.
    const script = join(work, "restore.sql");
    await run("pg_restore", ["--no-owner", "--no-acl", "--file", script, archive]);
    const { sql: portable } = stripNeonColumnOptions(await readFile(script, "utf8"));
    await writeFile(script, portable, { mode: 0o600 });
    await run("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", script], env);
    const count = await run("psql", ["-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"], env);
    // Read only aggregate counts from the restored copy, never production.
    const orders = await run("psql", ["-X", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", "SELECT count(*) FROM public.rahy_orders"], env);
    return { tables: Number(count.trim()), orders: Number(orders.trim()) };
  } finally {
    if (started) await run("pg_ctl", ["-D", cluster, "-m", "fast", "-w", "stop"]);
  }
}

async function main() {
  const checkIndex = process.argv.indexOf("--check");
  if (checkIndex !== -1) {
    if (!process.argv[checkIndex + 1]) throw new Error("Falta el archivo de respaldo.");
    const key = await readFile(keyFile);
    const work = await mkdtemp(join(tmpdir(), "rahybackup-"));
    await chmod(work, 0o700);
    try {
      const encrypted = await readFile(resolve(process.argv[checkIndex + 1]));
      const dump = join(work, "database.dump");
      await writeFile(dump, decryptBackup(encrypted, key), { mode: 0o600 });
      const restored = await restoreLocally(dump, work);
      console.log(JSON.stringify({ encrypted: true, restoration: restored }));
    } finally {
      key.fill(0);
      await rm(work, { recursive: true, force: true });
    }
    return;
  }
  if (!process.env.DATABASE_URL || (process.env.RAHY_BACKUP_REMOTE === "vercel-private" && !process.env.BLOB_PRIVATE_READ_WRITE_TOKEN)) process.loadEnvFile(join(root, ".env.local"));
  if (!process.env.DATABASE_URL) throw new Error("Falta la conexión DATABASE_URL.");
  await stat(join(bin, "pg_dump"));
  for (const path of [storage, dirname(keyFile), output]) {
    await mkdir(path, { recursive: true, mode: 0o700 });
    await chmod(path, 0o700);
  }
  try { await writeFile(keyFile, randomBytes(32), { flag: "wx", mode: 0o600 }); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  await chmod(keyFile, 0o600);
  const key = await readFile(keyFile);
  const work = await mkdtemp(join(tmpdir(), "rahybackup-"));
  await chmod(work, 0o700);
  let tunnel = null;
  try {
    const connection = new URL(process.env.DATABASE_URL);
    const neonHost = connection.hostname.endsWith(".neon.tech");
    const directHost = neonHost ? connection.hostname.replace("-pooler.", ".") : connection.hostname;
    if (neonHost && process.env.RAHY_BACKUP_TRANSPORT !== "tcp") tunnel = await startNeonBackupTunnel(directHost);
    const host = tunnel?.host || directHost, port = tunnel?.port || connection.port || "5432";
    const user = decodeURIComponent(connection.username), password = decodeURIComponent(connection.password);
    const database = decodeURIComponent(connection.pathname.slice(1));
    const escape = value => value.replaceAll("\\", "\\\\").replaceAll(":", "\\:");
    const passFile = join(work, "pgpass");
    await writeFile(passFile, [host, port, database, user, password].map(escape).join(":") + "\n", { mode: 0o600 });
    const env = { PGHOST: host, PGPORT: port, PGUSER: user, PGDATABASE: database, PGPASSFILE: passFile, PGSSLMODE: tunnel ? "disable" : "require", PGCONNECT_TIMEOUT: "20", PGOPTIONS: "-c default_transaction_read_only=on" };
    const dump = join(work, "database.dump");
    // pg_dump uses a consistent snapshot and does not change the source database.
    await run("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", dump], env);
    if (tunnel) { await tunnel.close(); tunnel = null; }
    const bytes = await readFile(dump);
    const encrypted = encryptBackup(bytes, key);
    const restoredBytes = decryptBackup(encrypted, key);
    if (!restoredBytes.equals(bytes)) throw new Error("Falló la comprobación del cifrado.");
    await writeFile(dump, restoredBytes, { mode: 0o600 });
    await run("pg_restore", ["--list", dump]);
    const stamp = new Date().toISOString().replaceAll(":", "-");
    const path = join(output, `rahy-${stamp}.dump.aes`);
    await writeFile(path, encrypted, { mode: 0o600, flag: "wx" });
    const manifest = { format: "RAHYBACKUP1", transport: neonHost && process.env.RAHY_BACKUP_TRANSPORT !== "tcp" ? "neon-wss" : "postgres-tcp", createdAt: new Date().toISOString(), bytes: encrypted.length, sha256: createHash("sha256").update(encrypted).digest("hex"), restoration: null };
    await writeFile(path + ".json", JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600, flag: "wx" });
    const restored = verify ? await restoreLocally(dump, work) : null;
    manifest.restoration = restored;
    await writeFile(path + ".json", JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
    if (process.env.RAHY_BACKUP_REMOTE === "vercel-private") {
      manifest.remote = await uploadVerifiedBackup(path, manifest, process.env.BLOB_PRIVATE_READ_WRITE_TOKEN);
      await writeFile(path + ".json", JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
    }
    console.log(JSON.stringify({ backup: path, encrypted: true, restoration: restored, remote: manifest.remote || null }));
  } finally {
    if (tunnel) await tunnel.close();
    key.fill(0);
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((error) => {
  if (/^(pg_dump|pg_restore|pg_ctl|initdb|psql) falló \(código \d+\)\.$/.test(error.message)) console.error(error.message);
  // Provider/connection errors can contain secrets. Never print raw exceptions.
  console.error("El respaldo no terminó. La base de producción no se modificó. Revisa la conexión, las herramientas PostgreSQL y el espacio disponible.");
  process.exitCode = 1;
});
