/** Actividad del negocio para el propietario, sin exponer comprobantes ni credenciales. */
export type StoreNotification = {
  id: string;
  kind: 'order' | 'payment' | 'customer';
  title: string;
  description: string;
  at: string;
  href: string;
  totalCents: number | null;
};
export type NotificationOrder = {
  id: string; full_name: string; created_at: string | Date; status: string;
  total_cents: number; balance_cents: number; payments: unknown;
};
export type NotificationCustomer = {id: string; full_name: string; created_at: string | Date};
function timestamp(value: unknown): string | null {
  if (!(typeof value === 'string' || value instanceof Date)) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}
export function storeNotifications(orders: NotificationOrder[], customers: NotificationCustomer[]): StoreNotification[] {
  const events: StoreNotification[] = [];
  for (const order of orders) {
    const at = timestamp(order.created_at);
    if (!at || !order.id) continue;
    const name = order.full_name || 'Cliente';
    const href = `/admin-pedidos?pedido=${encodeURIComponent(order.id)}`;
    const totalCents = Number.isSafeInteger(order.total_cents) && order.total_cents >= 0 ? order.total_cents : null;
    events.push({id: `order:${order.id}`, kind: 'order', title: `Pedido ${order.id} registrado`,
      description: `${name} · ${order.status || 'Registrado'}`, at, href, totalCents});
    // Un comprobante adjunto o un adelanto no acreditan un pago concluido.
    if (order.status !== 'Pago concluido' || order.balance_cents !== 0) continue;
    let payments = order.payments;
    if (typeof payments === 'string') {try {payments = JSON.parse(payments);} catch {payments = [];}}
    const dates = Array.isArray(payments) ? payments.flatMap(payment => {
      if (!payment || typeof payment !== 'object') return [];
      const date = timestamp(payment.at);
      return date && date >= at ? [date] : [];
    }).sort() : [];
    const paidAt = dates.at(-1) || at;
    events.push({id: `payment:${order.id}:${paidAt}`, kind: 'payment', title: `Pago concluido · ${order.id}`,
      description: `${name} · El pedido figura con saldo cero`, at: paidAt, href, totalCents});
  }
  for (const customer of customers) {
    const at = timestamp(customer.created_at);
    if (!at || !customer.id) continue;
    events.push({id: `customer:${customer.id}`, kind: 'customer', title: 'Nuevo cliente registrado',
      description: customer.full_name || 'Cliente', at, href: '/administrador#clientes', totalCents: null});
  }
  return events.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id)).slice(0, 60);
}
