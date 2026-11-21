import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {runtimePrivilegesSql} from '../scripts/helpers/database-runtime-role.mjs';
import {ORDER_NUMBERING_MIGRATION} from '../db/order-numbering.ts';

test('runtime role records numbered audited orders but cannot change schema or audit',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`CREATE ROLE rahy_web_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
 CREATE TABLE rahy_orders(id text PRIMARY KEY,created_at timestamptz DEFAULT now(),request_key text,
 full_name text,dni text,phone text,shalom_agency text,items_json text,total_cents int,balance_cents int,
 status text,shipping_status text,balance_status text,tracking_number text,seller text,admin_notes text,
 cancelled_at timestamptz,cancellation_reason text,pickup_code text,preparation jsonb);
 CREATE TABLE rahy_order_audit(id bigserial PRIMARY KEY,order_id text,actor jsonb,action text,before_data jsonb,after_data jsonb);
 `);
 await db.exec(ORDER_NUMBERING_MIGRATION);
 const source=await readFile(new URL('../lib/order-audit.ts',import.meta.url),'utf8');
 const functionSql=source.match(/sql\.query\(`(CREATE OR REPLACE FUNCTION[\s\S]*?END \$\$)`\)/)?.[1];
 assert.ok(functionSql);
 await db.exec(functionSql);
 await db.exec(`CREATE TRIGGER rahy_order_audit_trigger BEFORE INSERT OR UPDATE OR DELETE ON rahy_orders FOR EACH ROW EXECUTE FUNCTION rahy_audit_order()`);
 const tables=['rahy_owner_mail','rahy_team_calls','rahy_team_files','rahy_email_access_codes','rahy_session_resets','rahy_customers','rahy_device_sessions','rahy_inventory','rahy_login_attempts','rahy_order_tracking_archive','rahy_billing_drafts','rahy_quotes','rahy_staff','rahy_staff_sessions','rahy_catalog_batches','rahy_catalog_products','rahy_complaints','rahy_order_finances','rahy_order_cases','rahy_business_events','rahy_catalog_settings','rahy_presence','rahy_owner_push','rahy_team_push','rahy_payroll_rates','rahy_payroll_adjustments','rahy_payroll_deductions','rahy_service_renewals','rahy_service_payments'];
 for(const table of tables)await db.exec(`CREATE TABLE ${table}(id int)`);
 await db.exec('CREATE TABLE rahy_catalog_audit(id bigserial PRIMARY KEY)');
 await db.exec(runtimePrivilegesSql);
 await db.exec('SET ROLE rahy_web_runtime');
 await db.exec('INSERT INTO rahy_team_files(id) VALUES(1)');
 assert.equal((await db.query('SELECT id FROM rahy_team_files')).rows[0].id,1);
 await db.exec('INSERT INTO rahy_service_renewals(id) VALUES(1)');
 await db.exec('INSERT INTO rahy_service_payments(id) VALUES(1)');
 for(const sql of ['CREATE TABLE public.attack(id int)','ALTER TABLE rahy_orders ADD COLUMN attack int','DELETE FROM rahy_order_audit','UPDATE rahy_order_counter SET last_number=0','ALTER TABLE rahy_orders DISABLE TRIGGER ALL','DELETE FROM rahy_orders','UPDATE rahy_business_events SET id=1','DELETE FROM rahy_order_cases','UPDATE rahy_session_resets SET id=1','DELETE FROM rahy_session_resets','UPDATE rahy_team_files SET id=2','DELETE FROM rahy_team_files','DELETE FROM rahy_team_calls','DELETE FROM rahy_service_payments'])await assert.rejects(db.exec(sql),/permission denied|must be owner/);
 await db.exec('CREATE TEMP TABLE rahy_order_audit AS SELECT * FROM public.rahy_order_audit WITH NO DATA');
 const inserted=await db.query(`INSERT INTO rahy_orders(id,full_name) VALUES('RAHY-test','Prueba') RETURNING id`);
 assert.match(inserted.rows[0].id,/^\d+$/);
 await db.exec(`UPDATE rahy_orders SET full_name='Cambio' WHERE id='${inserted.rows[0].id}'`);
 const audit=await db.query('SELECT action FROM public.rahy_order_audit ORDER BY id');
 assert.deepEqual(audit.rows.map(row=>row.action),['Registro','Actualización']);
 assert.equal((await db.query('SELECT count(*) AS count FROM pg_temp.rahy_order_audit')).rows[0].count,0);
 } finally {await db.close();}
});
