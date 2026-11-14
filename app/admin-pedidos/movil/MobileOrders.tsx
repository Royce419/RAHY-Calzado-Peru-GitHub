"use client";

import PushSettings from '../../administrador/PushSettings';
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { AdminOrder } from "../AdminOrders";
import { useOrdersRefresh } from "../useOrdersRefresh";
import { normalizeOrderSearch, paginateOrders } from "../../../lib/admin-order-view";
import { mobilePaymentStatuses, mobileShippingStatuses } from "../../../lib/mobile-order-status";
import { readApiJson } from "../../../lib/read-api-json";
import styles from "./mobile-orders.module.css";

const dateFormat = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "medium" });
const clockFormat = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit" });

export default function MobileOrders({ initialOrders, initialOrderId = "" }: { initialOrders: AdminOrder[]; initialOrderId?: string }) {
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState(initialOrderId);
  const [shipping, setShipping] = useState("Todos");
  const [payment, setPayment] = useState("Todos");
  const [expanded, setExpanded] = useState<string | null>(initialOrderId || null);
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState("");
  const saveLock = useRef(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const { refresh, refreshing, refreshError, lastUpdated } = useOrdersRefresh(setOrders, Boolean(saving));
  const filtered = useMemo(() => {
    const term = normalizeOrderSearch(search);
    return orders.filter(order => {
      const matchesSearch = !term || normalizeOrderSearch([order.id, order.legacyId, order.fullName, order.dni, order.phone, order.items].join(" ")).includes(term);
      return matchesSearch && (order.id === expanded || ((shipping === "Todos" || order.shippingStatus === shipping) && (payment === "Todos" || order.paymentStatus === payment)));
    });
  }, [orders, search, shipping, payment, expanded]);
  const paginated = paginateOrders(filtered, page);
  function resetPage() { setPage(1); setExpanded(null); }
  function replaceOrder(order: AdminOrder) {
    setOrders(current => current.map(item => item.id === order.id ? order : item));
  }
  async function changeStatus(order: AdminOrder, kind: "shipping" | "payment", value: string) {
    if (saveLock.current || value === (kind === "shipping" ? order.shippingStatus : order.paymentStatus)) return;
    saveLock.current = true;
    setSaving(order.id); setError(""); setSuccess("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch(`/api/admin/orders/mobile-status?id=${encodeURIComponent(order.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ kind, value, expectedShipping: order.shippingStatus, expectedPayment: order.paymentStatus }),
      });
      const data = await readApiJson(response);
      if (data.order) replaceOrder(data.order);
      if (!response.ok || !data.order) throw new Error(data.error || "No se pudo confirmar el cambio. Actualiza la lista.");
      setSuccess(`Pedido ${order.id}: ${value}. Guardado en el registro.`);
    } catch (cause) {
      setError(controller.signal.aborted ? "La conexión tardó demasiado. Actualiza la lista para comprobar si se guardó el cambio." : cause instanceof Error && !(cause instanceof TypeError) ? cause.message : "Sin conexión. Actualiza la lista antes de volver a intentarlo.");
    } finally {
      window.clearTimeout(timeout); saveLock.current = false; setSaving("");
    }
  }

  return <main className={styles.page}>
    <div className={styles.topbar}><Link href="/admin-pedidos" className={styles.brand}>RAHY <span>PERÚ</span></Link><Link prefetch={false} href="/admin-pedidos/llamadas">Llamadas</Link><Link href="/admin-pedidos/seguridad">Sesiones</Link><form action="/api/admin/logout" method="post"><button type="submit">Salir ↗</button></form></div>
    <div className={styles.heading}><small>CONTROL DESDE TU CELULAR</small><h1>Mis pedidos</h1><p>Abre un pedido y actualiza su envío o pago.</p></div>
    <section className={styles.pushSettings}><PushSettings/></section>
    <div className={styles.sync}><span aria-live="polite"><i />{saving ? "Guardando cambio…" : refreshing ? "Actualizando…" : refreshError ? "No se pudo actualizar" : lastUpdated ? `Actualizado a las ${clockFormat.format(lastUpdated)}` : "Conectado al registro"}</span><button type="button" disabled={Boolean(saving) || refreshing} onClick={() => {setError(""); void refresh();}}>Actualizar ↻</button></div>
    <div className={styles.filters}>
      <label className={styles.search}>Buscar pedido<input type="search" value={search} onChange={event => {setSearch(event.target.value); resetPage();}} placeholder="N.º de pedido, cliente o DNI" /></label>
      <label>Envío<select value={shipping} onChange={event => {setShipping(event.target.value); resetPage();}}><option>Todos</option>{mobileShippingStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
      <label>Pago<select value={payment} onChange={event => {setPayment(event.target.value); resetPage();}}><option>Todos</option>{mobilePaymentStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
    </div>
    <div className={styles.messages}>
      {success && <p role="status" className={styles.success}>{success}</p>}
      {(error || refreshError) && <p role="alert" className={styles.error}>{error || refreshError} <Link href="/admin-login?vista=movil">Ingresar de nuevo</Link></p>}
    </div>
    <div className={styles.listHeading}><b>{filtered.length} {filtered.length === 1 ? "pedido" : "pedidos"}</b><span>Más recientes primero</span></div>
    {!filtered.length && <div className={styles.empty}><h2>No hay pedidos con estos filtros</h2><p>Prueba con otro número o cambia el estado.</p><button type="button" onClick={() => {setSearch(""); setShipping("Todos"); setPayment("Todos"); resetPage();}}>Ver todos los pedidos</button></div>}
    <div className={styles.list}>{paginated.items.map(order => <article className={styles.card} data-shipping={order.shippingStatus} data-expanded={expanded === order.id ? "true" : undefined} key={order.id}>
      <div className={styles.cardTop}><strong>Pedido {order.id}</strong>{expanded === order.id && <span className={styles.working}>EN GESTIÓN</span>}<time dateTime={order.createdAt}>{dateFormat.format(new Date(order.createdAt))}</time></div>
      <h2>{order.fullName}</h2><p className={styles.agency}>{order.shalomAgency || "Agencia por confirmar"}</p>
      <p className={styles.orderSummary}><b>{order.products.reduce((sum,product)=>sum+Number(product.quantity||0),0)} {order.products.reduce((sum,product)=>sum+Number(product.quantity||0),0) === 1 ? "par" : "pares"}</b><span>{order.products.slice(0,2).map(product=>product.model).join(" · ") || order.items || "Sin detalle"}</span></p>
      <div className={styles.badges}><span data-state={order.shippingStatus}>{order.shippingStatus}</span><span data-state={order.paymentStatus}>{order.paymentStatus}</span></div>
      <button type="button" className={styles.openButton} aria-expanded={expanded === order.id} aria-controls={`mobile-order-${order.id}`} disabled={Boolean(saving)} onClick={() => setExpanded(expanded === order.id ? null : order.id)}>{expanded === order.id ? "Cerrar pedido" : "Ver pedido y cambiar estado"}<span aria-hidden="true">{expanded === order.id ? "−" : "+"}</span></button>
      {expanded === order.id && <div id={`mobile-order-${order.id}`} className={styles.details}>
        <div className={styles.statusEditor}>
          <h3>Actualizar estado</h3><p>El cambio se guarda al elegir una opción.</p>
          <label>Estado del envío<select aria-label={`Estado del envío del pedido ${order.id}`} value={order.shippingStatus} disabled={Boolean(saving)} onChange={event => void changeStatus(order, "shipping", event.target.value)}>{mobileShippingStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
          <label>Estado del pago<select aria-label={`Estado del pago del pedido ${order.id}`} data-state={order.paymentStatus} value={order.paymentStatus} disabled={Boolean(saving)} onChange={event => void changeStatus(order, "payment", event.target.value)}>{mobilePaymentStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
          {saving === order.id && <p role="status">Guardando en el registro…</p>}
        </div>
        <h3>Calzados del pedido</h3>
        {order.products.length ? <ul className={styles.products}>{order.products.map((product,index) => <li key={index}>{product.image && <img src={product.image} alt="" loading="lazy" />}<div><b>{product.quantity} × {product.model}</b><span>{product.code ? `${product.code} · ` : ""}{product.color} · Talla {product.size}</span></div></li>)}</ul> : <p>{order.items || "Sin detalle de calzados"}</p>}
        <dl className={styles.customer}><div><dt>DNI</dt><dd>{order.dni || "—"}</dd></div><div><dt>Teléfono</dt><dd>{order.phone || "—"}</dd></div><div><dt>Guía de envío</dt><dd>{order.trackingNumber || "Sin guía registrada"}</dd></div></dl>
      </div>}
    </article>)}</div>
    {paginated.pageCount > 1 && <div className={styles.pagination} aria-label="Páginas de pedidos"><button type="button" disabled={paginated.page <= 1 || Boolean(saving)} onClick={() => {setPage(paginated.page - 1); setExpanded(null);}}>← Anterior</button><span>{paginated.page} / {paginated.pageCount}</span><button type="button" disabled={paginated.page >= paginated.pageCount || Boolean(saving)} onClick={() => {setPage(paginated.page + 1); setExpanded(null);}}>Siguiente →</button></div>}
    <div className={styles.footer}><p>Los cambios se comparten con el sistema de registro. La lista se actualiza cada 2 minutos mientras la usas. Se pausa tras 2 minutos sin interacción; puedes usar Actualizar en cualquier momento.</p><Link href="/admin-pedidos?vista=completa">Abrir panel completo →</Link></div>
  </main>;
}
