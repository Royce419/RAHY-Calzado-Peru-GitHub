"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {useEffect, useRef, useState, type MouseEvent, type ReactNode} from "react";
import AdminIcon, {type AdminIconName} from "./AdminIcon";
import AdminGlobalSearch, {AdminWorkspaceSwitch} from "./AdminGlobalSearch";
import {useAdminSection} from "./use-admin-section";

type Item = {label: string; href: string; icon: AdminIconName; sections?: string[]};
const groups: {label: string; items: Item[]}[] = [
  {label: "Vista general", items: [
    {label: "Resumen", href: "/administrador#resumen", icon: "overview", sections: ["resumen"]},
    {label: "Pendientes", href: "/administrador#atencion", icon: "attention", sections: ["atencion"]},
    {label: "Clientes", href: "/administrador#clientes", icon: "people", sections: ["clientes", "ranking"]},
    {label: "Clientes y visitas", href: "/administrador/clientes-actividad", icon: "people"},
  ]},
  {label: "Gestión del negocio", items: [
    {label: "Pedidos", href: "/admin-pedidos", icon: "orders"},
    {label: "Catálogo de calzados", href: "/administrador/calzados", icon: "catalog", sections: ["historial-catalogo"]},
    {label: "Cotizaciones", href: "/administrador/cotizaciones", icon: "quote"},
    {label: "Facturación", href: "/administrador/facturacion", icon: "quote"},
    {label: "Actividad y caja", href: "/administrador/actividad", icon: "cash"},
    {label: "Utilidad por pedido", href: "/administrador/utilidad", icon: "chart"},
    {label: "Cambios y devoluciones", href: "/administrador/postventa", icon: "returns"},
    {label: "Reclamaciones", href: "/administrador/reclamaciones", icon: "support"},
  ]},
  {label: "Equipo y comunicación", items: [
    {label: "Equipo y permisos", href: "/administrador/equipo", icon: "people"},
    {label: "Centro de llamadas", href: "/admin-pedidos/llamadas", icon: "video"},
    {label: "Correo de ventas", href: "/administrador/correo", icon: "mail"},
    {label: "Notificaciones", href: "/administrador#notificaciones", icon: "bell", sections: ["notificaciones"]},
  ]},
  {label: "Sistema", items: [
    {label: "Servicios, cobros y consumo", href: "/administrador#renovaciones", icon: "calendar", sections: ["recursos"]},
    {label: "Seguridad y sesiones", href: "/admin-pedidos/seguridad", icon: "shield"},
  ]},
];
const sectionLabels: Record<string, string> = {resumen: "Resumen del negocio", atencion: "Pendientes", clientes: "Clientes", ranking: "Compradores destacados", notificaciones: "Notificaciones", recursos: "Recursos del sistema", "historial-catalogo": "Historial del catálogo"};

export default function AdminShell({children}: {children: ReactNode}) {
  const pathname = usePathname();
  const section = useAdminSection();
  const [menuOpen, setMenuOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {if (event.key === "Escape") setMenuOpen(false);};
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  useEffect(() => {
    const content = contentRef.current;
    if (!content || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    content.classList.remove("adminContentEnter");
    const frame = window.requestAnimationFrame(() => content.classList.add("adminContentEnter"));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, section]);
  if (pathname === "/administrador/correo/conectado") return children;
  const isActive = (item: Item) => pathname === "/administrador" ? Boolean(item.sections?.includes(section)) : pathname === item.href;
  const title = pathname === "/administrador" ? sectionLabels[section] : groups.flatMap(group => group.items).find(isActive)?.label || "Administración";
  const followItem = (event: MouseEvent<HTMLAnchorElement>, item: Item) => {
    setMenuOpen(false);
    if (pathname !== "/administrador" || !item.href.startsWith("/administrador#")) return;
    const nextSection = item.href.split("#")[1] || "resumen";
    if (nextSection === section) return;
    event.preventDefault();
    const navigate = () => {
      window.history.pushState(null, "", item.href);
      window.dispatchEvent(new PopStateEvent("popstate"));
    };
    const transitionDocument = document as Document & {startViewTransition?: (update: () => void) => unknown};
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && transitionDocument.startViewTransition) {
      transitionDocument.startViewTransition(navigate);
    } else navigate();
  };
  return <div className={`ownerPanel adminShell${menuOpen ? " adminMenuOpen" : ""}`}>
    <a className="adminSkip" href="#admin-content" onClick={event => {event.preventDefault(); document.getElementById("admin-content")?.focus();}}>Ir al contenido</a>
    {menuOpen && <button type="button" className="adminMenuBackdrop" aria-label="Cerrar menú de administración" onClick={() => setMenuOpen(false)}/>}
    <aside className="adminSidebar" id="admin-navigation" aria-label="Menú de administración">
      <div className="adminSidebarHeader"><Link className="adminBrand" href="/administrador" onClick={() => setMenuOpen(false)}>RAHY <span>PERÚ</span></Link><span className="adminBrandCaption">Centro de gestión</span><button type="button" className="adminMobileClose" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)}><AdminIcon name="close"/></button></div>
      <AdminWorkspaceSwitch current="administracion" onNavigate={()=>setMenuOpen(false)}/>
      <nav className="adminNavigation" aria-label="Áreas de trabajo">{groups.map(group => <details className="adminNavGroup" key={group.label} open={group.label === "Vista general" || group.items.some(isActive)}><summary>{group.label}<AdminIcon name="chevron" size={13}/></summary><div>{group.items.map(item => {
        const active = isActive(item);
        const content = <>{active && <i className="adminActivePill" aria-hidden="true"/>}<AdminIcon name={item.icon}/><span>{item.label}</span>{active && <i className="adminActiveDot"/>}</>;
        const props = {className: active ? "adminNavLink adminNavActive" : "adminNavLink", "aria-current": active ? "page" as const : undefined, onClick: (event: MouseEvent<HTMLAnchorElement>) => followItem(event, item)};
        return item.href.includes("#") ? <a key={item.href} href={item.href} {...props}>{content}</a> : <Link key={item.href} href={item.href} prefetch={false} {...props}>{content}</Link>;
      })}</div></details>)}</nav>
      <div className="adminSidebarFooter"><span className="adminAvatar">R</span><div><strong>Administración RAHY</strong><small>Espacio de trabajo</small></div><AdminIcon name="shield" size={17}/></div>
    </aside>
    <div className="adminMain">
      <div className="adminTopbar"><div className="adminBreadcrumb"><button type="button" className="adminMenuToggle" aria-label="Abrir menú de administración" aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => setMenuOpen(value => !value)}><AdminIcon name="menu"/></button><span>Administración</span><span aria-hidden="true">/</span><b>{title}</b></div><div className="adminTopbarActions"><AdminGlobalSearch/><Link href="/" className="adminStoreLink">Ver tienda <AdminIcon name="external" size={15}/></Link></div></div>
      <div ref={contentRef} className="adminContent" id="admin-content" tabIndex={-1}>{children}</div>
      <footer className="adminFooter"><span>RAHY Perú · Administración</span><span>Acceso del equipo autorizado</span></footer>
    </div>
  </div>;
}
