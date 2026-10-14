export const BUSINESS_SCHEMA = `
CREATE TABLE IF NOT EXISTS rahy_order_finances (
 order_id TEXT PRIMARY KEY REFERENCES rahy_orders(id),items_snapshot TEXT NOT NULL,
 unit_costs JSONB NOT NULL CHECK(jsonb_typeof(unit_costs)='array'),
 shipping_cents INTEGER NOT NULL CHECK(shipping_cents>=0),expenses_cents INTEGER NOT NULL CHECK(expenses_cents>=0),
 discount_cents INTEGER NOT NULL CHECK(discount_cents>=0),version INTEGER NOT NULL DEFAULT 1,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS rahy_order_cases (
 id UUID PRIMARY KEY,request_key UUID NOT NULL UNIQUE,order_id TEXT NOT NULL REFERENCES rahy_orders(id),
 kind TEXT NOT NULL CHECK(kind IN ('Cambio','Devolución')),status TEXT NOT NULL DEFAULT 'Abierto' CHECK(status IN ('Abierto','Resuelto','Cancelado')),
 source_items TEXT NOT NULL,source_index INTEGER NOT NULL CHECK(source_index>=0),quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 100),
 returned_item JSONB NOT NULL,replacement JSONB,restock BOOLEAN NOT NULL,
 refund_cents INTEGER NOT NULL CHECK(refund_cents>=0),extra_cents INTEGER NOT NULL CHECK(extra_cents>=0),
 reason TEXT NOT NULL,reference TEXT NOT NULL DEFAULT '',tracking_number TEXT NOT NULL DEFAULT '',resolution_note TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),resolved_at TIMESTAMPTZ,version INTEGER NOT NULL DEFAULT 1,
 CHECK((status='Resuelto')=(resolved_at IS NOT NULL)),CHECK((kind='Cambio')=(replacement IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS rahy_order_cases_order_idx ON rahy_order_cases(order_id,created_at DESC);
CREATE TABLE IF NOT EXISTS rahy_business_events (
 id UUID PRIMARY KEY,order_id TEXT NOT NULL REFERENCES rahy_orders(id),kind TEXT NOT NULL,
 payload JSONB NOT NULL,at TIMESTAMPTZ NOT NULL DEFAULT NOW(),actor TEXT NOT NULL DEFAULT 'Propietario'
);
`;

export const POST_SALE_GUARD = `
CREATE OR REPLACE FUNCTION rahy_preserve_post_sale_order() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF (OLD.items_json IS DISTINCT FROM NEW.items_json OR OLD.total_cents IS DISTINCT FROM NEW.total_cents
  OR OLD.balance_cents IS DISTINCT FROM NEW.balance_cents OR OLD.status IS DISTINCT FROM NEW.status
  OR OLD.shipping_status IS DISTINCT FROM NEW.shipping_status OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at)
  AND EXISTS(SELECT 1 FROM public.rahy_order_cases WHERE order_id=OLD.id AND status='Resuelto') THEN
  RAISE EXCEPTION USING ERRCODE='23514',CONSTRAINT='rahy_post_sale_order_lock',MESSAGE='El pedido tiene una postventa resuelta. Conserva la venta original y utiliza Cambios y devoluciones.';
 END IF;
 RETURN NEW;
END $$;
`;
