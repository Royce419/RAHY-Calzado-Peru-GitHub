/**
 * FUNCIÓN PRINCIPAL: Agrega colores con foto a un modelo ya publicado; los colores actuales no cambian.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import {useEffect, useRef, useState, type FormEvent} from "react";
import PhotoEditor from "./PhotoEditor";
import {MAX_PUBLISHED_COLORS, type PublishedProduct} from "../../../lib/dynamic-catalog";
import {notifyCatalogChanged} from "../../../lib/catalog-sync";

type NewColor = {id: string; file: File; preview: string; name: string; hex: string};

export default function AddColors({product, onSaved, onClose}: {product: PublishedProduct; onSaved: (products: PublishedProduct[]) => void; onClose: () => void}) {
  const [colors, setColors] = useState<NewColor[]>([]), [pending, setPending] = useState<File[]>([]);
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const previews = useRef(new Set<string>());
  useEffect(() => {const urls = previews.current; return () => urls.forEach(url => URL.revokeObjectURL(url));}, []);
  const room = Math.min(10, MAX_PUBLISHED_COLORS - product.colors.length) - colors.length;

  function choose(files: File[]) {
    const valid = files.filter(file => file.size > 0 && file.size <= 10 * 1024 * 1024 && ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    if (valid.length > room) {setError(room > 0 ? `Puedes agregar ${room} ${room === 1 ? "color" : "colores"} más en esta vez.` : "Ya no se pueden agregar más colores a este modelo."); return;}
    setError(valid.length === files.length ? "" : "Sube fotos JPG, PNG o WEBP de hasta 10 MB.");
    setPending(valid);
  }
  function apply(file: File) {
    const preview = URL.createObjectURL(file); previews.current.add(preview);
    setColors(current => [...current, {id: crypto.randomUUID(), file, preview, name: "", hex: "#111111"}]);
    setConfirmed(false); setPending(current => current.slice(1));
  }
  function update(id: string, change: Partial<NewColor>) {setConfirmed(false); setColors(current => current.map(color => color.id === id ? {...color, ...change} : color));}
  function remove(id: string) {setConfirmed(false); setColors(current => current.filter(color => color.id !== id));}

  async function submit(event: FormEvent) {
    event.preventDefault(); if (!colors.length || !confirmed || busy || pending.length) return;
    setBusy(true); setError("");
    const form = new FormData();
    form.set("productId", String(product.id));
    form.set("data", JSON.stringify({colors: colors.map(({name, hex}) => ({name, hex})), whiteBackgroundConfirmed: confirmed}));
    colors.forEach(color => form.append("photos", color.file));
    try {
      const response = await fetch("/api/owner/catalog/colors", {method: "POST", body: form});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "No se pudieron agregar los colores.");
      if (result.products) onSaved(result.products);
      notifyCatalogChanged(); onClose();
    } catch (cause) {setError((cause as Error).message);} finally {setBusy(false);}
  }

  return <form className="catalogAddColors" onSubmit={submit} aria-label={`Agregar colores a ${product.model}`}>
    <p>Tiene {product.colors.length} {product.colors.length === 1 ? "color" : "colores"}: {product.colors.map(color => color.name).join(", ")}. Los nuevos se agregan al final y los actuales no cambian.</p>
    {error && <p className="catalogError" role="alert">{error}</p>}
    <label className="catalogUpload">Seleccionar fotos de los colores nuevos<input type="file" multiple disabled={busy || Boolean(pending.length) || room <= 0} accept="image/jpeg,image/png,image/webp" onChange={e => {const files = Array.from(e.target.files || []); e.target.value = ""; choose(files);}}/></label>
    {pending.length > 0 && <PhotoEditor key={`${pending[0].name}-${pending.length}`} file={pending[0]} onApply={apply} onCancel={() => setPending(current => current.slice(1))}/>}
    {colors.length > 0 && <div className="catalogAddColorsGrid">{colors.map((color, index) => <article key={color.id}>
      {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) */}
      <img src={color.preview} alt={`Color nuevo ${color.name || index + 1}`}/>
      <div className="catalogColor"><label>Nombre del color<input required maxLength={60} value={color.name} placeholder="Ej.: Azul marino" onChange={e => update(color.id, {name: e.target.value})}/></label><label>Tono<input aria-label={`Tono del color nuevo ${index + 1}`} type="color" value={color.hex} onChange={e => update(color.id, {hex: e.target.value})}/></label></div>
      <button type="button" className="catalogRemove" disabled={busy} onClick={() => remove(color.id)}>Quitar</button>
    </article>)}</div>}
    <label className="catalogFeaturedToggle"><input type="checkbox" checked={confirmed} disabled={!colors.length} onChange={e => setConfirmed(e.target.checked)}/>Revisé las fotos: fondo blanco, calzado completo y colores correctos.</label>
    <div className="catalogManageActions"><button type="submit" disabled={!colors.length || !confirmed || busy || Boolean(pending.length)}>{busy ? "Guardando…" : `Agregar ${colors.length || ""} ${colors.length === 1 ? "color" : "colores"}`.replace(/\s+/g, " ")}</button><button type="button" disabled={busy} onClick={onClose}>Cancelar</button></div>
  </form>;
}
