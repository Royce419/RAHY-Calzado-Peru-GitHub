"use client";
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {SALES_MAILBOX_DISPLAY, type SalesMailPreview, type SalesMailMessage} from "../../../lib/sales-mail";
import styles from "./mail.module.css";

type InboxData = {configured: boolean; connected: boolean; accountEmail?: string; messages?: SalesMailPreview[]; nextPageToken?: string; error?: string};
const connectionNotice: Record<string, string> = {connected: "Gmail conectado. La bandeja muestra únicamente los mensajes dirigidos al correo de ventas.", cancelled: "Cancelaste la autorización de Google. Puedes volver a conectar Gmail.", expired: "La conexión venció. Vuelve a conectar Gmail desde esta página.", failed: "Google no permitió completar la conexión. Revisa los permisos de lectura y la configuración de Gmail.", configuration: "Falta configurar la conexión con Gmail en el servidor."};
const date = (value: string) => value ? new Date(value).toLocaleString("es-PE", {timeZone: "America/Lima", dateStyle: "short", timeStyle: "short"}) : "Sin fecha";
const time = (value: Date | null) => value ? value.toLocaleTimeString("es-PE", {timeZone: "America/Lima", hour: "2-digit", minute: "2-digit"}) : "";
function sender(value: string) {
  const clean = value.trim(), match = clean.match(/^(?:"?([^"<]+)"?\s*)?<([^<>]+)>$/);
  if (match) return {name: match[1]?.trim() || match[2], email: match[2].trim()};
  return clean.includes("@") ? {name: clean.split("@")[0], email: clean} : {name: clean || "Remitente no disponible", email: ""};
}

