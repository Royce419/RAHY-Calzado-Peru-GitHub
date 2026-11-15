"use client";
import {useState, type FormEvent} from 'react';
import type {PublishedProduct} from '../../../lib/dynamic-catalog';
import {activePromotion, promotionDurationHours, promotionScope, type Promotion} from '../../../lib/promotions';
import {usePromotionTime} from '../../../lib/use-promotion-time';
import {notifyCatalogChanged} from '../../../lib/catalog-sync';
import PromotionCountdown from '../../components/PromotionCountdown';
import styles from './promotions-manager.module.css';

type Product = PublishedProduct & {hidden?: boolean; deleted?: boolean; promotion?: Promotion | null};
export default function PromotionsManager({products, onChange, disabled}: {products: Product[]; onChange: (products: Product[]) => void; disabled: boolean}) {
  const [id,setId] = useState(''), [price,setPrice] = useState(''), [start,setStart] = useState(''), [durationHours,setDurationHours] = useState('24');
  const [scheduled,setScheduled] = useState(false), [limitColors,setLimitColors] = useState(false), [limitSizes,setLimitSizes] = useState(false);
  const [colors,setColors] = useState<string[]>([]), [sizes,setSizes] = useState<number[]>([]);
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [notice,setNotice] = useState('');
  const product = products.find(p => p.id === Number(id) && !p.deleted && !p.hidden);
  const now = usePromotionTime(products.map(p => p.promotion));
  const existing = products.filter(p => p.promotion);
  async function send(body: Record<string, unknown>) {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/owner/promotions', {method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'No se guardó la promoción.');
      onChange(result.products); notifyCatalogChanged();
      setNotice(body.cancel ? 'Promoción cancelada. Se vuelve a aplicar el precio normal.' : `Promoción guardada por ${durationHours} horas. Aparecerá en la landing y en la tienda durante su vigencia.`);
      if (!body.cancel) {setId('');setPrice('');setStart('');setDurationHours('24');setScheduled(false);setColors([]);setSizes([]);setLimitColors(false);setLimitSizes(false);}
    } catch (cause) {setError((cause as Error).message);} finally {setBusy(false);}
  }
  function publish(event: FormEvent) {
    event.preventDefault(); if (!product || busy || disabled) return;
    if ((limitColors && !colors.length) || (limitSizes && !sizes.length)) {setError('Selecciona al menos un color o talla, o desactiva la limitación.');return;}
    const date = scheduled ? new Date(`${start}:00-05:00`) : null;
    if (date && !Number.isFinite(date.getTime())) {setError('Revisa la fecha y hora de inicio.');return;}
    if (product.promotion && Date.parse(product.promotion.endsAt) > now && !window.confirm(`¿Reemplazar la promoción de ${product.model} por una nueva de ${durationHours} horas?`)) return;
    void send({id:product.id,price:Number(price),durationHours:Number(durationHours),startsAt:date?.toISOString() ?? null,colors:limitColors ? colors : [],sizes:limitSizes ? sizes : []});
  }
  return <section id="promociones" className={styles.manager} aria-labelledby="manage-promotions-title"><div className={styles.heading}><small>CAMPAÑAS RAHY</small><h2 id="manage-promotions-title">Promociones con tiempo editable</h2><p>Selecciona un modelo, define cuántas horas durará y programa su inicio si lo necesitas. La cuenta regresiva aparecerá en la landing y la tienda; el precio normal regresa automáticamente al finalizar.</p><a href="/descubre#promociones" target="_blank" rel="noopener noreferrer">Ver la landing ↗</a></div>
    {error && <p className="catalogError" role="alert">{error}</p>}{notice && <p className="catalogSuccess" role="status">{notice}</p>}
    <form onSubmit={publish}><fieldset disabled={busy || disabled} className={styles.fields}>
      <label>Calzado<select required value={id} onChange={e=>{setId(e.target.value);setColors([]);setSizes([]);setPrice('');setLimitColors(false);setLimitSizes(false);}}><option value="">Seleccionar modelo</option>{products.filter(p=>!p.deleted && !p.hidden && p.price>0).map(p=><option key={p.id} value={p.id}>{p.model} · {p.code} · {p.gender} · S/ {p.price.toFixed(2)}</option>)}</select></label>
      <label>Precio de la promoción (S/)<input required type="number" min="0.01" step="0.01" max={product ? (product.price-.01).toFixed(2) : '99999.99'} value={price} onChange={e=>setPrice(e.target.value)} placeholder="Precio menor al normal"/></label>
      <label>Duración (horas)<input required type="number" min="1" max="720" step="1" value={durationHours} onChange={e=>setDurationHours(e.target.value)}/></label>
      {product && <p className={styles.full}>Precio normal: <b>S/ {product.price.toFixed(2)}</b>{Number(price)>0 && Number(price)<product.price ? ` · Ahorro: S/ ${(product.price-Number(price)).toFixed(2)}` : ''}. Este precio normal se conservará.</p>}
      <label>Inicio<select value={scheduled?'scheduled':'now'} onChange={e=>setScheduled(e.target.value==='scheduled')}><option value="now">Ahora, al guardar</option><option value="scheduled">Programar fecha y hora</option></select></label>
      {scheduled ? <label>Fecha y hora de Perú (UTC−5)<input required type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label> : <p className={styles.duration}>Duración: <strong>{durationHours || '0'} horas</strong> desde que guardes la promoción.</p>}
      {product && <><div className={styles.full}><label className={styles.toggle}><input type="checkbox" checked={limitColors} onChange={e=>setLimitColors(e.target.checked)}/>Solo algunos colores</label>{limitColors && <div className={styles.options}>{product.colors.map(color=><label key={color.name}><input type="checkbox" checked={colors.includes(color.name)} onChange={e=>setColors(current=>e.target.checked?[...current,color.name]:current.filter(c=>c!==color.name))}/>{color.name}</label>)}</div>}</div>
      <div className={styles.full}><label className={styles.toggle}><input type="checkbox" checked={limitSizes} onChange={e=>setLimitSizes(e.target.checked)}/>Solo algunas tallas</label>{limitSizes && <div className={styles.options}>{Array.from({length:product.gender==='Dama'?5:8},(_,i)=>(product.gender==='Dama'?35:38)+i).map(size=><label key={size}><input type="checkbox" checked={sizes.includes(size)} onChange={e=>setSizes(current=>e.target.checked?[...current,size]:current.filter(s=>s!==size))}/>{size}</label>)}</div>}</div></>}
      <p className={styles.full}>Sin limitar colores o tallas, participa todo el modelo. La venta sigue sujeta a las existencias registradas. Puedes compartir el enlace de cada promoción por WhatsApp desde la landing.</p>
      <button className={styles.publish} disabled={!product} type="submit">{busy?'Guardando…':product?.promotion && Date.parse(product.promotion.endsAt)>now?`Reemplazar por ${durationHours || '0'} horas`:`Guardar promoción de ${durationHours || '0'} horas`}</button>
    </fieldset></form>
    <div className={styles.saved}><h3>Promociones guardadas</h3>{!existing.length && <p>Aún no hay promociones. Solo se publicarán cuando elijas un producto y guardes su precio.</p>}{existing.map(p=>{
      const promo=p.promotion!, active=Boolean(activePromotion(promo,p.price,now)) && !p.deleted && !p.hidden;
      const status=p.deleted?'Modelo retirado':p.hidden?'Modelo oculto':Date.parse(promo.endsAt)<=now?'Finalizada':Date.parse(promo.startsAt)>now?'Programada':active?'Activa':'No aplicable: revisa el precio normal';
      return <article key={p.id}><div><h4>{p.model} · {p.code}</h4><strong>{status} · S/ {promo.price.toFixed(2)} · {promotionDurationHours(promo)} horas</strong><p>{new Date(promo.startsAt).toLocaleString('es-PE',{timeZone:'America/Lima'})} → {new Date(promo.endsAt).toLocaleString('es-PE',{timeZone:'America/Lima'})} (Perú)</p><p>{promotionScope(promo)}</p>{active && <PromotionCountdown endsAt={promo.endsAt}/>}</div><button type="button" disabled={busy || disabled} onClick={()=>{if(window.confirm(`¿Cancelar la promoción de ${p.model}? Se conservará su precio normal.`)) void send({id:p.id,cancel:true});}}>Cancelar promoción</button></article>;
    })}</div>
  </section>;
}
