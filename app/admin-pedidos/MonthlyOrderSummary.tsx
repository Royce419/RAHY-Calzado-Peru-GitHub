"use client";

import { useMemo, useState } from "react";
import { currentOrderMonth, isOrderMonth, monthlyOrderSummary, orderMonthLabel, type MonthlySummaryOrder } from "../../lib/monthly-order-summary";
import PanelIcon from "./PanelIcon";

export default function MonthlyOrderSummary({ orders, now, amountsHidden }: {
  orders: MonthlySummaryOrder[];
  now: number;
  amountsHidden: boolean | null;
}) {
  // Empty selection follows the current month, including when the panel stays open overnight.
  const [selectedMonth, setSelectedMonth] = useState("");
  const currentMonth = currentOrderMonth(now);
  const month = selectedMonth || currentMonth;
  const stats = useMemo(() => monthlyOrderSummary(orders, month), [orders, month]);
  const amount = (value: number) => amountsHidden !== false
    ? <span aria-label="Importe oculto">S/ ••••</span>
    : `S/ ${value.toFixed(2)}`;

  return <section className="monthlyOrdersSummary" aria-label="Resumen mensual">
    <div className="monthlySummaryFilter">
      <div className="monthlySummaryHeading">
        <h2>Resumen mensual</h2>
        <p>Ventas por fecha de registro, en horario de Perú. Pagos y saldo actuales de esos pedidos.</p>
      </div>
      <label htmlFor="order-summary-month">Mes de venta
        <input id="order-summary-month" type="month" value={month} onChange={event => {
          const value = event.target.value;
          if (!value || value === currentMonth) setSelectedMonth("");
          else if (isOrderMonth(value)) setSelectedMonth(value);
        }} />
      </label>
      <button type="button" aria-pressed={!selectedMonth} onClick={() => setSelectedMonth("")}>Mes actual</button>
    </div>
    <p className="monthlySummaryPeriod" role="status">
      <strong>{orderMonthLabel(month)}</strong>
      <span>{stats.count ? `${stats.count} ${stats.count === 1 ? "pedido registrado" : "pedidos registrados"}` : "Sin pedidos registrados en este mes"}</span>
    </p>
    <div className="adminDashboard">
      <article><div className="metricLabel"><PanelIcon name="orders" /><span>PEDIDOS DEL MES</span></div><strong>{stats.count}</strong></article>
      <article><div className="metricLabel"><PanelIcon name="sales" /><span>VENTAS REGISTRADAS</span></div><strong>{amount(stats.sales)}</strong></article>
      <article><div className="metricLabel"><PanelIcon name="paid" /><span>ADELANTOS / PAGOS</span></div><strong>{amount(stats.paid)}</strong></article>
      <article><div className="metricLabel"><PanelIcon name="balance" /><span>SALDO PENDIENTE</span></div><strong>{amount(stats.balance)}</strong></article>
      <article><div className="metricLabel"><PanelIcon name="delivery" /><span>EN DESTINO</span></div><strong>{stats.inDestination}</strong></article>
    </div>
  </section>;
}
