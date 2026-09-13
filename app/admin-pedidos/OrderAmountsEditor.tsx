"use client";
import {useState,type FormEvent} from "react";
export type OrderAmounts={total:number;received:number;balance:number;expectedTotal:number;expectedBalance:number};
export default function OrderAmountsEditor({total,balance,busy,onSave}:{total:number;balance:number;busy:boolean;onSave:(amounts:OrderAmounts)=>Promise<void>}){
 const [values,setValues]=useState({total:total.toFixed(2),received:(total-balance).toFixed(2),balance:balance.toFixed(2)});
 const [error,setError]=useState("");
 function change(field:"total"|"received"|"balance",value:string){
  setError("");
  setValues(current=>{
   const next={...current,[field]:value};
   if(value!==""&&Number.isFinite(Number(value))){
    const totalCents=Math.round(Number(next.total)*100);
    if(field==="balance")next.received=((totalCents-Math.round(Number(value)*100))/100).toFixed(2);
    else next.balance=((totalCents-Math.round(Number(next.received)*100))/100).toFixed(2);
   }
   return next;
  });
 }
 async function submit(event:FormEvent){
  event.preventDefault();if(busy)return;setError("");
  const amount={total:Number(values.total),received:Number(values.received),balance:Number(values.balance),expectedTotal:total,expectedBalance:balance};
  if(Object.values(values).some(value=>value===""||!Number.isFinite(Number(value))||Number(value)<0)||Math.round(amount.total*100)!==Math.round(amount.received*100)+Math.round(amount.balance*100)){setError("Revisa los importes: total = recibido + saldo, sin valores negativos.");return;}
  try{await onSave(amount);}catch(cause){setError(cause instanceof Error?cause.message:"No se pudieron guardar los importes.");}
 }
 return <details className="staffBalanceCorrection"><summary>Corregir total, recibido y saldo</summary><p>Al cambiar el total o lo recibido se recalcula el saldo. Al cambiar el saldo se recalcula lo recibido. La corrección queda en el historial.</p><form className="orderAmountsEditor" onSubmit={submit}><fieldset disabled={busy}><legend>Importes del pedido</legend>{([['total','Total'],['received','Monto recibido'],['balance','Saldo pendiente']] as const).map(([field,label])=><label key={field}>{label} (S/)<input type="number" min="0" max="21474836.47" step="0.01" required value={values[field]} onChange={event=>change(field,event.target.value)}/></label>)}</fieldset>{error&&<p role="alert">{error}</p>}<button type="submit" disabled={busy}>{busy?"GUARDANDO…":"GUARDAR IMPORTES"}</button></form></details>;
}
