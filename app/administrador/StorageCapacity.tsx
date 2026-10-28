'use client';
import {watchBrowserActivity} from '../../lib/browser-activity';
import {useEffect,useState} from 'react';
import type {storageCapacity} from '../../lib/storage-capacity';
type Data=ReturnType<typeof storageCapacity>&{orders:number;customers:number;updatedAt:string};
const size=(bytes:number)=>new Intl.NumberFormat('es-PE',{maximumFractionDigits:1}).format(bytes/1_000_000)+(bytes>=0?' MB':'');
export default function StorageCapacity(){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  let active=true,busy=false,last=0;
  const activity=watchBrowserActivity(()=>void refresh(),120_000,"almacenamiento");
  async function refresh(){
   if(busy||!activity.isActive()||Date.now()-last<900000)return;busy=true;last=Date.now();
   try{const response=await fetch('/api/owner/storage',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error();const value=await response.json();if(active){setData(value);setError('');}}
   catch{if(active)setError('No se pudo actualizar el almacenamiento. Los datos anteriores pueden estar desactualizados.');}finally{busy=false;}
  }
  void refresh();const timer=setInterval(refresh,900000);document.addEventListener('visibilitychange',refresh);
  return()=>{active=false;activity.dispose();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
 },[]);
 return <section className="ownerSection" id="almacenamiento"><div className="ownerSectionHeading"><h2>Almacenamiento de registros</h2><span className="ownerBadge">{data?`${data.percent}%`:'Consultando…'}</span></div>
 {error&&<p role="alert">{error}</p>}
 {data&&<><p><b>{size(data.bytes)}</b> de {size(data.quotaBytes)} · {data.confirmed?'Cuota configurada':'Referencia provisional de 1 GB; cuota del proveedor sin confirmar.'}</p>
 <progress aria-label="Uso del almacenamiento" max={100} value={Math.min(100,data.percent)} style={{width:'100%',height:20,accentColor:data.level==='critical'?'#b42318':data.level==='warning'?'#a15c00':'#0064cc'}}/>
 <p role={data.level==='normal'?'status':'alert'}>{data.level==='critical'?'Aviso urgente: alcanzaste el 85 %. Amplía la capacidad antes de agotar el espacio.':data.level==='warning'?'Aviso: alcanzaste el 70 %. Planifica ampliar el almacenamiento.':'Espacio disponible dentro del umbral de planificación.'}{!data.confirmed&&' Los avisos se calculan sobre la referencia provisional.'}</p>
 <p>{data.orders.toLocaleString('es-PE')} pedidos · {data.customers.toLocaleString('es-PE')} cuentas de clientes. El tamaño incluye tablas e índices de esta base; las fotos y comprobantes externos tienen su propio almacenamiento. El consumo facturado por el proveedor puede incluir otros recursos.</p>
 <p>Conserva las ventas y sus historiales. Antes de archivar datos antiguos, verifica un respaldo restaurable y una forma de consultarlos.</p>
 <small>Actualizado: {new Date(data.updatedAt).toLocaleString('es-PE',{timeZone:'America/Lima'})}. Actualización cada 15 minutos mientras usas el panel. Se pausa tras 2 minutos sin interacción. Los avisos aparecen en este panel.</small></>}
 </section>;
}
