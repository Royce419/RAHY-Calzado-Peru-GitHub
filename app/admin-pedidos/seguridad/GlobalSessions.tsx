"use client";
import {useState} from 'react';
import Link from 'next/link';
import {readApiJson} from '../../../lib/read-api-json';
import styles from './sessions.module.css';

type Result={count:number;at:string};
const date=(value:string)=>new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'}).format(new Date(value));
export default function GlobalSessions({latest}:{latest:Result|null}) {
 const [confirm,setConfirm]=useState(false),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<Result|null>(null);
 async function close(event:React.FormEvent<HTMLFormElement>) {
  event.preventDefault();if(busy)return;setBusy(true);setError('');
  try {
   const response=await fetch('/api/owner/sessions/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'close-all-sessions',password})});
   const data=await readApiJson(response);
   if(!response.ok)throw new Error(data.error||'No se pudo completar el cierre total.');
   setPassword('');setConfirm(false);setResult({count:data.count,at:data.at});
  }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo completar el cierre total.');}
  finally{setBusy(false);}
 }
 return <section className={styles.confirm} aria-labelledby="globalSessionsTitle">
  <h2 id="globalSessionsTitle">Seguridad del propietario: todas las cuentas</h2>
  {result?<><p className={styles.notice} role="status">Se cerraron {result.count} sesiones el {date(result.at)}. Tu sesión también terminó. Todos deben iniciar sesión nuevamente.</p><Link href="/admin-login">Volver a iniciar sesión</Link></>:<>
   <p>Cierra las sesiones de clientes, trabajadores y administradores en todos sus dispositivos, incluida la tuya. Las cuentas, contraseñas y permisos se conservan.</p>
   {latest&&<p>Último cierre total: {date(latest.at)} · {latest.count} sesiones.</p>}
   {error&&<p className={styles.error} role="alert">{error}</p>}
   {!confirm?<button type="button" onClick={()=>setConfirm(true)}>Cerrar todas las sesiones</button>:<form onSubmit={close}>
    <p>Todos deberán iniciar sesión nuevamente. ¿Continuar?</p>
    <label>Tu contraseña<input autoFocus type="password" autoComplete="current-password" required maxLength={1000} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
    <div className={styles.actions}><button type="submit" disabled={busy}>{busy?'Cerrando…':'Confirmar cierre de todas las cuentas'}</button><button type="button" disabled={busy} onClick={()=>{setConfirm(false);setPassword('');setError('');}}>Cancelar</button></div>
   </form>}
  </>}
 </section>;
}
