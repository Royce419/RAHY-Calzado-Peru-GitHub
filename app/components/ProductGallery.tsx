"use client";

import "../styles/product-gallery.css";
import Image from "next/image";
import AiShoeViewer from "./AiShoeViewer";
import { useRef, useState } from "react";
import { productGalleryViews } from "../../lib/product-gallery";
import { generatedShoeViews } from "../../lib/generated-shoe-views";

function GalleryPhotos({ source, name, gender, unoptimized }: { source: string; name: string; gender: string; unoptimized: boolean }) {
  const views = productGalleryViews(source);
  const [index, setIndex] = useState(0);
  const [enlarged, setEnlarged] = useState(false);
  const pointerStart = useRef<number | null>(null);
  const view = views[index % views.length];
  function move(step: number) { setIndex(value => (value + step + views.length) % views.length); setEnlarged(false); }
  return <section className="zoom productGallery" aria-label={`Imágenes de ${name}`}>
    <div className="imageBadge"><span>NUEVO</span><b>{gender}</b></div>
    <div className="galleryStage" onKeyDown={event => { if (event.key === "ArrowRight") move(1); if (event.key === "ArrowLeft") move(-1); }}
      onPointerDown={event => { pointerStart.current = event.clientX; }} onPointerUp={event => { const start = pointerStart.current; pointerStart.current = null; if (start !== null && Math.abs(event.clientX - start) > 45) move(event.clientX < start ? 1 : -1); }} onPointerCancel={() => { pointerStart.current = null; }}>
      <button className={`galleryPhoto ${enlarged ? "galleryEnlarged" : ""} ${view.detail ? "gallerySoleDetail" : ""}`} type="button" onClick={() => setEnlarged(value => !value)} aria-label={`${enlarged ? "Reducir" : "Ampliar"} ${view.label}`}>
        <div className="galleryFrame" key={`${view.image}-${index}`}><Image className="galleryImage" src={view.image} alt={`${name} · ${view.label}`} width={1254} height={1254} unoptimized={unoptimized} priority draggable={false}/></div>
      </button>
      {views.length > 1 && <><button className="galleryArrow galleryPrev" type="button" onClick={() => move(-1)} aria-label="Vista anterior">←</button><button className="galleryArrow galleryNext" type="button" onClick={() => move(1)} aria-label="Vista siguiente">→</button></>}
    </div>
    <div className="galleryCaption" aria-live="polite"><b>{view.label}</b><small>{index + 1} / {views.length} · Toca para ampliar{views.length > 1 ? " · Desliza para cambiar" : ""}</small></div>
    {views.length > 1 && <div className="galleryThumbs" aria-label="Elegir vista">{views.map((item, position) => <button className={position === index ? "selected" : ""} key={item.label} type="button" aria-pressed={position === index} onClick={() => { setIndex(position); setEnlarged(false); }}><Image src={item.image} alt="" width={100} height={80} unoptimized={unoptimized}/><span>{item.label}</span></button>)}</div>}
  </section>;
}

type GalleryProps = { source: string; name: string; gender: string; unoptimized: boolean };
export default function ProductGallery(props: GalleryProps) {
  const views = generatedShoeViews(props.source);
  const hasAiView = Boolean(views);
  const [useAi, setUseAi] = useState(hasAiView);
  if (views && useAi) return <AiShoeViewer key={props.source} name={props.name} gender={props.gender} atlas={views.atlas} original={views.principal} onPhotos={() => setUseAi(false)}/>;
  return <div className="productGalleryWrapper">{hasAiView && <button type="button" className="openAiViewer" onClick={() => setUseAi(true)}>Ver posiciones del calzado →</button>}<GalleryPhotos {...props}/></div>;
}
