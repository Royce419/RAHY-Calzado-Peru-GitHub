"use client";
import {useEffect, useRef, useState} from "react";
import {catalogSubjectBounds, cleanCatalogBackground} from "../../../lib/catalog-photo-editor";
import {checkWhitePhoto} from "../../../lib/catalog-photo";

export default function PhotoEditor({file, onApply, onCancel}: {file: File; onApply: (file: File) => void; onCancel: () => void}) {
  const canvas = useRef<HTMLCanvasElement>(null), source = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false), [clean, setClean] = useState(false), [tolerance, setTolerance] = useState(25);
  const [zoom, setZoom] = useState(1), [x, setX] = useState(0), [y, setY] = useState(0), [error, setError] = useState(""), [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      const bitmap = await createImageBitmap(file);
      try {
        if (Math.min(bitmap.width, bitmap.height) < 350 || bitmap.width * bitmap.height > 40_000_000) throw new Error("Usa una foto de al menos 350 píxeles por lado y hasta 40 megapíxeles.");
        const image = document.createElement("canvas"), ratio = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
        image.width = Math.round(bitmap.width * ratio); image.height = Math.round(bitmap.height * ratio);
        image.getContext("2d")!.drawImage(bitmap, 0, 0, image.width, image.height);
        if (active) {source.current = image; setReady(true);}
      } finally {bitmap.close();}
    })().catch(cause => {if (active) setError(cause.message);});
    return () => {active = false;};
  }, [file]);
  useEffect(() => {
    if (!ready || !source.current || !canvas.current) return;
    const frame = requestAnimationFrame(() => {
    try {
      if (!source.current || !canvas.current) return;
      const original = source.current, layer = document.createElement("canvas");
      layer.width = original.width; layer.height = original.height;
      const ctx = layer.getContext("2d", {willReadFrequently: true})!;
      ctx.drawImage(original, 0, 0);
      const pixels = ctx.getImageData(0, 0, layer.width, layer.height);
      if (clean) {pixels.data.set(cleanCatalogBackground(pixels.data, layer.width, layer.height, tolerance)); ctx.putImageData(pixels, 0, 0);}
      const bounds = catalogSubjectBounds(pixels.data, layer.width, layer.height);
      const w = bounds.right - bounds.left + 1, h = bounds.bottom - bounds.top + 1, fit = 780 / Math.max(w, h) * zoom;
      const out = canvas.current.getContext("2d", {willReadFrequently: true})!;
      out.fillStyle = "white"; out.fillRect(0, 0, 900, 900);
      out.drawImage(layer, bounds.left, bounds.top, w, h, (900 - w * fit) / 2 + x, (900 - h * fit) / 2 + y, w * fit, h * fit);
      setError("");
    } catch (cause) {setError((cause as Error).message);}
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, clean, tolerance, zoom, x, y]);
  async function apply() {
    if (!canvas.current || !ready || error || saving) return;
    setSaving(true);
    try {
      const context = canvas.current.getContext("2d")!;
      checkWhitePhoto(context.getImageData(0, 0, 900, 900).data, 900, 900);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.current!.toBlob(b => b ? resolve(b) : reject(new Error("No se pudo guardar la foto.")), "image/png"));
      onApply(new File([blob], "calzado.png", {type: "image/png"}));
    } catch (cause) {setError((cause as Error).message);} finally {setSaving(false);}
  }
  return <section className="catalogPhotoEditor" aria-label="Editor de foto"><h2>Ajustar foto: {file.name}</h2>
    <p>Centra el calzado y revisa que se vea completo, con margen blanco. La limpieza funciona con fondos uniformes; revisa especialmente las suelas y los colores claros.</p>
    <canvas ref={canvas} width={900} height={900} aria-label="Vista previa de la foto preparada"/>
    {!ready && !error && <p role="status">Cargando foto…</p>}
    <div className="catalogEditorControls"><label><input type="checkbox" checked={clean} onChange={e => setClean(e.target.checked)}/>Limpiar fondo uniforme</label>
      {clean && <label>Intensidad de limpieza: {tolerance}<input type="range" min={5} max={90} value={tolerance} onChange={e => setTolerance(+e.target.value)}/></label>}
      <label>Tamaño: {Math.round(zoom * 100)}%<input type="range" min="0.6" max="1.12" step="0.01" value={zoom} onChange={e => setZoom(+e.target.value)}/></label>
      <label>Posición horizontal<input type="range" min={-120} max={120} value={x} onChange={e => setX(+e.target.value)}/></label>
      <label>Posición vertical<input type="range" min={-120} max={120} value={y} onChange={e => setY(+e.target.value)}/></label>
    </div>{error && <p role="alert" className="catalogError">{error}</p>}
    <div className="catalogEditorActions"><button type="button" onClick={() => {setX(0); setY(0); setZoom(1); setClean(false); setTolerance(25);}}>Restablecer</button><button type="button" onClick={onCancel}>Cancelar</button><button type="button" disabled={!ready || Boolean(error) || saving} onClick={() => void apply()}>{saving ? "Guardando…" : "Usar esta foto"}</button></div>
  </section>;
}
