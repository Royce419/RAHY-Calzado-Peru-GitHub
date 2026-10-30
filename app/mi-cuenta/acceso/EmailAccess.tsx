"use client";
import {useState,type FormEvent} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../../lib/read-api-json';
export default function EmailAccess({microsoft=false,initialEmail=''}:{microsoft?:boolean;initialEmail?:string}){
 const [email,setEmail]=useState(initialEmail),[sent,setSent]=useState(false),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
  try{
   const response=await fetch('/api/customer/email-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sent?{action:'verify',code}:{action:'request',email})});
   const data=await readApiJson(response);if(!response.ok)throw new Error(data.error||'No se pudo continuar.');
   if(data.redirect){window.location.assign(data.redirect);return;}
   setSent(true);setNotice(data.message);
  }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo continuar.');}finally{setBusy(false);}
 }
 return <><p>{microsoft?'Para vincular tu cuenta Microsoft por primera vez, verifica el correo que usarás en RAHY.':'Recibe un código por correo para entrar o crear tu cuenta sin contraseña.'}</p><form className="googleCompleteForm" onSubmit={submit}>
 <label>Correo electrónico<input type="email" autoComplete="email" required maxLength={160} value={email} onChange={e=>setEmail(e.target.value)} disabled={sent||busy}/></label>
 {sent&&<label>Código de 6 números<input autoFocus inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)} required disabled={busy}/></label>}
 {error&&<p className="accountError" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <button disabled={busy} type="submit">{busy?'Procesando…':sent?'Verificar e ingresar':'Enviar código'}</button>
 {sent&&<button disabled={busy} type="button" onClick={()=>{setSent(false);setCode('');setError('');setNotice('');}}>Solicitar otro código o cambiar correo</button>}
 </form><p><Link href="/mi-cuenta">Usar otra forma de acceso</Link></p></>;
}
