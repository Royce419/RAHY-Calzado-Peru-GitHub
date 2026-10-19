/**
 * FUNCIÓN PRINCIPAL: Consulta el cierre diario: ventas, cobros, saldos y pedidos por enviar, con desglose por vendedor.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useState } from "react";
import { orderSaleDate } from "../../lib/admin-order-view";
import type {postSaleCash} from "../../lib/order-business";
import type { dailyCash, dailySalesSummary } from "../../lib/daily-cash";

type CashReport = ReturnType<typeof dailyCash> & ReturnType<typeof dailySalesSummary> & {day:string;postSale:ReturnType<typeof postSaleCash>;netCollectedCents:number};
const money = (cents:number) => `S/ ${(cents/100).toFixed(2)}`;
const time = new Intl.DateTimeFormat("es-PE",{timeZone:"America/Lima",hour:"2-digit",minute:"2-digit"});

export default function DailyCash({selectedDate,refreshToken}:{selectedDate:string;refreshToken:number}) {
  const [open,setOpen] = useState(false);
  const [day,setDay] = useState(selectedDate || orderSaleDate(new Date()));
  const [previousDate,setPreviousDate] = useState(selectedDate);
  if (selectedDate !== previousDate) {
    setPreviousDate(selectedDate);
    setDay(selectedDate || orderSaleDate(new Date()));
  }
  const [retry,setRetry] = useState(0);
  const requestKey = JSON.stringify([day,refreshToken,retry]);
  const [result,setResult] = useState<{key:string;report:CashReport|null;error:string} | null>(null);
  const loading = open && result?.key !== requestKey;
  const report = result?.key === requestKey ? result.report : null;
  const error = result?.key === requestKey ? result.error : "";
  useEffect(()=>{
    if (!open || !day) return;
    const controller = new AbortController();
    void (async()=>{
      try {
        const response = await fetch(`/api/admin/orders/cash?date=${encodeURIComponent(day)}`,{cache:"no-store",signal:controller.signal});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudo cargar el cierre.");
        if (!controller.signal.aborted) setResult({key:requestKey,report:data,error:""});
      } catch (cause) {
        if (!controller.signal.aborted) setResult({key:requestKey,report:null,error:cause instanceof Error ? cause.message : "No se pudo cargar el cierre."});
      }
    })();
    return ()=>controller.abort();
  },[open,day,requestKey]);
  return <section className="dailyCashPanel">
    <div className="dailyCashHeading"><div><h2>Resumen y cierre del día</h2><p>Consulta los cobros por fecha de pago, incluidos los abonos de pedidos anteriores.</p></div><button type="button" aria-expanded={open} onClick={()=>{setOpen(value=>!value);setRetry(value=>value+1);}}>{open?"Ocultar cierre":"Ver cierre de caja"}</button></div>
    {open && <><div className="saleDateControls"><label>Fecha del pago<input type="date" value={day} onChange={event=>setDay(event.target.value)}/></label><button type="button" onClick={()=>setDay(orderSaleDate(new Date()))}>Hoy</button><button type="button" disabled={loading} onClick={()=>setRetry(value=>value+1)}>Actualizar caja</button></div>
      {loading && <p role="status">Cargando movimientos…</p>}{error && <p role="alert">{error}</p>}
      {report && <><div className="cashTotals"><article><span>Cobros de ventas</span><strong>{money(report.total)}</strong><small>{report.entries.length} movimientos del día</small></article><article><span>Ventas registradas ese día</span><strong>{money(report.salesCents)}</strong><small>{report.salesCount} pedidos</small></article><article><span>Saldo de las ventas del día</span><strong>{money(report.balanceCents)}</strong><small>Pendiente de cobro actualmente</small></article><article><span>Pedidos por enviar</span><strong>{report.pendingShipping}</strong><small>Ventas del día aún empacadas</small></article></div>
        {report.postSale&&<><div className="cashTotals"><article><span>Cobros adicionales de postventa</span><strong>{money(report.postSale.extra)}</strong></article><article><span>Reembolsos registrados</span><strong>{money(report.postSale.refunds)}</strong></article><article><span>Neto de movimientos del día</span><strong>{money(report.netCollectedCents)}</strong><small>Cobros de ventas + diferencias cobradas − reembolsos</small></article></div>{report.postSale.entries.length>0&&<div className="warehouseTableWrap"><table><thead><tr><th>Postventa</th><th>Pedido</th><th>Cobrado</th><th>Reembolsado</th></tr></thead><tbody>{report.postSale.entries.map(row=><tr key={row.id}><td>{row.kind}</td><td>{row.order_id}</td><td>{money(row.extra_cents)}</td><td>{money(row.refund_cents)}</td></tr>)}</tbody></table></div>}</>}
        {report.sellers.length > 0 && <details className="dailySellerSummary"><summary>Ver por vendedor</summary><p>Cobros del día atribuidos al vendedor del pedido, incluidos abonos de ventas anteriores. Saldo y envío muestran la situación actual de las ventas de la fecha elegida.</p><div className="warehouseTableWrap"><table><thead><tr><th>Vendedor</th><th>Pedidos</th><th>Ventas</th><th>Cobrado</th><th>Saldo</th><th>Por enviar</th></tr></thead><tbody>{report.sellers.map(row=><tr key={row.seller}><td>{row.seller}</td><td>{row.salesCount}</td><td>{money(row.salesCents)}</td><td>{money(row.collectedCents)}</td><td>{money(row.balanceCents)}</td><td>{row.pendingShipping}</td></tr>)}</tbody></table></div></details>}
        <p>Los adelantos nuevos se registran al crear el pedido. Los adelantos antiguos sin movimiento de pago no se incluyen. Los cobros de pedidos anulados se identifican en la tabla; los reembolsos resueltos en postventa se muestran por separado y se descuentan del neto. El desglose por vendedor corresponde a cobros de ventas.</p>
        {report.entries.length ? <div className="warehouseTableWrap"><table><thead><tr><th>Hora</th><th>Pedido</th><th>Cliente</th><th>Concepto</th><th>Cobrado</th></tr></thead><tbody>{report.entries.map((entry,index)=><tr key={`${entry.order}-${entry.at}-${index}`}><td>{time.format(new Date(entry.at))}</td><td>{entry.order}{entry.cancelled&&<small>Pedido anulado</small>}</td><td>{entry.customer}</td><td>{entry.kind}</td><td><b>{money(entry.cents)}</b></td></tr>)}</tbody></table></div> : <p>No hay cobros registrados para esta fecha.</p>}
        {report.invalid > 0 && <p role="status">Hay {report.invalid} movimientos históricos sin fecha o monto válido que requieren revisión.</p>}
      </>}
    </>}
  </section>;
}
