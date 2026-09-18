import { neon } from '@neondatabase/serverless';
import { ORDER_CLOSURE_CUTOFF } from '../lib/admin-order-view.ts';

if (!process.env.DATABASE_URL) {
  try { process.loadEnvFile('.env.local'); } catch { /* supplied by operator */ }
}
if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL. No se modificaron pedidos.');
const sql = neon(process.env.DATABASE_URL);
const marker = 'cierre-entregas-2026-08-31';
const preview = await sql`SELECT count(*)::int AS pedidos,
  COALESCE(sum(total_cents),0)::bigint AS total_centimos,
  COALESCE(sum(balance_cents),0)::bigint AS saldo_historico_centimos
  FROM rahy_orders WHERE created_at < ${ORDER_CLOSURE_CUTOFF}::timestamptz
  AND status <> 'Anulado' AND shipping_status <> 'Entregado'`;
console.table(preview);
if (!process.argv.includes('--apply')) {
  console.log('Vista previa. Usa --apply para marcar las entregas hasta el 31/08/2026 inclusive (hora de Perú). Los pagos y saldos históricos se conservan.');
} else {
  const results = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext(${marker}))`,
    sql`SELECT set_config('rahy.actor', '{"name":"Propietario: cierre de entregas al 31/08/2026","role":"owner"}', true)`,
    sql`CREATE TABLE IF NOT EXISTS rahy_order_closure_backup (
      migration TEXT NOT NULL, order_id TEXT NOT NULL, saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      before_data JSONB NOT NULL, PRIMARY KEY (migration, order_id)
    )`,
    sql`WITH candidates AS MATERIALIZED (
      SELECT * FROM rahy_orders WHERE created_at < ${ORDER_CLOSURE_CUTOFF}::timestamptz
      AND status <> 'Anulado' AND shipping_status <> 'Entregado'
      AND NOT EXISTS (SELECT 1 FROM rahy_order_closure_backup b WHERE b.migration=${marker} AND b.order_id=rahy_orders.id)
      FOR UPDATE
    ), saved AS (
      INSERT INTO rahy_order_closure_backup (migration, order_id, before_data)
      SELECT ${marker}, id, to_jsonb(candidates) FROM candidates
      RETURNING order_id
    ), updated AS (
      UPDATE rahy_orders o SET shipping_status='Entregado',
      status_history=COALESCE(o.status_history,'[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('status','Entregado','at',now(),'note','Entrega confirmada por el propietario: pedidos hasta el 31/08/2026'))
      FROM saved WHERE o.id=saved.order_id RETURNING o.id
    ) SELECT count(*)::int AS entregas_actualizadas FROM updated`,
  ]);
  console.table(results.at(-1));
}
