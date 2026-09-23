// Historical correction: clears contradictory balances without fabricating a new collection.
export async function reconcilePaidOrders(sql, {apply=false, batch='paid-balances-2026-09-23'}={}) {
  const summary=()=>sql`SELECT
    count(*) FILTER (WHERE status='Pago concluido' AND balance_cents>0)::int AS affected_orders,
    COALESCE(sum(balance_cents) FILTER (WHERE status='Pago concluido' AND balance_cents>0),0)::bigint AS correction_cents,
    count(*) FILTER (WHERE status='Pago concluido' AND balance_cents>0 AND created_at>='2026-09-01T00:00:00-05:00'::timestamptz)::int AS september_affected_orders,
    COALESCE(sum(balance_cents) FILTER (WHERE status='Pago concluido' AND balance_cents>0 AND created_at>='2026-09-01T00:00:00-05:00'::timestamptz),0)::bigint AS september_correction_cents,
    COALESCE(sum(total_cents) FILTER (WHERE created_at>='2026-09-01T00:00:00-05:00'::timestamptz),0)::bigint AS september_sales_cents,
    COALESCE(sum(balance_cents) FILTER (WHERE created_at>='2026-09-01T00:00:00-05:00'::timestamptz),0)::bigint AS september_balance_cents
    FROM rahy_orders WHERE cancelled_at IS NULL AND status<>'Anulado'`;
  const before=(await summary())[0];
  if (!apply) return {before};
  const results=await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext('rahy-paid-balance-reconciliation'))`,
    sql`SELECT set_config('rahy.actor','{"name":"Regularización de pagos concluidos solicitada por el propietario","role":"owner"}',true)`,
    sql`CREATE TABLE IF NOT EXISTS rahy_paid_balance_backup (
      batch TEXT NOT NULL,order_id TEXT NOT NULL,saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      before_data JSONB NOT NULL,PRIMARY KEY(batch,order_id))`,
    sql`WITH candidates AS MATERIALIZED (
      SELECT * FROM rahy_orders WHERE status='Pago concluido' AND balance_cents>0 AND cancelled_at IS NULL FOR UPDATE
    ), saved AS (
      INSERT INTO rahy_paid_balance_backup(batch,order_id,before_data)
      SELECT ${batch},id,to_jsonb(candidates) FROM candidates RETURNING order_id,before_data
    ), updated AS (
      UPDATE rahy_orders o SET balance_cents=0,
        status_history=COALESCE(o.status_history,'[]'::jsonb)||jsonb_build_array(jsonb_build_object(
          'status','Saldo regularizado a S/ 0: pedido ya marcado como Pago concluido',
          'at',NOW(),'source',${batch}::text,'previousBalance',o.balance_cents/100.0,
          'note','Corrección histórica solicitada por el propietario; no representa un nuevo cobro'))
      FROM saved WHERE o.id=saved.order_id
      RETURNING o.id,(saved.before_data->>'balance_cents')::bigint AS corrected_cents,
        o.created_at>='2026-09-01T00:00:00-05:00'::timestamptz AS in_september
    ) SELECT count(*)::int AS updated_orders,COALESCE(sum(corrected_cents),0)::bigint AS corrected_cents,
      COALESCE(sum(corrected_cents) FILTER (WHERE in_september),0)::bigint AS september_corrected_cents FROM updated`,
  ]);
  return {batch,before,applied:results.at(-1)[0],after:(await summary())[0]};
}
