import {getDb} from './index';

export const PAYROLL_RATES_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_payroll_rates (
 worker_ref TEXT PRIMARY KEY CHECK(length(worker_ref)<=100),
 worker_email TEXT NOT NULL DEFAULT '' CHECK(worker_email=lower(worker_email) AND length(worker_email)<=254),
 hourly_rate_cents INTEGER NOT NULL CHECK(hourly_rate_cents>=0 AND hourly_rate_cents<=10000000),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

let ready: Promise<void> | null = null;
export async function ensurePayrollRatesTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === 'provisioned') { await sql`SELECT worker_ref,worker_email,hourly_rate_cents,updated_at FROM rahy_payroll_rates LIMIT 0`; return; }
    await sql.query(PAYROLL_RATES_SCHEMA);
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}

export async function payrollRates() {
  await ensurePayrollRatesTable();
  const sql = getDb();
  return await sql`SELECT worker_ref,worker_email,hourly_rate_cents,updated_at FROM rahy_payroll_rates` as {worker_ref: string; worker_email: string; hourly_rate_cents: number; updated_at: Date | string}[];
}

export async function savePayrollRate(workerRef: string, email: string, hourlyRateCents: number) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  const rows = await sql`INSERT INTO rahy_payroll_rates(worker_ref,worker_email,hourly_rate_cents) VALUES(${workerRef},${email},${hourlyRateCents}) ON CONFLICT(worker_ref) DO UPDATE SET worker_email=EXCLUDED.worker_email,hourly_rate_cents=EXCLUDED.hourly_rate_cents,updated_at=NOW() RETURNING worker_ref,worker_email,hourly_rate_cents,updated_at`;
  return rows[0] as {worker_ref: string; worker_email: string; hourly_rate_cents: number; updated_at: Date | string};
}
