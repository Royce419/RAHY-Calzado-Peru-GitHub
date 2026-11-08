import {headers} from "next/headers";
import Link from "next/link";
import {ownerRequest} from "../../../lib/owner-request";
import {SALES_MAILBOX_DISPLAY} from "../../../lib/sales-mail";
import SalesInbox from "./SalesInbox";
import "../dashboard.css";
import styles from "./mail.module.css";

export const dynamic = "force-dynamic";
export const metadata = {title: "Correo de ventas", robots: {index: false, follow: false}};

export default async function SalesMailPage({searchParams}: {searchParams: Promise<{conexion?: string}>}) {
  const request = new Request("http://localhost/administrador/correo", {headers: await headers()});
  if (!await ownerRequest(request)) return <main className={styles.page}><h1>Acceso exclusivo del propietario</h1><p>Inicia sesión con tu cuenta de propietario para revisar el correo de ventas.</p><Link href="/admin-login">Iniciar sesión</Link></main>;
  const status = (await searchParams).conexion || "";
  return <main className={styles.page}>
    <div className={styles.topbar}><Link href="/administrador">← Volver a administración</Link><span>SOLO PROPIETARIO</span></div>
    <div className={styles.heading}><p>ATENCIÓN POR CORREO</p><h1>Correo de ventas</h1><a href={`mailto:${SALES_MAILBOX_DISPLAY}`}>{SALES_MAILBOX_DISPLAY}</a><p>Revisa los mensajes enviados a esta dirección desde tu cuenta Gmail.</p></div>
    <SalesInbox connectionStatus={status} />
  </main>;
}
