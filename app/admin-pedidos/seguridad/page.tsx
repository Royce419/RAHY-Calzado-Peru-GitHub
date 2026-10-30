import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { activeDeviceSession } from "../../../lib/session-access";
import { ownerRequest } from "../../../lib/owner-request";
import Sessions from "./Sessions";
import GlobalSessions from "./GlobalSessions";
import {latestSessionReset} from "../../../db/session-resets";
import styles from "./sessions.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dispositivos y sesiones", robots: { index: false, follow: false } };
export default async function SessionsPage() {
  const request = new Request("http://localhost/admin-pedidos/seguridad", { headers: await headers() });
  const session=await activeDeviceSession(request);
  if (!session) redirect("/admin-login");
  const owner=await ownerRequest(request);
  const latest=owner?await latestSessionReset():null;
  const administrative=session.kind!=="customer"||owner;
  return <main className={styles.page}><Link href={administrative?"/admin-pedidos":"/"}>← {administrative?"Volver a pedidos":"Volver a la tienda"}</Link><h1>Dispositivos y sesiones</h1><p>Revisa dónde está abierta tu cuenta. Si pierdes un dispositivo o no reconoces una sesión, puedes cerrarla aquí.</p><Sessions />{owner&&<GlobalSessions latest={latest}/>}</main>;
}
