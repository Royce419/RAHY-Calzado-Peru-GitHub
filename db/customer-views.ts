/**
 * FUNCIÓN PRINCIPAL: Modelos que consultan los clientes con sesión iniciada, para el propietario.
 * Una fila por cliente, modelo y día de Lima: el volumen crece con los clientes, no con cada clic.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {getDb} from './index';
import {OWNER_EMAILS} from '../lib/owner-access';

export const CUSTOMER_VIEWS_SCHEMA = `CREATE TABLE IF NOT EXISTS rahy_customer_views (
 customer_id UUID NOT NULL REFERENCES rahy_customers(id) ON DELETE CASCADE,
 product_id INTEGER NOT NULL CHECK(product_id>0), day DATE NOT NULL,
 views INTEGER NOT NULL DEFAULT 1 CHECK(views>0),
 first_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(customer_id,product_id,day)
);
CREATE INDEX IF NOT EXISTS rahy_customer_views_last_at ON rahy_customer_views(last_at DESC)`;

export async function recordCustomerView(customerId: string, productId: number) {
 const sql=getDb();
 await sql`INSERT INTO rahy_customer_views(customer_id,product_id,day)
  VALUES(${customerId}::uuid,${productId},(NOW() AT TIME ZONE 'America/Lima')::date)
  ON CONFLICT(customer_id,product_id,day) DO UPDATE SET views=LEAST(rahy_customer_views.views+1,100000),last_at=NOW()`;
}

export type CustomerLogin = {name: string; email: string; device: string; at: string};
export type CustomerViewRow = {name: string; email: string; product_id: number; views: number; last_at: string};
export type TopViewedRow = {product_id: number; views: number; customers: number};

/** Missing table (migration not run yet) reads as empty instead of failing the page. */
const emptyIfMissing = <T,>(error: {code?: string}): T[] => { if (error.code === '42P01') return []; throw error; };

export async function customerActivity() {
 const sql=getDb();
 const [logins, views, top] = await Promise.all([
  sql`SELECT c.full_name AS name,c.email,s.device,s.created_at AS at FROM rahy_device_sessions s
   JOIN rahy_customers c ON c.id::text=s.subject
   WHERE s.kind='customer' AND LOWER(c.email) <> ALL(${OWNER_EMAILS}) ORDER BY s.created_at DESC LIMIT 60`
   .catch(emptyIfMissing<CustomerLogin>),
  sql`SELECT c.full_name AS name,c.email,v.product_id,v.views,v.last_at FROM rahy_customer_views v
   JOIN rahy_customers c ON c.id=v.customer_id
   WHERE LOWER(c.email) <> ALL(${OWNER_EMAILS}) ORDER BY v.last_at DESC LIMIT 120`
   .catch(emptyIfMissing<CustomerViewRow>),
  sql`SELECT v.product_id,SUM(v.views)::int AS views,COUNT(DISTINCT v.customer_id)::int AS customers FROM rahy_customer_views v
   JOIN rahy_customers c ON c.id=v.customer_id
   WHERE v.day >= (NOW() AT TIME ZONE 'America/Lima')::date - 30 AND LOWER(c.email) <> ALL(${OWNER_EMAILS})
   GROUP BY v.product_id ORDER BY views DESC,customers DESC LIMIT 15`
   .catch(emptyIfMissing<TopViewedRow>),
 ]);
 return {logins: logins as CustomerLogin[], views: views as CustomerViewRow[], top: top as TopViewedRow[]};
}
