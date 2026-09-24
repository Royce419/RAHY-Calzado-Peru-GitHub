"use client";

import { useRef, useState } from "react";
import "./text-search.css";

export default function TextSearchButton({ query, onSearch }: { query: string; onSearch: (query: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(query);
  const [open, setOpen] = useState(false);

  return <>
    <button type="button" className="textSearchToggle" aria-label="Buscar por texto" title="Buscar por texto" aria-haspopup="dialog" aria-expanded={open} aria-controls="store-text-search" onClick={() => {
      setDraft(query);
      dialog.current?.showModal();
      setOpen(true);
      input.current?.focus({ preventScroll: true });
    }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
    </button>
    <dialog ref={dialog} id="store-text-search" className="textSearchDialog" aria-labelledby="text-search-title" onClose={() => setOpen(false)} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); dialog.current?.close(); } }} onClick={(event) => {
      if (event.target === event.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current?.close();
      }
    }}>
      <div className="textSearchHeading"><h2 id="text-search-title">Encuentra tu calzado</h2><button type="button" aria-label="Cerrar búsqueda" onClick={() => dialog.current?.close()}>×</button></div>
      <p>Busca en todo el catálogo por modelo, código o color.</p>
      <form role="search" onSubmit={(event) => { event.preventDefault(); dialog.current?.close(); onSearch(draft.trim()); }}>
        <label htmlFor="text-search-query">Modelo, código o color</label>
        <div className="textSearchField">
          <input ref={input} autoFocus id="text-search-query" type="search" enterKeyHint="search" placeholder="Ej. ROBOT, 325 o negro" value={draft} onChange={(event) => setDraft(event.target.value)}/>
          {draft && <button type="button" aria-label="Limpiar búsqueda" onClick={() => { setDraft(""); input.current?.focus(); }}>×</button>}
        </div>
        <button className="textSearchSubmit" type="submit">{draft.trim() ? "Ver resultados" : "Ver todo el catálogo"} <span aria-hidden="true">→</span></button>
      </form>
    </dialog>
  </>;
}
