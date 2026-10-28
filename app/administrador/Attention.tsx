'use client';
import {watchBrowserActivity} from '../../lib/browser-activity';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import type {attentionOrders} from '../../lib/store-attention';
import styles from './store-control.module.css';
type Data={groups:ReturnType<typeof attentionOrders>;lowStock:{productId:number;model:string;color:string;size:number;stock:number}[];lowStockCount:number;threshold:number;updatedAt:string};
const labels:Record<string,string>={review:'Comprobantes de saldo por revisar',prepare:'Pedidos por separar',delayed:'Pedidos demorados'};
export default function Attention(){
  const [data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[reload,setReload]=useState(0);
  useEffect(()=>{let active=true,running=false,expired=false,last=0;const controller=new AbortController();
    const activity=watchBrowserActivity(()=>void refresh(),120_000,"atencion");
    async function refresh(){if(running||expired||!activity.isActive()||Date.now()-last<300000)return;running=true;last=Date.now();
      try{const response=await fetch('/api/owner/attention',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});if(response.status===403){expired=true;if(active)setData(null);}if(!response.ok)throw new Error('No se pudieron actualizar los pendientes.');const next=await response.json();if(active){setData(next);setError('');}}
      catch{if(active)setError(expired?'Inicia sesión como propietario para consultar los pendientes.':'No se pudieron actualizar los pendientes.');}finally{running=false;}}
    void refresh();const timer=setInterval(()=>void refresh(),300000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
    return()=>{active=false;activity.dispose();controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[reload]);
  return <section className={`ownerSection ${styles.notifications}`} id="atencion" aria-labelledby="attention-title"><div className="ownerSectionHeading"><div><p>PRIORIDADES DEL NEGOCIO</p><h2 id="attention-title">Por atender</h2></div><button type="button" onClick={()=>setReload(value=>value+1)}>Actualizar pendientes</button></div>
    {error&&<p role="alert" className={styles.error}>{error} {data&&'Los datos mostrados pueden estar desactualizados.'}</p>}
    {!data&&!error&&<p role="status">Consultando pendientes…</p>}
    {data&&<><div className={styles.priorities}>{data.groups.map(group=><details key={group.kind}><summary>{labels[group.kind]} <b>{group.count}</b></summary><ul>{group.items.map(item=><li key={item.id}><Link href={item.href}>Pedido {item.id} · {item.name}</Link></li>)}</ul>{!group.count&&<p>Sin pendientes.</p>}{group.count>20&&<p>Se muestran los primeros 20. <Link href="/admin-pedidos">Ver pedidos →</Link></p>}</details>)}</div>
    <details><summary>Stock bajo o agotado <b>{data.lowStockCount} variantes</b></summary><p>Alerta al quedar {data.threshold} pares o menos por modelo, color y talla. Solo considera stock registrado; una talla sin registro no equivale a cero.</p><ul>{data.lowStock.map(item=><li key={`${item.productId}-${item.color}-${item.size}`}><b>{item.model}</b> · {item.color} · talla {item.size}: <strong>{item.stock===0?'Agotado':`${item.stock} pares`}</strong></li>)}</ul>{!data.lowStockCount&&<p>No hay variantes registradas con stock bajo.</p>}{data.lowStockCount>30&&<p>Se muestran las primeras 30 variantes.</p>}<Link href="/admin-pedidos">Abrir inventario y lista de reposición →</Link></details>
    <p className={styles.footnote}>Una misma venta puede aparecer en varias prioridades. Demoras: desde 2 días en almacén o 5 en tránsito, según fechas registradas. Actualización cada 5 minutos mientras esta sección está visible y usas el panel; se pausa tras 2 minutos sin interacción.</p></>}
  </section>;
}