export default function SalesInbox({connectionStatus}: {connectionStatus: string}) {
  const [data, setData] = useState<InboxData | null>(null), [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [notice, setNotice] = useState(connectionNotice[connectionStatus] || "");
  const [message, setMessage] = useState<SalesMailMessage | null>(null);
  const [reading, setReading] = useState(false), [readingError, setReadingError] = useState("");
  const [reconnect, setReconnect] = useState(false);
  const [query, setQuery] = useState(""), [filter, setFilter] = useState<"all" | "unread">("all");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const pending = useRef<AbortController | null>(null), pendingMessage = useRef<AbortController | null>(null);

  const load = useCallback(async (page = "") => {
    pending.current?.abort(); const controller = new AbortController(); pending.current = controller;
    try {
      const response = await fetch(`/api/owner/mail${page ? `?page=${encodeURIComponent(page)}` : ""}`, {cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)])});
      const value = await response.json() as InboxData;
      if (!response.ok) {if (response.status === 401) setReconnect(true); throw new Error(value.error || "No se pudo cargar el correo.");}
      if (!controller.signal.aborted) {
        setData(previous => page ? {...value, messages: [...(previous?.messages || []), ...(value.messages || []).filter(item => !previous?.messages?.some(old => old.id === item.id))]} : value);
        setReconnect(false); setLastUpdated(new Date());
      }
    } catch (cause) {if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudo consultar Gmail.");}
    finally {if (!controller.signal.aborted) setLoading(false);}
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {if (active) void load();});
    return () => {active = false; pending.current?.abort(); pendingMessage.current?.abort();};
  }, [load]);
  function reload(page = "") {setLoading(true); setError(""); void load(page);}
  async function connect() {
    if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch("/api/owner/mail/connect", {method: "POST", signal: AbortSignal.timeout(20000)});
      const value = await response.json().catch(() => ({error: "No se pudo iniciar la conexión con Gmail. Inténtalo de nuevo."})) as {authorizationUrl?: string; error?: string};
      if (!response.ok || !value.authorizationUrl) throw new Error(value.error || "No se pudo iniciar la conexión con Gmail.");
      const target = new URL(value.authorizationUrl);
      if (target.origin !== "https://accounts.google.com") throw new Error("La dirección de autorización no es válida.");
      window.location.assign(target.toString());
    } catch (cause) {setError(cause instanceof Error ? cause.message : "No se pudo iniciar la conexión con Gmail."); setBusy(false);}
  }

  async function open(preview: SalesMailPreview) {
    pendingMessage.current?.abort(); const controller = new AbortController(); pendingMessage.current = controller;
    setReading(true); setReadingError(""); setMessage(null);
    try {
      const response = await fetch(`/api/owner/mail?ticket=${encodeURIComponent(preview.ticket)}`, {cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)])});
      const value = await response.json() as {message?: SalesMailMessage; error?: string};
      if (!response.ok || !value.message) {if (response.status === 401) setReconnect(true); throw new Error(value.error || "No se pudo abrir el mensaje.");}
      if (!controller.signal.aborted) setMessage(value.message);
    } catch (cause) {if (!controller.signal.aborted) setReadingError(cause instanceof Error ? cause.message : "No se pudo abrir el mensaje.");}
    finally {if (!controller.signal.aborted) setReading(false);}
  }
  async function disconnect() {
    if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch("/api/owner/mail", {method: "DELETE", signal: AbortSignal.timeout(20000)});
      const value = await response.json() as {error?: string};
      if (!response.ok) throw new Error(value.error || "No se pudo desconectar Gmail.");
      pending.current?.abort(); pendingMessage.current?.abort();
      setData({configured: true, connected: false}); setMessage(null); setReading(false); setLoading(false); setReconnect(false);
      setNotice("Gmail desconectado de RAHY. Tus mensajes siguen en Google.");
    } catch (cause) {setError(cause instanceof Error ? cause.message : "No se pudo desconectar Gmail.");}
    finally {setBusy(false);}
  }

  const visibleMessages = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es");
    return (data?.messages || []).filter(item => filter === "all" || item.unread).filter(item => !term || `${item.from} ${item.subject} ${item.snippet}`.toLocaleLowerCase("es").includes(term));
  }, [data?.messages, filter, query]);
  const unread = data?.messages?.filter(item => item.unread).length || 0;

  return <>
    <section className={styles.connection}>
      <div><strong>{data?.connected ? "Gmail conectado" : `Conecta ${SALES_MAILBOX_DISPLAY}`}</strong><p>{data?.accountEmail ? `Cuenta conectada: ${data.accountEmail}` : "Elige esta cuenta en Google para revisar los mensajes del negocio."}</p></div>
      <div className={styles.actions}>
        {(data?.configured || reconnect) && <button className={styles.primary} type="button" onClick={() => void connect()} disabled={busy}>{data?.connected || reconnect ? "Volver a conectar Gmail" : "Conectar Gmail"}</button>}
        <button type="button" disabled={loading || busy} onClick={() => reload()}>{loading ? "Consultando…" : "Actualizar bandeja"}</button>
        {data?.connected && <button type="button" disabled={busy} onClick={() => void disconnect()}>Desconectar de RAHY</button>}
      </div>
      {data && !data.configured && <p className={styles.setup}>La conexión con Google todavía no está configurada en el servidor. El correo público del pie de página sigue disponible.</p>}
      <p className={styles.explanation}>Google solicita permiso de lectura sobre la cuenta Gmail elegida. RAHY filtra los mensajes para {SALES_MAILBOX_DISPLAY} y no solicita permiso para enviar, borrar o marcar correos como leídos. Los adjuntos se consultan en Gmail.</p>
    </section>
    {notice && <p className={styles.notice} role="status">{notice}</p>}{error && <p className={styles.error} role="alert">{error}</p>}
    <div className={styles.layout}>
      <section className={styles.inbox} aria-labelledby="inbox-title" aria-busy={loading}>
        <div className={styles.inboxHeading}><div><h2 id="inbox-title">Mensajes recibidos</h2><p>{data?.connected ? `${data.messages?.length || 0} cargados · ${unread} sin leer` : "Bandeja de ventas"}</p></div>{lastUpdated && <span>Actualizado {time(lastUpdated)}</span>}</div>
        {data?.connected && <div className={styles.tools}>
          <label><span>Buscar en los mensajes cargados</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar remitente, asunto o texto" /></label>
          <div className={styles.filters} aria-label="Filtrar mensajes"><button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Todos</button><button type="button" aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>No leídos <b>{unread}</b></button></div>
        </div>}
        {!data?.connected && <p className={styles.empty}>Conecta Gmail para consultar los mensajes de ventas. Este acceso no crea el buzón ni configura reenvíos.</p>}
        {data?.connected && !data.messages?.length && <p className={styles.empty}>No encontramos mensajes dirigidos a {SALES_MAILBOX_DISPLAY} en esta cuenta. Comprueba que conectaste el Gmail correcto.</p>}
        {data?.connected && Boolean(data.messages?.length) && !visibleMessages.length && <p className={styles.empty}>No hay mensajes que coincidan con este filtro.</p>}
        <ul>{visibleMessages.map(item => {const contact = sender(item.from); return <li key={item.id}><button type="button" disabled={busy} onClick={() => void open(item)} className={message?.id === item.id ? styles.selected : ""}>
          <span className={styles.messageTop}><span className={styles.sender}>{item.unread && <i aria-label="Sin leer" />}<b>{contact.name}</b>{contact.email && <em>{contact.email}</em>}</span><time dateTime={item.date}>{date(item.date)}</time></span>
          <strong className={styles.subject}>{item.subject}</strong><small>{item.snippet || "Sin vista previa disponible."}</small>
        </button></li>;})}</ul>
        {data?.nextPageToken && <button type="button" disabled={loading || busy} onClick={() => reload(data.nextPageToken)}>{loading ? "Cargando…" : "Ver mensajes anteriores"}</button>}
      </section>
      <section className={styles.reader} aria-labelledby="message-title" aria-busy={reading}>
        <h2 id="message-title">{message?.subject || "Lectura del mensaje"}</h2>
        {reading && <p role="status">Abriendo mensaje…</p>}{readingError && <p className={styles.error} role="alert">{readingError}</p>}
        {!reading && !readingError && !message && <p className={styles.empty}>Selecciona un mensaje para revisarlo aquí.</p>}
        {message && <><div className={styles.details}><p><b>De:</b> {message.from}</p><p><b>Para:</b> {message.to}</p><p><b>Fecha:</b> {date(message.date)}</p></div>
          <pre className={styles.body}>{message.text}</pre>
          {message.attachments.length > 0 && <div className={styles.attachments}><h3>Adjuntos</h3><ul>{message.attachments.map((file, index) => <li key={index}>{file.name}</li>)}</ul><p>Abre el mensaje en Gmail para descargar sus adjuntos.</p></div>}
          <a href={message.gmailUrl} target="_blank" rel="noopener noreferrer">Abrir este mensaje en Gmail ↗</a>
        </>}
      </section>
    </div>
  </>;
}
