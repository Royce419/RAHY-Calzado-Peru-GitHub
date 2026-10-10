/**
 * FUNCIÓN PRINCIPAL: Límite de intentos de acceso para proteger los formularios de autenticación.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { createHash } from "node:crypto";
import { getDb } from "../db";

const LIMIT = 5;
const WINDOW_MINUTES = 5;
let ready: Promise<void> | null = null;

function fingerprint(request: Request, scope: string) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = request.headers.get("cf-connecting-ip") || forwarded || request.headers.get("x-real-ip") || "unknown";
  // v2 reinicia de forma segura los bloqueos anteriores sin tocar pedidos ni inventario.
  return createHash("sha256").update(`rahy-${scope}-v2:${address}`).digest("hex");
}

async function ensureTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT fingerprint,failures,window_started,blocked_until FROM rahy_login_attempts LIMIT 0`; return; }
    await sql`CREATE TABLE IF NOT EXISTS rahy_login_attempts (
      fingerprint TEXT PRIMARY KEY,
      failures INTEGER NOT NULL DEFAULT 0,
      window_started TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      blocked_until TIMESTAMPTZ
    )`;
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}

export async function loginRateStatus(request: Request, scope = "admin") {
  const sql = getDb();
  const key = fingerprint(request, scope);
  const read=()=>sql`SELECT blocked_until FROM rahy_login_attempts WHERE fingerprint=${key} LIMIT 1`;
  const rows = await read().catch(async(error: {code?:string})=>{
    if(error.code!=="42P01")throw error;
    await ensureTable();return read();
  }) as Array<{blocked_until:string|null}>;
  const blockedUntil = rows[0]?.blocked_until ? new Date(rows[0].blocked_until) : null;
  return { key, blocked: Boolean(blockedUntil && blockedUntil.getTime() > Date.now()), retryAfter: blockedUntil ? Math.max(1, Math.ceil((blockedUntil.getTime()-Date.now())/1000)) : 0 };
}

export async function recordLoginFailure(key: string) {
  const sql = getDb();
  await sql`INSERT INTO rahy_login_attempts (fingerprint,failures,window_started,blocked_until)
    VALUES (${key},1,NOW(),NULL)
    ON CONFLICT (fingerprint) DO UPDATE SET
      failures=CASE WHEN rahy_login_attempts.window_started < NOW()-INTERVAL '5 minutes' THEN 1 ELSE rahy_login_attempts.failures+1 END,
      window_started=CASE WHEN rahy_login_attempts.window_started < NOW()-INTERVAL '5 minutes' THEN NOW() ELSE rahy_login_attempts.window_started END,
      blocked_until=CASE WHEN (CASE WHEN rahy_login_attempts.window_started < NOW()-INTERVAL '5 minutes' THEN 1 ELSE rahy_login_attempts.failures+1 END)>=${LIMIT} THEN NOW()+INTERVAL '5 minutes' ELSE NULL END`;
}

export async function clearLoginFailures(key: string) {
  const sql = getDb();
  await sql`DELETE FROM rahy_login_attempts WHERE fingerprint=${key}`;
}

// Reserve an attempt atomically before expensive password checking. Concurrent
// requests cannot all pass a separate read of the remaining attempts.
export async function reserveLoginAttempt(request: Request, scope = "admin") {
  const key = fingerprint(request, scope), sql = getDb();
  const reserve = () => sql`INSERT INTO rahy_login_attempts(fingerprint,failures,window_started,blocked_until)
    VALUES(${key},1,NOW(),NULL)
    ON CONFLICT(fingerprint) DO UPDATE SET
      failures=CASE WHEN rahy_login_attempts.window_started<NOW()-INTERVAL '5 minutes' THEN 1 ELSE rahy_login_attempts.failures+1 END,
      window_started=CASE WHEN rahy_login_attempts.window_started<NOW()-INTERVAL '5 minutes' THEN NOW() ELSE rahy_login_attempts.window_started END,
      blocked_until=CASE WHEN rahy_login_attempts.window_started>=NOW()-INTERVAL '5 minutes' AND rahy_login_attempts.failures+1>=${LIMIT} THEN NOW()+INTERVAL '5 minutes' ELSE NULL END
    WHERE rahy_login_attempts.blocked_until IS NULL OR rahy_login_attempts.blocked_until<=NOW()
    RETURNING fingerprint`;
  const rows = await reserve().catch(async (error: {code?: string}) => {
    if (error.code !== "42P01") throw error;
    await ensureTable(); return reserve();
  });
  if (rows.length) return { key, blocked: false, retryAfter: 0 };
  const status = await loginRateStatus(request, scope);
  return { key, blocked: true, retryAfter: Math.max(1, status.retryAfter) };
}

export const LOGIN_WINDOW_MINUTES = WINDOW_MINUTES;
