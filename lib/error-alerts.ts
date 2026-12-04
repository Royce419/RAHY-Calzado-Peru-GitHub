/**
 * FUNCIÓN PRINCIPAL: Cuenta los errores del servidor y decide cuándo avisar al propietario (una vez cada 6 horas
 * por tipo de error). Solo guarda el nombre del evento, un código corto y la ruta.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type {ServerErrorReport} from "./security-log";

type Sql = {
  <T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]>;
  query: (text: string, values?: unknown[]) => Promise<unknown>;
};

export const ERROR_EVENTS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_error_events(
  key TEXT PRIMARY KEY, event TEXT NOT NULL, code TEXT NOT NULL, route TEXT NOT NULL DEFAULT '',
  occurrences INTEGER NOT NULL DEFAULT 1, first_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), alerted_at TIMESTAMPTZ)`;
export const ALERT_INTERVAL_MS = 6 * 60 * 60 * 1000;

let ready: Promise<void> | null = null;
async function ensureErrorEvents(sql: Sql) {
  if (!ready) ready = (async () => {
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") { await sql`SELECT key FROM rahy_error_events LIMIT 0`; return; }
    await sql.query(ERROR_EVENTS_SCHEMA);
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}

const clean = (value: string, max: number) => value.replace(/[^\p{L}\p{N} ._:/\[\]()-]/gu, "").slice(0, max);
// Si la base no responde, el aviso igual sale, limitado por proceso.
const memoryAlerts = new Map<string, number>();

/** Cuenta el error y decide si toca avisar. Devuelve cuántas veces ocurrió en total, o null si no toca avisar. */
export async function claimErrorAlert(report: ServerErrorReport, sql: Sql | null, now = Date.now()): Promise<number | null> {
  const event = clean(report.event, 120) || "Error", code = clean(report.code, 40) || "UNKNOWN", route = clean(report.route || "", 160);
  const key = `${event}|${route}`;
  if (sql) {
    try {
      await ensureErrorEvents(sql);
      await sql`INSERT INTO rahy_error_events(key,event,code,route) VALUES(${key},${event},${code},${route})
        ON CONFLICT(key) DO UPDATE SET occurrences=rahy_error_events.occurrences+1,last_at=NOW(),code=EXCLUDED.code`;
      // Atómico: si dos peticiones fallan a la vez, solo una envía el correo.
      const claimed = await sql`UPDATE rahy_error_events SET alerted_at=NOW()
        WHERE key=${key} AND (alerted_at IS NULL OR alerted_at < NOW() - ${`${ALERT_INTERVAL_MS / 1000} seconds`}::interval)
        RETURNING occurrences` as {occurrences: number}[];
      return claimed.length ? Number(claimed[0].occurrences) : null;
    } catch { /* Se usa el límite en memoria. */ }
  }
  const last = memoryAlerts.get(key);
  if (last !== undefined && now - last < ALERT_INTERVAL_MS) return null;
  memoryAlerts.set(key, now);
  return 1;
}

