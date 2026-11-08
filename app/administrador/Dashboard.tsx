/**
 * FUNCIÓN PRINCIPAL: Visualización de indicadores y datos de clientes para el propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import DatabaseConsumption from "./DatabaseConsumption";
import StorageCapacity from "./StorageCapacity";
import OnlineUsers from "./OnlineUsers";
import StoreControl from "./StoreControl";
import Link from "next/link";
import { useAmountVisibility } from "../../lib/use-amount-visibility";
import AmountVisibilityToggle from "../components/AmountVisibilityToggle";
import { useState, useMemo, useDeferredValue } from "react";
import type { customerInsights } from "../../lib/customer-insights";
const formatMoney=(cents:number)=>new Intl.NumberFormat("es-PE",{style:"currency",currency:"PEN"}).format(cents/100);

const date=(value:string)=>value?new Intl.DateTimeFormat("es-PE",{timeZone:"America/Lima"}).format(new Date(value)):"—";
export default function Dashboard({data}:{data:ReturnType<typeof customerInsights>}){
 const [search,setSearch]=useState(""),[filter,setFilter]=useState("all"),[page,setPage]=useState(1);
 const {hidden:amountsHidden,toggle:toggleAmounts}=useAmountVisibility();
 const money=(cents:number)=>amountsHidden!==false?<span aria-label="Importe oculto">S/ ••••</span>:formatMoney(cents);
 const deferredSearch=useDeferredValue(search);
 const rows=useMemo(()=>data.rows.filter(row=>(row.full_name+" "+row.email+" "+row.phone).toLowerCase().includes(deferredSearch.toLowerCase())&&(filter==="all"||filter==="buyers"&&row.orders>0||filter==="repeat"&&row.orders>1||filter==="none"&&row.orders===0)),[data.rows,deferredSearch,filter]);
 const ranked=useMemo(()=>[...data.rows].filter(row=>row.pairs>0).sort((a,b)=>b.pairs-a.pairs||b.amount-a.amount).slice(0,10),[data.rows]);
 const pages=Math.max(1,Math.ceil(rows.length/20));
 return <main className="ownerPanel">
  <aside className="ownerSidebar"><Link className="ownerBrand" href="/">RAHY<span>PERÚ</span></Link><small>ESPACIO DEL PROPIETARIO</small><div className="ownerMenu"><Link href="/administrador/actividad">▤ <span>Actividad y caja</span></Link><a className="ownerMenuCurrent" href="#resumen">▦ <span>Resumen general</span></a><a href="#ranking">↗ <span>Compradores destacados</span></a><a href="#consumo-neon">$ <span>Consumo de Neon</span></a><a href="#almacenamiento">▣ <span>Almacenamiento</span></a><a href="#conectados">◉ <span>Usuarios conectados</span></a><a href="#clientes">◎ <span>Clientes registrados</span></a><Link prefetch={false} href="/administrador/equipo">♙ <span>Equipo y permisos</span></Link><Link prefetch={false} href="/admin-pedidos/llamadas">◉ <span>Centro de llamadas</span></Link><Link prefetch={false} href="/administrador/correo">✉ <span>Correo de ventas</span></Link><Link href="/administrador/calzados">◈ <span>Calzados</span></Link><Link href="/administrador/postventa">↩ <span>Cambios y devoluciones</span></Link><Link href="/administrador/utilidad">S/ <span>Utilidad por pedido</span></Link><Link href="/administrador/facturacion">▧ <span>Facturación</span></Link><Link href="/administrador/cotizaciones">▧ <span>Cotizaciones</span></Link><Link href="/administrador/reclamaciones">▤ <span>Libro de Reclamaciones</span></Link><Link prefetch={false} href="/admin-pedidos/seguridad">⚿ <span>Seguridad</span></Link><Link prefetch={false} href="/admin-pedidos">▤ <span>Gestionar pedidos</span></Link></div><div className="ownerSidebarBottom"><span className="ownerAvatar">R</span><div><b>Propietario</b><small>Administración RAHY</small></div></div><Link className="ownerBack" href="/">← Volver a la tienda</Link></aside>
  <div className="ownerWorkspace" id="resumen"><div className="ownerTopbar"><span>Administración <b>/ Resumen</b></span><span className="ownerPeriod">Historial completo</span></div>
  <div className="ownerHeading"><div><p>PANEL DE CONTROL</p><h1>Resumen del negocio</h1><span>Una visión clara de tus clientes y pedidos.</span></div><Link prefetch={false} className="ownerAction" href="/admin-pedidos">Gestionar pedidos <span aria-hidden="true">↗</span></Link></div>
  <AmountVisibilityToggle hidden={amountsHidden} onToggle={toggleAmounts}/>
  <StoreControl hideAmounts={amountsHidden!==false}/>
  <section className="ownerStats">{[
   ["Clientes registrados",data.rows.length],["Clientes con pedidos",data.buyers],["Compradores recurrentes",data.repeat],
   ["Valor de pedidos",money(data.amount)],["Saldo pendiente",money(data.balance)],["Pedidos sin entregar",data.pending],
  ].map(([label,value],index)=><article key={String(label)}><div className="ownerMetricLabel"><span>{label}</span><i aria-hidden="true">{["◎","▤","↻","S/","◷","↗"][index]}</i></div><strong>{value}</strong><small>{["Cuentas creadas en la tienda","Con al menos un pedido vinculado","Con más de un pedido","Importe total registrado","Pedidos desde el 1 de septiembre de 2026","Pedidos desde el 1 de septiembre de 2026"][index]}</small></article>)}</section>
  <details className="ownerNote"><summary>Cómo interpretar estos indicadores</summary><p>El valor corresponde a pedidos registrados, no a cobros confirmados. El saldo pendiente, los saldos por cliente y los pedidos sin entregar incluyen únicamente pedidos desde el 1 de septiembre de 2026 (hora de Perú). Se excluyen cancelados, anulados y devueltos ({data.excluded}). Los pedidos sin cliente vinculado ({data.unlinked}) cuentan en los totales, pero no en el ranking.</p></details>
  {data.malformed>0&&<p role="status">Hay cantidades incompletas en algunos pedidos; el ranking puede mostrar menos pares.</p>}
  <DatabaseConsumption/>
  <StorageCapacity/>
  <OnlineUsers/>
  <section className="ownerSection" id="ranking"><div className="ownerSectionHeading"><div><p>COMPRADORES DESTACADOS</p><h2>Clientes que más pares piden</h2></div><span className="ownerBadge">Top 10</span></div><p>Ordenados por pares acumulados en sus pedidos.</p>
  {ranked.length>0&&<div className="ownerTable" tabIndex={0} role="region" aria-label="Tabla con desplazamiento horizontal"><table><thead><tr><th>Cliente</th><th>Pares</th><th>Pedidos</th><th>Valor de pedidos</th></tr></thead><tbody>{ranked.map((row,i)=><tr key={row.id}><td><b>{i+1}. {row.full_name}</b><small>{row.email}</small></td><td>{row.pairs}</td><td>{row.orders}</td><td>{money(row.amount)}</td></tr>)}</tbody></table></div>}{!ranked.length&&<div className="ownerEmpty"><span aria-hidden="true">↗</span><h3>Los próximos compradores destacados estarán aquí</h3><p>{data.unlinked>0?`Hay ${data.unlinked} pedidos sin cuenta vinculada. El ranking aparecerá cuando haya pedidos asociados a tus clientes.`:"Cuando tus clientes realicen pedidos, podrás ver quiénes compran más pares."}</p></div>}</section>
  <section className="ownerSection" id="clientes"><div className="ownerSectionHeading"><div><p>DIRECTORIO DE CLIENTES</p><h2>Clientes registrados</h2></div><span className="ownerBadge">{data.rows.length} cuentas</span></div><div className="ownerFilters"><label>Buscar cliente<input placeholder="Nombre, correo o teléfono" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><label>Mostrar<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="all">Todos</option><option value="buyers">Con pedidos</option><option value="repeat">Con más de un pedido</option><option value="none">Sin pedidos</option></select></label></div>
  <p>{rows.length} clientes encontrados</p><div className="ownerTable" tabIndex={0} role="region" aria-label="Tabla con desplazamiento horizontal"><table><thead><tr><th>Cliente</th><th>Teléfono</th><th>Registro</th><th>Pedidos / pares</th><th>Valor</th><th>Saldo desde 01/09/2026</th><th>Último pedido</th></tr></thead><tbody>{rows.slice((page-1)*20,page*20).map(row=><tr key={row.id}><td><b>{row.full_name}</b><small>{row.email}</small></td><td>{row.phone}</td><td>{date(row.created_at)}</td><td>{row.orders} / {row.pairs}</td><td>{money(row.amount)}</td><td>{money(row.balance)}</td><td>{date(row.lastOrder)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>No hay clientes que coincidan con la búsqueda.</p>}
  <nav aria-label="Páginas de clientes"><button disabled={page===1} onClick={()=>setPage(page-1)}>Anterior</button><span>{page} de {pages}</span><button disabled={page>=pages} onClick={()=>setPage(page+1)}>Siguiente</button></nav></section>
 </div></main>;
}
