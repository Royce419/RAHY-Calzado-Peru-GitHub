"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import type {CallRoom} from "../../../lib/call-rooms";
import {callInvitationPath} from "../../../lib/call-invitations";
import {teamsMeetingUrl, type TeamMeeting} from "../../../lib/teams-meetings";
import styles from "./calls.module.css";

export default function CallCenter({rooms, isHost, initialRoomId}: {rooms: CallRoom[]; isHost: boolean; initialRoomId: string}) {
  const [selected, setSelected] = useState(rooms.find(room => room.id === initialRoomId) || rooms[0]);
  const [meetings, setMeetings] = useState<TeamMeeting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef<AbortController | null>(null);
  const current = meetings.find(meeting => meeting.roomId === selected.id);
  const draft = drafts[selected.id] ?? current?.meetingUrl ?? "";
  const dirty = draft.trim() !== (current?.meetingUrl || "");
  const available = Boolean(current?.available);

  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/calls", {cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])});
      const data = await response.json() as {meetings: TeamMeeting[]; error?: string};
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar las reuniones.");
      if (!controller.signal.aborted) {setMeetings(data.meetings); setLoaded(true);}
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "No se pudieron cargar las reuniones. Reintenta.");
    } finally {if (!controller.signal.aborted) setLoading(false);}
  }, []);
  useEffect(() => {void refresh(); return () => pending.current?.abort();}, [refresh]);

  async function save(remove = false) {
    if (!isHost || saving || loading || !loaded) return;
    const meetingUrl = remove ? "" : teamsMeetingUrl(draft);
    if (meetingUrl === null) {setError("Pega el enlace completo de la reunión que copiaste en Microsoft Teams."); return;}
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/owner/calls", {method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({roomId: selected.id, meetingUrl, version: current?.version || 0}), signal: AbortSignal.timeout(20000)});
      const data = await response.json() as {meeting: TeamMeeting; error?: string};
      if (!response.ok) throw new Error(data.error || "No se pudo guardar el enlace.");
      setMeetings(previous => [...previous.filter(item => item.roomId !== selected.id), data.meeting]);
      setDrafts(previous => {const next = {...previous}; delete next[selected.id]; return next;});
      setNotice(remove ? "Enlace retirado de RAHY. Esto no termina la reunión que siga abierta en Teams." : `Reunión publicada en «${selected.name}». Ya puedes copiar la invitación para el equipo.`);
    } catch (cause) {setError(cause instanceof Error ? cause.message : "No se pudo guardar. Conservamos el enlace para que reintentes.");}
    finally {setSaving(false);}
  }

  async function copyInvitation() {
    if (!available || dirty || saving) return;
    try {
      await navigator.clipboard.writeText(`Te invito a una reunión del equipo RAHY en Microsoft Teams.\nSala: ${selected.name}\nAnfitrión: el propietario de RAHY.\nEntra con tu cuenta del equipo y pulsa «Unirse en Teams».\n${window.location.origin}${callInvitationPath(selected.id)}`);
      setNotice(`Invitación a «${selected.name}» copiada. Puedes pegarla en Documentos y mensajes para compartirla con el equipo.`);
    } catch {setError("No se pudo copiar. Usa «Copiar dirección del enlace» sobre el enlace de invitación.");}
  }

  return <>
    <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>REUNIONES DEL EQUIPO</p><h2>Ahora nos reunimos en Microsoft Teams</h2></div>
      <button className={styles.secondary} type="button" disabled={loading || saving} onClick={() => {setNotice(""); void refresh();}}>{loading ? "Cargando reuniones…" : "Actualizar reuniones"}</button>
    </div>
    <div className={styles.layout}>
      <section className={styles.rooms} aria-labelledby="rooms-title">
        <h2 id="rooms-title">Salas del equipo</h2>
        <p>Elige la sala de tu invitación. Cada sala puede tener su propia reunión de Teams.</p>
        <div className={styles.roomList}>{rooms.map((room, index) => <button key={room.id} type="button" disabled={saving}
          aria-pressed={selected.id === room.id} className={`${styles.room} ${selected.id === room.id ? styles.selected : ""}`}
          onClick={() => {setSelected(room); setNotice("");}}>
          <span className={styles.roomIcon} aria-hidden="true">0{index + 1}</span>
          <span><strong>{room.name}</strong><small>{room.description}</small><small>{loading ? "Consultando enlace…" : meetings.some(item => item.roomId === room.id && item.available) ? "Enlace de Teams publicado" : loaded ? "Sin reunión publicada" : "Enlace sin verificar"}</small></span>
          <span aria-hidden="true">↗</span>
        </button>)}</div>
        <p className={styles.hint}>Los documentos y mensajes siguen disponibles en RAHY. La llamada se abre en Teams, en su aplicación o en otra pestaña.</p>
      </section>
      <section className={styles.prejoin} aria-labelledby="join-title">
        <span className={styles.badge}>MICROSOFT TEAMS</span><h2 id="join-title">{selected.name}</h2>
        {isHost ? <>
          <strong className={styles.role}>Tu cuenta: propietario · Organizador en RAHY</strong>
          <ol className={styles.hostSteps}>
            <li>Abre Teams con tu cuenta de Microsoft. En Reunirse o Calendario, crea una reunión y copia su enlace.</li>
            <li>Pega el enlace aquí y guárdalo para que el equipo pueda unirse desde esta sala.</li>
            <li>Entra en Teams con la misma cuenta con la que creaste la reunión y comparte la invitación con tus compañeros.</li>
          </ol>
          <a className={styles.hostStart} href={`/api/owner/calls/start?sala=${selected.id}`} target="_blank" rel="noopener noreferrer">1. Abrir Teams para crear reunión ↗</a>
          <form onSubmit={event => {event.preventDefault(); void save();}} className={styles.meetingForm}>
            <label className={styles.name}>Enlace de la reunión de Teams<input type="url" required maxLength={4096} value={draft} disabled={saving || loading || !loaded}
              onChange={event => setDrafts(previous => ({...previous, [selected.id]: event.target.value}))} placeholder="https://teams.live.com/meet/…" autoComplete="off" /></label>
            <button className={styles.primary} disabled={saving || loading || !loaded || !draft.trim()} type="submit">{saving ? "Guardando…" : "2. Guardar enlace para el equipo"}</button>
          </form>
          {dirty && <p className={styles.hint}>Tienes cambios sin guardar. Guarda el enlace antes de copiar la invitación.</p>}
          {available && <div className={styles.hostAccess}>
            <a className={styles.hostAction} href={`/api/admin/calls/join?sala=${selected.id}`} target="_blank" rel="noopener noreferrer">Abrir reunión guardada en Teams ↗</a>
            <button className={styles.secondary} disabled={saving || dirty} type="button" onClick={copyInvitation}>3. Copiar invitación al equipo</button>
            {!dirty && <a className={styles.invitationLink} href={callInvitationPath(selected.id)} target="_blank" rel="noopener noreferrer">Enlace de invitación a «{selected.name}» ↗</a>}
            <button className={styles.removeLink} disabled={saving || loading} type="button" onClick={() => void save(true)}>Retirar enlace de RAHY</button>
          </div>}
        </> : <>
          <p>El propietario crea la reunión en Teams y publica el enlace aquí. Al entrar, sigue las opciones de acceso y sala de espera que haya configurado en Teams.</p>
          {available ? <a className={styles.hostStart} href={`/api/admin/calls/join?sala=${selected.id}`} target="_blank" rel="noopener noreferrer">Unirse en Teams ↗</a>
            : <p className={styles.waiting}>{loading ? "Buscando la reunión del equipo…" : loaded ? "El propietario todavía no ha publicado una reunión para esta sala. Cuando te avise, pulsa Actualizar reuniones." : "No pudimos verificar el enlace de esta sala. Pulsa Actualizar reuniones para reintentar."}</p>}
        </>}
        <p className={styles.hint}>{isHost ? "Entra en Teams con la misma cuenta Microsoft con la que creaste la reunión. El acceso de propietario de RAHY no inicia sesión en Microsoft por ti." : "Si Teams muestra una sala de espera, aguarda la admisión del organizador."}</p>
      </section>
    </div>
    <p role="status" className={styles.status}>{notice}</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <aside className={styles.notice}><strong>Un espacio interno para coordinarse</strong>
      <p>Las invitaciones de RAHY requieren una cuenta del equipo. En Teams, el organizador controla quién entra mediante sus opciones de reunión. Comparte los enlaces solo con el personal.</p>
      <p>RAHY guarda el enlace de acceso; no comprueba si la llamada está activa ni termina reuniones de Teams al retirar el enlace.</p>
    </aside>
  </>;
}
