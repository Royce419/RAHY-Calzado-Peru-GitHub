"use client";

import {useCallback, useEffect, useRef, useState, type FormEvent} from "react";
import {TEAM_FILE_EXTENSIONS, TEAM_MESSAGE_MAX_LENGTH, teamFileSize, validateTeamFile, type TeamSharedItem} from "../../../lib/team-files";
import styles from "./team-files.module.css";

type Feed = {items: TeamSharedItem[]; nextCursor: string | null; error?: string};
const endpoint = "/api/admin/team-files";

export default function TeamFiles() {
  const [items, setItems] = useState<TeamSharedItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);

  const load = useCallback(async (before?: string) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true); setError("");
    try {
      const response = await fetch(`${endpoint}${before ? `?before=${encodeURIComponent(before)}` : ""}`, {
        cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      });
      const data = await response.json() as Feed;
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el espacio del equipo.");
      if (controller.signal.aborted) return;
      setItems(previous => before ? [...previous, ...data.items.filter(item => !previous.some(old => old.id === item.id))] : data.items);
      setNextCursor(data.nextCursor);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudo cargar. Vuelve a intentarlo.");
    } finally {if (!controller.signal.aborted) setLoading(false);}
  }, []);

  useEffect(() => {void load(); return () => pending.current?.abort();}, [load]);

  async function share(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || loading) return;
    if (!message.trim() && !file) {setError("Escribe un mensaje o selecciona un archivo."); return;}
    if (file) {const issue = validateTeamFile(file); if (issue) {setError(issue); return;}}
    setSending(true); setError(""); setNotice("");
    try {
      const body = new FormData();
      body.set("message", message.trim());
      if (file) body.set("file", file);
      const response = await fetch(endpoint, {method: "POST", body, signal: AbortSignal.timeout(60000)});
      const data = await response.json() as {item: TeamSharedItem; error?: string};
      if (!response.ok) throw new Error(data.error || "No se pudo compartir el envío.");
      setItems(previous => [data.item, ...previous.filter(item => item.id !== data.item.id)]);
      setMessage(""); setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setNotice("Enviado al equipo. Tus compañeros pueden verlo al pulsar Actualizar.");
    } catch (cause) {setError(cause instanceof Error ? cause.message : "No se pudo enviar. Conservamos tu mensaje para que reintentes.");}
    finally {setSending(false);}
  }

  return <section className={styles.section} aria-labelledby="team-files-title">
    <div className={styles.heading}>
      <div><p>SOLO PARA EL EQUIPO</p><h2 id="team-files-title">Documentos y mensajes</h2></div>
      <button type="button" disabled={loading || sending} onClick={() => {setNotice(""); void load();}}>{loading ? "Cargando…" : "Actualizar"}</button>
    </div>
    <p className={styles.intro}>Comparte archivos, fotos e indicaciones con todo el equipo. Quedan guardados aquí, también después de la llamada.</p>
    <div className={styles.layout}>
      <form className={styles.form} onSubmit={share}>
        <label htmlFor="team-message">Mensaje o indicación<textarea id="team-message" rows={4} maxLength={TEAM_MESSAGE_MAX_LENGTH} value={message} disabled={sending} onChange={event => setMessage(event.target.value)} placeholder="Escribe para tus compañeros o acompaña el documento…" /></label>
        <span className={styles.counter}>{message.length}/{TEAM_MESSAGE_MAX_LENGTH}</span>
        <label htmlFor="team-attachment">Adjuntar archivo<input id="team-attachment" ref={fileInput} type="file" disabled={sending} accept={TEAM_FILE_EXTENSIONS.map(extension => `.${extension}`).join(",")} onChange={event => {
          const selected = event.target.files?.[0] || null;
          setFile(selected); setError(""); setNotice("");
          if (selected) {const issue = validateTeamFile(selected); if (issue) setError(issue);}
        }} /></label>
        <small>PDF, Word, Excel, presentaciones, imágenes, audio, video y ZIP. Máximo 20 MB por archivo.</small>
        {file && <div className={styles.selection}><span>{file.name} · {teamFileSize(file.size)}</span><button type="button" disabled={sending} onClick={() => {setFile(null); setError(""); if (fileInput.current) fileInput.current.value = "";}}>Quitar</button></div>}
        <button className={styles.primary} type="submit" disabled={sending || loading || (!message.trim() && !file)}>{sending ? "Enviando…" : "Enviar al equipo →"}</button>
        <small>Las descargas requieren una sesión del equipo activa. Este espacio es común a las tres salas.</small>
      </form>
      <div className={styles.feed} aria-busy={loading}>
        <h3>Compartido con el equipo</h3>
        {!items.length && !loading && !error && <p className={styles.empty}>Todavía no hay envíos. Comparte el primer documento o mensaje con tus compañeros.</p>}
        <ul className={styles.list}>{items.map(item => <li key={item.id} className={styles.item}>
          <div className={styles.meta}><strong>{item.authorName}</strong><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("es-PE", {timeZone: "America/Lima", dateStyle: "short", timeStyle: "short"})}</time></div>
          {item.message && <p className={styles.message}>{item.message}</p>}
          {item.fileName && <a className={styles.download} href={`${endpoint}?download=${encodeURIComponent(item.id)}`}>
            <span aria-hidden="true">↓</span><span><strong>{item.fileName}</strong><small>{teamFileSize(item.fileSize)} · Descargar archivo</small></span>
          </a>}
        </li>)}</ul>
        {nextCursor && <button type="button" disabled={loading || sending} onClick={() => void load(nextCursor)}>{loading ? "Cargando…" : "Ver envíos anteriores"}</button>}
      </div>
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <p className={styles.notice} role="status">{notice}</p>
  </section>;
}
