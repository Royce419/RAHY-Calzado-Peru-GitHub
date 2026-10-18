'use client';
import {useEffect} from 'react';
export default function PresenceHeartbeat(){
 useEffect(()=>{
  let pending=false, last=0;
  const beat=async()=>{
   if(document.visibilityState!=='visible'||pending||Date.now()-last<25000)return;
   pending=true;last=Date.now();
   const path=location.pathname;
   const area=path.startsWith('/administrador')?'Administración':path.startsWith('/admin-pedidos')||path.includes('pedido')?'Pedidos':path.includes('cuenta')||path.includes('login')?'Registro y cuenta':'Tienda';
   try{await fetch('/api/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area}),signal:AbortSignal.timeout(10000)});}catch{/* Presence must never interrupt shopping. */}finally{pending=false;}
  };
  void beat();const timer=setInterval(()=>void beat(),30000);
  document.addEventListener('visibilitychange',beat);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',beat);};
 },[]);
 return null;
}
