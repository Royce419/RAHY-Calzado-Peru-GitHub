// Columnas de destino de rahy_orders, iguales a las que agrega ensureOrdersTable en db/index.ts.
// Las pruebas que crean su propia tabla rahy_orders deben incluirlas: las rutas de pedidos las insertan.
export const ORDER_DESTINATION_COLUMNS = `
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_country TEXT NOT NULL DEFAULT '';
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_department TEXT NOT NULL DEFAULT '';
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_province TEXT NOT NULL DEFAULT '';
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_district TEXT NOT NULL DEFAULT '';
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_agency_id INTEGER;
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_latitude DOUBLE PRECISION;
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_longitude DOUBLE PRECISION;
  ALTER TABLE rahy_orders ADD COLUMN IF NOT EXISTS destination_source TEXT NOT NULL DEFAULT 'manual';
`;
