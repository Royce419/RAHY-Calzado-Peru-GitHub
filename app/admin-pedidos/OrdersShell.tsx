"use client";

import Link from "next/link";
import {createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode} from "react";
import AdminIcon, {type AdminIconName} from "../administrador/AdminIcon";
import AdminGlobalSearch, {AdminWorkspaceSwitch} from "../administrador/AdminGlobalSearch";

export const orderAreas = {
  pedidos: {title: "Gestión de pedidos", label: "OPERACIÓN DIARIA", description: "Busca, registra y gestiona los pedidos de tu tienda."},
  pagos: {title: "Pagos y cobros", label: "OPERACIÓN DIARIA", description: "Revisa comprobantes, consulta saldos y registra los abonos de cada pedido."},
  preparacion: {title: "Preparación de pedidos", label: "ALMACÉN", description: "Organiza los pedidos empacados y revisa cuáles están por separar o ya separados."},
  envios: {title: "Envíos y entregas", label: "OPERACIÓN DIARIA", description: "Consulta las etapas de envío, las guías y las entregas de tus pedidos."},
  resumen: {title: "Resumen de ventas", label: "CONTROL Y REPORTES", description: "Consulta las ventas registradas y los pendientes del mes que elijas."},
  caja: {title: "Caja del día", label: "CONTROL Y REPORTES", description: "Revisa los cobros y movimientos por fecha de pago."},
  inventario: {title: "Inventario y reposición", label: "ALMACÉN", description: "Controla las existencias por modelo, color y talla, y consulta qué necesitas reponer."},
  vendedores: {title: "Ventas por vendedor", label: "CONTROL Y REPORTES", description: "Consulta los pedidos y pares registrados por cada vendedor."},
  avisos: {title: "Avisos del equipo", label: "EQUIPO Y ACCESOS", description: "Configura las notificaciones de pedidos en este dispositivo."},
} as const;
export type OrderArea = keyof typeof orderAreas;
const AreaContext = createContext<OrderArea>("pedidos");
export const useOrderArea = () => useContext(AreaContext);
const subscribe = (notify: () => void) => {
  window.addEventListener("hashchange", notify); window.addEventListener("popstate", notify);
  return () => {window.removeEventListener("hashchange", notify); window.removeEventListener("popstate", notify);};
};
const snapshot = () => window.location.hash.slice(1);
type Entry = {label: string; icon: AdminIconName; area?: OrderArea; href?: string; restricted?: boolean};
const groups: {label: string; links: Entry[]}[] = [
  {label: "Operación diaria", links: [
    {label: "Todos los pedidos", area: "pedidos", icon: "orders"},
    {label: "Pagos y cobros", area: "pagos", icon: "cash"},
    {label: "Preparación", area: "preparacion", icon: "catalog"},
    {label: "Envíos y entregas", area: "envios", icon: "delivery"},
  ]},
  {label: "Control y reportes", links: [
    {label: "Resumen de ventas", area: "resumen", icon: "chart"},
    {label: "Caja del día", area: "caja", icon: "cash", restricted: true},
    {label: "Inventario y reposición", area: "inventario", icon: "catalog", restricted: true},
    {label: "Ventas por vendedor", area: "vendedores", icon: "people"},
  ]},
  {label: "Equipo y accesos", links: [
    {label: "Avisos del equipo", area: "avisos", icon: "bell"},
    {label: "Centro de llamadas", href: "/admin-pedidos/llamadas", icon: "video"},
    {label: "Historial y anulaciones", href: "/admin-pedidos/historial", icon: "history"},
    {label: "Seguridad y sesiones", href: "/admin-pedidos/seguridad", icon: "shield"},
    {label: "Pedidos en el celular", href: "/admin-pedidos/movil", icon: "orders"},
  ]},
  {label: "Administración del negocio", links: [
    {label: "Panel de administración", href: "/administrador", icon: "overview"},
    {label: "Catálogo de calzados", href: "/administrador/calzados", icon: "catalog", restricted: true},
    {label: "Cotizaciones", href: "/administrador/cotizaciones", icon: "quote"},
    {label: "Cambios y devoluciones", href: "/administrador/postventa", icon: "returns"},
    {label: "Utilidad por pedido", href: "/administrador/utilidad", icon: "chart"},
    {label: "Clientes registrados", href: "/administrador#clientes", icon: "people"},
  ]},
];

