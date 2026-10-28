'use client';
import {watchBrowserActivity} from '../../lib/browser-activity';
import {useEffect,useState} from 'react';
import type {recentPresence} from '../../db/presence';
type Data=Awaited<ReturnType<typeof recentPresence>>;
export default function OnlineUsers(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  let active=true,busy=false,last=0;
  const activity=watchBrowserActivity(()=>void refresh(),120_000,"conectados");
  async function refresh(){
   if(busy||!activity.isActive()||Date.now()-last<120000)return;busy=true;last=Date.now();
   try{const response=await fetch('/api/owner/presence',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error();const value=await response.json();if(active){setData(value);setError('');}}
   catch{if(active)setError('No se pudo actualizar. Los datos anteriores pueden estar desactualizados.');}finally{busy=false;}
  }
  void refresh();const timer=setInterval(refresh,120000);document.addEventListener('visibilitychange',refresh);
  return()=>{active=false;activity.dispose();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[]);
 return <section className="ownerSection" id="conectados"><div className="ownerSectionHeading"><h2>Usuarios conectados</h2><span className="ownerBadge">{data?`${data.total} activos`:'Consultando…'}</span></div>
 <p>Actividad reciente en una pestaña visible durante los últimos 2 minutos. El registro se pausa tras 2 minutos sin interacción. Se actualiza cada 2 minutos. Una cuenta se cuenta una vez; los visitantes sin sesión se cuentan por navegador.</p>
 {error&&<p role="alert">{error}</p>}
 {data&&<><p><b>{data.identified}</b> cuentas identificadas · <b>{data.visitors}</b> visitantes sin sesión</p>
 <div className="ownerTable" tabIndex={0} role="region" aria-label="Usuarios conectados"><table><thead><tr><th>Nombre</th><th>Cuenta</th><th>Área</th><th>Navegadores</th><th>Última actividad</th></tr></thead><tbody>{data.users.map((user,i)=><tr key={i}><td>{user.name}</td><td>{user.kind==='staff'?'Equipo':user.kind==='admin'?'Administración':'Cliente'}</td><td>{user.area}</td><td>{user.devices}</td><td>{new Date(user.lastSeen).toLocaleTimeString('es-PE',{timeZone:'America/Lima'})}</td></tr>)}</tbody></table></div>
 {!data.users.length&&<p>No hay cuentas identificadas activas.</p>}<small>Actualizado: {new Date(data.updatedAt).toLocaleTimeString('es-PE',{timeZone:'America/Lima'})} · Hora de Perú</small></>}
 </section>;
}
