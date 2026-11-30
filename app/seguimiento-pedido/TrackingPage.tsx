/**
 * FUNCIÓN PRINCIPAL: Consulta por DNI del avance, saldo y datos de recojo permitidos al usuario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";

import "../styles/payment-admin.css";
import "../styles/tracking.css";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";

type TrackedProduct = { model?: string; code?: string; image?: string; color?: string; size?: number | string; quantity?: number };
type TrackedOrder = { id: string; createdAt: string; customerName: string; agency: string; total: number; balance: number; paymentStatus: "Debe" | "Pago concluido"; shippingStatus: "Empacado" | "Enviado" | "En destino" | "Entregado" | "Retornado"; pickupCode: string | null; trackingNumber: string | null; balanceProofReceived: boolean; balanceStatus: "Pendiente" | "En revisión" | "Confirmado"; products: TrackedProduct[] };
const steps = ["Empacado", "Enviado", "En destino", "Entregado"] as const;

export default function TrackingPage({initialDni=""}:{initialDni?:string}) {
  const [dni, setDni] = useState(initialDni);
  const [orders, setOrders] = useState<TrackedOrder[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(initialDni));
  const [uploading, setUploading] = useState("");
  const [proofs, setProofs] = useState<Record<string, File | undefined>>({});

  const activeSearch=useRef<AbortController|null>(null);

  async function runSearch(dniValue: string) {
    activeSearch.current?.abort();
    const controller=new AbortController();
    activeSearch.current=controller;
    setError(""); setOrders([]); setLoading(true);
    try {
      const response = await fetch("/api/seguimiento", { method: "POST", cache: "no-store", signal:controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dni: dniValue }) });
      const result = await response.json() as { orders?: TrackedOrder[]; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo consultar el pedido.");
      if(!controller.signal.aborted)setOrders(result.orders || []);
    } catch (cause) { if(!controller.signal.aborted)setError(cause instanceof Error ? cause.message : "No se pudo consultar el pedido."); }
    finally { if(!controller.signal.aborted)setLoading(false); }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    await runSearch(dni);
  }

  useEffect(() => {
    if (!initialDni) return ()=>activeSearch.current?.abort();
    const controller=new AbortController();
    activeSearch.current=controller;
    window.history.replaceState(null, "", "/seguimiento-pedido");
    void (async()=>{
      try {
        const response=await fetch("/api/seguimiento",{method:"POST",cache:"no-store",signal:controller.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({dni:initialDni})});
        const result=await response.json() as {orders?:TrackedOrder[];error?:string};
        if(!response.ok)throw new Error(result.error||"No se pudo consultar el pedido.");
        if(!controller.signal.aborted)setOrders(result.orders||[]);
      } catch(cause) {
        if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:"No se pudo consultar el pedido.");
      } finally {if(!controller.signal.aborted)setLoading(false);}
    })();
    return()=>activeSearch.current?.abort();
  }, [initialDni]);

  async function sendProof(order: TrackedOrder) {
    const proof = proofs[order.id];
    if (!proof) { setError("Selecciona primero la foto del comprobante de saldo."); return; }
    setUploading(order.id); setError("");
    try {
      const form = new FormData(); form.set("dni", dni); form.set("orderId", order.id); form.set("proof", proof);
      const response = await fetch("/api/seguimiento/comprobante", { method: "POST", body: form });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo subir el comprobante.");
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, balanceProofReceived: true, balanceStatus: "En revisión" } : item));
      const message = `Hola RAHY, ya pagué el saldo de mi pedido.%0A%0APedido: ${encodeURIComponent(order.id)}%0ADNI: ${encodeURIComponent(dni)}%0ASaldo: S/ ${order.balance.toFixed(2)}%0A%0AEl comprobante ya fue subido en la web. Por favor validar el Yape y brindarme mi código de recojo.`;
      window.open(`https://wa.me/51912512980?text=${message}`, "_blank", "noopener,noreferrer");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo subir el comprobante."); }
    finally { setUploading(""); }
  }

  return <main className="trackingPage">
    <header className="trackingHeader"><Link href="/" className="trackingBrand"><strong>RAHY</strong><span>CALZADO PERÚ</span></Link><Link href="/">Volver a la tienda</Link></header>
    <p className="trackingGuestAccess"><Link href="/consulta-pedido">¿Compraste sin cuenta? Abre tu enlace privado o usa el acceso de tu PDF →</Link></p>
    <section className="trackingHero">
      <div><small>SEGUIMIENTO DE PEDIDOS</small><h1>¿Cómo va mi pedido?</h1><p>Ingresa tu DNI y revisa el avance, tu saldo y el código de recojo cuando esté habilitado.</p></div>
      <form onSubmit={search}><label htmlFor="tracking-dni">DNI del comprador</label><div><input id="tracking-dni" value={dni} onChange={(event) => setDni(event.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" pattern="[0-9]{8}" maxLength={8} placeholder="Ingresa los 8 números" required/><button disabled={loading}>{loading ? "CONSULTANDO…" : "VER MI PEDIDO"}</button></div><small>Consulta disponible para el comprador y el personal autorizado de RAHY. <Link href="/mi-cuenta">Inicia sesión o crea tu cuenta</Link> para ver tus pedidos.</small></form>
    </section>
    {error && <p className="trackingError" role="alert">{error}</p>}
    <section className="trackingResults" aria-live="polite">{orders.map((order) => {
      const current = steps.findIndex((step) => step === order.shippingStatus);
      return <article className="trackingCard" key={order.id}>
        <div className="trackingOrderHead"><div><small>PEDIDO {order.id}</small><h2>Hola, {order.customerName}</h2><p>{new Intl.DateTimeFormat("es-PE", { dateStyle: "long" }).format(new Date(order.createdAt))}</p></div><span className={`trackingPayment ${order.paymentStatus === "Pago concluido" ? "paid" : "due"}`}>{order.paymentStatus === "Pago concluido" ? "Adelanto validado" : "Adelanto por validar"}</span></div>
        {order.products.length > 0 && <div className="trackingProducts"><small>CALZADO DE TU PEDIDO</small><div>{order.products.map((product,index)=><article key={`${product.model}-${index}`}>{product.image ? <img src={product.image} alt={product.model || "Calzado"}/> : <span className="trackingNoPhoto">RAHY</span>}<div><b>{product.code ? `${product.code} · ` : ""}{product.model || "Calzado"}</b><p>{product.color || "Combinación seleccionada"}</p><small>Talla {product.size || "-"} · Cantidad {product.quantity || 1}</small></div></article>)}</div></div>}
        {order.shippingStatus === "Entregado" && <div className="trackingNotice ready"><b>Entregado al cliente</b><p>Registramos que ya recibiste tu calzado. Gracias por comprar en RAHY.</p></div>}
        {order.shippingStatus === "Retornado" ? <div className="trackingNotice" style={{background:"#fee2e2",color:"#991b1b",borderColor:"#f87171"}}><b>Retornado</b><p>El pedido fue marcado como retornado.</p></div> : <div className="trackingSteps">
          <span className="trackingCart" style={{ left: `${(Math.max(0, current) + .5) / steps.length * 100}%` }} aria-hidden="true">
            <svg viewBox="0 0 64 40" role="img"><path d="M4 5h8l5 22h34l7-16H15"/><path d="M22 11h14v16H18M36 11h13l8 9-5 7H36z"/><circle cx="24" cy="34" r="4"/><circle cx="49" cy="34" r="4"/></svg>
          </span>
          {steps.map((step, index) => <div className={index <= current ? "active" : ""} key={step}><i>{index < current ? "✓" : index + 1}</i><b>{step}</b></div>)}
        </div>}
        <div className="trackingInfo"><div><small>AGENCIA DE ENVÍO</small><strong>{order.agency}</strong></div><div><small>TOTAL DEL PEDIDO</small><strong>S/ {order.total.toFixed(2)}</strong></div><div className={order.balance > 0 ? "balanceDue" : ""}><small>SALDO PENDIENTE</small><strong>S/ {order.balance.toFixed(2)}</strong></div></div>
        {order.trackingNumber && <div className="trackingNotice ready"><b>Número de guía de envío</b><p>{order.trackingNumber}</p></div>}
        {order.shippingStatus === "En destino" && order.balanceStatus !== "Confirmado" && <div className="trackingNotice"><b>Tu pedido ya está en destino</b><p>Ya abonaste S/ 50.00. Paga el saldo pendiente con el QR y envía tu comprobante para recibir la clave de recojo.</p></div>}
        {order.shippingStatus === "En destino" && order.balanceStatus !== "Confirmado" && <div className="destinationPayment">
          <div className="yapeQr"><small>ESCANEA Y PAGA CON YAPE</small><img src="/yape-qr.jpg" alt="QR de Yape de RAHY"/><b>Saldo: S/ {order.balance.toFixed(2)}</b><span>Yape: 912 512 980</span></div>
          <div className="balanceUpload"><small>ÚLTIMO PASO</small><h3>Envía tu comprobante</h3><p>Sube una foto clara. La guardaremos junto con tu DNI y pedido para validarla.</p><label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setProofs((current) => ({ ...current, [order.id]: event.target.files?.[0] }))}/><span>{proofs[order.id]?.name || "Seleccionar comprobante"}</span></label><button className="whatsappProofButton" type="button" disabled={uploading === order.id} onClick={() => sendProof(order)}><span className="whatsappIcon">☎</span>{uploading === order.id ? "SUBIENDO…" : order.balanceProofReceived ? "REENVIAR Y ABRIR WHATSAPP" : "SUBIR Y ABRIR WHATSAPP"}</button>{order.balanceProofReceived && <em>✓ Pago enviado · pendiente de validación</em>}</div>
        </div>}
        {order.pickupCode && <div className="pickupCode"><small>CÓDIGO DE RECOJO</small><strong>{order.pickupCode}</strong><p>Presenta este código y tu DNI en la agencia.</p></div>}
        {order.shippingStatus === "En destino" && order.balanceStatus === "Confirmado" && !order.pickupCode && <div className="trackingNotice ready"><b>Saldo confirmado</b><p>Estamos registrando tu código de recojo. También te la enviaremos por WhatsApp.</p></div>}
      </article>;
    })}</section>
  </main>;
}
