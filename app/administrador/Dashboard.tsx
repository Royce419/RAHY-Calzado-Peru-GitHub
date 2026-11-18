"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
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
import SalesDestinationMap from "./SalesDestinationMap";
import ServiceRenewals from "./ServiceRenewals";
import type {customerInsights} from "../../lib/customer-insights";
import type {CommercialPeriodKey} from "../../lib/commercial-insights";

const WorldDemandGlobe=dynamic(()=>import("./WorldDemandGlobe"),{ssr:false,loading:()=> <div className="ownerMapFrame"><span className="ownerMapStatus" role="status">Preparando el globo 3D…</span></div>});

const formatMoney = (cents: number) => new Intl.NumberFormat("es-PE", {style: "currency", currency: "PEN"}).format(cents / 100);
const date = (value: string) => value ? new Intl.DateTimeFormat("es-PE", {timeZone: "America/Lima"}).format(new Date(value)) : "—";
const periodOptions:Array<{key:CommercialPeriodKey;label:string}>=[{key:"day",label:"Día"},{key:"week",label:"Semana"},{key:"month",label:"Mes"},{key:"quarter",label:"Trimestre"},{key:"year",label:"Año"},{key:"all",label:"Histórico"}];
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
  const [search, setSearch] = useState(""), [filter, setFilter] = useState("all"), [page, setPage] = useState(1),[period,setPeriod]=useState<CommercialPeriodKey>("month"),[mapView,setMapView]=useState<"peru"|"world">("peru"),[mapCountry,setMapCountry]=useState<string|null>(null);
  const {hidden: amountsHidden, toggle: toggleAmounts} = useAmountVisibility();
  const money = (cents: number) => amountsHidden !== false ? <span aria-label="Importe oculto">S/ ••••</span> : formatMoney(cents);
  const deferredSearch = useDeferredValue(search);
  const rows = useMemo(() => data.rows.filter(row => (row.full_name + " " + row.email + " " + row.phone).toLowerCase().includes(deferredSearch.toLowerCase()) && (filter === "all" || filter === "buyers" && row.orders > 0 || filter === "repeat" && row.orders > 1 || filter === "none" && row.orders === 0)), [data.rows, deferredSearch, filter]);
  const ranked = useMemo(() => [...data.rows].filter(row => row.pairs > 0).sort((a, b) => b.pairs - a.pairs || b.amount - a.amount).slice(0, 10), [data.rows]);
  const pages = Math.max(1, Math.ceil(rows.length / 20)), currentPage = Math.min(page, pages);
  const commercial=data.commercialPeriods[period];
  const metrics = [
    {label: "Valor de pedidos", value: money(data.amount), note: "Importe registrado · no equivale a cobros", icon: "chart" as const, tone:"blue"},
    {label: "Saldo pendiente", value: money(data.balance), note: "Pedidos desde el 01/09/2026", icon: "cash" as const, tone:"indigo"},
    {label: "Pares solicitados", value: data.pairs, note: `${data.includedOrders} pedidos válidos`, icon: "catalog" as const, tone:"cyan"},
    {label: "Pedidos sin entregar", value: data.pending, note: "Pedidos desde el 01/09/2026", icon: "orders" as const, tone:"orange"},
    {label: "Clientes con pedidos", value: data.buyers, note: `${data.rows.length} clientes registrados`, icon: "people" as const, tone:"green"},
    {label: "Compradores recurrentes", value: data.repeat, note: "Con más de un pedido vinculado", icon: "history" as const, tone:"purple"},
  ];
  return <main className="ownerDashboard">
    <div className="ownerHeading"><div><p>{heading.label}</p><h1>{heading.title}</h1><span>{heading.description}</span></div><div className="ownerHeadingActions"><AmountVisibilityToggle hidden={amountsHidden} onToggle={toggleAmounts}/><Link prefetch={false} className="ownerAction" href="/admin-pedidos">Gestionar pedidos <AdminIcon name="arrow" size={17}/></Link></div></div>
    {section === "resumen" && <>
      <div className="ownerOverviewLabel"><h2>Panorama general</h2><span>Historial registrado en la tienda</span></div>
      <section className="ownerStats" aria-label="Indicadores del negocio">{metrics.map(metric => <article key={metric.label} data-tone={metric.tone}><div className="ownerMetricLabel"><span>{metric.label}</span><i><AdminIcon name={metric.icon}/></i></div><strong>{metric.value}</strong><small>{metric.note}</small></article>)}</section>
      <ServiceRenewals compact/>
      <details className="ownerNote"><summary>Cómo se calculan estos indicadores</summary><p>El valor corresponde a pedidos registrados, no a cobros confirmados. El saldo pendiente, los saldos por cliente y los pedidos sin entregar incluyen únicamente pedidos desde el 1 de septiembre de 2026 (hora de Perú). Se excluyen cancelados, anulados y devueltos ({data.excluded}). Los pedidos sin cliente vinculado ({data.unlinked}) cuentan en los totales, pero no en el ranking.</p></details>
      <section className="ownerSalesAnalytics" aria-labelledby="sales-analytics-title">
        <div className="ownerAnalyticsHeading"><div><p>LECTURA COMERCIAL</p><h2 id="sales-analytics-title">Qué calzado sale más y desde dónde compran</h2><span>{commercial.label} · {commercial.range}. No se incluyen cancelados, anulados ni devueltos.</span></div><span className="ownerLiveBadge"><i/> Datos reales</span></div>
        <div className="ownerPeriodControl" role="group" aria-label="Periodo de los indicadores comerciales">{periodOptions.map(option=><button type="button" key={option.key} aria-pressed={period===option.key} onClick={()=>setPeriod(option.key)}>{option.label}</button>)}</div>
        <div className="ownerPeriodSummary" aria-label={`Resumen de ${commercial.label.toLowerCase()}`}><article><small>PEDIDOS</small><strong>{commercial.includedOrders}</strong><span>pedidos válidos</span></article><article><small>PARES</small><strong>{commercial.pairs}</strong><span>calzados solicitados</span></article><article><small>VALOR REGISTRADO</small><strong>{money(commercial.amount)}</strong><span>no equivale a cobros</span></article></div>
        <div className="ownerAnalyticsGrid">
          <article className="ownerRankingCard ownerProductRanking">
            <header><div><small>CALZADOS MÁS VENDIDOS</small><h3>Modelos por cantidad de pares</h3></div>{commercial.topProducts[0]&&<strong>{commercial.topProducts[0].pairs}<small>pares del líder</small></strong>}</header>
            {commercial.topProducts.length?<ol>{commercial.topProducts.map((product,index)=><li key={product.key}><span className="ownerRankNumber">{index+1}</span><div><span><b>{product.label}</b><small>{product.orders} {product.orders===1?"pedido":"pedidos"}</small></span><div className="ownerRankTrack" aria-hidden="true"><i style={{width:`${Math.max(8,product.pairs/(commercial.topProducts[0]?.pairs||1)*100)}%`}}/></div></div><strong>{product.pairs} <small>{product.pairs===1?"par":"pares"}</small></strong></li>)}</ol>:<div className="ownerAnalyticsEmpty"><b>No hay calzados en este periodo</b><span>Prueba con otro periodo para consultar el historial.</span></div>}
          </article>
          <article className="ownerRankingCard ownerLocationRanking">
            <header><div><small>DESTINOS CON MÁS PEDIDOS</small><h3>Ciudades y provincias</h3></div>{commercial.topDestinations[0]&&<strong>{commercial.topDestinations[0].percentage}%<small>del periodo</small></strong>}</header>
            {commercial.topDestinations.length?<ol>{commercial.topDestinations.map((destination,index)=><li key={destination.key}><span className="ownerRankNumber">{index+1}</span><div><span><b>{destination.label}</b><small>{destination.detail}{destination.verified?" · Verificado":""}</small></span><div className="ownerRankTrack" aria-hidden="true"><i style={{width:`${Math.max(8,destination.orders/(commercial.topDestinations[0]?.orders||1)*100)}%`}}/></div></div><strong>{destination.percentage}%<small>{destination.orders} {destination.orders===1?"pedido":"pedidos"} · {destination.pairs} pares</small></strong></li>)}</ol>:<div className="ownerAnalyticsEmpty"><b>No hay destinos en este periodo</b><span>Prueba con otro periodo o registra la agencia de envío.</span></div>}
            <p className="ownerLocationNote">El lugar representa el destino de envío registrado; no necesariamente el domicilio del cliente.</p>
          </article>
        </div>
        <article className="ownerGeoCard" aria-labelledby="geo-sales-title"><header><div><small>MAPA DE DEMANDA</small><h3 id="geo-sales-title">Pedidos por ciudad y país</h3><p>{mapView==="world"?"Globo 3D con mapa de calor: filtra estados o selecciona un país para acercarte.":"El tamaño de cada círculo representa el porcentaje de pedidos del periodo seleccionado."}</p></div><div className="ownerMapToggle" role="group" aria-label="Alcance del mapa"><button type="button" aria-pressed={mapView==="peru"} onClick={()=>{setMapView("peru");setMapCountry(null)}}>Perú</button><button type="button" aria-pressed={mapView==="world"} onClick={()=>setMapView("world")}>Mundo 3D</button></div></header><div className="ownerGeoLayout">{mapView==="world"?<WorldDemandGlobe destinations={commercial.mapDestinations} focusCountry={mapCountry} onClearCountry={()=>setMapCountry(null)}/>:<SalesDestinationMap destinations={commercial.mapDestinations} view="peru"/>}<aside><div className="ownerCountryHeading"><h4>Distribución por país</h4>{mapView==="world"&&mapCountry&&<button type="button" onClick={()=>setMapCountry(null)}>Ver mundo</button>}</div>{commercial.countries.length?<ol>{commercial.countries.map(country=><li key={country.country}><button type="button" className="ownerCountryFocus" aria-pressed={mapView==="world"&&mapCountry===country.country} onClick={()=>{setMapCountry(country.country);setMapView("world")}}><span><b>{country.country}</b><small>{country.orders} pedidos · {country.pairs} pares</small></span><strong>{country.percentage}%</strong></button></li>)}</ol>:<p>No hay países verificables en este periodo.</p>}<div className="ownerMapCoverage"><b>{commercial.mappedOrders} de {commercial.includedOrders}</b><span>pedidos ubicados en el mapa</span>{commercial.unmappedOrders>0&&<small>{commercial.unmappedOrders} pedidos tienen un destino genérico o sin ubicación verificable.</small>}</div>{mapView==="world"&&!commercial.countries.some(country=>country.country!=="Perú")&&<p className="ownerInternationalEmpty">El globo ya está preparado para mostrar ventas internacionales; por ahora, los destinos verificables son de Perú.</p>}</aside></div></article>
      </section>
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
    {section === "recursos" && <><ServiceRenewals/><DatabaseConsumption/><div className="ownerResourcesGrid"><StorageCapacity/><OnlineUsers/></div></>}
    {section === "historial-catalogo" && <CatalogHistory hideAmounts={amountsHidden !== false}/>}
  </main>;
}
