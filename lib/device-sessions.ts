import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { getDb } from "../db";

export type SessionKind = "admin" | "customer" | "staff";
export type DeviceSession = { id: string; kind: SessionKind; subject: string; device: string; created_at: string; expires_at: string };
type SessionRow = DeviceSession & { credential_hash: string };
export const SESSION_COOKIES = { admin: "rahy_admin_session_v3", customer: "rahy_customer_session_v2", staff: "rahy_staff_session_v2" } as const;
export const sessionCookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/" };
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
let schemaReady: Promise<void> | null = null;

export async function ensureDeviceSessions() {
  if (!schemaReady) schemaReady = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT id,token_hash,kind,subject,credential_hash,device,created_at,expires_at FROM rahy_device_sessions LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_device_sessions (
      id UUID PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('admin','customer','staff')),
      subject TEXT NOT NULL, credential_hash TEXT NOT NULL, device TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL
    )`;
    await sql`CREATE INDEX IF NOT EXISTS rahy_device_sessions_subject ON rahy_device_sessions(kind,subject)`;
  })();
  try { await schemaReady; } catch (error) { schemaReady = null; throw error; }
}

// Password changes and disabled/deleted accounts invalidate sessions on the next request.
async function credential(kind: SessionKind, subject: string) {
  if (kind === "admin") return process.env.ADMIN_PASSWORD ? hash(process.env.ADMIN_PASSWORD) : null;
  const sql = getDb();
  const rows = kind === "customer"
    ? await sql`SELECT password_hash FROM rahy_customers WHERE id=${subject} LIMIT 1`
    : await sql`SELECT password_hash FROM rahy_staff WHERE id=${subject} AND active=TRUE LIMIT 1`;
  return typeof rows[0]?.password_hash === "string" ? hash(rows[0].password_hash) : null;
}

function deviceName(request?: Request) {
  const ua = request?.headers.get("user-agent") || "";
  const os = /iPad/i.test(ua) ? "iPad" : /iPhone/i.test(ua) ? "iPhone" : /Android/i.test(ua) ? "Android" : /Windows/i.test(ua) ? "Windows" : /Macintosh/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "Dispositivo";
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox|FxiOS/i.test(ua) ? "Firefox" : /Chrome|CriOS/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : "Navegador";
  return `${browser} · ${os}`;
}

export async function createDeviceSession(kind: SessionKind, subject: string, maxAge: number, request?: Request, verifiedPasswordHash?: string) {
  if (!Number.isInteger(maxAge) || maxAge <= 0 || maxAge > 30 * 24 * 60 * 60) throw new Error("Duración de sesión inválida.");
  const fingerprint = await credential(kind, subject);
  if (!fingerprint) throw new Error("Cuenta no disponible.");
  if (verifiedPasswordHash && hash(verifiedPasswordHash) !== fingerprint) throw new Error("Las credenciales cambiaron. Inicia sesión nuevamente.");
  await ensureDeviceSessions();
  const token = randomBytes(32).toString("hex"), sql = getDb();
  await sql`DELETE FROM rahy_device_sessions WHERE kind=${kind} AND subject=${subject} AND expires_at<=NOW()`;
  await sql`INSERT INTO rahy_device_sessions(id,token_hash,kind,subject,credential_hash,device,expires_at)
    VALUES(${randomUUID()},${hash(token)},${kind},${subject},${fingerprint},${deviceName(request)},NOW()+${maxAge}::double precision * INTERVAL '1 second')`;
  // Every customer sign-up and login (password, Google, Microsoft, email code) ends here.
  // Loaded lazily so this module stays usable outside a Next request; an alert never blocks a login.
  if (kind === "customer") {
    try { (await import("./owner-alerts")).scheduleCustomerAccessAlert(subject, deviceName(request)); }
    catch { /* Alerts are optional. */ }
  }
  return token;
}

function cookieToken(request: Request, kind: SessionKind) {
  const value = (request.headers.get("cookie") || "").split(";").map(part => part.trim()).find(part => part.startsWith(`${SESSION_COOKIES[kind]}=`))?.slice(SESSION_COOKIES[kind].length + 1);
  return value && /^[0-9a-f]{64}$/.test(value) ? value : null;
}
async function readDeviceSession(request: Request, kind: SessionKind): Promise<DeviceSession | null> {
  const token = cookieToken(request, kind);
  if (!token) return null;
  const sql = getDb();
  const rows = await sql`SELECT id,kind,subject,credential_hash,device,created_at,expires_at FROM rahy_device_sessions
    WHERE token_hash=${hash(token)} AND kind=${kind} AND expires_at>NOW() LIMIT 1`
    .catch((error: {code?: string}) => { if (error.code === "42P01") return []; throw error; }) as SessionRow[];
  const row = rows[0];
  if (!row || row.kind !== kind || !Number.isFinite(new Date(row.expires_at).getTime()) || new Date(row.expires_at).getTime() <= Date.now()) return null;
  const current = await credential(kind, row.subject);
  if (!current || !/^[0-9a-f]{64}$/.test(row.credential_hash) || !timingSafeEqual(Buffer.from(current), Buffer.from(row.credential_hash))) return null;
  return { id: row.id, kind: row.kind, subject: row.subject, device: row.device, created_at: row.created_at, expires_at: row.expires_at };
}
const requestSessions = new WeakMap<Request, Map<SessionKind, Promise<DeviceSession | null>>>();
export function deviceSessionFromRequest(request: Request, kind: SessionKind) {
  let sessions = requestSessions.get(request);
  if (!sessions) { sessions = new Map(); requestSessions.set(request, sessions); }
  let result = sessions.get(kind);
  if (!result) { result = readDeviceSession(request, kind); sessions.set(kind, result); }
  return result;
}

export async function listDeviceSessions(session: DeviceSession) {
  const sql = getDb(), fingerprint = await credential(session.kind, session.subject);
  return await sql`SELECT id,device,created_at,expires_at FROM rahy_device_sessions
    WHERE kind=${session.kind} AND subject=${session.subject} AND credential_hash=${fingerprint} AND expires_at>NOW() ORDER BY created_at DESC`;
}
export async function revokeDeviceSessions(session: DeviceSession, target: "all" | "others" | string) {
  const sql = getDb();
  if (target === "all") return await sql`DELETE FROM rahy_device_sessions WHERE kind=${session.kind} AND subject=${session.subject}`;
  if (target === "others") return await sql`DELETE FROM rahy_device_sessions WHERE kind=${session.kind} AND subject=${session.subject} AND id<>${session.id}`;
  return await sql`DELETE FROM rahy_device_sessions WHERE kind=${session.kind} AND subject=${session.subject} AND id=${target}::uuid RETURNING id`;
}
export async function revokeSubjectSessions(kind: SessionKind, subject: string) {
  const sql = getDb();
  await sql`DELETE FROM rahy_device_sessions WHERE kind=${kind} AND subject=${subject}`.catch((error: {code?: string}) => { if (error.code !== "42P01") throw error; });
}
export async function revokeRequestSessions(request: Request) {
  const sql = getDb();
  for (const kind of ["admin", "staff", "customer"] as const) {
    const token = cookieToken(request, kind);
    if (token) await sql`DELETE FROM rahy_device_sessions WHERE token_hash=${hash(token)} AND kind=${kind}`.catch((error: {code?: string}) => { if (error.code !== "42P01") throw error; });
  }
}
