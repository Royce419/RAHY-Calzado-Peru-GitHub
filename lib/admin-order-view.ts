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
