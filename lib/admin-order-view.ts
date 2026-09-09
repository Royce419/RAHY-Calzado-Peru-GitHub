export const ORDER_PAGE_SIZE = 20;

export function normalizeOrderSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function paginateOrders<T>(orders: T[], requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(orders.length / ORDER_PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.floor(requestedPage) || 1));
  const start = (page - 1) * ORDER_PAGE_SIZE;
  return { page, pageCount, start, items: orders.slice(start, start + ORDER_PAGE_SIZE) };
}

type AttentionOrder = {
  id?: string;
  paymentStatus: string;
  shippingStatus: string;
  balanceStatus: string;
  balanceProofReceived: boolean;
  balance: number;
};

export function orderAttention(order: AttentionOrder) {
  const review = order.balanceStatus === "En revisión" || (order.balanceProofReceived && order.balanceStatus !== "Confirmado");
  const shipping = order.shippingStatus === "Empacado";
  const balance = order.balance > 0;
  return { review, shipping, balance, any: review || shipping || balance };
}

export function matchesOrderFilter(order: AttentionOrder, filter: string, expandedOrderId?: string | null): boolean {
  // Keep the open order visible until management is explicitly closed.
  if (expandedOrderId && order.id === expandedOrderId) return true;
  const attention = orderAttention(order);
  if (filter === "Pendientes") return attention.any;
  if (filter === "Por validar") return attention.review;
  if (filter === "Por enviar") return attention.shipping;
  if (filter === "Saldo pendiente") return attention.balance;
  return filter === "Todos" || order.paymentStatus === filter || order.shippingStatus === filter;
}

export function matchesOrderNumber(order: { id: string; legacyId?: string }, search: string): boolean {
  const term = normalizeOrderSearch(search);
  return [order.id, order.legacyId || ""].some(id => normalizeOrderSearch(id).includes(term));
}

export function orderNumberFromMessage(message: string): string {
  return message.match(/(?:Pedido |registrado en )((?:RAHY-)?[A-Z0-9]+)\b/)?.[1] || "";
}
