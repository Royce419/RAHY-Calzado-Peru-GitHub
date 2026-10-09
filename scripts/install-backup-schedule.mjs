import { chmod, cp, mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Run outside Desktop so unattended launchd jobs do not need access to protected
// Desktop documents or depend on iCloud downloading project files.
const runtime = join(homedir(), "Library/Application Support/RAHYBackups");
const label = "com.rahy.database-backup";
const folder = join(homedir(), "Library/LaunchAgents");
const logs = join(runtime, ".local-security/logs");
const plist = join(folder, `${label}.plist`);
const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
await mkdir(folder, { recursive: true });
await mkdir(join(runtime, "scripts/helpers"), { recursive: true, mode: 0o700 });
await chmod(runtime, 0o700);
await cp(join(root, ".local-security"), join(runtime, ".local-security"), { recursive: true });
for (const script of ["backup-database.mjs", "helpers/backup-crypto.mjs"]) {
  await cp(join(root, "scripts", script), join(runtime, "scripts", script));
}
if (!process.env.DATABASE_URL) process.loadEnvFile(join(root, ".env.local"));
if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL.");
await writeFile(join(runtime, ".env.local"), `DATABASE_URL=${JSON.stringify(process.env.DATABASE_URL)}\n`, { mode: 0o600 });
await chmod(join(runtime, ".env.local"), 0o600);
await mkdir(logs, { recursive: true, mode: 0o700 });
await writeFile(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${escape(process.execPath)}</string><string>${escape(join(runtime, "scripts/backup-database.mjs"))}</string><string>--verify</string></array>
<key>WorkingDirectory</key><string>${escape(runtime)}</string>
<key>StartInterval</key><integer>86400</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>${escape(join(logs, "backup.log"))}</string>
<key>StandardErrorPath</key><string>${escape(join(logs, "backup-error.log"))}</string>
<key>ProcessType</key><string>Background</string>
<key>Umask</key><integer>63</integer>
</dict></plist>
`, { mode: 0o600 });
const domain = `gui/${process.getuid()}`;
try { execFileSync("launchctl", ["bootout", domain, plist], { stdio: "ignore" }); } catch { /* First installation. */ }
execFileSync("launchctl", ["bootstrap", domain, plist], { stdio: "ignore" });
console.log("Respaldo diario instalado; se ejecuta con la sesión de esta Mac activa.");
