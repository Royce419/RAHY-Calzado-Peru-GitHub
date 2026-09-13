/**
 * FUNCIÓN PRINCIPAL: Formulario de anulación con motivo y opción de reponer existencias de pedidos empacados.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import {useState,type FormEvent} from "react";
export default function CancelOrder({id,onClose,onDone}:{id:string;onClose:()=>void;onDone:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const data=new FormData(e.currentTarget);setBusy(true);setError("");try{
 const r=await fetch("/api/admin/orders/cancel",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,reason:data.get("reason"),restock:data.get("restock")==="on"})});const body=await r.json();if(!r.ok)throw new Error(body.error);onDone();
 }catch(e){setError(e instanceof Error?e.message:"No se pudo anular.");}finally{setBusy(false);}}
 return <div className="editOrderModal" role="dialog" aria-modal="true" aria-labelledby="cancelTitle"><form onSubmit={submit}><h2 id="cancelTitle">Anular pedido {id}</h2><p>Se conservarán el pedido, sus pagos y comprobantes. Esta acción no realiza un reembolso.</p><label>Motivo de anulación<textarea name="reason" required minLength={10} maxLength={500} style={{display:"block",width:"100%",minHeight:100,marginBlock:16}}/></label><label><input type="checkbox" name="restock"/> Confirmo que los productos están disponibles y deben volver al stock (solo pedidos empacados).</label>{error&&<p role="alert">{error}</p>}<div style={{display:"flex",gap:12,marginTop:24}}><button type="button" disabled={busy} onClick={onClose}>Volver</button><button disabled={busy}>{busy?"Anulando…":"Confirmar anulación"}</button></div></form></div>;
}
