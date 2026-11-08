"use client";

import {useEffect, useRef, useState} from "react";
import type {CallRoom} from "../../../lib/call-rooms";
import styles from "./calls.module.css";

const domain = "meet.jit.si";
type MeetingApi = {addListener: (event: string, handler: () => void) => void; dispose: () => void};
type MeetingConstructor = new (domain: string, options: {
  roomName: string; parentNode: HTMLElement; width: string; height: string; lang: string;
  onload: () => void;
  userInfo: {displayName: string}; configOverwrite: Record<string, unknown>;
}) => MeetingApi;
declare global {interface Window {JitsiMeetExternalAPI?: MeetingConstructor}}

export default function CallCenter({rooms, initialName}: {rooms: CallRoom[]; initialName: string}) {
  const [selected, setSelected] = useState(rooms[0]);
  const [name, setName] = useState(initialName);
  const [meeting, setMeeting] = useState<{room: CallRoom; name: string; audioOnly: boolean} | null>(null);
  const [audioOnly, setAudioOnly] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const meetingSection = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!meeting || !container.current) return;
    let cancelled = false;
    let api: MeetingApi | undefined;
    let script: HTMLScriptElement | undefined;
    const timer = window.setTimeout(() => {
      if (!cancelled) setError("La sala está tardando en responder. Puedes salir y reintentar o abrirla en otra pestaña.");
    }, 30000);
    const fail = () => {
      window.clearTimeout(timer);
      if (!cancelled) setError("No se pudo cargar la videollamada. Revisa tu conexión o abre la sala en otra pestaña.");
    };
    const start = () => {
      if (cancelled || !container.current || !window.JitsiMeetExternalAPI) return;
      try {
        api = new window.JitsiMeetExternalAPI(domain, {
          roomName: meeting.room.roomName, parentNode: container.current, width: "100%", height: "100%", lang: "es",
          onload: () => {
            window.clearTimeout(timer);
            if (!cancelled) setStatus("Comprueba tu micrófono y cámara en la sala antes de entrar.");
          },
          userInfo: {displayName: meeting.name},
          configOverwrite: {startWithAudioMuted: true, startWithVideoMuted: true, startAudioOnly: meeting.audioOnly, prejoinConfig: {enabled: true}},
        });
        api.addListener("videoConferenceJoined", () => {if (!cancelled) {setStatus("Estás en la llamada."); setError("");}});
        api.addListener("errorOccurred", fail);
        api.addListener("readyToClose", () => {if (!cancelled) {setMeeting(null); setStatus("Saliste de la llamada.");}});
      } catch { fail(); }
    };
    meetingSection.current?.focus();
    if (window.JitsiMeetExternalAPI) start();
    else {
      script = document.createElement("script");
      script.src = `https://${domain}/external_api.js`;
      script.async = true;
      script.onload = start;
      script.onerror = fail;
      document.body.appendChild(script);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      api?.dispose();
      script?.remove();
    };
  }, [meeting]);

  async function copyAccess() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/admin-pedidos/llamadas`);
      setCopyStatus(`Acceso copiado. Indica al equipo que entre a «${selected.name}».`);
    } catch {setCopyStatus("No se pudo copiar. Comparte la dirección de esta página con tu equipo.");}
  }

  const currentRoom = meeting?.room || selected;
  return <>
    <div className={styles.layout}>
      <section className={styles.rooms} aria-labelledby="rooms-title">
        <p className={styles.eyebrow}>UN LUGAR PARA CADA CONVERSACIÓN</p>
        <h2 id="rooms-title">Salas del equipo</h2>
        <p>Para encontrarse, todos deben elegir la misma sala.</p>
        <div className={styles.roomList}>
          {rooms.map((room, index) => <button key={room.id} type="button" disabled={Boolean(meeting)} aria-pressed={selected.id === room.id}
            className={`${styles.room} ${selected.id === room.id ? styles.selected : ""}`}
            onClick={() => {setSelected(room); setCopyStatus("");}}>
            <span className={styles.roomIcon} aria-hidden="true">0{index + 1}</span>
            <span><strong>{room.name}</strong><small>{room.description}</small></span>
            <span aria-hidden="true">↗</span>
          </button>)}
        </div>
        <button className={styles.secondary} type="button" onClick={copyAccess}>Copiar acceso para el equipo</button>
        <p role="status">{copyStatus}</p>
      </section>
      <section className={styles.prejoin} aria-labelledby="join-title">
        <span className={styles.badge}>AUDIO · VIDEO · PANTALLA</span>
        <h2 id="join-title">{currentRoom.name}</h2>
        <p>Conversa por voz, enciende la cámara cuando la necesites o comparte tu pantalla desde los controles de la reunión.</p>
        <form onSubmit={event => {
          event.preventDefault();
          if (!name.trim() || meeting) return;
          setError(""); setStatus("Cargando sala…");
          setMeeting({room: selected, name: name.trim(), audioOnly});
        }}>
          <label className={styles.name}>Tu nombre<input value={name} onChange={event => setName(event.target.value)} required maxLength={80} disabled={Boolean(meeting)} autoComplete="name" placeholder="Cómo te verá el equipo" /></label>
          <label className={styles.checkbox}><input type="checkbox" checked={audioOnly} onChange={event => setAudioOnly(event.target.checked)} disabled={Boolean(meeting)} /> Entrar en modo solo audio</label>
          <button className={styles.primary} type="submit" disabled={Boolean(meeting)}>{meeting ? "Sala abierta abajo" : "Entrar a la sala →"}</button>
        </form>
        <p className={styles.hint}>Tu micrófono y cámara empiezan apagados. Usa audífonos para evitar el eco.</p>
      </section>
    </div>
    <aside className={styles.notice}>
      <strong>La primera persona inicia la reunión</strong>
      <p>Las llamadas funcionan con Jitsi Meet. El anfitrión debe abrir la sala e iniciar sesión en Jitsi para comenzar; después, el resto puede unirse. Si aparece «esperando al anfitrión», usa este acceso:</p>
      <a href={`https://${domain}/${currentRoom.roomName}`} target="_blank" rel="noopener noreferrer">Abrir {currentRoom.name} en Jitsi ↗</a>
      <p>Comparte el acceso a RAHY solo con el personal. El enlace directo de Jitsi permite entrar a quien lo tenga; el anfitrión puede activar una contraseña o la sala de espera desde Seguridad.</p>
    </aside>
    <p role="status" className={styles.status}>{status}</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {meeting && <section ref={meetingSection} tabIndex={-1} className={styles.meeting} aria-label={`Llamada: ${meeting.room.name}`}>
      <div className={styles.meetingHeader}><h2>{meeting.room.name}</h2><button type="button" onClick={() => {setMeeting(null); setError(""); setStatus("Saliste de la llamada.");}}>Salir de la sala</button></div>
      <div ref={container} className={styles.frame} />
      <p>Si el navegador lo solicita, permite el micrófono y la cámara. ¿No carga? <a href={`https://${domain}/${meeting.room.roomName}`} target="_blank" rel="noopener noreferrer">Abrir esta sala en otra pestaña ↗</a></p>
    </section>}
  </>;
}
