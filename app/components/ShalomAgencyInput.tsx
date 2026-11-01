"use client";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type InputHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { agencyValue, agencyFromValue, agencyDirectionsUrl, searchAgencies, type ShalomAgency } from "../../lib/shalom-agencies";
import ShalomAgencyMap from "./ShalomAgencyMap";
import styles from "./ShalomAgencyInput.module.css";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & { onValueChange: (value: string) => void };
function Pin() {
  return <svg viewBox="0 0 24 28" fill="none" aria-hidden="true"><path d="M21 10c0 7-9 16-9 16S3 17 3 10a9 9 0 1 1 18 0Z" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.8"/></svg>;
}
function AgencyPicker({ initialValue, onChoose, onClose }: { initialValue: string; onChoose: (value: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [query, setQuery] = useState(initialValue);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const results = useMemo(() => searchAgencies(query), [query]);
  const selected = results.find(agency => agency.id === selectedId) ?? null;
  const visible = showAll ? results : results.slice(0, 20);
  const select = useCallback((agency: ShalomAgency) => {
    search.current?.blur();
    setSelectedId(agency.id);
  }, []);
  useEffect(() => {
    dialog.current?.showModal();
    if (window.matchMedia("(min-width: 701px)").matches) search.current?.focus();
    const viewport = window.visualViewport;
    const updateViewport = () => {
      dialog.current?.style.setProperty("--agency-viewport-height", `${viewport?.height ?? window.innerHeight}px`);
      dialog.current?.style.setProperty("--agency-viewport-top", `${viewport?.offsetTop ?? 0}px`);
    };
    updateViewport();
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport);
    return () => {
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
    };
  }, []);
  function close() {
    dialog.current?.close();
    onClose();
  }
  function choose(value: string) {
    dialog.current?.close();
    onChoose(value);
  }
  function updateQuery(value: string) {
    setQuery(value); setSelectedId(null); setShowAll(false);
  }
  return createPortal(<dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <header className={styles.header}><div><small>ENVÍO POR SHALOM</small><h2 id={titleId}>Encuentra tu agencia</h2></div><button type="button" className={styles.close} onClick={close} aria-label="Cerrar buscador">×</button></header>
    <div className={styles.body} data-mobile-view={mobileView}>
      <section className={styles.sidebar} aria-label="Buscar agencias">
        <div className={styles.searchControls}>
        <div className={styles.search}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6" stroke="currentColor" strokeWidth="1.8"/><path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.8"/></svg><input ref={search} value={query} onChange={event => updateQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} enterKeyHint="search" placeholder="Departamento, distrito o agencia" aria-label="Buscar por departamento, distrito, nombre o dirección" maxLength={160}/>{query && <button type="button" onClick={() => { updateQuery(""); search.current?.focus(); }} aria-label="Limpiar búsqueda">×</button>}</div>
        <div className={styles.tab}><span>▤</span> Agencias Shalom <small aria-live="polite">{results.length} encontradas</small></div>
        <div className={styles.mobileViews} aria-label="Vista del buscador"><button type="button" aria-pressed={mobileView === "list"} onClick={() => setMobileView("list")}>Lista de agencias</button><button type="button" aria-pressed={mobileView === "map"} onClick={() => { search.current?.blur(); setMobileView("map"); }}>Ver mapa</button></div>
        </div>
        <div className={styles.results}>
          {!results.length && <p className={styles.empty}>No encontramos agencias con esa búsqueda. Prueba con la ciudad, distrito o una parte del nombre.</p>}
          {visible.map(agency => <button type="button" key={agency.id} className={`${styles.result} ${selectedId === agency.id ? styles.selected : ""}`} onClick={() => select(agency)} aria-pressed={selectedId === agency.id}>
            <span className={styles.pin}><Pin/></span><span className={styles.resultText}><b>{agency.name}</b><span>{agency.address}</span><small>{agency.location}</small></span><span className={styles.category}>{selectedId === agency.id ? "✓" : agency.category || "Agencia"}</span>
          </button>)}
          {!showAll && results.length > visible.length && <button type="button" className={styles.showAll} onClick={() => setShowAll(true)}>Ver todas ({results.length})</button>}
        </div>
        {selected && <div className={styles.details}><b>{selected.name}</b><p>{selected.address}</p>{selected.hours && <small>Horario informado por Shalom: {selected.hours}</small>}<a href={agencyDirectionsUrl(selected)} target="_blank" rel="noopener noreferrer">Cómo llegar ↗</a><button type="button" className={styles.confirm} onClick={() => choose(agencyValue(selected))}>Elegir esta agencia</button></div>}
      </section>
      <section className={styles.mapPanel} aria-label="Mapa de agencias Shalom"><ShalomAgencyMap agencies={results} selected={selected} onSelect={select} active={mobileView === "map"}/><span className={styles.mapHint}>Selecciona una agencia en la lista o en el mapa</span></section>
    </div>
    <footer className={styles.footer}><span>¿Tu agencia no aparece?</span><button type="button" disabled={query.trim().length < 3} onClick={() => choose(query.trim())}>Usar el texto escrito</button></footer>
  </dialog>, document.body);
}
export default function ShalomAgencyInput({ onValueChange, ...props }: Props) {
  const [open, setOpen] = useState(false);
  const [typedValue,setTypedValue]=useState(String(props.defaultValue??""));
  const value=String(props.value??typedValue);
  const selected=useMemo(()=>agencyFromValue(value),[value]);
  const detailsId=useId();
  function updateValue(next:string){setTypedValue(next);onValueChange(next);}
  return <>
    <span className={styles.field}><input placeholder="Empresa de transporte y agencia" minLength={3} maxLength={160} {...props} onChange={event => updateValue(event.target.value)} aria-describedby={[props["aria-describedby"],selected?detailsId:undefined].filter(Boolean).join(" ")||undefined} autoComplete="off"/><button type="button" onClick={() => setOpen(true)} className={styles.open} aria-label="Buscar agencias Shalom en el mapa" aria-haspopup="dialog" title="Buscar una agencia Shalom" disabled={props.disabled}><Pin/></button></span>
    {selected&&<span className={styles.chosenAgency} id={detailsId} role="group" aria-label="Agencia Shalom seleccionada"><strong>{selected.name}</strong><span className={styles.chosenAddress}>{selected.address}</span><span className={styles.chosenLocation}>{selected.location}</span>{selected.hours&&<span className={styles.chosenHours}>Horario informado por Shalom: {selected.hours}</span>}<a className={styles.directions} href={agencyDirectionsUrl(selected)} target="_blank" rel="noopener noreferrer" aria-label={`Cómo llegar a Shalom ${selected.name} en Google Maps`}>Cómo llegar ↗</a><small>Confirma la dirección de retiro antes de continuar.</small></span>}
    {open && <AgencyPicker initialValue={value} onChoose={value => { updateValue(value); setOpen(false); }} onClose={() => setOpen(false)}/>}
  </>;
}
