'use client';
import {useEffect,useState,useSyncExternalStore} from 'react';
const subscribe=()=>()=>{};
const browserSupportsPush=()=> 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&window.isSecureContext;
export default function PushSettings(){
 const supported=useSyncExternalStore(subscribe,browserSupportsPush,()=>false);
 const [configured,setConfigured]=useState<boolean|null>(null),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{let active=true;
  void fetch('/api/admin/push',{cache:'no-store',signal:AbortSignal.timeout(10000)}).then(async response=>{if(!response.ok)throw new Error();const data=await response.json();if(active)setConfigured(Boolean(data.publicKey));const registration=await navigator.serviceWorker?.getRegistration('/');const subscription=await registration?.pushManager.getSubscription();if(active)setEnabled(Boolean(subscription&&data.endpoints?.includes(subscription.endpoint)));}).catch(()=>{if(active)setMessage('No se pudo consultar la configuración de avisos.');});
  return()=>{active=false;};},[]);
 async function toggle(){setBusy(true);setMessage('');let created:PushSubscription|null=null;
  try{
   if(enabled){const registration=await navigator.serviceWorker.getRegistration('/'),subscription=await registration?.pushManager.getSubscription();if(subscription){const response=await fetch('/api/admin/push',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});if(!response.ok)throw new Error('No se pudo desactivar. Inténtalo nuevamente.');await subscription.unsubscribe();}setEnabled(false);setMessage('Avisos desactivados en este dispositivo.');return;}
   const permission=await Notification.requestPermission();if(permission!=='granted')throw new Error('Permite las notificaciones en los ajustes del navegador para activarlas.');
   const response=await fetch('/api/admin/push',{cache:'no-store'});if(!response.ok)throw new Error('Comprueba tu sesión.');const {publicKey}=await response.json();if(!publicKey)throw new Error('Falta configurar el servidor.');
   await navigator.serviceWorker.register('/owner-push-sw.js',{scope:'/',updateViaCache:'none'});const registration=await navigator.serviceWorker.ready;
   const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
   let existing=await registration.pushManager.getSubscription();if(existing?.options.applicationServerKey){const old=new Uint8Array(existing.options.applicationServerKey);if(old.length!==key.length||old.some((byte,index)=>byte!==key[index])){await existing.unsubscribe();existing=null;}}const subscription=existing||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});if(!existing)created=subscription;
   const saved=await fetch('/api/admin/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(subscription.toJSON())});if(!saved.ok)throw new Error('No se pudo registrar este dispositivo. Inténtalo nuevamente.');setEnabled(true);setMessage('Avisos activados para tu cuenta en este dispositivo. Al cerrar sesión dejan de enviarse.');
  }catch(cause){if(created)await created.unsubscribe().catch(()=>false);setMessage(cause instanceof Error?cause.message:'No se pudieron activar los avisos.');}finally{setBusy(false);}}
 return <div><h3>Avisos en este dispositivo</h3><p>Recibe el nombre del cliente y los calzados comprados aunque el panel esté cerrado. El aviso abre el pedido. Los detalles pueden aparecer en la pantalla bloqueada de este dispositivo.</p>{!supported?<p>Este navegador no permite activar avisos aquí. En iPhone, abre la web desde el acceso añadido a la pantalla de inicio.</p>:configured===false?<p>Los avisos están preparados; falta configurar las claves del servidor.</p>:<button type="button" disabled={busy||configured===null} onClick={()=>void toggle()}>{busy?'Guardando…':enabled?'Desactivar avisos':'Activar avisos'}</button>}{message&&<p role="status">{message}</p>}</div>;
}
