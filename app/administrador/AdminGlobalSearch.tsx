"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect, useMemo, useRef, useState, type KeyboardEvent} from "react";
import AdminIcon, {type AdminIconName} from "./AdminIcon";

type Workspace = "administracion" | "pedidos";
type Destination = {label: string; description: string; href: string; icon: AdminIconName; keywords: string; managementOnly?: boolean};
type OrderHit = {id: string; fullName: string; dni: string; phone: string; items: string; paymentStatus: string; shippingStatus: string};

const destinations: Destination[] = [
  {label:"Resumen del negocio",description:"Indicadores, mapas y accesos rápidos",href:"/administrador#resumen",icon:"overview",keywords:"administracion inicio ventas indicadores"},
  {label:"Pendientes del negocio",description:"Pagos, preparación y tareas por atender",href:"/administrador#atencion",icon:"attention",keywords:"pendientes alertas pagos preparar"},
  {label:"Clientes registrados",description:"Directorio y compradores destacados",href:"/administrador#clientes",icon:"people",keywords:"clientes dni telefono ranking"},
  {label:"Todos los pedidos",description:"Buscar, registrar y gestionar pedidos",href:"/admin-pedidos#pedidos",icon:"orders",keywords:"pedidos orden cliente dni telefono"},
  {label:"Pagos y cobros",description:"Comprobantes, saldos y abonos",href:"/admin-pedidos#pagos",icon:"cash",keywords:"pagos yape comprobante saldo cobro"},
  {label:"Preparación",description:"Pedidos por separar y almacén",href:"/admin-pedidos#preparacion",icon:"catalog",keywords:"preparacion almacen separar calzado"},
  {label:"Envíos y entregas",description:"Guías, etapas y entregas",href:"/admin-pedidos#envios",icon:"delivery",keywords:"envios shalom guia tracking entrega"},
  {label:"Resumen de ventas",description:"Ventas y pendientes por periodo",href:"/admin-pedidos#resumen",icon:"chart",keywords:"reporte resumen ventas mes"},
  {label:"Caja del día",description:"Cobros y movimientos diarios",href:"/admin-pedidos#caja",icon:"cash",keywords:"caja ingresos cobros fecha",managementOnly:true},
  {label:"Inventario y reposición",description:"Stock por modelo, color y talla",href:"/admin-pedidos#inventario",icon:"catalog",keywords:"inventario stock reposicion modelo talla",managementOnly:true},
  {label:"Ventas por vendedor",description:"Pedidos y pares por integrante",href:"/admin-pedidos#vendedores",icon:"people",keywords:"vendedor equipo ventas"},
  {label:"Cobros y renovaciones",description:"Fechas de Cloudflare, Neon, dominio y Hostinger",href:"/administrador#renovaciones",icon:"calendar",keywords:"servicios cobros renovaciones cloudflare neon hostinger dominio hosting",managementOnly:true},
  {label:"Catálogo de calzados",description:"Modelos, precios, fotos y promociones",href:"/administrador/calzados",icon:"catalog",keywords:"catalogo calzados productos precio fotos",managementOnly:true},
  {label:"Cotizaciones",description:"Propuestas comerciales para clientes",href:"/administrador/cotizaciones",icon:"quote",keywords:"cotizacion propuesta cliente"},
  {label:"Actividad y caja",description:"Movimientos e historial del equipo",href:"/administrador/actividad",icon:"history",keywords:"actividad historial movimientos caja",managementOnly:true},
  {label:"Equipo y permisos",description:"Trabajadores, accesos y planilla",href:"/administrador/equipo",icon:"people",keywords:"equipo permisos trabajador planilla",managementOnly:true},
];

const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

export function AdminWorkspaceSwitch({current,onNavigate}: {current: Workspace; onNavigate?: () => void}) {
  return <nav className="adminWorkspaceSwitch" aria-label="Cambiar espacio de trabajo">
    <Link href="/administrador" prefetch={current!=="administracion"} aria-current={current==="administracion"?"page":undefined} onClick={onNavigate}><AdminIcon name="overview" size={15}/>Administración</Link>
    <Link href="/admin-pedidos" prefetch={current!=="pedidos"} aria-current={current==="pedidos"?"page":undefined} onClick={onNavigate}><AdminIcon name="orders" size={15}/>Pedidos</Link>
  </nav>;
}

