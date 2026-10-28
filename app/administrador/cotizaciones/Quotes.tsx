/**
 * FUNCIÓN PRINCIPAL: Edición de cotizaciones, precios, vigencia, estados, PDF y conversión a pedido.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import PhotoSearchButton from "../../components/PhotoSearchButton";
import { useCatalog } from "../../../lib/use-catalog";
import Link from "next/link";
import {useEffect,useMemo,useState,type FormEvent} from "react";
import {normalizeCatalogSearch} from "../../../lib/manual-order-catalog";
import {quoteDay,quoteMoney,quoteState,quoteStates,type Quote,type QuoteItem} from "../../../lib/quotes";
import {downloadQuotePdf} from "../../../lib/quote-pdf";

type Draft={id:string;version?:number;clientName:string;document:string;phone:string;agency:string;validUntil:string;notes:string;items:QuoteItem[]};
const date=(value:string)=>value.split("-").reverse().join("/");
function newDraft():Draft{return {id:crypto.randomUUID(),clientName:"",document:"",phone:"",agency:"",validUntil:new Date(Date.parse(quoteDay())+7*86400000).toISOString().slice(0,10),notes:"",items:[]};}
async function data(response:Response){const result=await response.json().catch(()=>({error:"El servidor no respondió. Inténtalo nuevamente."}));if(!response.ok)throw new Error(result.error||"No se pudo completar la operación.");return result;}

export default function Quotes({initialQuotes}:{initialQuotes:Quote[]}){
  const {catalog: manualOrderCatalog, error: catalogError} = useCatalog();
 const [quotes,setQuotes]=useState(initialQuotes),[selectedId,setSelectedId]=useState<string|null>(null),[draft,setDraft]=useState<Draft|null>(null);
 const [search,setSearch]=useState(""),[filter,setFilter]=useState("Todas"),[page,setPage]=useState(1),[busy,setBusy]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [productSearch,setProductSearch]=useState(""),[productId,setProductId]=useState(""),[color,setColor]=useState(""),[size,setSize]=useState(""),[quantity,setQuantity]=useState("1"),[price,setPrice]=useState("");
 const [itemKind,setItemKind]=useState("catalog"),[description,setDescription]=useState(""),[unit,setUnit]=useState("unidad"),[customCode,setCustomCode]=useState("");
 const [convert,setConvert]=useState<Quote|null>(null);
 useEffect(()=>{if(selectedId&&!draft)document.getElementById("quote-detail")?.scrollIntoView({block:"start",behavior:"smooth"});},[selectedId,draft]);
 useEffect(()=>{if(!convert)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape"&&!busy)setConvert(null);};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[convert,busy]);
 const lookupDocument=draft?.document,lookupDraftId=draft?.id;
 const [lookupPending,setLookupPending]=useState("");
 const lookupBusy=Boolean(lookupPending&&lookupPending===`${lookupDraftId}:${lookupDocument}`);
 useEffect(()=>{
  if(!lookupDocument||!lookupDraftId||!/^(\d{8}|\d{11})$/.test(lookupDocument))return;
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   setLookupPending(`${lookupDraftId}:${lookupDocument}`);setError("");setNotice("");
   const known=quotes.find(quote=>quote.document===lookupDocument);
   if(known)setDraft(current=>current?.id===lookupDraftId&&current.document===lookupDocument?{...current,clientName:known.clientName,phone:current.phone||known.phone,agency:current.agency||known.agency}:current);
   try{
    const result=await data(await fetch("/api/owner/document-lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({document:lookupDocument}),signal:controller.signal}));
    if(controller.signal.aborted)return;
    setDraft(current=>current?.id===lookupDraftId&&current.document===lookupDocument?{...current,clientName:current.clientName||result.clientName,agency:current.agency||result.address||""}:current);
    setNotice(`Datos completados mediante ${result.source}. Revisa el nombre y el lugar de entrega antes de guardar.`);
   }catch(cause){if(!controller.signal.aborted)setError((cause as Error).message);}
   finally{if(!controller.signal.aborted)setLookupPending("");}
  },800);
  return()=>{clearTimeout(timer);controller.abort();};
 },[lookupDocument,lookupDraftId,quotes]);
 const today=quoteDay(),selected=quotes.find(quote=>quote.id===selectedId)||null;
 const rows=useMemo(()=>quotes.filter(quote=>(filter==="Todas"||quoteState(quote)===filter)&&normalizeCatalogSearch(`${quote.number} ${quote.clientName} ${quote.document} ${quote.phone}`).includes(normalizeCatalogSearch(search))),[quotes,search,filter]);
 const pages=Math.max(1,Math.ceil(rows.length/12)),currentPage=Math.min(page,pages);
 const products=manualOrderCatalog.filter(product=>normalizeCatalogSearch(`${product.code} ${product.model} ${product.gender}`).includes(normalizeCatalogSearch(productSearch)));
 const product=manualOrderCatalog.find(product=>String(product.id)===productId);
 const total=draft?.items.reduce((sum,item)=>sum+Math.round(Number(item.price)*100)*Number(item.quantity),0)||0;
 const update=(quote:Quote)=>{setQuotes(current=>[quote,...current.filter(item=>item.id!==quote.id)].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)));setSelectedId(quote.id);};
 function field(name:keyof Draft,value:string){setDraft(current=>current?{...current,[name]:value}:null);}
 function chooseProduct(id:string){const item=manualOrderCatalog.find(product=>String(product.id)===id);setProductId(id);setColor(item?.colors[0]?.name||"");setPrice(String(item?.price||""));}
 function start(quote?:Quote,duplicate=false){setError("");setNotice("");setConvert(null);setDraft(quote?{...quote,id:duplicate?crypto.randomUUID():quote.id,version:duplicate?undefined:quote.version,validUntil:duplicate?newDraft().validUntil:quote.validUntil,items:quote.items.map(item=>({...item}))}:newDraft());setItemKind("catalog");setDescription("");setUnit("unidad");setCustomCode("");setProductSearch("");chooseProduct("");setSize("");setQuantity("1");}
 function addItem(){
  if(draft&&draft.items.length>=30){setError("Puedes cotizar hasta 30 productos o servicios por documento.");return;}
  if(itemKind==="custom"){
   if(!description.trim()||!unit.trim()||!Number.isInteger(Number(quantity))||Number(quantity)<1||Number(quantity)>100||!/^\d{1,5}(\.\d{1,2})?$/.test(price)||Number(price)<=0){setError("Completa descripción, unidad, cantidad (1 a 100) y precio válido.");return;}
   setDraft(current=>current?{...current,items:[...current.items,{kind:"custom",unit:unit.trim(),productId:0,code:customCode.trim(),model:description.trim(),gender:"",category:"",color:"",colorHex:"",image:"",size:0,quantity:Number(quantity),price:Number(price)}]}:null);
   setDescription("");setCustomCode("");setQuantity("1");setPrice("");setError("");return;
  }
  const variant=product?.colors.find(item=>item.name===color),shoeSize=Number(size),count=Number(quantity),amount=Number(price);
  if(!product||!variant||!Number.isInteger(shoeSize*2)||shoeSize<30||shoeSize>50||!Number.isInteger(count)||count<1||count>100||!/^\d{1,5}(\.\d{1,2})?$/.test(price)||amount<=0){setError("Elige calzado, color y talla válidos; revisa la cantidad y el precio.");return;}
  if(draft&&draft.items.length>=30){setError("Puedes cotizar hasta 30 calzados por documento.");return;}
  setDraft(current=>current?{...current,items:[...current.items,{productId:product.id,code:product.code,model:product.model,gender:product.gender,category:product.category,color:variant.name,colorHex:variant.hex,image:variant.image||product.image,size:shoeSize,quantity:count,price:amount}]}:null);setError("");setSize("");setQuantity("1");
 }
 async function lookupClient(){
  if(!draft)return;
  if(!/^(\d{8}|\d{11})$/.test(draft.document)){setError("Ingresa un DNI de 8 dígitos o un RUC de 11 dígitos.");return;}
  const id=draft.id,document=draft.document;setBusy("lookup");setError("");setNotice("");
  try{
   const result=await data(await fetch("/api/owner/document-lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({document})}));
   setDraft(current=>current&&current.id===id&&current.document===document?{...current,clientName:result.clientName,agency:current.agency||result.address||""}:current);
   setNotice(`Nombre consultado mediante ${result.source}. Revisa los datos antes de guardar.`);
  }catch(cause){setError((cause as Error).message);}finally{setBusy("");}
 }
 async function save(event:FormEvent){event.preventDefault();if(!draft)return;setBusy("save");setError("");setNotice("");try{const result=await data(await fetch("/api/owner/quotes",{method:draft.version?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...draft,action:"edit"})}));update(result.quote);setDraft(null);setNotice(`${result.quote.number} guardada. Los cambios quedan en estado Borrador.`);}catch(cause){setError((cause as Error).message);}finally{setBusy("");}}
 async function refresh(){setBusy("refresh");setError("");try{const result=await data(await fetch("/api/owner/quotes",{cache:"no-store"}));setQuotes(result.quotes);}catch(cause){setError((cause as Error).message);}finally{setBusy("");}}
 async function status(quote:Quote,value:string){setBusy("status");setError("");setNotice("");try{const result=await data(await fetch("/api/owner/quotes",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:quote.id,version:quote.version,action:"status",status:value})}));update(result.quote);setNotice(`Estado actualizado: ${value}.`);}catch(cause){setError((cause as Error).message);}finally{setBusy("");}}
 async function pdf(quote:Quote){setBusy("pdf");setError("");try{await downloadQuotePdf(quote);}catch(cause){setError((cause as Error).message);}finally{setBusy("");}}
 async function convertOrder(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!convert)return;const form=new FormData(event.currentTarget);form.set("quoteId",convert.id);form.set("quoteVersion",String(convert.version));form.set("shippingStatus","Empacado");setBusy("convert");setError("");
  try{
   const response=await fetch("/api/admin/orders",{method:"POST",body:form});const result=await response.json();
   if(!response.ok){if(result.orderId){update({...convert,status:"Convertida",orderId:result.orderId});setConvert(null);}throw new Error(result.error||"No se pudo registrar el pedido.");}
   update({...convert,status:"Convertida",orderId:result.order.id,version:convert.version+1});setConvert(null);setNotice(`Pedido ${result.order.id} registrado con los precios de ${convert.number}.`);
  }catch(cause){setError((cause as Error).message);}finally{setBusy("");}
 }
 return <>
    {catalogError && <p role="alert">{catalogError}</p>}
  <div className="ownerHeading"><div><p>VENTAS RAHY</p><h1>Cotizaciones</h1><span>Cotiza calzado, otros productos y servicios en una misma propuesta.</span></div><button className="ownerAction" disabled={Boolean(busy)||Boolean(draft)} onClick={()=>start()}>+ Nueva cotización</button></div>
  {error&&<p className="quoteAlert" role="alert">{error}</p>}{notice&&<p className="quoteNotice" role="status">{notice}</p>}
  {!draft&&<section className="ownerStats quoteStats"><article><span>Cotizaciones</span><strong>{quotes.length}</strong></article><article><span>Aceptadas vigentes</span><strong>{quotes.filter(quote=>quoteState(quote)==="Aceptada").length}</strong></article><article><span>Convertidas en pedidos</span><strong>{quotes.filter(quote=>quote.orderId).length}</strong></article></section>}
  {draft&&<form className="ownerSection quoteEditor" onSubmit={save}><div className="quoteSectionHeading"><h2>{draft.version?"Editar cotización":"Nueva cotización"}</h2><button type="button" disabled={Boolean(busy)} onClick={()=>setDraft(null)}>Cerrar formulario</button></div>
   <fieldset disabled={Boolean(busy)}><legend>Cliente y vigencia</legend><div className="quoteFields">
    <label>Cliente o empresa *<input required minLength={3} maxLength={120} value={draft.clientName} onChange={e=>field("clientName",e.target.value)}/></label>
    <label>DNI o RUC<span className="quoteDocumentLookup"><input inputMode="numeric" maxLength={11} value={draft.document} onChange={e=>{const value=e.target.value.replace(/\D/g,"");setDraft(current=>current?{...current,document:value,clientName:"",phone:"",agency:""}:null);setNotice("");}}/><button type="button" disabled={Boolean(busy)||lookupBusy||!/^(\d{8}|\d{11})$/.test(draft.document)} onClick={()=>void lookupClient()}>{busy==="lookup"||lookupBusy?"Consultando…":"Buscar"}</button></span><small>Consulta automática · RUC: SUNAT · DNI: RENIEC</small></label>
    <label>Teléfono<input type="tel" maxLength={15} value={draft.phone} onChange={e=>field("phone",e.target.value)}/></label>
    <label>Válida hasta *<input type="date" required min={today} value={draft.validUntil} onChange={e=>field("validUntil",e.target.value)}/></label>
    <label className="quoteWide">Agencia de envío o lugar de entrega<input maxLength={160} value={draft.agency} onChange={e=>field("agency",e.target.value)}/></label>
   </div></fieldset>
   <fieldset disabled={Boolean(busy)}><legend>Agregar productos o servicios</legend><label>Tipo de ítem<select value={itemKind} onChange={e=>{setItemKind(e.target.value);setQuantity("1");setPrice("");}}><option value="catalog">Calzado del catálogo</option><option value="custom">Otro producto o servicio</option></select></label>
    {itemKind==="custom"?<div className="quoteFields"><label>Descripción *<textarea maxLength={200} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ej.: guantes de seguridad, uniformes, servicio de bordado…"/></label><label>Código (opcional)<input maxLength={30} value={customCode} onChange={e=>setCustomCode(e.target.value)}/></label><label>Unidad *<input maxLength={30} value={unit} onChange={e=>setUnit(e.target.value)} placeholder="unidad, caja, servicio, hora…"/></label><label>Cantidad<input type="number" min={1} max={100} step={1} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>Precio unitario (S/)<input type="number" min={0.01} max={99999.99} step={0.01} value={price} onChange={e=>setPrice(e.target.value)}/></label><button type="button" className="ownerAction" onClick={addItem}>Agregar producto o servicio</button></div>:<><PhotoSearchButton onSelect={({product,color})=>{setProductSearch("");chooseProduct(String(product.id));setColor(color);}}/><div className="quoteFields"><label>Buscar código o modelo<input placeholder="Ej.: 020, TUNDRA…" value={productSearch} onChange={e=>setProductSearch(e.target.value)}/></label><label>Modelo<select value={productId} onChange={e=>chooseProduct(e.target.value)}><option value="">Selecciona un calzado</option>{products.map(product=><option key={product.id} value={product.id}>{product.code} · {product.model} · {product.gender}</option>)}</select></label></div>
    {product&&<><div className="quoteColors" role="group" aria-label="Elige el color por su foto">{product.colors.map(variant=><button key={variant.name} type="button" aria-pressed={color===variant.name} className={color===variant.name?"selected":""} onClick={()=>setColor(variant.name)}><img src={variant.image||product.image} alt={`${product.model}, ${variant.name}`} width={120} height={100} loading="lazy"/><span>{variant.name}</span></button>)}</div><div className="quoteFields quoteItemFields"><label>Talla<input type="number" min={30} max={50} step={0.5} placeholder="41.5" value={size} onChange={e=>setSize(e.target.value)}/></label><label>Cantidad<input type="number" min={1} max={100} step={1} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>Precio por par (S/)<input type="number" min={0.01} max={99999.99} step={0.01} value={price} onChange={e=>setPrice(e.target.value)}/><small>Precio del catálogo: {quoteMoney(Math.round(product.price*100))}</small></label><button type="button" className="ownerAction" onClick={addItem}>Agregar calzado</button></div></>}
   </>}
   </fieldset>
   <fieldset disabled={Boolean(busy)}><legend>Productos y servicios cotizados · {draft.items.length}</legend><div className="quoteItems">{draft.items.map((item,index)=><article key={index}>{item.image&&<img src={item.image} alt={item.model} width={80} height={80}/>}<div><b>{item.code&&`${item.code} · `}{item.model}</b><small>{item.kind==="custom"?item.unit:`${item.color} · Talla ${item.size}`}</small></div><label>Cantidad<input aria-label={`Cantidad de ${item.model}, ${item.color}`} type="number" min={1} max={100} step={1} required value={item.quantity||""} onChange={e=>setDraft(current=>current?{...current,items:current.items.map((row,i)=>i===index?{...row,quantity:Number(e.target.value)}:row)}:null)}/></label><label>Precio (S/)<input aria-label={`Precio de ${item.model}, ${item.color}`} type="number" min={0.01} max={99999.99} step={0.01} required value={item.price||""} onChange={e=>setDraft(current=>current?{...current,items:current.items.map((row,i)=>i===index?{...row,price:Number(e.target.value)}:row)}:null)}/></label><b>{quoteMoney(Math.round(item.price*100)*item.quantity)}</b><button type="button" aria-label={`Quitar ${item.model}, ${item.color}`} onClick={()=>setDraft(current=>current?{...current,items:current.items.filter((_,i)=>i!==index)}:null)}>Quitar</button></article>)}</div>{!draft.items.length&&<p>Agrega el primer producto o servicio para preparar la cotización.</p>}
   <label>Condiciones y observaciones<textarea maxLength={1000} rows={3} placeholder="Plazo de entrega, condiciones de venta…" value={draft.notes} onChange={e=>field("notes",e.target.value)}/></label></fieldset>
   <div className="quoteTotal"><span>Total cotizado <b>{quoteMoney(total)}</b></span><button className="ownerAction" disabled={Boolean(busy)||lookupBusy||!draft.items.length}>{busy==="save"?"Guardando…":"Guardar cotización"}</button></div><p className="quoteHelp">La cotización no reserva stock. Al editar una propuesta guardada, vuelve al estado Borrador.</p>
  </form>}
  {!draft&&<>
   <section className="ownerSection"><div className="quoteSectionHeading"><h2>Tus cotizaciones</h2><button disabled={Boolean(busy)} onClick={()=>void refresh()}>{busy==="refresh"?"Actualizando…":"Actualizar lista"}</button></div><div className="ownerFilters"><label>Buscar<input placeholder="Número, cliente, DNI, RUC o teléfono" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label><label>Estado<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1);}}>{["Todas",...quoteStates,"Vencida"].map(value=><option key={value}>{value}</option>)}</select></label></div>
    <div className="quoteList">{rows.slice((currentPage-1)*12,currentPage*12).map(quote=><button className={selectedId===quote.id?"selected":""} key={quote.id} onClick={()=>{setSelectedId(quote.id);setConvert(null);setError("");}}><span><b>{quote.number}</b><small>{quote.clientName}</small></span><span>Creada: {date(quoteDay(quote.createdAt))}<small>Vigente hasta: {date(quote.validUntil)}</small></span><span className="quoteBadge" data-state={quoteState(quote)}>{quoteState(quote)}</span><strong>{quoteMoney(quote.totalCents)}</strong><span>Ver detalle →</span></button>)}</div>
    {!rows.length&&<p>{quotes.length?"No hay cotizaciones con esos filtros.":"Crea tu primera cotización de productos o servicios."}</p>}
    {pages>1&&<nav className="quotePagination" aria-label="Páginas de cotizaciones"><button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Anterior</button><span>{currentPage} de {pages}</span><button disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Siguiente</button></nav>}
   </section>
   {selected&&<section className="ownerSection quoteDetail" id="quote-detail" aria-label="Detalle de cotización"><div className="quoteSectionHeading"><div><h2>{selected.number} · {selected.clientName}</h2><p>{selected.document&&`DNI / RUC ${selected.document} · `}{selected.phone}</p><p>Válida hasta {date(selected.validUntil)} · Versión {selected.version}</p></div><span className="quoteBadge" data-state={quoteState(selected)}>{quoteState(selected)}</span></div>
    <div className="quoteActions"><button disabled={Boolean(busy)} onClick={()=>void pdf(selected)}>{busy==="pdf"?"Preparando fotos…":"Descargar PDF con fotos"}</button>{!selected.orderId&&<button disabled={Boolean(busy)} onClick={()=>start(selected)}>Editar cotización</button>}<button disabled={Boolean(busy)} onClick={()=>start(selected,true)}>Duplicar</button>{!selected.orderId&&<label>Estado<select value={selected.status} disabled={Boolean(busy)} onChange={e=>void status(selected,e.target.value)}>{quoteStates.filter(state=>state!=="Convertida").map(state=><option key={state} disabled={quoteState(selected)==="Vencida"&&["Enviada","Aceptada"].includes(state)}>{state}</option>)}</select></label>}</div>
    <div className="quoteItems">{selected.items.map((item,index)=><article key={index}>{item.image&&<img src={item.image} alt={item.model} width={80} height={80}/>}<div><b>{item.code&&`${item.code} · `}{item.model}</b><small>{item.kind==="custom"?`${item.quantity} · ${item.unit}`:`${item.color} · Talla ${item.size} · ${item.quantity} pares`}</small></div><span>{quoteMoney(Math.round(item.price*100))} por {item.kind==="custom"?item.unit:"par"}</span><strong>{quoteMoney(Math.round(item.price*100)*item.quantity)}</strong></article>)}</div><div className="quoteTotal"><span>Total <b>{quoteMoney(selected.totalCents)}</b></span></div><p>Entrega: {selected.agency||"Por coordinar"}</p>{selected.notes&&<p className="quoteNotes">{selected.notes}</p>}
    {selected.orderId?<Link className="ownerAction" href={`/admin-pedidos?pedido=${encodeURIComponent(selected.orderId)}`}>Ver pedido {selected.orderId} →</Link>:<><p className="quoteHelp">Marca “Aceptada” cuando el cliente confirme. La conversión a pedido está disponible para cotizaciones que solo contienen calzado del catálogo.</p><button className="ownerAction" disabled={Boolean(busy)||quoteState(selected)!=="Aceptada"||selected.items.some(item=>item.kind==="custom")} onClick={()=>{setConvert(selected);setError("");}}>Convertir en pedido</button>{quoteState(selected)==="Vencida"&&<p>Esta cotización venció. Edita la vigencia y confirma sus condiciones antes de aceptarla.</p>}</>}
   </section>}
  </>}
  {convert&&<div className="quoteModal" role="dialog" aria-modal="true" aria-labelledby="quote-convert-title"><form onSubmit={convertOrder}><div className="quoteSectionHeading"><h2 id="quote-convert-title">Registrar pedido desde {convert.number}</h2><button type="button" disabled={Boolean(busy)} onClick={()=>setConvert(null)}>Cerrar</button></div><p>Se conservarán los calzados y precios cotizados. Total: <b>{quoteMoney(convert.totalCents)}</b>.</p><fieldset disabled={Boolean(busy)}><legend>Datos de entrega y adelanto</legend><div className="quoteFields"><label>Nombre del comprador *<input name="fullName" defaultValue={convert.clientName} required minLength={3} maxLength={120}/></label><label>DNI del comprador *<input name="dni" defaultValue={convert.document.length===8?convert.document:""} required inputMode="numeric" pattern="[0-9]{8}" maxLength={8}/></label><label>Teléfono *<input name="phone" type="tel" defaultValue={convert.phone} required maxLength={15}/></label><label>Agencia de envío *<input name="shalomAgency" defaultValue={convert.agency} required minLength={3} maxLength={160}/></label><label>Vendedor<input name="seller" maxLength={120} defaultValue="Propietario"/></label><label>Adelanto recibido (S/) *<input name="initialPayment" type="number" min={0.01} max={convert.totalCents/100} step={0.01} defaultValue={Math.min(50,convert.totalCents/100)} required/></label><label className="quoteWide">Comprobante del adelanto *<input name="yapeProof" type="file" accept="image/jpeg,image/png,image/webp" required/></label></div><label className="quoteCheckbox"><input name="allowDuplicate" type="checkbox" value="yes"/> Registrar aunque este cliente ya tenga otro pedido reciente</label></fieldset>{error&&<p className="quoteAlert" role="alert">{error}</p>}<button className="ownerAction" disabled={Boolean(busy)}>{busy==="convert"?"Registrando…":"Confirmar y registrar pedido"}</button></form></div>}
 </>;
}
