/**
 * FUNCIÓN PRINCIPAL: Migración y reglas SQL de numeración de pedidos, conservando referencias anteriores.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
/** One atomic migration: preserve legacy links and serialize numbering with inserts. */
export const ORDER_NUMBERING_MIGRATION = `
DO $migration$
DECLARE
  next_number BIGINT;
  anchor_date TIMESTAMPTZ;
  pending_order RECORD;
BEGIN
  PERFORM pg_advisory_xact_lock(701289, 1);
  IF EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'rahy_orders' AND column_name = 'legacy_id') THEN
    RETURN;
  END IF;
  LOCK TABLE rahy_orders IN ACCESS EXCLUSIVE MODE;
  ALTER TABLE rahy_orders ADD COLUMN legacy_id TEXT;
  CREATE UNIQUE INDEX rahy_orders_legacy_id_idx ON rahy_orders(legacy_id) WHERE legacy_id IS NOT NULL;
  CREATE TABLE rahy_order_counter (singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton), last_number BIGINT NOT NULL);
  SELECT GREATEST(701289, COALESCE(MAX(CASE WHEN id ~ '^[0-9]{1,15}$' THEN id::BIGINT END), 0))
    INTO next_number FROM rahy_orders;
  SELECT created_at INTO anchor_date FROM rahy_orders WHERE id = '701289';
  FOR pending_order IN SELECT id FROM rahy_orders
    WHERE id LIKE 'RAHY-%' AND created_at >= anchor_date
    ORDER BY created_at ASC, id ASC
  LOOP
    next_number := next_number + 1;
    UPDATE rahy_orders SET legacy_id = id, id = next_number::TEXT WHERE id = pending_order.id;
  END LOOP;
  INSERT INTO rahy_order_counter(singleton, last_number) VALUES (TRUE, next_number);
  EXECUTE $definition$
    CREATE FUNCTION rahy_assign_order_number() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $function$
    DECLARE assigned_number BIGINT;
    BEGIN
      -- This row lock lasts until the order and its inventory transaction commits.
      PERFORM last_number FROM rahy_order_counter WHERE singleton = TRUE FOR UPDATE;
      -- Retries must neither allocate another number nor deduct inventory again.
      IF NEW.request_key IS NOT NULL AND EXISTS (
        SELECT 1 FROM rahy_orders WHERE request_key = NEW.request_key
      ) THEN RETURN NULL; END IF;
      IF NEW.id LIKE 'RAHY-%' THEN
        UPDATE rahy_order_counter SET last_number = last_number + 1
          WHERE singleton = TRUE RETURNING last_number INTO assigned_number;
        NEW.legacy_id := NEW.id;
        NEW.id := assigned_number::TEXT;
      ELSIF NEW.id ~ '^[0-9]{1,15}$' THEN
        UPDATE rahy_order_counter SET last_number = GREATEST(last_number, NEW.id::BIGINT) WHERE singleton = TRUE;
      END IF;
      RETURN NEW;
    END;
    $function$
  $definition$;
  CREATE TRIGGER rahy_order_number_before_insert BEFORE INSERT ON rahy_orders
    FOR EACH ROW EXECUTE FUNCTION rahy_assign_order_number();
END;
$migration$;
`;
