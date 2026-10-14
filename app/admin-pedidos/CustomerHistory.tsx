"use client";
import {useMemo,useState} from 'react';
import {customerHistory,type CustomerHistoryOrder} from '../../lib/customer-history';
import styles from '../administrador/business.module.css';
export default function CustomerHistory({orders,dni,onAgency}:{orders:CustomerHistoryOrder[];dni:string;onAgency:(agency:string)=>void}){
 const history=useMemo(()=>customerHistory(orders,dni),[orders,dni]);const [all,setAll]=useState(false);
 if(!history)return null;
 return <section className={styles.customerHistory} aria-label="Historial del cliente"><h3>{history.name} · Historial de compras</h3><p>{history.orders} {history.orders===1?'pedido':'pedidos'} · Compras: S/ {(history.total/100).toFixed(2)} · Saldo: S/ {(history.balance/100).toFixed(2)}</p><p><b>Tallas compradas:</b> {history.sizes.length?history.sizes.map(([size,count])=>`${size} (${count} pares)`).join(' · '):'Sin talla registrada'}</p>{history.usualAgency&&<p><b>Agencia habitual:</b> {history.usualAgency} <button type="button" onClick={()=>onAgency(history.usualAgency)}>Usar esta agencia</button></p>}<ul>{(all?history.purchases:history.purchases.slice(0,5)).map(order=><li key={order.id}><a href={`/admin-pedidos?pedido=${encodeURIComponent(order.id)}`} target="_blank" rel="noopener noreferrer">Pedido {order.id} ↗</a><span>{new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima'}).format(new Date(order.createdAt))} · {order.shippingStatus}</span><small>{order.products.map(item=>`${item.quantity}× ${item.model} · ${item.color} · talla ${item.size}`).join('; ')}</small></li>)}</ul>{history.purchases.length>5&&<button type="button" onClick={()=>setAll(!all)}>{all?'Ver menos':'Ver todas sus compras'}</button>}</section>;
}
