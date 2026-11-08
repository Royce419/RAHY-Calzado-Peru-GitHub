/**
 * FUNCIÓN PRINCIPAL: Página de acceso al panel administrativo.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { orderReference } from "../../lib/order-operations";
import {callRoomId} from "../../lib/call-invitations";
import type { Metadata } from "next";
import Link from "next/link";
import AdminBrand from "../components/AdminBrand";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acceso administrativo", robots: { index: false, follow: false } };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string; pedido?: string; vista?: string; sala?: string }> }) {
  const { error, pedido, vista, sala } = await searchParams;
  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <Link href="/" className={styles.brand} aria-label="RAHY Perú, ir a la tienda"><AdminBrand /></Link>
        <span className={styles.portal}>PORTAL ADMINISTRATIVO</span>
      </div>
      <div className={styles.card}>
        <section className={styles.intro} aria-labelledby="welcome-title">
          <span className={styles.eyebrow}><span /> RAHY PEDIDOS</span>
          <div className={styles.introCopy}>
            <p className={styles.overline}>CADA PASO CUENTA.</p>
            <h1 id="welcome-title">Tu negocio.<br />Todo en <em>orden.</em></h1>
            <p>Un solo lugar para gestionar tus pedidos y acompañar cada venta hasta su entrega.</p>
          </div>
          <div className={styles.features}>
            <div><span>01</span><p><strong>Pedidos organizados</strong><small>El detalle de cada venta, a la mano.</small></p></div>
            <div><span>02</span><p><strong>Control de pagos</strong><small>Información clara para tu gestión diaria.</small></p></div>
            <div><span>03</span><p><strong>Seguimiento de entregas</strong><small>Cada pedido, un paso más cerca.</small></p></div>
          </div>
          <div className={styles.introFooter}>CALZADO QUE TE ACOMPAÑA<span>HECHO PARA AVANZAR ↗</span></div>
        </section>
        <section className={styles.access} aria-labelledby="login-title">
          <div className={styles.formWrap}>
            <div className={styles.lockIcon} aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></svg></div>
            <p className={styles.accessLabel}>ACCESO AL EQUIPO</p>
            <h2 id="login-title">Bienvenido de nuevo</h2>
            <p className={styles.description}>Ingresa con tu correo y contraseña de RAHY o con tu cuenta de trabajador.</p>
            <LoginForm mobile={vista === "movil"} callRoom={vista === "llamadas" ? callRoomId(sala) || "equipo" : ""} error={error} orderId={orderReference(pedido)} />
            <p className={styles.help}>¿Necesitas acceso?<br /><span>Comunícate con el administrador de RAHY.</span></p>
          </div>
          <div className={styles.restricted}><span aria-hidden="true">◈</span> Uso exclusivo del personal autorizado</div>
        </section>
      </div>
      <div className={styles.bottom}><span>© {new Date().getFullYear()} RAHY Perú. Todos los derechos reservados.</span><Link href="/">Volver a la tienda <span aria-hidden="true">↗</span></Link></div>
    </main>
  );
}
