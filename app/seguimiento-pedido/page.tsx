"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

type TrackedOrder = { id: string; createdAt: string; customerName: string; agency: string; total: number; balance: number; paymentStatus: "Debe" | "Pago concluido"; shippingStatus: "Empacando" | "Enviado" | "En destino"; pickupCode: string | null };
const steps = ["Empacando", "Enviado", "En destino"] as const;

export default function SeguimientoPedido() {
  const [dni, setDni] = useState("");
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault(); setError(""); setOrders([]); setLoading(true);
    try {
      const response = await fetch("/api/seguimiento", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dni }) });
      const result = await response.json() as { orders?: TrackedOrder[]; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo consultar el pedido.");
      setOrders(result.orders || []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo consultar el pedido."); }
    finally { setLoading(false); }
  }

  return <main className="trackingPage">
    <header className="trackingHeader"><Link href="/" className="trackingBrand"><strong>RAHY</strong><span>CALZADO PERÚ</span></Link><Link href="/">Volver a la tienda</Link></header>
    <section className="trackingHero">
      <div><small>SEGUIMIENTO SHALOM</small><h1>¿Cómo va mi pedido?</h1><p>Ingresa tu DNI y revisa el avance, tu saldo y el código de recojo cuando esté habilitado.</p></div>
      <form onSubmit={search}><label htmlFor="tracking-dni">DNI del comprador</label><div><input id="tracking-dni" value={dni} onChange={(event) => setDni(event.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" pattern="[0-9]{8}" maxLength={8} placeholder="Ingresa los 8 números" required/><button disabled={loading}>{loading ? "CONSULTANDO…" : "VER MI PEDIDO"}</button></div><small>Consulta privada: no compartiremos tus datos.</small></form>
    </section>
    {error && <p className="trackingError" role="alert">{error}</p>}
    <section className="trackingResults" aria-live="polite">{orders.map((order) => {
      const current = steps.indexOf(order.shippingStatus);
      return <article className="trackingCard" key={order.id}>
        <div className="trackingOrderHead"><div><small>PEDIDO {order.id}</small><h2>Hola, {order.customerName}</h2><p>{new Intl.DateTimeFormat("es-PE", { dateStyle: "long" }).format(new Date(order.createdAt))}</p></div><span className={`trackingPayment ${order.paymentStatus === "Pago concluido" ? "paid" : "due"}`}>{order.paymentStatus}</span></div>
        <div className="trackingSteps">{steps.map((step, index) => <div className={index <= current ? "active" : ""} key={step}><i>{index < current ? "✓" : index + 1}</i><b>{step}</b></div>)}</div>
        <div className="trackingInfo"><div><small>AGENCIA SHALOM</small><strong>{order.agency}</strong></div><div><small>TOTAL DEL PEDIDO</small><strong>S/ {order.total.toFixed(2)}</strong></div><div className={order.balance > 0 ? "balanceDue" : ""}><small>SALDO PENDIENTE</small><strong>S/ {order.balance.toFixed(2)}</strong></div></div>
        {order.shippingStatus === "En destino" && order.paymentStatus !== "Pago concluido" && <div className="trackingNotice"><b>Tu pedido ya está en destino</b><p>Paga el saldo pendiente y espera la confirmación de RAHY para visualizar tu código de recojo.</p></div>}
        {order.pickupCode && <div className="pickupCode"><small>CÓDIGO DE RECOJO SHALOM</small><strong>{order.pickupCode}</strong><p>Presenta este código y tu DNI en la agencia.</p></div>}
        {order.shippingStatus === "En destino" && order.paymentStatus === "Pago concluido" && !order.pickupCode && <div className="trackingNotice ready"><b>Pago confirmado</b><p>Estamos registrando tu código de recojo. Vuelve a consultar en unos minutos.</p></div>}
      </article>;
    })}</section>
  </main>;
}
