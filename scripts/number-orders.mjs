import { neon } from '@neondatabase/serverless';
import { ORDER_NUMBERING_MIGRATION } from '../db/order-numbering.ts';

if (!process.env.DATABASE_URL) {
  try { process.loadEnvFile('.env.local'); } catch { /* connection must be supplied by the operator */ }
}
if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL. Configura .env.local o la variable de entorno para revisar y aplicar la numeración.');
const sql = neon(process.env.DATABASE_URL);
const ready = await sql`SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='rahy_orders' AND column_name='legacy_id'`;
if (ready.length) {
  console.log('Numeración ya instalada.');
  console.table(await sql`SELECT legacy_id AS codigo_anterior,id AS numero_pedido FROM rahy_orders WHERE legacy_id IS NOT NULL ORDER BY id::bigint`);
} else {
  const plan = await sql`WITH last_number AS (
    SELECT GREATEST(701289, COALESCE(MAX(CASE WHEN id ~ '^[0-9]{1,15}$' THEN id::BIGINT END), 0)) AS n FROM rahy_orders
  ) SELECT id AS codigo_anterior, ((SELECT n FROM last_number) + ROW_NUMBER() OVER (ORDER BY created_at,id))::TEXT AS numero_pedido
    FROM rahy_orders WHERE id LIKE 'RAHY-%' AND created_at >= (SELECT created_at FROM rahy_orders WHERE id='701289') ORDER BY created_at,id`;
  console.table(plan);
  if (process.argv.includes('--apply')) {
    await sql.query(ORDER_NUMBERING_MIGRATION);
    console.log('Numeración aplicada. Los códigos anteriores siguen disponibles como referencia.');
  } else console.log('Vista previa: no se modificaron datos. Usa --apply para aplicar.');
}
