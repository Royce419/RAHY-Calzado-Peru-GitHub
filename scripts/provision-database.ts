import {ensureBillingTable} from '../db/billing';
import {ensurePayrollRatesTable} from '../db/payroll';
import {ensureTeamFilesTable} from '../db/team-files';
import {ensureTeamCallsTable} from '../db/team-calls';
import {ensureOwnerMailTable} from '../db/owner-mail';
import {ensureServiceRenewals} from '../db/service-renewals';
import {CUSTOMER_ACCESS_SCHEMA} from '../db/customer-access';
import {GOOGLE_CUSTOMERS_SCHEMA} from '../db/google-customers';
import {SESSION_RESETS_SCHEMA} from '../db/session-resets';
import {CUSTOMER_VIEWS_SCHEMA} from '../db/customer-views';
import {ensureOwnerPush} from '../lib/push-notifications';
import {ensureCatalogAudit} from '../lib/catalog-audit';
import {ERROR_EVENTS_SCHEMA} from '../lib/error-alerts';
/** Offline administrative migration. Never imported into the Worker. */
import {PRESENCE_SCHEMA} from '../db/presence';
import {provisionBusinessTables} from './provision-business';
import {ensureOrdersTable,ensureInventoryTable,ensureCustomersTable,getDb} from '../db/index';
import {ensureCatalogTable,ensureCatalogSettingsTable} from '../db/catalog';
import {ensureQuotesTable} from '../db/quotes';
import {ensureStaff} from '../lib/staff-auth';
import {ensureDeviceSessions} from '../lib/device-sessions';
import {ensureOrderTrackingArchive} from '../lib/order-tracking-archive';
import {ensureComplaintsTable} from '../lib/complaints-server';
import {ensureOrderAudit} from '../lib/order-audit';
import {backfillOrderInsights} from './backfill-order-insights';
export async function provisionDatabase() {
 if(process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('Usa una conexión administrativa para migrar.');
 await verifyDatabaseSchema();
 const backfill=await backfillOrderInsights();
 console.log(`Pedidos enriquecidos: ${backfill.destinations} destinos; ${backfill.customers} clientes vinculados por DNI.`);
 const sessionSql=getDb();
 for(const statement of CUSTOMER_ACCESS_SCHEMA.split(';').filter(s=>s.trim()))await sessionSql.query(statement);
 await sessionSql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_email_access_codes TO rahy_web_runtime; END IF; END $$`;
 for(const statement of GOOGLE_CUSTOMERS_SCHEMA.split(';').filter(s=>s.trim()))await sessionSql.query(statement);
 await sessionSql.query(SESSION_RESETS_SCHEMA);
 await sessionSql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT ON public.rahy_session_resets TO rahy_web_runtime; END IF; END $$`;
 const sql=getDb();
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_owner_mail TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_team_calls TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT ON public.rahy_team_files TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_billing_drafts TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_service_renewals TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_service_payments TO rahy_web_runtime; END IF; END $$`;
 await sql.query(PRESENCE_SCHEMA);
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_team_push,public.rahy_owner_push TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_payroll_rates,public.rahy_payroll_adjustments,public.rahy_payroll_deductions TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT ON public.rahy_catalog_audit TO rahy_web_runtime; END IF; END $$`;
 await sql`CREATE INDEX IF NOT EXISTS rahy_presence_last_seen ON rahy_presence(last_seen)`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_presence TO rahy_web_runtime; END IF; END $$`;
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_catalog_settings TO rahy_web_runtime; END IF; END $$`;
 await sql.query(ERROR_EVENTS_SCHEMA);
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE ON public.rahy_error_events TO rahy_web_runtime; END IF; END $$`;
 for(const statement of CUSTOMER_VIEWS_SCHEMA.split(';').filter(s=>s.trim()))await sql.query(statement);
 await sql`DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='rahy_web_runtime') THEN GRANT SELECT,INSERT,UPDATE,DELETE ON public.rahy_customer_views TO rahy_web_runtime; END IF; END $$`;
}
export async function verifyDatabaseSchema() {
 for(const ensure of [ensureOrdersTable,ensureInventoryTable,ensureCustomersTable,ensureCatalogTable,ensureCatalogSettingsTable,ensureCatalogAudit,ensureQuotesTable,ensureBillingTable,ensurePayrollRatesTable,ensureTeamFilesTable,ensureTeamCallsTable,ensureOwnerMailTable,ensureServiceRenewals,ensureStaff,ensureDeviceSessions,ensureOwnerPush,ensureOrderTrackingArchive,ensureComplaintsTable,ensureOrderAudit,provisionBusinessTables])await ensure();
}
