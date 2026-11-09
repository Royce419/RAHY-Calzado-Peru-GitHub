"use client";

import Link from "next/link";
import {useState, useMemo, useDeferredValue, useEffect} from "react";
import DatabaseConsumption from "./DatabaseConsumption";
import StorageCapacity from "./StorageCapacity";
import OnlineUsers from "./OnlineUsers";
import StoreControl from "./StoreControl";
import Attention from "./Attention";
import CatalogHistory from "./CatalogHistory";
import AdminIcon from "./AdminIcon";
import {useAdminSection} from "./use-admin-section";
import {useAmountVisibility} from "../../lib/use-amount-visibility";
import AmountVisibilityToggle from "../components/AmountVisibilityToggle";
import type {customerInsights} from "../../lib/customer-insights";

const formatMoney = (cents: number) => new Intl.NumberFormat("es-PE", {style: "currency", currency: "PEN"}).format(cents / 100);
const date = (value: string) => value ? new Intl.DateTimeFormat("es-PE", {timeZone: "America/Lima"}).format(new Date(value)) : "—";
const headings: Record<string, {title: string; description: string; label: string}> = {
  resumen: {title: "Resumen del negocio", description: "Tus indicadores y las tareas que necesitan atención, en un solo lugar.", label: "VISTA GENERAL"},
  atencion: {title: "Pendientes del negocio", description: "Revisa comprobantes, preparación de pedidos y disponibilidad de calzados.", label: "CONTROL OPERATIVO"},
  clientes: {title: "Clientes", description: "Consulta tus clientes registrados y su historial de compras.", label: "RELACIÓN CON CLIENTES"},
  ranking: {title: "Clientes", description: "Conoce a los compradores que más pares piden en tu tienda.", label: "RELACIÓN CON CLIENTES"},
  notificaciones: {title: "Notificaciones", description: "Revisa la actividad reciente y administra los avisos de este dispositivo.", label: "EQUIPO Y COMUNICACIÓN"},
  recursos: {title: "Recursos del sistema", description: "Consulta el consumo y la capacidad de los servicios de la tienda.", label: "SISTEMA"},
  "historial-catalogo": {title: "Historial del catálogo", description: "Consulta los cambios realizados en los modelos publicados.", label: "GESTIÓN DEL NEGOCIO"},
};

