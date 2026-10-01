import { orderSaleDate } from "./admin-order-view";

export type MonthlySummaryOrder = {
  createdAt: string;
  total: number;
  balance: number;
  shippingStatus: string;
};

export function isOrderMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function currentOrderMonth(now: number): string {
  return orderSaleDate(new Date(now)).slice(0, 7);
}

export function orderMonthLabel(month: string): string {
  if (!isOrderMonth(month)) return "";
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima", month: "long", year: "numeric",
  }).format(new Date(`${month}-01T12:00:00-05:00`));
}

/** Totals for orders sold in the month; payments and balances reflect their current state. */
export function monthlyOrderSummary(orders: MonthlySummaryOrder[], month: string) {
  let count = 0, salesCents = 0, paidCents = 0, balanceCents = 0, inDestination = 0;
  if (isOrderMonth(month)) for (const order of orders) {
    if (orderSaleDate(order.createdAt).slice(0, 7) !== month) continue;
    const total = Math.round(order.total * 100);
    const balance = Math.round(order.balance * 100);
    count++;
    salesCents += total;
    paidCents += Math.max(0, total - balance);
    balanceCents += balance;
    if (order.shippingStatus === "En destino") inDestination++;
  }
  return { count, sales: salesCents / 100, paid: paidCents / 100, balance: balanceCents / 100, inDestination };
}
