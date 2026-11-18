'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import CatalogShoeImage from '../CatalogShoeImage';
import { usePublishedCatalog } from '../../lib/use-catalog';
import { catalogSearchScore } from '../../lib/catalog-search';
import { catalogColorName } from '../../lib/catalog-color';
import { promotionPrice } from '../../lib/promotions';
import { usePromotionTime } from '../../lib/use-promotion-time';
import { quickPurchaseCatalog, quickPurchaseHighlights, quickSizes } from '../../lib/quick-purchase';
import { readApiJson } from '../../lib/read-api-json';
import { shalomAgencies, agencyValue } from '../../lib/shalom-agencies';
import ShalomAgencyInput from '../components/ShalomAgencyInput';
import GoogleAnalytics from '../components/GoogleAnalytics';
import { trackEvent } from '../../lib/analytics';
import { guestOrderLink } from '../../lib/guest-order-link';
import type { OrderPdfData } from '../../lib/order-pdf';
import styles from './quick-purchase.module.css';

type Stock = { product_id:number; color:string; size:number; stock:number };
const money=(value:number)=>`S/ ${value.toFixed(2)}`;
function Arrow(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;}
function Check(){return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;}
export default function QuickPurchase(){
  const { products, settings, loaded, error:catalogError }=usePublishedCatalog();
  const catalog=useMemo(()=>quickPurchaseCatalog(products,settings),[products,settings]);
  const now=usePromotionTime(settings.map(s=>s.promotion));
  const [query,setQuery]=useState('');
  const [gender,setGender]=useState('Todos');
  const [productId,setProductId]=useState<number|null>(null);
  const [colorIndex,setColorIndex]=useState(0);
  const [size,setSize]=useState<number|null>(null);
  const [quantity,setQuantity]=useState(1);
  const [step,setStep]=useState(0);
  const [stock,setStock]=useState<Stock[]>([]);
  const [stockError,setStockError]=useState(false);
  const [fullName,setFullName]=useState('');
  const [dni,setDni]=useState('');
  const [phone,setPhone]=useState('');
  const [agency,setAgency]=useState('');
  const [proof,setProof]=useState<File|null>(null);
  const [preview,setPreview]=useState('');
  const [error,setError]=useState('');
  const [sending,setSending]=useState(false);
  const [uncertain,setUncertain]=useState(false);
  const [orderCode,setOrderCode]=useState('');
  const [accessCode,setAccessCode]=useState('');
  const [copied,setCopied]=useState(false);
  const [copiedLink,setCopiedLink]=useState(false);
  const [orderDocument,setOrderDocument]=useState<OrderPdfData|null>(null);
  const [downloading,setDownloading]=useState(false);
  const requestKey=useRef('');
  const submitting=useRef(false);
  const form=useRef<HTMLFormElement>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const detail=useRef<HTMLDivElement>(null);
  const honeypot=useRef<HTMLInputElement>(null);
  const product=catalog.find(p=>p.id===productId);
  const color=product?.colors[colorIndex];
  const colorName=product&&color ? catalogColorName(product.id,color.name,color.image) : '';
  const price=product ? promotionPrice(product.price,product.promotion,now,{color:colorName,size:size??undefined}) : 0;
  const total=price*quantity, deposit=Math.min(50,total);
  const image=color?.image || product?.image;
  const results=useMemo(()=>{
    const filtered=catalog.filter(p=>gender==='Todos'||p.gender===gender);
    if(!query.trim())return quickPurchaseHighlights(filtered);
    return filtered.map(p=>({p,score:catalogSearchScore(query,p.code,p.model,[p.gender,p.category])})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score).slice(0,24).map(x=>x.p);
  },[catalog,query,gender]);
  const availability=(s:number)=>stock.find(x=>x.product_id===productId&&x.color===colorName&&x.size===s)?.stock;
  const stockForSize=size===null?undefined:availability(size);
  const canContinue=Boolean(loaded&&product&&color&&size&&price>0&&(stockForSize===undefined||stockForSize>=quantity));
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/inventory',{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error();return r.json();}).then(data=>setStock(data.inventory||[])).catch(()=>{if(!controller.signal.aborted)setStockError(true);});
    return()=>controller.abort();
  },[]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  useEffect(()=>{if(step||orderCode){title.current?.focus();window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}},[step,orderCode]);
  function go(next:number){if(next===2&&step===1&&product&&size)trackEvent('add_shipping_info',{currency:'PEN',value:total,shipping_tier:'Shalom',purchase_flow:'quick',items:[{item_id:String(product.id),item_name:product.model,price,quantity,item_variant:`${colorName} / ${size}`}]});if(next===1&&step===0&&product&&size)trackEvent('begin_checkout',{currency:'PEN',value:total,items:[{item_id:String(product.id),item_name:product.model,price,quantity,item_variant:`${colorName} / ${size}`}],purchase_flow:'quick'});setError('');setStep(next);}
  async function submit(){
    if(submitting.current||!canContinue||!product||!color||!size)return;
    if(!proof){setError('Adjunta la foto de tu pago para registrar el pedido.');return;}
    submitting.current=true;setSending(true);setError('');
    trackEvent('order_submit_attempt',{purchase_flow:'quick',currency:'PEN',value:total});
    requestKey.current ||= crypto.randomUUID();
    const body=new FormData();
    body.set('fullName',fullName.trim());body.set('dni',dni);body.set('phone',phone);body.set('shalomAgency',agency.trim());
    body.set('requestKey',requestKey.current);body.set('website',honeypot.current?.value||'');body.set('yapeProof',proof);
    body.set('items',JSON.stringify([{productId:product.id,color:colorName,size,quantity,price}]));
    try {
      const response=await fetch('/api/orders/quick',{method:'POST',body,signal:AbortSignal.timeout(45000)});
      const result=await readApiJson(response) as {orderCode?:string;accessCode?:string;error?:string};
      if(!response.ok){if(response.status<500)setUncertain(false);else setUncertain(true);throw new Error(result.error||'No se pudo confirmar el pedido.');}
      if(!result.orderCode){setUncertain(true);throw new Error('No recibimos la confirmación. Vuelve a verificar tu pedido.');}
      trackEvent('order_submitted',{transaction_id:result.orderCode,currency:'PEN',value:total,items:[{item_id:String(product.id),item_name:product.model,price,quantity,item_variant:`${colorName} / ${size}`}],purchase_flow:'quick'});
      setOrderDocument({id:result.orderCode,createdAt:new Date().toISOString(),fullName:fullName.trim(),dni,phone,shalomAgency:agency.trim(),total,balance:Math.max(0,total-deposit),paymentPending:true,guestAccessCode:result.accessCode,items:[{model:product.model,code:product.code,image,color:colorName,size,quantity,price}]});
      setAccessCode(result.accessCode||'');
      setOrderCode(result.orderCode);setUncertain(false);setProof(null);setPreview('');
    } catch(cause){
      trackEvent('checkout_error',{purchase_flow:'quick',error_stage:'order_submit',error_type:cause instanceof Error&&['TimeoutError','AbortError','TypeError'].includes(cause.name)?'connection':'request'});
      if(cause instanceof Error&&['TimeoutError','AbortError','TypeError'].includes(cause.name)){
        setUncertain(true);setError('La respuesta está tardando. Pulsa «Verificar mi pedido» para reintentar el mismo envío sin duplicarlo. También puedes consultar por WhatsApp.');
      }else setError(cause instanceof Error?cause.message:'No se pudo confirmar el pedido. Inténtalo nuevamente.');
    }finally{submitting.current=false;setSending(false);}
  }
  async function downloadDocument(){
    if(!orderDocument||downloading)return;
    setDownloading(true);setError('');
    try{
      const {downloadOrderPdf}=await import('../../lib/order-pdf');
      await downloadOrderPdf(orderDocument);
    }catch{setError('No se pudo descargar la orden. Vuelve a intentarlo o solicítala por WhatsApp con tu número de pedido.');}
    finally{setDownloading(false);}
  }
  const summary=product&&color&&size ? <div className={styles.summaryProduct}>{image&&<div className={styles.summaryImage}><CatalogShoeImage src={image} alt={`${product.model} ${colorName}`} unoptimized/></div>}<div><span>{product.code} · {product.gender}</span><strong>{product.model}</strong><p>{colorName} · Talla {size} · {quantity} {quantity===1?'par':'pares'}</p></div><b>{money(total)}</b></div>:null;
  return <div className={styles.shell}>
    <GoogleAnalytics/>
    <header className={styles.header}><Link href="/" className={styles.brand} aria-label="RAHY Perú, inicio">RAHY<span>PERÚ</span></Link><span className={styles.headerLabel}><i/> Compra directa</span><a href="https://wa.me/51912512980" target="_blank" rel="noreferrer" className={styles.help}>¿Te ayudamos? <span>↗</span></a></header>
    <main className={styles.main}>
      {orderCode ? <section className={styles.success}>
        <div className={styles.successCheck}><Check/></div><span className={styles.eyebrow}>YA ESTÁ EN NUESTRAS MANOS</span><h1 ref={title} tabIndex={-1}>Tu pedido está registrado.</h1><p>Ahora verificaremos tu pago y coordinaremos el envío contigo.</p><div className={styles.orderCode}><small>NÚMERO DE PEDIDO</small><strong>{orderCode}</strong><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(orderCode);setCopied(true);}catch{setError('Puedes seleccionar y copiar el código del pedido.');}}}>{copied?'Copiado ✓':'Copiar código'}</button></div>
        {accessCode&&<div className={styles.orderCode}><small>CONSULTA TU PEDIDO CUANDO QUIERAS</small><Link className={styles.primary} href={guestOrderLink(orderCode,accessCode)}>Ver mi pedido <Arrow/></Link><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.origin+guestOrderLink(orderCode,accessCode));setCopiedLink(true);}catch{setError('Puedes abrir «Ver mi pedido» o usar el enlace incluido en tu PDF.');}}}>{copiedLink?'Enlace copiado ✓':'Copiar enlace de mi pedido'}</button><p>Guarda este enlace o tu PDF. Al abrirlo solo necesitas escribir tu DNI. El enlace es privado: no lo compartas.</p></div>}
        {summary}<div className={styles.deliverySummary}><b>Retiro en Shalom</b><p>{agency}</p><small>El costo del envío se coordina por separado.</small></div>
        <button type="button" className={styles.primary} disabled={downloading||!orderDocument} onClick={()=>void downloadDocument()}>{downloading?'Preparando tu PDF…':'Descargar mi orden en PDF'} <Arrow/></button>
        <p className={styles.privacy}>Guarda tu orden antes de salir de esta página. Tu pago está pendiente de verificación. El envío se coordina y cobra por separado.</p>
        <a className={styles.primary} href={`https://wa.me/51912512980?text=${encodeURIComponent(`Hola RAHY, registré el pedido ${orderCode}. Deseo coordinar mi envío.`)}`} target="_blank" rel="noreferrer">Coordinar por WhatsApp <Arrow/></a><Link href="/" className={styles.textLink}>Volver a la tienda</Link>{error&&<p role="alert" className={styles.error}>{error}</p>}
      </section> : <>
        <div className={styles.intro}><span className={styles.eyebrow}>TU PRÓXIMO PAR, SIN VUELTAS</span><h1 ref={title} tabIndex={-1}>{['Lo viste. Lo quieres.','¿A dónde lo enviamos?','Un paso y es tuyo.'][step]}</h1><p>{['Encuentra tu calzado por nombre o código y haz tu pedido aquí.','Completa los datos de quien recogerá el pedido en Shalom.','Separa tu pedido con un adelanto y adjunta tu comprobante.'][step]}</p></div>
        <ol className={styles.steps} aria-label="Progreso de compra">{['Tu calzado','Tu envío','Confirmar'].map((label,i)=><li key={label} className={i===step?styles.current:i<step?styles.completed:''} aria-current={i===step?'step':undefined}><span>{i<step?<Check/>:String(i+1).padStart(2,'0')}</span>{label}<i/></li>)}</ol>
        <div className={styles.workspace}>
          <section className={styles.panel} key={step} aria-label={['Elegir calzado','Datos de envío','Pago y confirmación'][step]}>
            {step===0&&<>
              <div className={styles.searchWrap}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.8"/><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8"/></svg><input aria-label="Buscar por nombre o código" placeholder="Nombre o código. Ej.: INFI, 028…" value={query} onChange={e=>setQuery(e.target.value)} type="search" autoComplete="off"/>{query&&<button type="button" onClick={()=>setQuery('')} aria-label="Limpiar búsqueda">×</button>}</div>
              <div className={styles.filterRow}><div className={styles.filters}>{['Todos','Hombre','Dama'].map(value=><button type="button" aria-pressed={gender===value} key={value} onClick={()=>setGender(value)}>{value==='Dama'?'Mujer':value}</button>)}</div><small aria-live="polite">{!loaded?'Cargando catálogo…':query?'Resultados de tu búsqueda':'Para empezar'}</small></div>
              {catalogError&&<p role="alert" className={styles.error}>{catalogError} <button type="button" onClick={()=>window.location.reload()}>Volver a cargar</button></p>}
              <div className={styles.products} key={`${gender}:${query}`} >{results.map((p,index)=><button type="button" key={p.id} style={{"--card-delay":`${Math.min(index,5)*65}ms`} as CSSProperties} className={`${styles.productCard} ${p.id===productId?styles.selected:''}`} aria-pressed={p.id===productId} onClick={()=>{trackEvent('view_item',{currency:'PEN',value:promotionPrice(p.price,p.promotion,now),purchase_flow:'quick',items:[{item_id:String(p.id),item_name:p.model,price:promotionPrice(p.price,p.promotion,now),quantity:1}]});setProductId(p.id);setColorIndex(0);setSize(null);setQuantity(1);setError('');window.setTimeout(()=>detail.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'}),50);}}><span className={styles.productPhoto}><CatalogShoeImage src={p.image} alt={p.model} unoptimized/><i>{p.id===productId?<Check/>:<Arrow/>}</i></span><span className={styles.productMeta}>{p.code} <span>{p.gender==='Dama'?'MUJER':'HOMBRE'}</span></span><strong>{p.model}</strong><b>{money(p.price)}</b></button>)}</div>
              {!results.length&&loaded&&<div className={styles.empty}><strong>No encontramos ese calzado.</strong><p>Prueba solo con el código o una parte del nombre.</p><button type="button" onClick={()=>{setQuery('');setGender('Todos');}}>Ver modelos</button></div>}
              {product&&<div ref={detail} className={styles.variantPanel} key={product.id}><div className={styles.variantHead}><span className={styles.eyebrow}>HAZLO TUYO</span><h2>{product.model} <small>{product.code}</small></h2></div><div className={styles.variantGrid}><div className={styles.variantImage}>{image&&<div className={styles.shoeMotion} key={image}><CatalogShoeImage src={image} alt={`${product.model} ${colorName}`} unoptimized/></div>}</div><div><fieldset className={styles.fieldset}><legend>Color <span>{colorName}</span></legend><div className={styles.colors}>{product.colors.map((c,i)=><button type="button" key={i} title={catalogColorName(product.id,c.name,c.image)} aria-label={catalogColorName(product.id,c.name,c.image)} aria-pressed={i===colorIndex} onClick={()=>{setColorIndex(i);setSize(null);}} style={{background:c.hex}}>{i===colorIndex&&<Check/>}</button>)}</div></fieldset><fieldset className={styles.fieldset}><legend>Tu talla <span>PE / EU</span></legend><div className={styles.sizes}>{quickSizes(product).map(s=><button type="button" key={s} disabled={availability(s)===0} aria-pressed={s===size} onClick={()=>{trackEvent('select_size',{purchase_flow:'quick',items:[{item_id:String(product.id),item_name:product.model,item_variant:`${colorName} / ${s}`}]});setSize(s);setQuantity(1);}}>{s}</button>)}</div></fieldset><div className={styles.quantityRow}><span>Cantidad</span><div><button type="button" aria-label="Quitar un par" disabled={quantity===1} onClick={()=>setQuantity(q=>q-1)}>−</button><output>{quantity}</output><button type="button" aria-label="Añadir un par" disabled={quantity>=10||(stockForSize!==undefined&&quantity>=stockForSize)} onClick={()=>setQuantity(q=>q+1)}>+</button></div><b>{money(price)}</b></div>{stockForSize!==undefined&&size&&<small className={styles.stock}>{stockForSize>0?`${stockForSize} pares disponibles en esta talla`:'Esta talla está agotada'}</small>}</div></div></div>}
              {canContinue&&<div className={styles.note} role="status"><p>Total del calzado: <strong>{money(total)}</strong>. Adelanto por Yape: <strong>{money(deposit)}</strong>. Saldo: <strong>{money(Math.max(0,total-deposit))}</strong>. El envío por Shalom se coordina y cobra por separado.</p></div>}
              <div className={styles.panelFoot}><small>{!product?'Elige un modelo para continuar.':!size?'Selecciona el color y tu talla.':stockError?'Validaremos la disponibilidad al registrar el pedido.':'Tu talla, tu color. Listo para el siguiente paso.'}</small><button className={styles.primary} type="button" disabled={!canContinue} onClick={()=>go(1)}>Continuar con mi envío <Arrow/></button></div>
            </>}
            {step===1&&<form ref={form} onSubmit={e=>{e.preventDefault();if(form.current?.reportValidity())go(2);}}>
              <div className={styles.sectionHead}><span>01 — DESTINATARIO</span><h2>¿Quién recibe?</h2><p>Usa los datos del documento de identidad.</p></div>
              <div className={styles.formGrid}><label className={styles.full}>Nombre y apellidos<input required minLength={3} maxLength={120} autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Tal como aparece en tu DNI"/></label><label>DNI<input required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} value={dni} onChange={e=>setDni(e.target.value.replace(/\D/g,''))} placeholder="8 números"/></label><label>Celular / WhatsApp<input required type="tel" inputMode="tel" autoComplete="tel" pattern="[+]?[0-9][0-9 -]{7,14}" maxLength={15} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Ej.: 912 512 980"/></label></div>
              <div className={styles.sectionHead}><span>02 — DESTINO</span><h2>Tu agencia Shalom</h2><p>Busca por ciudad, distrito o nombre de agencia. También puedes escribir la dirección completa.</p></div>
              <label className={styles.agencyLabel}>Agencia y dirección de retiro<ShalomAgencyInput required minLength={3} maxLength={160} name="shalomAgency" value={agency} onValueChange={value=>{const found=shalomAgencies.find(a=>agencyValue(a)===value);setAgency(found?`${found.name} · ${found.address}`.slice(0,160):value);}} placeholder="Ej.: Shalom, distrito y dirección"/></label><div className={styles.note}><span>↗</span><p>Retiras tu calzado en la agencia elegida. El costo del envío se coordina por separado.</p></div>
              <div className={styles.panelFoot}><button type="button" className={styles.back} onClick={()=>go(0)}>← Cambiar calzado</button><button className={styles.primary} type="submit">Continuar al pago <Arrow/></button></div>
            </form>}
            {step===2&&<>
              <div className={styles.sectionHead}><span>REVISA TU PEDIDO</span><h2>Casi listo, {fullName.trim().split(' ')[0]}.</h2></div>{summary}
              <div className={styles.deliverySummary}><b>{fullName}</b><p>{agency}</p><small>DNI {dni} · Celular {phone}</small>{!uncertain&&<button type="button" onClick={()=>go(1)} disabled={sending}>Editar datos</button>}</div>
              <div className={styles.payment}><div className={styles.paymentQr}><Image src="/yape-qr.jpg" alt="QR de Yape de Compras Peruvian Group Inc Sac" width={494} height={448} unoptimized/></div><div><span>ESCANEA Y PAGA CON YAPE</span><h2>{money(deposit)}</h2><p>Compras Peruvian Group Inc Sac</p><p>También puedes yapear al <strong>912 512 980</strong></p><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText('912512980');setCopied(true);}catch{setError('Copia el número 912 512 980 desde la pantalla.');}}}>{copied?'Número copiado ✓':'Copiar número'}</button></div></div><p className={styles.balance}>Saldo del calzado: <strong>{money(Math.max(0,total-deposit))}</strong>. Lo pagas cuando tu pedido llegue a destino. Verificaremos tu comprobante antes de confirmar el pago.</p>
              <label className={`${styles.upload} ${proof?styles.uploaded:''}`}>{preview?<Image src={preview} alt="Vista previa de tu comprobante de pago" width={120} height={150} unoptimized/>:<span className={styles.uploadIcon}>↑</span>}<span><strong>{proof?'Comprobante listo':'Adjunta tu comprobante'}</strong><small>{proof?proof.name:'Foto del Yape · JPG, PNG o WEBP · hasta 5 MB'}</small><b>{proof?'Cambiar foto':'Seleccionar foto'}</b></span><input aria-label="Foto del comprobante de Yape" type="file" accept="image/jpeg,image/png,image/webp" disabled={sending||uncertain} onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setError('Usa una imagen JPG, PNG o WEBP de hasta 5 MB.');e.target.value='';return;}setProof(file);setPreview(URL.createObjectURL(file));setError('');}}/></label>
              <input ref={honeypot} className={styles.honeypot} name="website" autoComplete="off" tabIndex={-1} aria-hidden="true"/>
              <p className={styles.privacy}>Al registrar tu pedido confirmas tus datos y aceptas los <Link href="/informacion/terminos" target="_blank">términos de compra</Link>. Consulta cómo protegemos tus datos en nuestra <Link href="/informacion/privacidad" target="_blank">política de privacidad</Link>.</p>
              {error&&<div role="alert" className={styles.error}>{error}</div>}
              <div className={styles.panelFoot}>{!uncertain&&<button type="button" className={styles.back} disabled={sending} onClick={()=>go(1)}>← Volver</button>}<button type="button" className={styles.primary} disabled={sending||!proof||!canContinue} onClick={()=>void submit()}>{sending?<><i className={styles.spinner}/> Registrando tu pedido…</>:<>{uncertain?'Verificar mi pedido':'Confirmar mi pedido'} <Arrow/></>}</button></div>
            </>}
          </section>
          <aside className={styles.aside}><span className={styles.eyebrow}>DIRECTO A LO QUE QUIERES</span><h2>Menos pasos.<br/>Más camino.</h2><div className={styles.asideGraphic}><span>RAHY</span><i/><i/><i/></div>{product&&<div className={styles.miniSummary} key={`${product.id}:${colorIndex}:${size}:${quantity}`}><span>TU ELECCIÓN</span><strong>{product.model}</strong><p>{product.code} · {colorName}{size?` · Talla ${size}`:''}</p><div><small>{quantity} {quantity===1?'par':'pares'}</small><b>{money(total)}</b></div></div>}<ul><li><Check/> Compra sin crear una cuenta</li><li><Check/> Envíos a agencias Shalom</li><li><Check/> Atención por WhatsApp</li></ul><p className={styles.asideNote}>¿Tienes una foto o una duda sobre tu talla? <a href="https://wa.me/51912512980" target="_blank" rel="noreferrer">Te ayudamos a elegir ↗</a></p></aside>
        </div>
      </>}
      <footer className={styles.footer}><span>RAHY PERÚ · HECHO PARA TU DÍA A DÍA</span><div><Link href="/consulta-pedido">Consultar mi pedido</Link><Link href="/informacion/privacidad">Privacidad</Link><a href="https://wa.me/51912512980" target="_blank" rel="noreferrer">WhatsApp ↗</a></div></footer>
    </main>
  </div>;
}
