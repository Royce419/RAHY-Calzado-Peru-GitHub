'use client';
import {useCallback,useEffect,useState,type FormEvent} from 'react';
import {billingLines,type BillingDraft,type BillingSource,type TaxTreatment} from '../../../lib/billing';
import styles from './billing.module.css';
type Saved={id:string;version:number;draft:BillingDraft;updated_at:string};
type List={orders:Array<{id:string;full_name:string;total_cents:number}>;drafts:Array<{id:string;order_id:string;version:number;buyer_name:string;document_type:string;source_total_cents:number;updated_at:string}>};
const money=(cents:number)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(cents/100);
const empty={documentType:'03',buyerDocument:'',buyerName:'',buyerAddress:'',taxTreatment:'gravado'};
async function responseData(response:Response){const data=await response.json();if(!response.ok)throw new Error(data.error||'No se pudo completar la operación.');return data;}
export default function Billing(){
 const [list,setList]=useState<List>({orders:[],drafts:[]}),[order,setOrder]=useState<BillingSource|null>(null),[saved,setSaved]=useState<Saved|null>(null);
 const [form,setForm]=useState(empty),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{const data=await responseData(await fetch('/api/owner/billing',{cache:'no-store'}));setList(data);},[]);
 useEffect(()=>{let active=true;fetch('/api/owner/billing',{cache:'no-store'}).then(responseData).then(data=>{if(active)setList(data);}).catch(cause=>{if(active)setError(cause.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
 async function open(id:string){
  if(busy)return;setBusy(true);setError('');setMessage('');setOrder(null);setSaved(null);
  try{
   const data=await responseData(await fetch(`/api/owner/billing?orderId=${encodeURIComponent(id)}`,{cache:'no-store'}));
   setOrder(data.order);setSaved(data.saved);setQuery(id);
   const draft=data.saved?.draft as BillingDraft|undefined;
   setForm(draft?{documentType:draft.documentType,buyerDocument:draft.buyerDocument,buyerName:draft.buyerName,buyerAddress:draft.buyerAddress,taxTreatment:draft.taxTreatment}:{...empty,buyerDocument:data.order.dni,buyerName:data.order.full_name});
  }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo cargar el pedido.');}finally{setBusy(false);}
 }
 async function save(event:FormEvent){
  event.preventDefault();if(!order||busy)return;setBusy(true);setError('');setMessage('');
  try{
   const data=await responseData(await fetch('/api/owner/billing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,orderId:order.id,version:saved?.version||0,sourceItems:order.items_json,sourceTotalCents:order.total_cents,action:'saveDraft'})}));
   setSaved(data.saved);setMessage(data.message);
   try{await refresh();}catch{setError('El borrador se guardó, pero no se pudo actualizar el historial.');}
  }catch(cause){setError(cause instanceof Error?cause.message:'No se pudo guardar.');}finally{setBusy(false);}
 }
 let lines:ReturnType<typeof billingLines>=[],previewError='';
 if(order&&form.taxTreatment){try{lines=billingLines(order,form.taxTreatment as TaxTreatment);}catch(cause){previewError=cause instanceof Error?cause.message:'Revisa el pedido.';}}
 const field=(name:keyof typeof form,value:string)=>{setForm(current=>({...current,[name]:value}));setMessage('');};
 return <div className={styles.workspace}>
  {error&&<p role="alert" className={styles.error}>{error}</p>}{message&&<p role="status" className={styles.success}>{message}</p>}
  <section className={styles.card}><h2>Seleccionar venta</h2><form onSubmit={event=>{event.preventDefault();void open(query.trim());}} className={styles.search}><label>Número exacto de pedido<input value={query} onChange={event=>setQuery(event.target.value)} maxLength={100} required placeholder="Ej. 1001"/></label><button disabled={busy||!query.trim()}>Buscar pedido</button></form>
   <label>Últimas 30 ventas<select value="" disabled={busy||loading} onChange={event=>{if(event.target.value)void open(event.target.value);}}><option value="">{loading?'Cargando ventas…':'Selecciona una venta'}</option>{list.orders.map(item=><option key={item.id} value={item.id}>#{item.id} · {item.full_name} · {money(item.total_cents)}</option>)}</select></label>
   <small>Para una venta anterior, usa su número exacto de pedido.</small>
  </section>
  {order&&<section className={styles.card}><h2>Pedido #{order.id}</h2><p>Total de la venta: <strong>{money(order.total_cents)}</strong>{saved&&` · Borrador guardado, versión ${saved.version}`}</p>
   <form onSubmit={save}><fieldset disabled={busy} className={styles.fields}>
    <label>Tipo de comprobante<select value={form.documentType} onChange={event=>field('documentType',event.target.value)}><option value="03">Boleta de venta</option><option value="01">Factura</option></select></label>
    <label>{form.documentType==='01'?'RUC del cliente':'DNI del cliente'}<input value={form.buyerDocument} inputMode="numeric" required maxLength={form.documentType==='01'?11:8} pattern={form.documentType==='01'?'[0-9]{11}':'[0-9]{8}'} onChange={event=>field('buyerDocument',event.target.value)}/></label>
    <label>{form.documentType==='01'?'Razón social':'Nombre del cliente'}<input value={form.buyerName} maxLength={200} required onChange={event=>field('buyerName',event.target.value)}/></label>
    <label>Dirección del cliente<input value={form.buyerAddress} maxLength={300} required onChange={event=>field('buyerAddress',event.target.value)}/></label>
    <label>Afectación de la venta<select value={form.taxTreatment} required onChange={event=>field('taxTreatment',event.target.value)}><option value="">Selecciona con tu contador</option><option value="gravado">Gravada · precios incluyen IGV 18%</option><option value="exonerado">Exonerada</option><option value="inafecto">Inafecta</option></select></label>
   </fieldset><p>Los precios del pedido son importes finales en soles e incluyen IGV 18 % para ventas gravadas, según lo confirmado por la empresa. El IGV se desglosa del precio; no se agrega al total. Esta etapa admite ventas nacionales con una sola afectación, sin descuentos adicionales.</p>
   {previewError&&<p role="alert" className={styles.error}>{previewError}</p>}
   {!!lines.length&&<><div className={styles.table}><table><caption>Vista previa del borrador · Sin validez tributaria</caption><thead><tr><th>Producto</th><th>Cantidad</th><th>Precio final</th><th>Total</th></tr></thead><tbody>{lines.map((line,index)=><tr key={index}><td>{line.description}</td><td>{line.quantity}</td><td>{money(line.unitPriceCents)}</td><td>{money(line.totalCents)}</td></tr>)}</tbody></table></div><dl className={styles.totals}><div><dt>{form.taxTreatment==='gravado'?'Base gravada':form.taxTreatment==='exonerado'?'Importe exonerado':'Importe inafecto'}</dt><dd>{money(lines.reduce((sum,line)=>sum+line.baseCents,0))}</dd></div><div><dt>IGV</dt><dd>{money(lines.reduce((sum,line)=>sum+line.igvCents,0))}</dd></div><div><dt>Total</dt><dd>{money(order.total_cents)}</dd></div></dl></>}
   <div className={styles.actions}><button disabled={busy||!lines.length}>{busy?'Procesando…':'Guardar borrador'}</button><button type="button" disabled>Emitir a SUNAT · Próxima etapa</button></div>
   </form></section>}
  <section className={styles.card}><h2>Borradores recientes</h2>{!list.drafts.length?<p>{loading?'Cargando…':'Aún no hay borradores guardados.'}</p>:<div className={styles.table}><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Tipo</th><th>Total</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{list.drafts.map(draft=><tr key={draft.id}><td>#{draft.order_id}</td><td>{draft.buyer_name}</td><td>{draft.document_type==='01'?'Factura':'Boleta'}</td><td>{money(draft.source_total_cents)}</td><td>Borrador · Sin emitir</td><td><button disabled={busy} onClick={()=>void open(draft.order_id)}>Revisar</button></td></tr>)}</tbody></table></div>}</section>
 </div>;
}
