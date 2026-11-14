/**
 * FUNCIÓN PRINCIPAL: Filtros de pedidos, fechas de Perú, paginación, pendientes y agrupación para almacén.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export const ORDER_PAGE_SIZE = 20;
export const ORDER_CLOSURE_CUTOFF = "2026-09-01T00:00:00-05:00";

export function isClosedPeriod(value: string | Date): boolean {
  return new Date(value).getTime() < new Date(ORDER_CLOSURE_CUTOFF).getTime();
}

export function matchesOperationalPeriod(value: string | Date, date: string, search = ""): boolean {
  return matchesSaleDate(value, date) && (Boolean(date || search.trim()) || !isClosedPeriod(value));
}

const peruDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" });
export function orderSaleDate(value: string | Date): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : peruDate.format(date);
}

export function matchesSaleDate(value: string | Date, date: string): boolean {
  return !date || orderSaleDate(value) === date;
}

type WarehouseProduct = { productId?: number; code?: string; model: string; color: string; gender?: string; size: number | string; quantity: number; image?: string };
export function warehouseSummary(orders: Array<{ id: string; products: WarehouseProduct[] }>) {
  const rows = new Map<string, WarehouseProduct & { orderIds: string[] }>();
  for (const order of orders) for (const product of order.products) {
    const key = JSON.stringify([product.productId || "", product.code || "", product.model, product.gender || "", product.color, String(product.size)]);
    const existing = rows.get(key);
    if (existing) {
      existing.quantity += product.quantity;
      if (!existing.orderIds.includes(order.id)) existing.orderIds.push(order.id);
    } else rows.set(key, { ...product, orderIds: [order.id] });
  }
  return [...rows.values()].sort((a, b) => a.model.localeCompare(b.model, "es") || a.color.localeCompare(b.color, "es") || String(a.size).localeCompare(String(b.size), "es", { numeric: true }));
}

export function normalizeOrderSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function matchesShoeCode(order: { products: { code?: string }[] }, code: string): boolean {
  const normalize = (value: string) => normalizeOrderSearch(value).replace(/\s+/g, "");
  const term = normalize(code);
  return !term || order.products.some(product => normalize(product.code || "") === term);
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
  preparation?: { separated?: boolean };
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
  if (filter === "Por separar") return order.shippingStatus === "Empacado" && !order.preparation?.separated;
  if (filter === "Separado") return order.shippingStatus === "Empacado" && Boolean(order.preparation?.separated);
  return filter === "Todos" || order.paymentStatus === filter || order.shippingStatus === filter;
}

export const paymentFilters = ["Todos", "Debe", "Pago concluido"] as const;
export const shippingFilters = ["Todos", "Empacado", "Enviado", "En destino", "Entregado", "Retornado"] as const;

export function matchesOrderSelection(
  order: Pick<AttentionOrder, "id" | "paymentStatus" | "shippingStatus">,
  filters: {payment: string; shipping: string; taskMatches?: boolean},
  expandedOrderId?: string | null,
): boolean {
  if (expandedOrderId && order.id === expandedOrderId) return true;
  return filters.taskMatches !== false &&
    (filters.payment === "Todos" || order.paymentStatus === filters.payment) &&
    (filters.shipping === "Todos" || order.shippingStatus === filters.shipping);
}

export function orderMissingData(order: {
  products: Array<{size: number|string; model: string; color: string}>;
  shalomAgency: string; initialProofReceived?: boolean; trackingNumber: string;
  shippingStatus?: string;
}) {
  const missing: string[] = [];
  if (!order.products.length) missing.push("Calzados");
  if (order.products.some(product => !Number.isFinite(Number(product.size)) || Number(product.size) < 30 || Number(product.size) > 50 || Number(product.size) * 2 % 1 !== 0)) missing.push("Talla");
  if (order.products.some(product => !product.color.trim() || product.color === "No especificado")) missing.push("Color");
  if (!order.shalomAgency?.trim() || /^(pendiente|por confirmar|sin agencia)$/i.test(order.shalomAgency.trim())) missing.push("Agencia");
  if (!order.initialProofReceived) missing.push("Comprobante inicial");
  // Once a delivery is complete, a missing historic tracking number must not
  // keep the order in the active "Datos pendientes" queue forever.
  if (!order.trackingNumber?.trim() && order.shippingStatus !== "Entregado") missing.push("Guía de envío");
  return missing;
}

export function matchesOrderNumber(order: { id: string; legacyId?: string }, search: string): boolean {
  const term = normalizeOrderSearch(search);
  return [order.id, order.legacyId || ""].some(id => normalizeOrderSearch(id).includes(term));
}

export function orderNumberFromMessage(message: string): string {
  return message.match(/(?:Pedido |registrado en )((?:RAHY-)?[A-Z0-9]+)\b/)?.[1] || "";
}
