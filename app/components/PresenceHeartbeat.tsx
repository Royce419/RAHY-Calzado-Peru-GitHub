'use client';
import {useEffect} from 'react';
export default function PresenceHeartbeat(){
 useEffect(()=>{
  let pending=false, last=0, activity=Date.now();
  const onActivity=()=>{activity=Date.now();};
  const beat=async()=>{
   if(document.visibilityState!=='visible'||pending||Date.now()-last<60000||Date.now()-activity>=120000)return;
   pending=true;last=Date.now();
   const path=location.pathname;
   const area=path.startsWith('/administrador')?'Administración':path.startsWith('/admin-pedidos')||path.includes('pedido')?'Pedidos':path.includes('cuenta')||path.includes('login')?'Registro y cuenta':'Tienda';
   try{await fetch('/api/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({area}),signal:AbortSignal.timeout(10000)});}catch{/* Presence must never interrupt shopping. */}finally{pending=false;}
  };
  void beat();const timer=setInterval(()=>void beat(),60000);
  const onVisible=()=>{if(document.visibilityState==='visible'){onActivity();void beat();}};
  const events=['pointerdown','keydown','scroll'];
  events.forEach(event=>window.addEventListener(event,onActivity,{passive:true}));
  document.addEventListener('visibilitychange',onVisible);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);events.forEach(event=>window.removeEventListener(event,onActivity));};
 },[]);
 return null;
}
