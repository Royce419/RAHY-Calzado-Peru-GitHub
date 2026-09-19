"use client";
import { useRef, useState, type FormEvent } from "react";
import { complaintLabels, type Complaint } from "../../lib/complaints";

type Receipt = {number:string; createdAt:string; data:Complaint; provider:{name:string; ruc:string; address:string; email:string}};
export default function ComplaintForm() {
  const [minor,setMinor]=useState(false), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [receipt,setReceipt]=useState<Receipt|null>(null);
  const requestKey=useRef("");
  const submitting=useRef(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(submitting.current)return;
    submitting.current=true;setBusy(true);setError("");
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    requestKey.current ||= crypto.randomUUID();
    try {
      const response=await fetch("/api/reclamaciones",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...fields,minor,accepted:fields.accepted==="on",requestKey:requestKey.current})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error || "No se pudo registrar la solicitud.");
      setReceipt(result);
    } catch(cause) {setError(cause instanceof Error?cause.message:"No se pudo registrar la solicitud. Vuelve a intentarlo.");}
    finally{submitting.current=false;setBusy(false);}
  }
  function download() {
    if(!receipt)return;
    const text=["LIBRO DE RECLAMACIONES · HOJA DEL CONSUMIDOR",receipt.provider.name,receipt.provider.ruc && `RUC: ${receipt.provider.ruc}`,receipt.provider.address,receipt.provider.email,receipt.number,
      new Date(receipt.createdAt).toLocaleString("es-PE",{timeZone:"America/Lima"}),
      ...Object.entries(complaintLabels).map(([key,label])=>`${label}: ${receipt.data[key as keyof Complaint] === true ? "Sí" : receipt.data[key as keyof Complaint] === false ? "No" : receipt.data[key as keyof Complaint] || "—"}`),
      "Respuesta en un plazo máximo de 15 días hábiles al correo indicado.","Presentar un reclamo no impide acudir a otras vías de solución ni es requisito previo para presentar una denuncia ante Indecopi."].filter(Boolean).join("\n\n");
    const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download=`${receipt.number}.txt`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  if(receipt)return <section className="complaintReceipt" aria-live="polite"><p>SOLICITUD REGISTRADA</p><h2>Hoja {receipt.number}</h2><p>{new Date(receipt.createdAt).toLocaleString("es-PE",{timeZone:"America/Lima"})} · Hora de Perú</p><p>Conserva tu constancia. Responderemos a <strong>{receipt.data.email}</strong>.</p><dl>{Object.entries(complaintLabels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{typeof receipt.data[key as keyof Complaint]==="boolean" ? receipt.data.minor ? "Sí" : "No" : receipt.data[key as keyof Complaint] || "—"}</dd></div>)}</dl><div className="complaintsActions"><button onClick={download}>Descargar constancia</button><button onClick={()=>window.print()}>Imprimir / guardar PDF</button></div></section>;
  return <form className="complaintsForm" onSubmit={submit}>
    <fieldset disabled={busy}><legend>1. Datos del consumidor</legend><div className="complaintsGrid">
      <label>Nombre completo<input name="fullName" autoComplete="name" maxLength={160} required/></label>
      <label>Tipo de documento<select name="documentType"><option>DNI</option><option>CE</option><option>Pasaporte</option></select></label>
      <label>Número de documento<input name="document" maxLength={20} required/></label>
      <label>Teléfono<input name="phone" type="tel" autoComplete="tel" maxLength={30} required/></label>
      <label>Correo para recibir la respuesta<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
      <label>Domicilio completo<input name="address" autoComplete="street-address" maxLength={400} required/></label>
    </div><label className="complaintsCheck"><input type="checkbox" checked={minor} onChange={event=>setMinor(event.target.checked)}/> El consumidor es menor de edad</label>
    {minor&&<label>Nombre, documento, domicilio y contacto del padre, madre o representante<textarea name="representative" maxLength={500} required/></label>}</fieldset>
    <fieldset disabled={busy}><legend>2. Producto o servicio contratado</legend><div className="complaintsGrid">
      <label>Tipo<select name="productType"><option>Producto</option><option>Servicio</option></select></label>
      <label>Monto reclamado (S/, opcional)<input name="amount" type="number" min="0" max="99999999.99" step="0.01"/></label>
      <label>Número de pedido o comprobante (opcional)<input name="order" maxLength={80}/></label>
    </div><label>Descripción del producto o servicio<textarea name="product" placeholder="Modelo, talla, color y fecha de compra, si los conoces." maxLength={1000} required/></label></fieldset>
    <fieldset disabled={busy}><legend>3. Detalle y pedido del consumidor</legend>
      <label>Tipo de solicitud<select name="kind"><option>Reclamo</option><option>Queja</option></select></label>
      <p className="complaintsHint"><strong>Reclamo:</strong> disconformidad relacionada con el producto o servicio. <strong>Queja:</strong> malestar respecto a la atención al público.</p>
      <label>¿Qué ocurrió?<textarea name="detail" maxLength={5000} required/></label>
      <label>¿Qué solución solicitas?<textarea name="request" maxLength={3000} required/></label>
      <label className="complaintsCheck"><input type="checkbox" name="accepted" required/> Confirmo que los datos son correctos. Se utilizarán para registrar y atender esta solicitud y contactarme por ella.</label>
    </fieldset>
    {error&&<p className="complaintsError" role="alert">{error}</p>}
    <button className="complaintsSubmit" disabled={busy}>{busy?"Registrando…":"Registrar reclamo o queja"}</button>
  </form>;
}
