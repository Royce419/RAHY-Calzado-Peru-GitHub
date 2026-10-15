/**
 * FUNCIÓN PRINCIPAL: Formulario para publicar calzados con código, precios, fotos y variantes o modelos distintos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { catalogCategories, type PublishedProduct } from "../../../lib/dynamic-catalog";
import {chooseCatalogCover, duplicateCatalogFields} from "../../../lib/catalog-draft";
import ProductManagement from "./ProductManagement";
import PhotoEditor from "./PhotoEditor";

type Fields = {model: string; code: string; gender: "Hombre" | "Dama"; category: string; originalPrice: string; price: string; description: string};
type Photo = Fields & {id: string; file: File; original: File; preview: string; name: string; hex: string};
const empty = (): Fields => ({model: "", code: "", gender: "Hombre", category: "Sport", originalPrice: "", price: "", description: ""});
function ModelFields({value, change}: {value: Fields; change: (fields: Partial<Fields>) => void}) {
  return <div className="catalogFields">
    <label>Nombre del calzado<input required maxLength={120} value={value.model} onChange={e => change({model: e.target.value})} placeholder="Ej.: TUNDRA"/></label>
    <label>Código<input required maxLength={30} value={value.code} onChange={e => change({code: e.target.value})} placeholder="Ej.: 020"/></label>
    <label>Género<select value={value.gender} onChange={e => change({gender: e.target.value as Fields["gender"]})}><option>Hombre</option><option>Dama</option></select></label>
    <label>Categoría<select value={value.category} onChange={e => change({category: e.target.value})}>{catalogCategories.map(category => <option key={category}>{category}</option>)}</select></label>
    <label>Precio real (S/)<input required type="number" min="0.01" max="99999.99" step="0.01" value={value.originalPrice} onChange={e => change({originalPrice: e.target.value})} placeholder="199.00"/></label>
    <label>Precio con descuento (S/)<input required type="number" min="0.01" max={value.originalPrice || "99999.99"} step="0.01" value={value.price} onChange={e => change({price: e.target.value})} placeholder="189.00"/></label>
    <label className="catalogWide">Descripción (opcional)<textarea maxLength={1000} value={value.description} onChange={e => change({description: e.target.value})}/></label>
  </div>;
}

export default function Catalog({initialProducts}: {initialProducts: PublishedProduct[]}) {
  const [products, setProducts] = useState(initialProducts), [mode, setMode] = useState("single");
  const [shared, setShared] = useState<Fields>(empty), [photos, setPhotos] = useState<Photo[]>([]);
  const [confirmed, setConfirmed] = useState(false), [busy, setBusy] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [pending, setPending] = useState<File[]>([]), [editing, setEditing] = useState<string | null>(null);
  const draftForm = useRef<HTMLFormElement>(null);
  const batch = useRef(""); const previews = useRef(new Set<string>());
  useEffect(() => {const urls = previews.current; return () => urls.forEach(url => URL.revokeObjectURL(url));}, []);
  function resetId() {batch.current = ""; setConfirmed(false); setNotice("");}
  function duplicateModel(product: PublishedProduct) {
    if (busy || pending.length) return;
    if ((photos.length || shared.model || shared.code || shared.price) && !window.confirm("¿Reemplazar el formulario actual con una copia de este modelo? Los datos sin publicar se perderán.")) return;
    photos.forEach(photo => {URL.revokeObjectURL(photo.preview); previews.current.delete(photo.preview);});
    resetId(); setPhotos([]); setMode("single"); setShared(duplicateCatalogFields(product)); setError("");
    setNotice(`Datos copiados de ${product.model}. Escribe un código nuevo y añade las fotos del nuevo calzado antes de publicar.`);
    draftForm.current?.scrollIntoView({behavior: "smooth", block: "start"});
    draftForm.current?.querySelector<HTMLInputElement>('input')?.focus({preventScroll: true});
  }
  async function addPhotos(files: File[]) {
    if (!files.length) return;
    if (photos.length + files.length > 20) {setError("Puedes subir hasta 20 fotos por publicación."); return;}
    const valid = files.filter(file => file.size > 0 && file.size <= 10 * 1024 * 1024 && ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    setError(valid.length === files.length ? "" : "Sube fotos JPG, PNG o WEBP de hasta 10 MB.");
    resetId(); setEditing(null); setPending(valid);
  }
  function applyPhoto(file: File) {
    const preview = URL.createObjectURL(file); previews.current.add(preview);
    if (editing) {
      const previous = photos.find(photo => photo.id === editing);
      if (previous) {URL.revokeObjectURL(previous.preview); previews.current.delete(previous.preview);}
      setPhotos(current => current.map(photo => photo.id === editing ? {...photo, file, preview} : photo));
    } else {
      setPhotos(current => [...current, {...empty(), id: crypto.randomUUID(), file, original: pending[0], preview, name: "", hex: "#111111"}]);
    }
    resetId(); setEditing(null); setPending(current => current.slice(1));
  }

  function updatePhoto(index: number, change: Partial<Photo>) {resetId(); setPhotos(current => current.map((photo, i) => i === index ? {...photo, ...change} : photo));}
  function removePhoto(index: number) {const photo = photos[index]; URL.revokeObjectURL(photo.preview); previews.current.delete(photo.preview); resetId(); setPhotos(current => current.filter((_, i) => i !== index));}
  async function publish(event: FormEvent) {
    event.preventDefault(); if (!confirmed || !photos.length || busy || pending.length) return;
    setBusy("publish"); setError(""); setNotice("");
    if (!batch.current) batch.current = crypto.randomUUID();
    const colors = photos.map((photo, index) => ({index, name: photo.name, hex: photo.hex}));
    const models = mode === "single" ? [{...shared, photos: colors}] : photos.map((photo, index) => ({model: photo.model, code: photo.code, gender: photo.gender, category: photo.category, originalPrice: photo.originalPrice, price: photo.price, description: photo.description, photos: [colors[index]]}));
    const form = new FormData(); form.set("id", batch.current); form.set("data", JSON.stringify({mode, products: models, whiteBackgroundConfirmed: confirmed})); photos.forEach(photo => form.append("photos", photo.file));
    try {
      const response = await fetch("/api/owner/catalog", {method: "POST", body: form});
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "No se pudo publicar.");
      const refreshed = await fetch("/api/owner/catalog/manage", {cache: "no-store"}).then(response => response.ok ? response.json() : null).catch(() => null);
      setProducts(refreshed?.products || [...products, ...result.products.filter((product: PublishedProduct) => !products.some(existing => existing.id === product.id))]); setNotice(`${models.length === 1 ? "Modelo publicado" : `${models.length} modelos publicados`}. Ya puedes seleccionarlos en la tienda, pedidos y cotizaciones.`);
      photos.forEach(photo => {URL.revokeObjectURL(photo.preview); previews.current.delete(photo.preview);});
      setPhotos([]); setShared(empty()); setConfirmed(false); batch.current = "";
    } catch (cause) {setError((cause as Error).message);} finally {setBusy("");}
  }
  return <div className="catalogManager"><header><small>CATÁLOGO RAHY</small><h1>Gestionar calzados</h1><p>Agrega modelos, edita precios y administra los destacados de tu tienda.</p></header>
    {error && <p className="catalogError" role="alert">{error}</p>}{notice && <p className="catalogSuccess" role="status">{notice}</p>}
    <form ref={draftForm} onSubmit={publish}><fieldset disabled={Boolean(busy)} className="catalogForm">
      <section><h2>1. Organiza los modelos</h2><div className="catalogMode"><label><input type="radio" name="group" checked={mode === "single"} onChange={() => {resetId(); setMode("single");}}/>Un solo modelo, varios colores<span>Comparten nombre, código y precios.</span></label><label><input type="radio" name="group" checked={mode === "multiple"} onChange={() => {resetId(); setMode("multiple");}}/>Son modelos distintos<span>Cada foto tendrá sus propios datos.</span></label></div></section>
      {mode === "single" && <section><h2>2. Datos del modelo</h2><ModelFields value={shared} change={change => {resetId(); setShared(current => ({...current, ...change}));}}/></section>}
      <section><h2>{mode === "single" ? "3" : "2"}. Fotos con fondo blanco</h2><p>Ajusta cada foto antes de añadirla. Puedes limpiar un fondo uniforme, centrar el calzado y cambiar su tamaño. Revisa que conserve todos sus detalles.</p>
        <label className="catalogUpload">Seleccionar fotos<input type="file" disabled={Boolean(pending.length)} accept="image/jpeg,image/png,image/webp" multiple onChange={e => {const files = Array.from(e.target.files || []); e.target.value = ""; void addPhotos(files);}}/></label><small>JPG, PNG o WEBP · Hasta 10 MB por foto · Máximo 20 fotos</small>
        {pending.length > 0 && <PhotoEditor key={`${editing || "new"}-${pending[0].name}-${pending.length}`} file={pending[0]} onApply={applyPhoto} onCancel={() => {setPending(current => current.slice(1)); setEditing(null);}}/>}
        <div className="catalogPhotoGrid">{photos.map((photo, index) => <article key={photo.id} className={mode === "multiple" ? "catalogDistinct" : ""}><img src={photo.preview} alt={`Vista previa ${photo.name || index + 1}`}/><div>{mode === "single" && <button type="button" className="catalogCoverButton" aria-pressed={index === 0} disabled={Boolean(pending.length)} onClick={() => {resetId(); setPhotos(current => chooseCatalogCover(current, index));}}>{index === 0 ? "✓ Foto principal" : "Usar como principal"}</button>} <button type="button" disabled={Boolean(pending.length)} onClick={() => {setEditing(photo.id); setPending([photo.original]); setConfirmed(false);}}>Ajustar foto</button> <button type="button" disabled={Boolean(pending.length)} className="catalogRemove" onClick={() => removePhoto(index)}>Quitar foto</button>{mode === "multiple" && <ModelFields value={photo} change={change => updatePhoto(index, change)}/>}
          <div className="catalogColor"><label>Nombre del color<input required value={photo.name} maxLength={60} placeholder="Ej.: Negro y amarillo" onChange={e => updatePhoto(index, {name: e.target.value})}/></label><label>Tono<input aria-label={`Tono de la foto ${index + 1}`} type="color" value={photo.hex} onChange={e => updatePhoto(index, {hex: e.target.value})}/></label></div>
        </div></article>)}</div>
      </section>
      {photos.length > 0 && <section className="catalogDraftPreview" aria-label="Vista previa del catálogo"><h2>Así se verá en el catálogo</h2><p>{mode === "single" ? "La foto principal será la portada del modelo. Los demás colores estarán en su detalle." : "Cada foto se publicará como un modelo independiente."}</p><div className="catalogPreviewGrid">{(mode === "single" ? [photos[0]] : photos).map(photo => {
        const fields = mode === "single" ? shared : photo;
        const price = Number(fields.price), originalPrice = Number(fields.originalPrice);
        return <article key={photo.id} className="catalogPreviewCard"><img src={photo.preview} alt={fields.model || "Nuevo calzado"}/><small>{fields.gender} · {fields.category}</small><h3>{fields.model || "Nombre del calzado"}</h3><p>{fields.code ? `Código: ${fields.code}` : "Código pendiente"}</p><div>{Number.isFinite(price) && price > 0 ? <strong>S/ {price.toFixed(2)}</strong> : <span>Precio pendiente</span>}{originalPrice > price && price > 0 && <del>S/ {originalPrice.toFixed(2)}</del>}</div><span className="catalogPreviewColors">{mode === "single" ? `${photos.length} ${photos.length === 1 ? "color" : "colores"}` : photo.name || "Color pendiente"}</span></article>;
      })}</div></section>}
      <section className="catalogPublish"><label><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required/>Revisé las fotos: tienen fondo blanco, el calzado se ve completo y los colores corresponden al producto.</label><p>{photos.length} fotos · {photos.length ? mode === "single" ? 1 : photos.length : 0} {photos.length && (mode === "single" || photos.length === 1) ? "modelo" : "modelos"}. El precio con descuento será el precio de venta; usa el mismo importe en ambos campos si no hay descuento.</p><button disabled={!photos.length || !confirmed || Boolean(busy) || Boolean(pending.length)} type="submit">{busy === "publish" ? "Publicando…" : `Publicar ${mode === "single" ? "modelo" : "modelos"}`}</button></section>
    </fieldset></form>{busy === "photos" && <p role="status">Revisando y preparando fotos…</p>}
    <ProductManagement products={products} onChange={setProducts} onDuplicate={duplicateModel} disabled={Boolean(busy) || Boolean(pending.length)}/>
  </div>;
}