export default function AdminGlobalSearch({canManage=true}: {canManage?: boolean}) {
  const router=useRouter();
  const inputRef=useRef<HTMLInputElement>(null);
  const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[selected,setSelected]=useState(0);
  const [search,setSearch]=useState<{query:string;orders:OrderHit[];loading:boolean;error:string}>({query:"",orders:[],loading:false,error:""});
  const normalized=normalize(query);
  const orders=useMemo(()=>normalized.length>=2&&search.query===normalized?search.orders:[],[normalized,search]);
  const loading=open&&normalized.length>=2&&(search.query!==normalized||search.loading);
  const error=search.query===normalized?search.error:"";
  const pageResults=useMemo(()=>destinations.filter(item=>(canManage||!item.managementOnly)&&(!normalized||normalize(`${item.label} ${item.description} ${item.keywords}`).includes(normalized))).slice(0,normalized?7:6),[canManage,normalized]);
  const results=useMemo(()=>[
    ...pageResults.map(item=>({key:`page:${item.href}`,href:item.href,label:item.label,type:"page" as const})),
    ...orders.map(order=>({key:`order:${order.id}`,href:`/admin-pedidos?pedido=${encodeURIComponent(order.id)}#pedidos`,label:`${order.id} · ${order.fullName}`,type:"order" as const})),
  ],[orders,pageResults]);

  useEffect(()=>{
    const shortcut=(event:globalThis.KeyboardEvent)=>{
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();setSelected(0);setOpen(value=>!value);}
      if(event.key==="Escape")setOpen(false);
    };
    window.addEventListener("keydown",shortcut);return()=>window.removeEventListener("keydown",shortcut);
  },[]);
  useEffect(()=>{if(!open)return;const frame=requestAnimationFrame(()=>inputRef.current?.focus());return()=>cancelAnimationFrame(frame);},[open]);
  useEffect(()=>{
    if(!open||normalized.length<2)return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      setSearch({query:normalized,orders:[],loading:true,error:""});
      try{
        const response=await fetch(`/api/admin/search?q=${encodeURIComponent(normalized)}`,{cache:"no-store",signal:controller.signal});
        const data=await response.json() as {orders?:OrderHit[];error?:string};
        if(!response.ok)throw new Error(data.error||"No se pudo buscar.");
        if(!controller.signal.aborted)setSearch({query:normalized,orders:data.orders||[],loading:false,error:""});
      }catch(cause){if(!controller.signal.aborted)setSearch({query:normalized,orders:[],loading:false,error:cause instanceof Error?cause.message:"No se pudo buscar."});}
    },180);
    return()=>{window.clearTimeout(timer);controller.abort();};
  },[open,normalized]);

  const choose=(href:string)=>{setOpen(false);setQuery("");router.push(href);};
  const onInputKey=(event:KeyboardEvent<HTMLInputElement>)=>{
    if(event.key==="ArrowDown"){event.preventDefault();setSelected(value=>Math.min(results.length-1,value+1));}
    if(event.key==="ArrowUp"){event.preventDefault();setSelected(value=>Math.max(0,value-1));}
    if(event.key==="Enter"&&results[selected]){event.preventDefault();choose(results[selected].href);}
  };

  return <>
    <button type="button" className="adminGlobalSearchTrigger" onClick={()=>{setSelected(0);setOpen(true);}} aria-label="Abrir búsqueda global"><AdminIcon name="search" size={16}/><span>Buscar pedido, cliente o sección</span><kbd>⌘/Ctrl K</kbd></button>
    {open&&<div className="adminSearchOverlay" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setOpen(false);}}>
      <section className="adminSearchDialog" role="dialog" aria-modal="true" aria-labelledby="admin-search-title">
        <div className="adminSearchInput"><AdminIcon name="search" size={19}/><input ref={inputRef} value={query} onChange={event=>{setQuery(event.target.value);setSelected(0);}} onKeyDown={onInputKey} placeholder="Pedido, nombre, DNI, teléfono, modelo o sección…" aria-label="Buscar en RAHY" autoComplete="off"/><button type="button" onClick={()=>setOpen(false)} aria-label="Cerrar búsqueda">Esc</button></div>
        <div className="adminSearchBody">
          <div className="adminSearchHeading"><span id="admin-search-title">{normalized?"RESULTADOS":"ACCESOS RÁPIDOS"}</span>{loading&&<small role="status">Buscando pedidos…</small>}</div>
          <nav className="adminSearchResults" aria-label="Resultados de búsqueda">
            {pageResults.map(item=>{const index=results.findIndex(result=>result.key===`page:${item.href}`);return <Link key={item.href} href={item.href} className={selected===index?"isSelected":""} onMouseEnter={()=>setSelected(index)} onClick={()=>{setOpen(false);setQuery("");}}><i><AdminIcon name={item.icon} size={18}/></i><span><b>{item.label}</b><small>{item.description}</small></span><AdminIcon name="arrow" size={15}/></Link>;})}
            {orders.map(order=>{const index=results.findIndex(result=>result.key===`order:${order.id}`);return <Link key={order.id} href={`/admin-pedidos?pedido=${encodeURIComponent(order.id)}#pedidos`} className={selected===index?"isSelected":""} onMouseEnter={()=>setSelected(index)} onClick={()=>{setOpen(false);setQuery("");}}><i><AdminIcon name="orders" size={18}/></i><span><b>{order.id} · {order.fullName}</b><small>DNI {order.dni} · {order.phone} · {order.items||"Pedido sin detalle"}</small><em>{order.paymentStatus} · {order.shippingStatus}</em></span><AdminIcon name="arrow" size={15}/></Link>;})}
          </nav>
          {!loading&&normalized.length===1&&<p className="adminSearchEmpty">Escribe al menos 2 caracteres para buscar pedidos.</p>}
          {!loading&&normalized.length>=2&&!pageResults.length&&!orders.length&&!error&&<p className="adminSearchEmpty">No encontramos pedidos ni secciones con “{query.trim()}”.</p>}
          {error&&<p className="adminSearchError" role="alert">{error}</p>}
        </div>
        <footer className="adminSearchFooter"><span><kbd>↑</kbd><kbd>↓</kbd> Elegir</span><span><kbd>Enter</kbd> Abrir</span><span><kbd>Esc</kbd> Cerrar</span></footer>
      </section>
    </div>}
  </>;
}
