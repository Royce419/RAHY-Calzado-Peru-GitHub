/**
 * FUNCIÓN PRINCIPAL: Comprueba el acceso del propietario o encargado y carga los calzados publicados para administrarlos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import {headers} from "next/headers";
import {catalogRequest} from "../../../lib/catalog-access";
import {managedCatalog} from "../../../db/catalog";
import Catalog from "./Catalog";
import "../dashboard.css";
import "./catalog.css";
export const dynamic="force-dynamic";
export const metadata={title:"Calzados | Administración RAHY",robots:{index:false,follow:false}};
export default async function CatalogPage(){
 if(!await catalogRequest(new Request("http://localhost/administrador/calzados",{headers:await headers()})))return <main className="ownerPanel"><h1>Acceso del propietario y encargados</h1><p>Ingresa con tu cuenta de propietario o encargado para gestionar calzados.</p><Link href="/admin-login">Iniciar sesión →</Link></main>;
 return <main className="ownerPanel"><aside className="ownerSidebar"><Link className="ownerBrand" href="/">RAHY<span>PERÚ</span></Link><small>ADMINISTRACIÓN DEL CATÁLOGO</small><div className="ownerMenu"><Link href="/administrador/actividad">▤ <span>Actividad y caja</span></Link><Link href="/administrador">▦ <span>Resumen general</span></Link><Link href="/administrador#ranking">↗ <span>Compradores destacados</span></Link><Link href="/administrador#clientes">◎ <span>Clientes registrados</span></Link><Link className="ownerMenuCurrent" href="/administrador/calzados">▧ <span>Calzados</span></Link><Link href="/administrador/cotizaciones">▧ <span>Cotizaciones</span></Link><Link href="/administrador/equipo">♙ <span>Equipo y permisos</span></Link><Link href="/admin-pedidos">▤ <span>Gestionar pedidos</span></Link></div><Link className="ownerBack" href="/">← Volver a la tienda</Link></aside><div className="ownerWorkspace catalogWorkspace"><div className="ownerTopbar"><span>Administración <b>/ Calzados</b></span><span className="ownerPeriod">Catálogo de la tienda</span></div><Catalog initialProducts={await managedCatalog(true)}/></div></main>;
}
