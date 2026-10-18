import {getDb} from '../../../../db';
import {ownerRequest} from '../../../../lib/owner-request';
import {customerIdFromRequest} from '../../../../lib/customer-auth';
import {storeNotifications, type NotificationOrder, type NotificationCustomer} from '../../../../lib/store-notifications';

export async function GET(request: Request) {
  const headers = {'Cache-Control': 'private, no-store', Vary: 'Cookie'};
  try {
    if (!await ownerRequest(request)) return Response.json({error: 'Acceso exclusivo del propietario.'}, {status: 403, headers});
    const accountId = await customerIdFromRequest(request);
    if (!accountId) return Response.json({error: 'Tu sesión terminó.'}, {status: 403, headers});
    const sql = getDb();
    const [orders, customers] = await Promise.all([
      sql`SELECT id,full_name,created_at,status,total_cents,balance_cents,payments FROM rahy_orders ORDER BY created_at DESC,id DESC LIMIT 40`,
      sql`SELECT id,full_name,created_at FROM rahy_customers ORDER BY created_at DESC,id DESC LIMIT 10`,
    ]);
    return Response.json({accountId, notifications: storeNotifications(orders as NotificationOrder[], customers as NotificationCustomer[]), updatedAt: new Date().toISOString()}, {headers});
  } catch {
    return Response.json({error: 'No se pudieron actualizar las notificaciones. Inténtalo nuevamente.'}, {status: 503, headers});
  }
}
