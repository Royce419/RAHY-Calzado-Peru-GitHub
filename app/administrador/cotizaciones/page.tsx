/**
 * FUNCIÓN PRINCIPAL: Comprueba el acceso y carga las cotizaciones del propietario.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import Link from "next/link";
import {headers} from "next/headers";
import {ownerRequest} from "../../../lib/owner-request";
import {listQuotes} from "../../../db/quotes";
import Quotes from "./Quotes";
import "../dashboard.css";
import "./quotes.css";
export const dynamic="force-dynamic";
export const metadata={title:"Cotizaciones | Administración RAHY",robots:{index:false,follow:false}};
export default async function QuotesPage(){
 if(!await ownerRequest(new Request("http://localhost/administrador/cotizaciones",{headers:await headers()})))return <main className="ownerPanel"><h1>Acceso exclusivo del propietario</h1><p>Ingresa con tu cuenta de propietario para gestionar cotizaciones.</p><Link href="/admin-login">Iniciar sesión →</Link></main>;
 return <main className="ownerPanel"><aside className="ownerSidebar"><Link className="ownerBrand" href="/">RAHY<span>PERÚ</span></Link><small>ESPACIO DEL PROPIETARIO</small><div className="ownerMenu"><Link href="/administrador/actividad">▤ <span>Actividad y caja</span></Link><Link href="/administrador">▦ <span>Resumen general</span></Link><Link href="/administrador#ranking">↗ <span>Compradores destacados</span></Link><Link href="/administrador#clientes">◎ <span>Clientes registrados</span></Link><Link href="/administrador/calzados">◈ <span>Calzados</span></Link><Link className="ownerMenuCurrent" href="/administrador/cotizaciones">▧ <span>Cotizaciones</span></Link><Link href="/administrador/equipo">♙ <span>Equipo y permisos</span></Link><Link href="/admin-pedidos">▤ <span>Gestionar pedidos</span></Link></div><Link className="ownerBack" href="/">← Volver a la tienda</Link></aside><div className="ownerWorkspace quotesWorkspace"><div className="ownerTopbar"><span>Administración <b>/ Cotizaciones</b></span><span className="ownerPeriod">Propuestas para clientes</span></div><Quotes initialQuotes={await listQuotes()}/></div></main>;
}
