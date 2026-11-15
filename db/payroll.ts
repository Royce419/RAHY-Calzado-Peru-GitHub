import {getDb} from './index';

export const PAYROLL_RATES_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_payroll_rates (
 worker_ref TEXT PRIMARY KEY CHECK(length(worker_ref)<=100),
 worker_email TEXT NOT NULL DEFAULT '' CHECK(worker_email=lower(worker_email) AND length(worker_email)<=254),
 hourly_rate_cents INTEGER NOT NULL DEFAULT 0 CHECK(hourly_rate_cents>=0 AND hourly_rate_cents<=10000000),
 monthly_salary_cents INTEGER NOT NULL DEFAULT 0 CHECK(monthly_salary_cents>=0 AND monthly_salary_cents<=100000000),
 rahy_actor_ref TEXT NOT NULL DEFAULT '' CHECK(length(rahy_actor_ref)<=120),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

export const PAYROLL_ADJUSTMENTS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_payroll_adjustments (
 worker_ref TEXT NOT NULL CHECK(length(worker_ref)<=100),
 work_date DATE NOT NULL,
 started_at TIMESTAMPTZ NOT NULL,
 ended_at TIMESTAMPTZ NOT NULL,
 break_seconds INTEGER NOT NULL DEFAULT 0 CHECK(break_seconds>=0 AND break_seconds<=86400),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=300),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(worker_ref,work_date),
 CHECK(ended_at>started_at),
 CHECK(EXTRACT(EPOCH FROM (ended_at-started_at))>break_seconds)
)`;

export const PAYROLL_DEDUCTIONS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_payroll_deductions (
 worker_ref TEXT NOT NULL CHECK(length(worker_ref)<=100),
 payroll_month TEXT NOT NULL CHECK(payroll_month~'^\\d{4}-\\d{2}$'),
 absent_days INTEGER NOT NULL DEFAULT 0 CHECK(absent_days BETWEEN 0 AND 31),
 absent_minutes INTEGER NOT NULL DEFAULT 0 CHECK(absent_minutes BETWEEN 0 AND 44640),
 workday_minutes INTEGER NOT NULL DEFAULT 300 CHECK(workday_minutes BETWEEN 60 AND 1440),
 note TEXT NOT NULL DEFAULT '' CHECK(length(note)<=300),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(worker_ref,payroll_month)
)`;

