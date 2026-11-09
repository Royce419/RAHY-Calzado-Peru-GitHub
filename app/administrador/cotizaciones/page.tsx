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
 return <main className="ownerPanel"><div className="ownerWorkspace quotesWorkspace"><div className="ownerTopbar"><span>Administración <b>/ Cotizaciones</b></span><span className="ownerPeriod">Propuestas para clientes</span></div><Quotes initialQuotes={await listQuotes()}/></div></main>;
}
