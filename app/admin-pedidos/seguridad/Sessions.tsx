"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readApiJson } from "../../../lib/read-api-json";
import styles from "./sessions.module.css";

type Session = { id: string; device: string; createdAt: string; expiresAt: string; current: boolean };
const date = (value: string) => new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(value));
export default function Sessions() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]), [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  async function refresh() {
    const response = await fetch("/api/sessions", { cache: "no-store" });
    const data = await readApiJson(response);
    if (!response.ok) throw new Error(data.error || "No se pudieron consultar las sesiones.");
    setSessions(data.sessions || []);
  }
  useEffect(() => { let active = true;
    fetch("/api/sessions", { cache: "no-store" }).then(async response => { const data = await readApiJson(response); if (!response.ok) throw new Error(data.error || "No se pudieron consultar las sesiones."); return data; }).then(data => { if (active) setSessions(data.sessions || []); }).catch(cause => { if (active) setError(cause.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function close(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, password }) });
      const data = await readApiJson(response);
      if (!response.ok) throw new Error(data.error || "No se pudo cerrar la sesión.");
      setPassword(""); setTarget("");
      if (data.signedOut) { router.replace("/admin-login"); router.refresh(); return; }
      await refresh(); setNotice("Las sesiones seleccionadas se cerraron.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo completar la operación."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Sesiones de tu cuenta">
    {loading && <p role="status">Consultando dispositivos…</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    <div className={styles.list}>{sessions.map(session => <article key={session.id}>
      <div><h2>{session.device}</h2>{session.current && <span className={styles.current}>Este dispositivo</span>}<p>Inicio: {date(session.createdAt)}</p><p>Vence: {date(session.expiresAt)}</p></div>
      <button type="button" disabled={busy} onClick={() => { setTarget(session.id); setPassword(""); setError(""); }}>Cerrar sesión</button>
    </article>)}</div>
    {!loading && sessions.length > 0 && <div className={styles.actions}><button type="button" disabled={busy || sessions.length < 2} onClick={() => { setTarget("others"); setPassword(""); }}>Cerrar otros dispositivos</button><button type="button" disabled={busy} onClick={() => { setTarget("all"); setPassword(""); }}>Cerrar todas las sesiones</button></div>}
    {target && <form className={styles.confirm} onSubmit={close}><h2>{target === "all" ? "Cerrar todas las sesiones" : target === "others" ? "Cerrar otros dispositivos" : "Cerrar la sesión seleccionada"}</h2><p>Confirma tu contraseña para continuar.</p><label>Contraseña<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} maxLength={1000} required /></label><div className={styles.actions}><button type="submit" disabled={busy}>{busy ? "Cerrando…" : "Confirmar cierre"}</button><button type="button" disabled={busy} onClick={() => { setTarget(""); setPassword(""); }}>Cancelar</button></div></form>}
  </section>;
}