export default function OrdersShell({children, canManage, staffName}: {children: ReactNode; canManage: boolean; staffName?: string}) {
  const hash = useSyncExternalStore(subscribe, snapshot, () => "");
  const area: OrderArea = Object.hasOwn(orderAreas, hash) && (canManage || !["inventario", "caja"].includes(hash)) ? hash as OrderArea : "pedidos";
  const [menuOpen, setMenuOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {if (event.key === "Escape") setMenuOpen(false);};
    window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);
  useEffect(() => {
    const content = contentRef.current;
    if (!content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    content.classList.remove("ordersContentEnter");
    const frame = window.requestAnimationFrame(() => content.classList.add("ordersContentEnter"));
    return () => window.cancelAnimationFrame(frame);
  }, [area]);
  const followArea = (event: MouseEvent<HTMLAnchorElement>, nextArea: OrderArea) => {
    setMenuOpen(false);
    if (nextArea === area) {event.preventDefault(); return;}
    event.preventDefault();
    const navigate = () => {
      window.history.pushState(null, "", `#${nextArea}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    };
    const transitionDocument = document as Document & {startViewTransition?: (update: () => void) => unknown};
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && transitionDocument.startViewTransition) {
      transitionDocument.startViewTransition(navigate);
    } else navigate();
  };
  return <AreaContext.Provider value={area}><div className={`ownerPanel adminShell ordersShell${menuOpen ? " adminMenuOpen" : ""}`}>
    <a className="adminSkip" href="#order-workspace" onClick={event => {event.preventDefault(); document.getElementById("order-workspace")?.focus();}}>Ir a los pedidos</a>
    {menuOpen && <button type="button" className="adminMenuBackdrop" aria-label="Cerrar menú de pedidos" onClick={() => setMenuOpen(false)}/>}
    <aside className="adminSidebar" id="orders-navigation" aria-label="Menú de pedidos"><div className="adminSidebarHeader"><Link className="adminBrand" href="/admin-pedidos">RAHY <span>PERÚ</span></Link><span className="adminBrandCaption">Centro de gestión</span><button type="button" className="adminMobileClose" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}><AdminIcon name="close"/></button></div>
      <AdminWorkspaceSwitch current="pedidos" onNavigate={()=>setMenuOpen(false)}/>
      <nav className="adminNavigation" aria-label="Categorías de gestión de pedidos">{groups.map(group => <details className="adminNavGroup" key={group.label} open={group.label === "Operación diaria" || group.links.some(link => link.area === area)}><summary>{group.label}<AdminIcon name="chevron" size={13}/></summary><div>{group.links.filter(link => !link.restricted || canManage).map(link => {
        const active = link.area === area;
        const contents = <>{active && <i className="adminActivePill" aria-hidden="true"/>}<AdminIcon name={link.icon}/><span>{link.label}</span>{active && <i className="adminActiveDot"/>}</>;
        const props = {className: `adminNavLink${active ? " adminNavActive" : ""}`, "aria-current": active ? "page" as const : undefined};
        return link.area ? <a key={link.area} href={`#${link.area}`} {...props} onClick={event => followArea(event, link.area!)}>{contents}</a> : <Link prefetch={false} key={link.href} href={link.href!} {...props} onClick={() => setMenuOpen(false)}>{contents}</Link>;
      })}</div></details>)}</nav>
      <div className="ordersSidebarAccount"><div className="adminSidebarFooter"><span className="adminAvatar">{staffName?.slice(0, 1).toUpperCase() || "R"}</span><div><strong>{staffName || "Administración RAHY"}</strong><small>{canManage ? "Gestión del negocio" : "Equipo de pedidos"}</small></div></div><form action="/api/admin/logout" method="post"><button type="submit" className="ordersLogoutButton"><AdminIcon name="external" size={16}/>Cerrar sesión</button></form></div>
    </aside>
    <div className="adminMain"><div className="adminTopbar"><div className="adminBreadcrumb"><button className="adminMenuToggle" type="button" aria-label="Abrir menú de pedidos" aria-expanded={menuOpen} aria-controls="orders-navigation" onClick={() => setMenuOpen(value => !value)}><AdminIcon name="menu"/></button><span>Pedidos</span><span aria-hidden="true">/</span><b>{orderAreas[area].title}</b></div><div className="adminTopbarActions"><AdminGlobalSearch canManage={canManage}/><Link className="adminStoreLink" href="/">Ver tienda <AdminIcon name="external" size={15}/></Link></div></div><div ref={contentRef} className="adminContent" id="order-workspace" tabIndex={-1}>{children}</div><footer className="adminFooter"><span>RAHY Perú · Gestión de pedidos</span><span>Acceso del equipo autorizado</span></footer></div>
  </div></AreaContext.Provider>;
}
