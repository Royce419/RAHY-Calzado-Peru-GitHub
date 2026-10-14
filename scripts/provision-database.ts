/** Offline administrative migration. Never imported into the Worker. */
import {provisionBusinessTables} from './provision-business';
import {ensureOrdersTable,ensureInventoryTable,ensureCustomersTable} from '../db/index';
import {ensureCatalogTable} from '../db/catalog';
import {ensureQuotesTable} from '../db/quotes';
import {ensureStaff} from '../lib/staff-auth';
import {ensureDeviceSessions} from '../lib/device-sessions';
import {ensureOrderTrackingArchive} from '../lib/order-tracking-archive';
import {ensureComplaintsTable} from '../lib/complaints-server';
import {ensureOrderAudit} from '../lib/order-audit';
export async function provisionDatabase() {
 if(process.env.DATABASE_SCHEMA_MODE==='provisioned')throw new Error('Usa una conexión administrativa para migrar.');
 await verifyDatabaseSchema();
}
export async function verifyDatabaseSchema() {
 for(const ensure of [ensureOrdersTable,ensureInventoryTable,ensureCustomersTable,ensureCatalogTable,ensureQuotesTable,ensureStaff,ensureDeviceSessions,ensureOrderTrackingArchive,ensureComplaintsTable,ensureOrderAudit,provisionBusinessTables])await ensure();
}
