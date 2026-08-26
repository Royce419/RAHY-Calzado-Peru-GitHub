"use client";

import { useEffect, useMemo, useState } from "react";
import type { OrderProduct } from "./page";

export type AdminOrder = {
  id: string;
  createdAt: string;
  fullName: string;
  dni: string;
  phone: string;
  shalomAgency: string;
  items: string;
  products: OrderProduct[];
  total: number;
  status: string;
};

export default function AdminOrders({ orders }: { orders: AdminOrder[] }) {
  const [search, setSearch] = useState("");
  const [photoOrder, setPhotoOrder] = useState<AdminOrder | null>(null);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? orders.filter((order) => Object.values(order).join(" ").toLowerCase().includes(term)) : orders;
  }, [orders, search]);

  useEffect(() => {
    if (!photoOrder) return;
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhotoOrder(null);
    };
    window.addEventListener("keydown", closeWithEscape);
    return () => window.removeEventListener("keydown", closeWithEscape);
  }, [photoOrder]);

  return <>
    <div className="adminActions">
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, DNI, teléfono o agencia" aria-label="Buscar pedidos" />
      <a className="excelButton" href="/api/admin/orders/export">DESCARGAR EXCEL</a>
    </div>
    <p className="adminCount">Mostrando {visible.length} de {orders.length} pedidos</p>
    <div className="adminTableWrap"><table className="adminTable">
      <thead><tr><th>Pedido</th><th>Fecha</th><th>Nombre</th><th>DNI</th><th>Teléfono</th><th>Agencia Shalom</th><th>Calzado elegido</th><th>Total</th><th>Yape</th></tr></thead>
      <tbody>{visible.map((order) => <tr key={order.id}>
        <td><strong>{order.id}</strong><small>{order.status}</small></td>
        <td>{new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short" }).format(new Date(order.createdAt))}</td>
        <td>{order.fullName}</td><td>{order.dni}</td><td>{order.phone}</td><td>{order.shalomAgency}</td><td><div className="adminProducts">{order.products.length?order.products.map((product,index)=><article key={`${order.id}-${index}`}>{product.image?<img src={product.image} alt={product.model}/>:<span className="adminNoImage">Sin foto</span>}<div><b>{product.model}</b><small>{product.gender}{product.category?` · ${product.category}`:""}</small><small><i style={{background:product.colorHex}}/> Color: {product.color}</small><small>Talla {product.size} · Cantidad {product.quantity}</small></div></article>):<span>{order.items}</span>}</div></td><td>S/ {order.total.toFixed(2)}</td>
        <td><button type="button" className="viewProofButton" onClick={() => setPhotoOrder(order)}>VER FOTO</button></td>
      </tr>)}</tbody>
    </table></div>
    {photoOrder && <div className="proofModal" role="dialog" aria-modal="true" aria-label={`Comprobante Yape de ${photoOrder.fullName}`} onClick={() => setPhotoOrder(null)}>
      <div className="proofModalCard" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="proofModalClose" aria-label="Cerrar foto" onClick={() => setPhotoOrder(null)}>×</button>
        <div className="proofModalHead">
          <small>COMPROBANTE YAPE</small>
          <h2>{photoOrder.fullName}</h2>
          <p>{photoOrder.id} · DNI {photoOrder.dni}</p>
        </div>
        <div className="proofModalImage">
          <img src={`/api/admin/orders/proof?id=${encodeURIComponent(photoOrder.id)}`} alt={`Comprobante Yape de ${photoOrder.fullName}`} />
        </div>
      </div>
    </div>}
  </>;
}
