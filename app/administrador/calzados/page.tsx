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
 return <main className="ownerPanel"><div className="ownerWorkspace catalogWorkspace"><div className="ownerTopbar"><span>Administración <b>/ Calzados</b></span><span className="ownerPeriod">Catálogo de la tienda</span></div><Catalog initialProducts={await managedCatalog(true)}/></div></main>;
}