let ready: Promise<void> | null = null;
export async function ensurePayrollRatesTable() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === 'provisioned') {
      await sql`SELECT worker_ref,worker_email,monthly_salary_cents,rahy_actor_ref,updated_at FROM rahy_payroll_rates LIMIT 0`;
      await sql`SELECT worker_ref,work_date,started_at,ended_at,break_seconds,note,updated_at FROM rahy_payroll_adjustments LIMIT 0`;
      await sql`SELECT worker_ref,payroll_month,absent_days,absent_minutes,workday_minutes,note,updated_at FROM rahy_payroll_deductions LIMIT 0`;
      return;
    }
    await sql.query(PAYROLL_RATES_SCHEMA);
    await sql.query(PAYROLL_ADJUSTMENTS_SCHEMA);
    await sql.query(PAYROLL_DEDUCTIONS_SCHEMA);
    await sql`ALTER TABLE rahy_payroll_rates ADD COLUMN IF NOT EXISTS monthly_salary_cents INTEGER NOT NULL DEFAULT 0 CHECK(monthly_salary_cents>=0 AND monthly_salary_cents<=100000000)`;
    await sql`ALTER TABLE rahy_payroll_rates ADD COLUMN IF NOT EXISTS rahy_actor_ref TEXT NOT NULL DEFAULT '' CHECK(length(rahy_actor_ref)<=120)`;
    await sql`ALTER TABLE rahy_payroll_rates ALTER COLUMN hourly_rate_cents SET DEFAULT 0`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS rahy_payroll_rates_actor_unique ON rahy_payroll_rates(rahy_actor_ref) WHERE rahy_actor_ref<>''`;
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}

export type PayrollAdjustment = {
  worker_ref: string; work_date: Date | string; started_at: Date | string; ended_at: Date | string;
  break_seconds: number; note: string; updated_at: Date | string;
};

export async function payrollRates() {
  await ensurePayrollRatesTable();
  const sql = getDb();
  return await sql`SELECT worker_ref,worker_email,monthly_salary_cents,rahy_actor_ref,updated_at FROM rahy_payroll_rates` as {worker_ref: string; worker_email: string; monthly_salary_cents: number; rahy_actor_ref: string; updated_at: Date | string}[];
}

export async function savePayrollSalary(workerRef: string, email: string, monthlySalaryCents: number, rahyActorRef: string) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  const rows = await sql`INSERT INTO rahy_payroll_rates(worker_ref,worker_email,monthly_salary_cents,rahy_actor_ref) VALUES(${workerRef},${email},${monthlySalaryCents},${rahyActorRef}) ON CONFLICT(worker_ref) DO UPDATE SET worker_email=EXCLUDED.worker_email,monthly_salary_cents=EXCLUDED.monthly_salary_cents,rahy_actor_ref=EXCLUDED.rahy_actor_ref,updated_at=NOW() RETURNING worker_ref,worker_email,monthly_salary_cents,rahy_actor_ref,updated_at`;
  return rows[0] as {worker_ref: string; worker_email: string; monthly_salary_cents: number; rahy_actor_ref: string; updated_at: Date | string};
}

export async function payrollActorExists(actorRef: string) {
  if (actorRef === '' || actorRef === 'owner') return true;
  const id = actorRef.startsWith('staff:') ? actorRef.slice(6) : '';
  if (!id) return false;
  const sql = getDb();
  const rows = await sql`SELECT id FROM rahy_staff WHERE id=${id}::uuid LIMIT 1`;
  return rows.length > 0;
}

export type PayrollActivity = {at: Date | string; actor: unknown; category: string; action: string; reference: string};
export async function payrollActivities(from: string, to: string) {
  const sql = getDb();
  return await sql`SELECT at,actor,category,action,reference FROM (
    SELECT at,actor,'Pedido'::text AS category,action,order_id::text AS reference FROM rahy_order_audit
      WHERE at >= (${from}::date::timestamp AT TIME ZONE 'America/Lima') AND at < ((${to}::date+1)::timestamp AT TIME ZONE 'America/Lima')
    UNION ALL
    SELECT at,actor,'Calzado'::text AS category,action,product_id::text AS reference FROM rahy_catalog_audit
      WHERE at >= (${from}::date::timestamp AT TIME ZONE 'America/Lima') AND at < ((${to}::date+1)::timestamp AT TIME ZONE 'America/Lima')
  ) AS activity ORDER BY at DESC LIMIT 2000` as PayrollActivity[];
}

export async function payrollAdjustments(from: string, to: string) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  return await sql`SELECT worker_ref,work_date,started_at,ended_at,break_seconds,note,updated_at
    FROM rahy_payroll_adjustments WHERE work_date BETWEEN ${from}::date AND ${to}::date` as PayrollAdjustment[];
}

export async function savePayrollAdjustment(workerRef: string, workDate: string, startedAt: string, endedAt: string, breakSeconds: number, note: string) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  const rows = await sql`INSERT INTO rahy_payroll_adjustments(worker_ref,work_date,started_at,ended_at,break_seconds,note)
    VALUES(${workerRef},${workDate}::date,${startedAt}::timestamptz,${endedAt}::timestamptz,${breakSeconds},${note})
    ON CONFLICT(worker_ref,work_date) DO UPDATE SET started_at=EXCLUDED.started_at,ended_at=EXCLUDED.ended_at,
      break_seconds=EXCLUDED.break_seconds,note=EXCLUDED.note,updated_at=NOW()
    RETURNING worker_ref,work_date,started_at,ended_at,break_seconds,note,updated_at`;
  return rows[0] as PayrollAdjustment;
}

export type PayrollDeduction = {
  worker_ref: string; payroll_month: string; absent_days: number; absent_minutes: number;
  workday_minutes: number; note: string; updated_at: Date | string;
};
export async function payrollDeductions(month: string) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  return await sql`SELECT worker_ref,payroll_month,absent_days,absent_minutes,workday_minutes,note,updated_at
    FROM rahy_payroll_deductions WHERE payroll_month=${month}` as PayrollDeduction[];
}
export async function savePayrollDeduction(workerRef: string, month: string, absentDays: number, absentMinutes: number, workdayMinutes: number, note: string) {
  await ensurePayrollRatesTable();
  const sql = getDb();
  const rows = await sql`INSERT INTO rahy_payroll_deductions(worker_ref,payroll_month,absent_days,absent_minutes,workday_minutes,note)
    VALUES(${workerRef},${month},${absentDays},${absentMinutes},${workdayMinutes},${note})
    ON CONFLICT(worker_ref,payroll_month) DO UPDATE SET absent_days=EXCLUDED.absent_days,absent_minutes=EXCLUDED.absent_minutes,
      workday_minutes=EXCLUDED.workday_minutes,note=EXCLUDED.note,updated_at=NOW()
    RETURNING worker_ref,payroll_month,absent_days,absent_minutes,workday_minutes,note,updated_at`;
  return rows[0] as PayrollDeduction;
}
