import {headers} from "next/headers";
import {redirect} from "next/navigation";
import Link from "next/link";
import AdminBrand from "../../components/AdminBrand";
import {isAdminRequest} from "../../../lib/admin-auth";
import {staffFromRequest} from "../../../lib/staff-auth";
import {callRooms} from "../../../lib/call-rooms";
import CallCenter from "./CallCenter";
import TeamFiles from "./TeamFiles";
import styles from "./calls.module.css";

export const dynamic = "force-dynamic";
export const metadata = {title: "Centro de llamadas", robots: {index: false, follow: false}};

export default async function CallsPage() {
  const request = new Request("http://localhost/admin-pedidos/llamadas", {headers: await headers()});
  if (!await isAdminRequest(request)) redirect("/admin-login");
  const staff = await staffFromRequest(request);
  const rooms = callRooms(process.env.CALLS_ROOM_SECRET || process.env.ADMIN_PASSWORD);
  return <main className={styles.page}>
    <header className={styles.header}>
      <AdminBrand compact label="CENTRO DE LLAMADAS" />
      <Link href="/admin-pedidos">← Volver a pedidos</Link>
    </header>
    <div className={styles.heading}>
      <p>COMUNICACIÓN INTERNA</p>
      <h1>Más cerca, donde estén.</h1>
      <span>Habla con tu equipo, comparte documentos y coordina pedidos sin salir de RAHY.</span>
    </div>
    <TeamFiles />
    {rooms.length ? <CallCenter rooms={rooms} initialName={staff?.name || ""} /> :
      <section className={styles.notice} role="status"><h2>Estamos preparando las salas</h2><p>Falta configurar el servicio de llamadas. Comunícate con el administrador para habilitarlo.</p></section>}
  </main>;
}
