'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import CatalogShoeImage from '../CatalogShoeImage';
import type { OrderPdfData } from '../../lib/order-pdf';
import { readApiJson } from '../../lib/read-api-json';
import { parseGuestOrderLink } from '../../lib/guest-order-link';
import styles from './guest-order.module.css';

type GuestOrderData=OrderPdfData&{paymentStatus:string;shippingStatus:string;trackingNumber:string|null;pickupCode:string|null};
const money=(value:number)=>`S/ ${value.toFixed(2)}`;
export default function GuestOrder(){
  const [orderId,setOrderId]=useState(''),[accessCode,setAccessCode]=useState('');
  const [dni,setDni]=useState(''),[privateLink,setPrivateLink]=useState('');
  const [hasLink,setHasLink]=useState(false);
  const [order,setOrder]=useState<GuestOrderData|null>(null);
  const [loading,setLoading]=useState(false),[downloading,setDownloading]=useState(false),[error,setError]=useState('');
  const busy=useRef(false);
  useEffect(()=>{
    const readLink=()=>{
      const parsed=parseGuestOrderLink(window.location.href);
      if(parsed){setOrderId(parsed.orderId);setAccessCode(parsed.accessCode);setHasLink(true);setOrder(null);setDni('');setError('');}
      if(window.location.hash)window.history.replaceState(null,'',window.location.pathname);
    };
    readLink();window.addEventListener('hashchange',readLink);
    return()=>window.removeEventListener('hashchange',readLink);
  },[]);
  async function search(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy.current)return;
    busy.current=true;setLoading(true);setError('');setOrder(null);
    try{
      const response=await fetch('/api/orders/guest',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId,accessCode,dni}),signal:AbortSignal.timeout(20000)});
      const result=await readApiJson(response) as {order?:GuestOrderData;error?:string};
      if(!response.ok||!result.order)throw new Error(result.error||'No se pudo consultar el pedido.');
      setOrder(result.order);
    }catch(cause){setError(cause instanceof Error&&['TimeoutError','AbortError'].includes(cause.name)?'La consulta está tardando. Inténtalo nuevamente.':cause instanceof Error?cause.message:'No se pudo consultar el pedido.');}
    finally{busy.current=false;setLoading(false);}
  }
  async function download(){
    if(!order||downloading)return;
    setDownloading(true);setError('');
    try{const {downloadOrderPdf}=await import('../../lib/order-pdf');await downloadOrderPdf({...order,guestAccessCode:accessCode.replace(/[\s-]/g,'').toUpperCase()});}
    catch{setError('No se pudo descargar la orden. Vuelve a intentarlo.');}
    finally{setDownloading(false);}
  }
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/" className={styles.brand}>RAHY <span>PERÚ</span></Link><Link href="/">Volver a la tienda</Link></header>
    <section className={styles.panel}>
      <small className={styles.eyebrow}>COMPRA SIN CUENTA</small><h1>Tu pedido, a la mano.</h1><p>Consulta su estado y vuelve a descargar tu orden con tu enlace privado y el DNI del comprador.</p>
      <form onSubmit={search} className={styles.form}>
        {!hasLink&&<><label htmlFor="guest-private-link">Enlace de tu pedido<input id="guest-private-link" type="text" autoComplete="off" spellCheck={false} value={privateLink} onChange={e=>{setPrivateLink(e.target.value);const parsed=parseGuestOrderLink(e.target.value);if(parsed){setOrderId(parsed.orderId);setAccessCode(parsed.accessCode);setHasLink(true);setPrivateLink('');}}} placeholder="Pega el enlace que guardaste al comprar" disabled={loading}/></label><details><summary>Tengo una clave de una compra anterior</summary><label htmlFor="guest-order-id">Número de pedido<input id="guest-order-id" maxLength={50} autoComplete="off" value={orderId} onChange={e=>setOrderId(e.target.value.toUpperCase())} disabled={loading}/></label><label htmlFor="guest-access-code">Clave anterior<input id="guest-access-code" type="password" maxLength={64} autoComplete="off" value={accessCode} onChange={e=>setAccessCode(e.target.value)} disabled={loading}/></label></details></>}
        {hasLink&&<p className={styles.notice}>Pedido {orderId}. Escribe tu DNI para verlo.</p>}
        <label htmlFor="guest-dni">DNI del comprador<input id="guest-dni" required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} autoComplete="off" value={dni} onChange={e=>setDni(e.target.value.replace(/\D/g,''))} placeholder="Ingresa tus 8 números" disabled={loading}/></label>
        <button disabled={loading||!orderId||!accessCode} type="submit">{loading?'Consultando…':'Consultar mi pedido'}</button>
      </form>
      <p className={styles.help}>Guarda tu enlace privado o el PDF de tu orden. Si no tienes ninguno, <a href="https://wa.me/51912512980" target="_blank" rel="noreferrer">comunícate con RAHY</a>.</p>
      <Link href="/seguimiento-pedido">Tengo una cuenta: consultar mis pedidos →</Link>
    </section>
    {error&&<p role="alert" className={styles.error}>{error}</p>}
    <div aria-live="polite">{order&&<section className={styles.panel}>
      <div className={styles.resultHeader}><div><small className={styles.eyebrow}>PEDIDO {order.id}</small><h2>{order.fullName}</h2><p>{new Intl.DateTimeFormat('es-PE',{dateStyle:'long',timeZone:'America/Lima'}).format(new Date(order.createdAt))}</p></div><button type="button" onClick={()=>{setOrder(null);setDni('');setError('');}}>Cerrar consulta</button></div>
      <div className={styles.status}><p>Estado del pedido<strong>{order.paymentStatus==='Anulado'?'Anulado':order.shippingStatus}</strong></p><p>Pago registrado<strong>{order.paymentStatus}</strong></p></div>
      {order.paymentStatus==='Anulado'&&<p className={styles.notice}>Este pedido fue anulado. El PDF conserva el detalle y muestra la anulación.</p>}
      {order.items.map((item,index)=><article className={styles.product} key={index}>{item.image&&<div className={styles.image}><CatalogShoeImage src={item.image} alt={item.model} unoptimized/></div>}<div><h3>{item.code?`${item.code} · `:''}{item.model}</h3><p>{item.color} · Talla {item.size} · {item.quantity} {item.quantity===1?'par':'pares'}</p></div></article>)}
      <dl className={styles.amounts}><div><dt>Total del pedido</dt><dd>{money(order.total)}</dd></div><div><dt>Saldo registrado</dt><dd>{money(order.balance)}</dd></div></dl>
      <p><b>Agencia de envío</b><br/>{order.shalomAgency}</p><p className={styles.help}>El costo del envío se coordina por separado. Los importes reflejan el registro actual de RAHY.</p>
      {order.trackingNumber&&<p className={styles.notice}><b>Guía de envío</b><br/>{order.trackingNumber}</p>}
      {order.pickupCode&&<p className={styles.notice}><b>Código de recojo</b><br/>{order.pickupCode}<br/>Presenta tu DNI en la agencia.</p>}
      <button type="button" disabled={downloading} onClick={()=>void download()}>{downloading?'Preparando PDF…':'Descargar mi orden en PDF'}</button>
      {order.paymentPending&&order.paymentStatus!=='Anulado'&&<p className={styles.help}>El PDF indica que el pago está pendiente de verificación.</p>}
    </section>}</div>
  </main>;
}