export default function Dashboard({data}: {data: ReturnType<typeof customerInsights>}) {
  const section = useAdminSection();
  useEffect(() => {window.scrollTo({top: 0, behavior: "instant"});}, [section]);
  const heading = headings[section];
  const [search, setSearch] = useState(""), [filter, setFilter] = useState("all"), [page, setPage] = useState(1);
  const {hidden: amountsHidden, toggle: toggleAmounts} = useAmountVisibility();
  const money = (cents: number) => amountsHidden !== false ? <span aria-label="Importe oculto">S/ ••••</span> : formatMoney(cents);
  const deferredSearch = useDeferredValue(search);
  const rows = useMemo(() => data.rows.filter(row => (row.full_name + " " + row.email + " " + row.phone).toLowerCase().includes(deferredSearch.toLowerCase()) && (filter === "all" || filter === "buyers" && row.orders > 0 || filter === "repeat" && row.orders > 1 || filter === "none" && row.orders === 0)), [data.rows, deferredSearch, filter]);
  const ranked = useMemo(() => [...data.rows].filter(row => row.pairs > 0).sort((a, b) => b.pairs - a.pairs || b.amount - a.amount).slice(0, 10), [data.rows]);
  const pages = Math.max(1, Math.ceil(rows.length / 20)), currentPage = Math.min(page, pages);
  const metrics = [
    {label: "Valor de pedidos", value: money(data.amount), note: "Importe registrado · no equivale a cobros", icon: "chart" as const},
    {label: "Saldo pendiente", value: money(data.balance), note: "Pedidos desde el 01/09/2026", icon: "cash" as const},
    {label: "Pedidos sin entregar", value: data.pending, note: "Pedidos desde el 01/09/2026", icon: "orders" as const},
    {label: "Clientes registrados", value: data.rows.length, note: "Cuentas creadas en la tienda", icon: "people" as const},
    {label: "Clientes con pedidos", value: data.buyers, note: "Con al menos un pedido vinculado", icon: "catalog" as const},
    {label: "Compradores recurrentes", value: data.repeat, note: "Con más de un pedido vinculado", icon: "history" as const},
  ];
  return <main className="ownerDashboard">
    <div className="ownerHeading"><div><p>{heading.label}</p><h1>{heading.title}</h1><span>{heading.description}</span></div><div className="ownerHeadingActions"><AmountVisibilityToggle hidden={amountsHidden} onToggle={toggleAmounts}/><Link prefetch={false} className="ownerAction" href="/admin-pedidos">Gestionar pedidos <AdminIcon name="arrow" size={17}/></Link></div></div>
    {section === "resumen" && <>
      <div className="ownerOverviewLabel"><h2>Panorama general</h2><span>Historial registrado en la tienda</span></div>
      <section className="ownerStats" aria-label="Indicadores del negocio">{metrics.map(metric => <article key={metric.label}><div className="ownerMetricLabel"><span>{metric.label}</span><i><AdminIcon name={metric.icon}/></i></div><strong>{metric.value}</strong><small>{metric.note}</small></article>)}</section>
      <details className="ownerNote"><summary>Cómo se calculan estos indicadores</summary><p>El valor corresponde a pedidos registrados, no a cobros confirmados. El saldo pendiente, los saldos por cliente y los pedidos sin entregar incluyen únicamente pedidos desde el 1 de septiembre de 2026 (hora de Perú). Se excluyen cancelados, anulados y devueltos ({data.excluded}). Los pedidos sin cliente vinculado ({data.unlinked}) cuentan en los totales, pero no en el ranking.</p></details>
      <div className="ownerOverviewGrid"><Attention/><section className="ownerSection ownerQuickActions" aria-labelledby="quick-actions-title"><div className="ownerSectionHeading"><div><p>TU ESPACIO DE TRABAJO</p><h2 id="quick-actions-title">Accesos rápidos</h2></div></div><div className="ownerShortcutList">
        <Link href="/administrador/calzados#publicar" prefetch={false}><span className="ownerShortcutIcon"><AdminIcon name="catalog"/></span><span><b>Agregar calzado</b><small>Fotos, tallas y precios</small></span><AdminIcon name="arrow" size={16}/></Link>
        <Link href="/administrador/cotizaciones" prefetch={false}><span className="ownerShortcutIcon"><AdminIcon name="quote"/></span><span><b>Crear una cotización</b><small>Propuestas para tus clientes</small></span><AdminIcon name="arrow" size={16}/></Link>
        <a href="/administrador#historial-catalogo"><span className="ownerShortcutIcon"><AdminIcon name="history"/></span><span><b>Historial del catálogo</b><small>Publicaciones y cambios</small></span><AdminIcon name="arrow" size={16}/></a>
        <Link href="/administrador/equipo" prefetch={false}><span className="ownerShortcutIcon"><AdminIcon name="people"/></span><span><b>Administrar el equipo</b><small>Trabajadores y permisos</small></span><AdminIcon name="arrow" size={16}/></Link>
      </div></section></div>
      <div className="ownerSummaryFooter"><AdminIcon name="bell" size={19}/><div><b>La actividad de tu tienda, en su propio espacio</b><p>Consulta pedidos registrados, pagos y nuevos clientes en Notificaciones.</p></div><a href="/administrador#notificaciones">Ver notificaciones <AdminIcon name="arrow" size={16}/></a></div>
    </>}
    {section === "atencion" && <Attention/>}
    {section === "notificaciones" && <StoreControl hideAmounts={amountsHidden !== false}/>}
    {(section === "clientes" || section === "ranking") && <>
      <div className="ownerSubnav" aria-label="Vistas de clientes"><a href="/administrador#clientes" aria-current={section === "clientes" ? "page" : undefined}>Directorio de clientes <span>{data.rows.length}</span></a><a href="/administrador#ranking" aria-current={section === "ranking" ? "page" : undefined}>Compradores destacados</a></div>
      {data.malformed > 0 && <p className="ownerDataNotice" role="status">Hay cantidades incompletas en algunos pedidos; el ranking puede mostrar menos pares.</p>}
      {section === "ranking" && <section className="ownerSection" id="ranking"><div className="ownerSectionHeading"><div><p>COMPRADORES DESTACADOS</p><h2>Clientes que más pares piden</h2></div><span className="ownerBadge">Top 10</span></div><p>Ordenados por pares acumulados en sus pedidos.</p>
  {ranked.length>0&&<div className="ownerTable" tabIndex={0} role="region" aria-label="Tabla con desplazamiento horizontal"><table><thead><tr><th>Cliente</th><th>Pares</th><th>Pedidos</th><th>Valor de pedidos</th></tr></thead><tbody>{ranked.map((row,i)=><tr key={row.id}><td><b>{i+1}. {row.full_name}</b><small>{row.email}</small></td><td>{row.pairs}</td><td>{row.orders}</td><td>{money(row.amount)}</td></tr>)}</tbody></table></div>}{!ranked.length&&<div className="ownerEmpty"><span aria-hidden="true">↗</span><h3>Los próximos compradores destacados estarán aquí</h3><p>{data.unlinked>0?`Hay ${data.unlinked} pedidos sin cuenta vinculada. El ranking aparecerá cuando haya pedidos asociados a tus clientes.`:"Cuando tus clientes realicen pedidos, podrás ver quiénes compran más pares."}</p></div>}</section>}
      {section === "clientes" && <section className="ownerSection" id="clientes"><div className="ownerSectionHeading"><div><p>DIRECTORIO DE CLIENTES</p><h2>Clientes registrados</h2></div><span className="ownerBadge">{data.rows.length} cuentas</span></div><div className="ownerFilters"><label>Buscar cliente<input placeholder="Nombre, correo o teléfono" value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}}/></label><label>Mostrar<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="all">Todos</option><option value="buyers">Con pedidos</option><option value="repeat">Con más de un pedido</option><option value="none">Sin pedidos</option></select></label></div>
  <p>{rows.length} clientes encontrados</p><div className="ownerTable" tabIndex={0} role="region" aria-label="Tabla con desplazamiento horizontal"><table><thead><tr><th>Cliente</th><th>Teléfono</th><th>Registro</th><th>Pedidos / pares</th><th>Valor</th><th>Saldo desde 01/09/2026</th><th>Último pedido</th></tr></thead><tbody>{rows.slice((currentPage-1)*20,currentPage*20).map(row=><tr key={row.id}><td><b>{row.full_name}</b><small>{row.email}</small></td><td>{row.phone}</td><td>{date(row.created_at)}</td><td>{row.orders} / {row.pairs}</td><td>{money(row.amount)}</td><td>{money(row.balance)}</td><td>{date(row.lastOrder)}</td></tr>)}</tbody></table></div>{!rows.length&&<p>No hay clientes que coincidan con la búsqueda.</p>}
  <nav aria-label="Páginas de clientes"><button disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Anterior</button><span>{currentPage} de {pages}</span><button disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Siguiente</button></nav></section>}
    </>}
    {section === "recursos" && <><DatabaseConsumption/><div className="ownerResourcesGrid"><StorageCapacity/><OnlineUsers/></div></>}
    {section === "historial-catalogo" && <CatalogHistory hideAmounts={amountsHidden !== false}/>}
  </main>;
}
