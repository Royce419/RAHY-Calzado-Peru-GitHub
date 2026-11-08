"use client";

import {useEffect, useRef, useState} from "react";
import type {CallRoom} from "../../../lib/call-rooms";
import {callErrorFeedback, type CallFeedback} from "../../../lib/call-feedback";
import {callInvitationPath} from "../../../lib/call-invitations";
import styles from "./calls.module.css";

const domain = "meet.jit.si";
type MeetingApi = {addListener: (event: string, handler: (data: unknown) => void) => void; dispose: () => void};
type MeetingConstructor = new (domain: string, options: {
  roomName: string; parentNode: HTMLElement; width: string; height: string; lang: string;
  onload: () => void;
  userInfo: {displayName: string}; configOverwrite: Record<string, unknown>;
}) => MeetingApi;
declare global {interface Window {JitsiMeetExternalAPI?: MeetingConstructor}}

export default function CallCenter({rooms, initialName, isHost, initialRoomId}: {rooms: CallRoom[]; initialName: string; isHost: boolean; initialRoomId: string}) {
  const [selected, setSelected] = useState(rooms.find(room => room.id === initialRoomId) || rooms[0]);
  const [name, setName] = useState(initialName);
  const [meeting, setMeeting] = useState<{room: CallRoom; name: string; audioOnly: boolean} | null>(null);
  const [audioOnly, setAudioOnly] = useState(false);
  const [feedback, setFeedback] = useState<CallFeedback | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const meetingSection = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!meeting || !container.current) return;
    let cancelled = false;
    let api: MeetingApi | undefined;
    let script: HTMLScriptElement | undefined;
    let progressObserved = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) setFeedback({kind: "info", message: "La sala está tardando en responder. Puedes abrirla en otra pestaña. Si está esperando al anfitrión, el propietario debe iniciar la reunión."});
    }, 30000);
    const fail = () => {
      window.clearTimeout(timer);
      if (!cancelled) setFeedback({kind: "error", message: "No se pudo cargar la videollamada. Revisa tu conexión o abre la sala en otra pestaña."});
    };
    const start = () => {
      if (cancelled || !container.current || !window.JitsiMeetExternalAPI) return;
      try {
        api = new window.JitsiMeetExternalAPI(domain, {
          roomName: meeting.room.roomName, parentNode: container.current, width: "100%", height: "100%", lang: "es",
          onload: () => {
            window.clearTimeout(timer);
            if (!cancelled && !progressObserved) setFeedback({kind: "info", message: "Sala cargada. Comprueba tus dispositivos. Si Jitsi espera al anfitrión, espera a que el propietario inicie la reunión."});
          },
          userInfo: {displayName: meeting.name},
          configOverwrite: {startWithAudioMuted: true, startWithVideoMuted: true, startAudioOnly: meeting.audioOnly, prejoinConfig: {enabled: true}},
        });
        api.addListener("videoConferenceJoined", () => {
          window.clearTimeout(timer);
          progressObserved = true;
          if (!cancelled) setFeedback({kind: "info", message: "Estás en la llamada."});
        });
        api.addListener("errorOccurred", event => {
          const next = callErrorFeedback(event, isHost);
          if (!cancelled && next) {
            window.clearTimeout(timer);
            progressObserved = true;
            setFeedback(next);
          }
        });
        api.addListener("readyToClose", () => {if (!cancelled) {setMeeting(null); setFeedback({kind: "info", message: "Saliste de la llamada."});}});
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
  }, [meeting, isHost]);

  async function copyAccess() {
    try {
      const invitationUrl = `${window.location.origin}${callInvitationPath(selected.id)}`;
      await navigator.clipboard.writeText(`Te invito a una reunión del equipo RAHY.\nSala: ${selected.name}\nAnfitrión: el propietario de RAHY.\nEntra con tu cuenta del equipo y pulsa «Unirse a la sala».\n${invitationUrl}`);
      setCopyStatus(`Invitación a «${selected.name}» copiada. Puedes pegarla en Documentos y mensajes para compartirla con el equipo.`);
    } catch {setCopyStatus("No se pudo copiar. Copia el enlace de invitación que aparece junto a los controles de anfitrión.");}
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
        <p className={styles.hint}>{isHost ? "Tú inicias la reunión y compartes la invitación con tus compañeros." : "El propietario es el anfitrión. Entra a la sala que él te indique."}</p>
      </section>
      <section className={styles.prejoin} aria-labelledby="join-title">
        <span className={styles.badge}>AUDIO · VIDEO · PANTALLA</span>
        <h2 id="join-title">{currentRoom.name}</h2>
        {isHost ? <div className={styles.hostAccess}>
          <strong>Tu cuenta: propietario · Anfitrión de RAHY</strong>
          <ol className={styles.hostSteps}>
            <li><b>Inicia la sala.</b> Se abrirá Jitsi en otra pestaña. Completa su inicio de sesión y mantén esa pestaña abierta.</li>
            <li><b>Invita al equipo.</b> Copia la invitación de esta sala y compártela con tus compañeros.</li>
            <li><b>Recibe a tus compañeros.</b> Ellos entran desde RAHY; puedes usar la sala de espera o una contraseña en Jitsi.</li>
          </ol>
          <a className={styles.hostStart} href={`/api/owner/calls/start?sala=${selected.id}`} target="_blank" rel="noopener noreferrer">1. Iniciar sala ↗</a>
          <button className={styles.secondary} type="button" onClick={copyAccess}>2. Copiar invitación al equipo</button>
          <div className={styles.inviteLink}><a href={callInvitationPath(selected.id)} target="_blank" rel="noopener noreferrer">Enlace de invitación a «{selected.name}» ↗</a></div>
          <small>La invitación exige una cuenta del equipo. Si no puedes copiarla con el botón, usa «Copiar dirección del enlace» sobre este acceso.</small>
          <p role="status">{copyStatus}</p>
        </div> : <>
        <p>El propietario inicia la reunión. Tú puedes unirte con audio, cámara o pantalla compartida.</p>
        <form onSubmit={event => {
          event.preventDefault();
          if (!name.trim() || meeting) return;
          setFeedback({kind: "info", message: "Cargando sala…"});
          setMeeting({room: selected, name: name.trim(), audioOnly});
        }}>
          <label className={styles.name}>Tu nombre<input value={name} onChange={event => setName(event.target.value)} required maxLength={80} disabled={Boolean(meeting)} autoComplete="name" placeholder="Cómo te verá el equipo" /></label>
          <label className={styles.checkbox}><input type="checkbox" checked={audioOnly} onChange={event => setAudioOnly(event.target.checked)} disabled={Boolean(meeting)} /> Entrar en modo solo audio</label>
          <button className={styles.primary} type="submit" disabled={Boolean(meeting)}>{meeting ? "Sala abierta abajo" : "Unirse a la sala →"}</button>
        </form>
        <p className={styles.hint}>Tu micrófono y cámara empiezan apagados. Usa audífonos para evitar el eco.</p>
        </>}
      </section>
    </div>
    <aside className={styles.notice}>
      <strong>{isHost ? "Tú organizas; el equipo se une" : "El propietario es el anfitrión"}</strong>
      <p>{isHost ? "Inicia primero la sala en Jitsi y después comparte la invitación. Abrir Jitsi no confirma que la reunión haya empezado: completa su inicio de sesión antes de invitar. Participa desde esa pestaña para evitar conectar tu micrófono dos veces."
        : "Si aparece «esperando al anfitrión», la sala está cargada: falta que el propietario inicie la reunión. Espera su aviso; no necesitas iniciar sesión como moderador."}</p>
      <p>Comparte el acceso a RAHY solo con el personal. El enlace directo de Jitsi permite entrar a quien lo tenga; el anfitrión puede activar una contraseña o la sala de espera desde Seguridad.</p>
    </aside>
    <p role={feedback?.kind === "error" ? "alert" : "status"} className={feedback?.kind === "error" ? styles.error : styles.status}>{feedback?.message}</p>
    {meeting && <section ref={meetingSection} tabIndex={-1} className={styles.meeting} aria-label={`Llamada: ${meeting.room.name}`}>
      <div className={styles.meetingHeader}><h2>{meeting.room.name}</h2><div className={styles.meetingActions}>
        <button type="button" onClick={() => {setMeeting(null); setFeedback({kind: "info", message: "Saliste de la llamada."});}}>Salir de la sala</button>
      </div></div>
      <div ref={container} className={styles.frame} />
      <p>Si el navegador lo solicita, permite el micrófono y la cámara. ¿No carga? <a href={`https://${domain}/${meeting.room.roomName}`} target="_blank" rel="noopener noreferrer">Abrir esta sala en otra pestaña ↗</a></p>
    </section>}
  </>;
}
