/**
 * FUNCIÓN PRINCIPAL: Página protegida para administrar el equipo de trabajo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import {headers} from "next/headers";
import Link from "next/link";
import {ownerRequest} from "../../../lib/owner-request";
import {ensureStaff} from "../../../lib/staff-auth";
import {getDb} from "../../../db";
import Team from "./Team";
import "../dashboard.css";
import "./team.css";

export const dynamic = "force-dynamic";
export const metadata = {title: "Equipo", robots: {index: false, follow: false}};

export default async function TeamPage() {
  if (!await ownerRequest(new Request("http://localhost", {headers: await headers()}))) {
    return <main className="ownerPanel"><h1>Acceso exclusivo del propietario</h1><Link href="/">Volver a RAHY</Link></main>;
  }
  const sql = getDb();
  const read = () => sql`SELECT id,name,email,role,active FROM rahy_staff ORDER BY active DESC, name`;
  const rows = await read().catch(async(error: {code?:string}) => {
    if(!["42P01","42703"].includes(error.code || "")) throw error;
    await ensureStaff();
    return read();
  }) as {id: string; name: string; email: string; role: string; active: boolean}[];
  return (
    <main className="ownerPanel">
      <aside className="ownerSidebar">
        <Link className="ownerBrand" href="/">RAHY<span>PERÚ</span></Link>
        <small>ESPACIO DEL PROPIETARIO</small>
        <div className="ownerMenu"><Link href="/administrador/actividad">▤ <span>Actividad y caja</span></Link>
          <Link prefetch={false} href="/administrador#resumen">▦ <span>Resumen general</span></Link>
          <Link prefetch={false} href="/administrador#ranking">↗ <span>Compradores destacados</span></Link>
          <Link prefetch={false} href="/administrador#clientes">◎ <span>Clientes registrados</span></Link>
          <Link prefetch={false} className="ownerMenuCurrent" href="/administrador/equipo">♙ <span>Equipo y permisos</span></Link>
          <Link prefetch={false} href="/admin-pedidos/llamadas">◉ <span>Centro de llamadas</span></Link>
          <Link prefetch={false} href="/administrador/correo">✉ <span>Correo de ventas</span></Link>
          <Link href="/administrador/calzados">◈ <span>Calzados</span></Link><Link href="/administrador/cotizaciones">▧ <span>Cotizaciones</span></Link><Link prefetch={false} href="/admin-pedidos/seguridad">⚿ <span>Seguridad</span></Link><Link prefetch={false} href="/admin-pedidos">▤ <span>Gestionar pedidos</span></Link>
        </div>
        <div className="ownerSidebarBottom"><span className="ownerAvatar">R</span><div><b>Propietario</b><small>Administración RAHY</small></div></div>
        <Link className="ownerBack" href="/">← Volver a la tienda</Link>
      </aside>
      <div className="ownerWorkspace teamWorkspace">
        <div className="ownerTopbar"><span>Administración <b>/ Equipo</b></span><span className="ownerPeriod">Accesos del personal</span></div>
        <div className="ownerHeading">
          <div>
            <p>PERSONAL RAHY</p>
            <h1>Equipo y permisos</h1>
            <span>Crea, edita, desactiva o elimina el acceso de cada trabajador.</span>
          </div>
          <Link prefetch={false} className="ownerAction" href="/administrador">Volver al resumen <span aria-hidden="true">←</span></Link>
        </div>
        <Team members={rows} />
      </div>
    </main>
  );
}
