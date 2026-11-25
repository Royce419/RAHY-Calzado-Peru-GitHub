"use client";

import Link from "next/link";
import {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {limaDate, renewalState, type RenewalCycle, type RenewalCurrency, type RenewalStatus} from "../../lib/service-renewals";
import AdminIcon from "./AdminIcon";
import styles from "./service-renewals.module.css";

type Renewal = {
  id: string; provider: string; category: string; next_charge_date: string | null; cycle: RenewalCycle;
  amount_cents: number | null; currency: RenewalCurrency; notice_days: number; status: RenewalStatus; notes: string;
};
type Payment = {
  id:string; service_id:string|null; provider:string; category:string; charge_date:string; paid_on:string;
  amount_cents:number; currency:RenewalCurrency; reference:string;
};
type Draft = {id?:string;provider:string;category:string;nextChargeDate:string;cycle:RenewalCycle;amount:string;currency:RenewalCurrency;noticeDays:string;status:RenewalStatus;notes:string};
type PaymentDraft = {paymentId?:string;serviceId?:string;chargeDate?:string;provider:string;paidOn:string;amount:string;currency:RenewalCurrency;reference:string};
const emptyDraft: Draft = {provider:"",category:"",nextChargeDate:"",cycle:"monthly",amount:"",currency:"USD",noticeDays:"7",status:"active",notes:""};
const statusLabels: Record<RenewalStatus,string> = {active:"Activo",migrating:"Por migrar",planned:"Planificado",cancelled:"Cancelado"};
const cycleLabels: Record<RenewalCycle,string> = {monthly:"Mensual",annual:"Anual",once:"Pago único"};

const rowDate = (value: string | null) => value ? String(value).slice(0,10) : "";
const dateLabel = (value: string) => new Intl.DateTimeFormat("es-PE", {timeZone:"America/Lima",day:"2-digit",month:"long",year:"numeric"}).format(new Date(`${value}T12:00:00-05:00`));
const money = (cents:number,currency:RenewalCurrency) => new Intl.NumberFormat("es-PE", {style:"currency",currency}).format(cents/100);
const amountLabel = (row: Renewal) => row.amount_cents === null ? "Monto por registrar" : money(row.amount_cents,row.currency);
const draftFrom = (row: Renewal): Draft => ({id:row.id,provider:row.provider,category:row.category,nextChargeDate:rowDate(row.next_charge_date),cycle:row.cycle,amount:row.amount_cents===null?"":String(row.amount_cents/100),currency:row.currency,noticeDays:String(row.notice_days),status:row.status,notes:row.notes});

export default function ServiceRenewals({compact=false}: {compact?:boolean}) {
  const [renewals,setRenewals]=useState<Renewal[]>([]),[payments,setPayments]=useState<Payment[]>([]),[confirmed,setConfirmed]=useState({USD:0,PEN:0}),[loading,setLoading]=useState(true),[error,setError]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(""),[draft,setDraft]=useState<Draft|null>(null),[paymentDraft,setPaymentDraft]=useState<PaymentDraft|null>(null);
  useEffect(()=>{
    let active=true;
    fetch("/api/owner/service-renewals",{cache:"no-store"}).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo cargar el calendario.");return data;})
      .then(data=>{if(active){setRenewals(data.renewals||[]);setPayments(data.payments||[]);setConfirmed(data.totals||{USD:0,PEN:0});setError("");}}).catch(cause=>{if(active)setError(cause instanceof Error?cause.message:"No se pudo cargar el calendario.");}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  const evaluated=useMemo(()=>renewals.map(row=>({...row,state:renewalState(rowDate(row.next_charge_date)||null,row.notice_days,row.status)})),[renewals]);
  const attention=evaluated.filter(row=>row.state.kind==="overdue"||row.state.kind==="due");
  const pending=attention.reduce<Record<RenewalCurrency,number>>((totals,row)=>{
    if(row.amount_cents!==null)totals[row.currency]+=row.amount_cents;
    return totals;
  },{USD:0,PEN:0});
  const unconfigured=evaluated.filter(row=>row.state.kind==="unconfigured");
  const next=evaluated.filter(row=>row.state.kind==="upcoming").sort((a,b)=>(a.state.days||0)-(b.state.days||0))[0];
  const month=limaDate().slice(0,7);
  const latestByService=useMemo(()=>{const map=new Map<string,Payment>();for(const row of payments)if(row.service_id&&!map.has(row.service_id))map.set(row.service_id,row);return map;},[payments]);

  const mutate=async(payload:Record<string,unknown>,key:string)=>{
    setBusy(key);setError("");setMessage("");
    try{
      const response=await fetch("/api/owner/service-renewals",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo guardar.");
      setRenewals(data.renewals||[]);setPayments(data.payments||[]);setConfirmed(data.totals||{USD:0,PEN:0});setMessage(data.message||"Control de costos actualizado.");setDraft(null);setPaymentDraft(null);
    }catch(cause){setError(cause instanceof Error?cause.message:"No se pudo guardar.");}
    finally{setBusy("");}
  };
  const save=()=>{if(!draft)return;const amount=draft.amount.trim()===""?null:Math.round(Number(draft.amount)*100);void mutate({action:"save",id:draft.id,provider:draft.provider,category:draft.category,nextChargeDate:draft.nextChargeDate||null,cycle:draft.cycle,amountCents:Number.isFinite(amount)?amount:null,currency:draft.currency,noticeDays:Number(draft.noticeDays),status:draft.status,notes:draft.notes},draft.id||"new");};
  const savePayment=()=>{if(!paymentDraft)return;const amount=Math.round(Number(paymentDraft.amount)*100);void mutate({action:paymentDraft.paymentId?"updatePayment":"recordPayment",id:paymentDraft.serviceId,paymentId:paymentDraft.paymentId,chargeDate:paymentDraft.chargeDate,paidOn:paymentDraft.paidOn,amountCents:Number.isFinite(amount)?amount:-1,currency:paymentDraft.currency,reference:paymentDraft.reference},paymentDraft.paymentId||paymentDraft.serviceId||"payment");};
  const openPayment=(row:Renewal)=>setPaymentDraft({serviceId:row.id,chargeDate:rowDate(row.next_charge_date),provider:row.provider,paidOn:limaDate(),amount:row.amount_cents===null?"":String(row.amount_cents/100),currency:row.currency,reference:""});
  const editPayment=(row:Payment)=>setPaymentDraft({paymentId:row.id,provider:row.provider,paidOn:rowDate(row.paid_on),amount:String(row.amount_cents/100),currency:row.currency,reference:row.reference});
  const relative=(row:typeof evaluated[number])=>{
    if(row.state.kind==="unconfigured")return "Fecha por configurar";
    if(row.state.kind==="inactive")return "Sin más cobros previstos";
    const days=row.state.days||0;
    if(days<0)return `Venció hace ${Math.abs(days)} ${Math.abs(days)===1?"día":"días"}`;
    if(days===0)return "Cobro previsto hoy";
    if(days===1)return "Cobro previsto mañana";
    return `Faltan ${days} días`;
  };

  if(compact){
    if(loading)return <section className={styles.summary} aria-busy="true"><AdminIcon name="calendar"/><div><b>Revisando próximos cobros…</b><span>Cloudflare, base de datos y servicios conectados.</span></div></section>;
    const important=attention[0];
    return <section className={`${styles.summary} ${important?styles.summaryAlert:""}`} aria-label="Próximos cobros de servicios"><AdminIcon name={important?"attention":"calendar"}/><div><b>{important?`${important.provider}: ${relative(important)}`:unconfigured.length?`${unconfigured.length} fechas de cobro por configurar`:next?`${next.provider}: ${relative(next)}`:"Calendario de servicios al día"}</b><span>{important&&important.next_charge_date?`${dateLabel(rowDate(important.next_charge_date))} · ${amountLabel(important)}`:`Pagado este mes: ${money(confirmed.USD,"USD")} · ${money(confirmed.PEN,"PEN")}`}</span></div><Link href="/administrador#renovaciones">Ver costos <AdminIcon name="arrow" size={15}/></Link></section>;
  }

  return <section className={`ownerSection ${styles.panel}`} id="renovaciones" aria-labelledby="renewals-title">
    <div className="ownerSectionHeading"><div><p>COSTOS REALES DEL SISTEMA</p><h2 id="renewals-title">Servicios, cobros y pagos</h2></div><button type="button" onClick={()=>setDraft({...emptyDraft})}><AdminIcon name="plus" size={15}/>Agregar servicio</button></div>
    <p>Controla Cloudflare, Neon, almacenamiento, dominio y cualquier otro servicio. El monto previsto ayuda a anticipar el cobro; el total exacto solo usa pagos confirmados con el valor final de la factura.</p>
    {loading&&<p role="status">Cargando costos…</p>}
    {error&&<p className={styles.error} role="alert">{error}</p>}
    {message&&<p className={styles.success} role="status">{message}</p>}
    {!loading&&<div className={styles.overview}><article data-tone={pending.USD>0?"alert":undefined}><small>SALDO A PAGAR AHORA · USD</small><strong>{money(pending.USD,"USD")}</strong><span>{attention.length} {attention.length===1?"cobro próximo o vencido":"cobros próximos o vencidos"}</span></article><article data-tone={pending.PEN>0?"alert":undefined}><small>SALDO A PAGAR AHORA · SOLES</small><strong>{money(pending.PEN,"PEN")}</strong><span>se actualiza al confirmar pagos</span></article><article><small>PAGADO EN {month} · USD</small><strong>{money(confirmed.USD,"USD")}</strong><span>pagos confirmados</span></article><article><small>PAGADO EN {month} · SOLES</small><strong>{money(confirmed.PEN,"PEN")}</strong><span>pagos confirmados</span></article></div>}
    <div className={styles.list}>{evaluated.map(row=>{const latest=latestByService.get(row.id);return <article key={row.id} data-state={row.state.kind}>
      <header><div><span className={styles.serviceIcon}><AdminIcon name={row.status==="migrating"?"delivery":"server"}/></span><div><h3>{row.provider}</h3><p>{row.category}</p></div></div><span className={styles.status}>{statusLabels[row.status]}</span></header>
      <div className={styles.details}><div><small>PRÓXIMO COBRO</small><b>{row.next_charge_date?dateLabel(rowDate(row.next_charge_date)):"Sin fecha"}</b><span>{relative(row)}</span></div><div><small>MONTO PREVISTO</small><b>{amountLabel(row)}</b><span>{cycleLabels[row.cycle]} · aviso {row.notice_days} días antes</span></div><div><small>ÚLTIMO PAGO REAL</small><b>{latest?money(latest.amount_cents,latest.currency):"Sin pagos"}</b><span>{latest?dateLabel(rowDate(latest.paid_on)):"Registra el total de la factura"}</span></div></div>
      {row.notes&&<p className={styles.notes}>{row.notes}</p>}
      <footer><button type="button" onClick={()=>setDraft(draftFrom(row))}>Editar servicio</button>{row.next_charge_date&&row.status!=="cancelled"&&<button type="button" disabled={busy===row.id} onClick={()=>openPayment(row)}>Registrar pago exacto</button>}</footer>
    </article>})}</div>
    {!loading&&<div className={styles.history}><div><h3>Historial de pagos confirmados</h3><p>Estos son los importes reales usados en los totales. No se convierten dólares a soles para evitar cifras inexactas.</p></div>{payments.length?<div className="ownerTable" tabIndex={0} role="region" aria-label="Historial de pagos de servicios"><table><thead><tr><th>Fecha pagada</th><th>Proveedor</th><th>Periodo cobrado</th><th>Monto exacto</th><th>Factura o referencia</th><th></th></tr></thead><tbody>{payments.map(row=><tr key={row.id}><td>{dateLabel(rowDate(row.paid_on))}</td><td><b>{row.provider}</b><br/><small>{row.category}</small></td><td>{dateLabel(rowDate(row.charge_date))}</td><td><b>{money(row.amount_cents,row.currency)}</b></td><td>{row.reference||"Sin referencia"}</td><td><button type="button" onClick={()=>editPayment(row)}>Corregir</button></td></tr>)}</tbody></table></div>:<p className={styles.empty}>Aún no hay pagos confirmados. Usa “Registrar pago exacto” en el servicio correspondiente.</p>}</div>}
    {draft&&createPortal(<div className={styles.editor} role="dialog" aria-modal="true" aria-labelledby="renewal-editor-title" onMouseDown={event=>{if(event.target===event.currentTarget)setDraft(null);}}><form onSubmit={event=>{event.preventDefault();save();}}><header><div><small>CONTROL DE SERVICIOS</small><h3 id="renewal-editor-title">{draft.id?"Editar servicio":"Agregar servicio"}</h3></div><button type="button" onClick={()=>setDraft(null)} aria-label="Cerrar">×</button></header><div className={styles.fields}>
      <label>Proveedor<input required maxLength={80} value={draft.provider} onChange={event=>setDraft({...draft,provider:event.target.value})} placeholder="Cloudflare"/></label>
      <label>Servicio que mantiene<input required maxLength={80} value={draft.category} onChange={event=>setDraft({...draft,category:event.target.value})} placeholder="Alojamiento, base de datos…"/></label>
      <label>Próxima fecha de cobro<input type="date" value={draft.nextChargeDate} onChange={event=>setDraft({...draft,nextChargeDate:event.target.value})}/></label>
      <label>Frecuencia<select value={draft.cycle} onChange={event=>setDraft({...draft,cycle:event.target.value as RenewalCycle})}><option value="monthly">Mensual</option><option value="annual">Anual</option><option value="once">Pago único</option></select></label>
      <label>Monto previsto del próximo cobro<input type="number" min="0" max="1000000" step="0.01" value={draft.amount} onChange={event=>setDraft({...draft,amount:event.target.value})} placeholder="Opcional"/></label>
      <label>Moneda<select value={draft.currency} onChange={event=>setDraft({...draft,currency:event.target.value as RenewalCurrency})}><option value="USD">USD</option><option value="PEN">PEN</option></select></label>
      <label>Avisar con anticipación<input type="number" min="1" max="60" value={draft.noticeDays} onChange={event=>setDraft({...draft,noticeDays:event.target.value})}/><small>días antes</small></label>
      <label>Estado<select value={draft.status} onChange={event=>setDraft({...draft,status:event.target.value as RenewalStatus})}><option value="active">Activo</option><option value="migrating">Por migrar</option><option value="planned">Planificado</option><option value="cancelled">Cancelado</option></select></label>
      <label className={styles.full}>Notas<textarea maxLength={500} value={draft.notes} onChange={event=>setDraft({...draft,notes:event.target.value})} placeholder="Ejemplo: cancelar después de migrar a Hostinger."/></label>
      </div><footer>{draft.id&&<button type="button" className={styles.delete} disabled={busy===draft.id} onClick={()=>{if(confirm("¿Retirar este servicio? Su historial de pagos se conservará."))void mutate({action:"delete",id:draft.id},draft.id!);}}>Eliminar</button>}<span/><button type="button" onClick={()=>setDraft(null)}>Cancelar</button><button type="submit" disabled={Boolean(busy)}>{busy?"Guardando…":"Guardar servicio"}</button></footer></form></div>,document.body)}
    {paymentDraft&&createPortal(<div className={styles.editor} role="dialog" aria-modal="true" aria-labelledby="payment-editor-title" onMouseDown={event=>{if(event.target===event.currentTarget)setPaymentDraft(null);}}><form onSubmit={event=>{event.preventDefault();savePayment();}}><header><div><small>PAGO CONFIRMADO</small><h3 id="payment-editor-title">{paymentDraft.paymentId?"Corregir pago":"Registrar pago exacto"} · {paymentDraft.provider}</h3></div><button type="button" onClick={()=>setPaymentDraft(null)} aria-label="Cerrar">×</button></header><div className={styles.paymentIntro}>Escribe el total final cobrado por el proveedor, incluidos impuestos y descuentos. Este monto sí aparecerá como gasto real.</div><div className={styles.fields}>
      <label>Fecha real del pago<input type="date" required value={paymentDraft.paidOn} onChange={event=>setPaymentDraft({...paymentDraft,paidOn:event.target.value})}/></label>
      <label>Monto exacto pagado<input type="number" min="0" max="1000000" step="0.01" required value={paymentDraft.amount} onChange={event=>setPaymentDraft({...paymentDraft,amount:event.target.value})} autoFocus/></label>
      <label>Moneda<select value={paymentDraft.currency} onChange={event=>setPaymentDraft({...paymentDraft,currency:event.target.value as RenewalCurrency})}><option value="USD">USD</option><option value="PEN">PEN</option></select></label>
      <label>Factura o referencia<input maxLength={160} value={paymentDraft.reference} onChange={event=>setPaymentDraft({...paymentDraft,reference:event.target.value})} placeholder="Ejemplo: INV-2026-001"/></label>
      </div><footer><span/><button type="button" onClick={()=>setPaymentDraft(null)}>Cancelar</button><button type="submit" disabled={Boolean(busy)}>{busy?"Guardando…":paymentDraft.paymentId?"Guardar corrección":"Confirmar pago"}</button></footer></form></div>,document.body)}
  </section>;
}
