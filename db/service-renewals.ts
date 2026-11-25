import {getDb} from "./index";

export const SERVICE_RENEWALS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_service_renewals (
 id UUID PRIMARY KEY,
 provider TEXT NOT NULL,
 category TEXT NOT NULL,
 next_charge_date DATE,
 cycle TEXT NOT NULL CHECK(cycle IN ('monthly','annual','once')),
 amount_cents INTEGER CHECK(amount_cents IS NULL OR amount_cents>=0),
 currency TEXT NOT NULL CHECK(currency IN ('USD','PEN')),
 notice_days INTEGER NOT NULL DEFAULT 7 CHECK(notice_days BETWEEN 1 AND 60),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','migrating','planned','cancelled')),
 notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;

export const SERVICE_PAYMENTS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_service_payments (
 id UUID PRIMARY KEY,
 service_id UUID REFERENCES rahy_service_renewals(id) ON DELETE SET NULL,
 provider TEXT NOT NULL,
 category TEXT NOT NULL,
 charge_date DATE NOT NULL,
 paid_on DATE NOT NULL,
 amount_cents INTEGER NOT NULL CHECK(amount_cents>=0),
 currency TEXT NOT NULL CHECK(currency IN ('USD','PEN')),
 reference TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(service_id,charge_date)
)`;

let ready: Promise<void> | null = null;
export async function ensureServiceRenewals() {
  if (!ready) ready = (async () => {
    const sql = getDb();
    if (process.env.DATABASE_SCHEMA_MODE === "provisioned") {
      await sql`SELECT id,provider,next_charge_date,cycle,amount_cents,currency,notice_days,status,notes FROM rahy_service_renewals LIMIT 0`;
      await sql`SELECT id,service_id,provider,category,charge_date,paid_on,amount_cents,currency,reference FROM rahy_service_payments LIMIT 0`;
      return;
    }
    await sql.query(SERVICE_RENEWALS_SCHEMA);
    await sql.query(SERVICE_PAYMENTS_SCHEMA);
    await sql`CREATE INDEX IF NOT EXISTS rahy_service_payments_paid_on ON rahy_service_payments(paid_on DESC)`;
    await sql`INSERT INTO rahy_service_renewals(id,provider,category,cycle,currency,notice_days,status,notes) VALUES
      ('10000000-0000-4000-8000-000000000001','Cloudflare','Alojamiento actual','monthly','USD',10,'migrating','Migración prevista a Hostinger.'),
      ('10000000-0000-4000-8000-000000000002','Neon','PostgreSQL · neondb (principal)','monthly','USD',7,'active','Proyecto Neon: neon-green-pillow · Rama: main · Base secundaria: worker_industrial.'),
      ('10000000-0000-4000-8000-000000000003','Vercel Blob','Fotos y comprobantes','monthly','USD',7,'active',''),
      ('10000000-0000-4000-8000-000000000004','Hostinger','Próximo alojamiento','annual','USD',15,'planned','Configurar antes de la migración.'),
      ('10000000-0000-4000-8000-000000000005','Dominio rahy-peru.com','Renovación del dominio','annual','USD',30,'active','')
      ON CONFLICT(id) DO NOTHING`;
  })();
  try { await ready; } catch (cause) { ready = null; throw cause; }
}
