/**
 * FUNCIÓN PRINCIPAL: Formulario que envía las credenciales administrativas y presenta errores de acceso.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import styles from "./login.module.css";

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button className={styles.submit} type="submit" disabled={pending}>{pending ? "Ingresando…" : "Ingresar al panel"}<span aria-hidden="true">→</span></button>;
}

export default function LoginForm({ error, orderId="", mobile=false, callRoom="" }: { error?: string; orderId?:string; mobile?:boolean; callRoom?:string }) {
  const [legacy,setLegacy]=useState(false);
  const [visible, setVisible] = useState(false);
  const query = new URLSearchParams();
  if (orderId) query.set("pedido", orderId);
  if (mobile) query.set("vista", "movil");
  if (callRoom) {query.set("vista", "llamadas"); query.set("sala", callRoom);}
  return (
    <form action={`/api/admin/login?${query.toString()}`} method="post" className={styles.form}>
      {error && <p id="login-error" role="alert" className={styles.error}>{error === "locked" ? "Acceso bloqueado temporalmente por demasiados intentos. Espera 5 minutos." : "Los datos de acceso son incorrectos. Inténtalo nuevamente."}</p>}
      <label><input type="checkbox" checked={legacy} onChange={e=>setLegacy(e.target.checked)}/> Acceso con clave administrativa existente</label>
      {!legacy&&<><label htmlFor="staff-email">Correo del propietario o trabajador</label><div className={styles.passwordWrap}><input id="staff-email" name="email" type="email" autoComplete="username" required placeholder="nombre@correo.com"/></div><br/></>}
      <label htmlFor="admin-password">Contraseña</label>
      <div className={styles.passwordWrap}>
        <input id="admin-password" type={visible ? "text" : "password"} name="password" required autoComplete="current-password" placeholder="Ingresa tu contraseña" aria-invalid={error && error !== "locked" ? true : undefined} aria-describedby={error ? "login-error" : undefined} />
        <button type="button" className={styles.reveal} onClick={() => setVisible(!visible)} aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={visible}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{visible && <path d="m3 3 18 18" />}</svg>
        </button>
      </div>
      <SubmitButton />
    </form>
  );
}
