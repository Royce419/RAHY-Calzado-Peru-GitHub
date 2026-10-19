"use client";

import { useEffect, useState } from "react";

import Image from "next/image";
import { shoeFrameStyle } from "../../lib/shoe-view-frame";

const positions = [
  { label: "Principal", tile: 0 },
  { label: "Frente", tile: 1 },
  { label: "Talón", tile: 2 },
  { label: "Suela", tile: 3 },
];


export default function AiShoeViewer({ name, gender, atlas, original, onPhotos }: { name: string; gender: string; atlas: string; original: string; onPhotos: () => void }) {
  const [position, setPosition] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const asset = new window.Image();
    asset.onload = () => setReady(true);
    asset.onerror = () => setFailed(true);
    asset.src = atlas;
    return () => { asset.onload = null; asset.onerror = null; };
  }, [atlas]);
  const { tile, label } = positions[position];
  const frameStyle = (frame: number) => shoeFrameStyle(atlas, frame);
  return <section className="zoom productGallery aiShoeGallery" aria-label={`Vista ilustrativa de ${name}`}>
    <div className="imageBadge"><span>VISTA IA</span><b>{gender}</b></div>
    <div className="aiGalleryTabs"><button type="button" aria-pressed="true" onClick={() => setPosition(0)}>Vistas del calzado</button><button type="button" onClick={onPhotos}>Fotografías</button></div>
    <div className="aiTurntable fixedPosition" role="group" aria-label={label}>
      {tile === 0 ? <Image src={original} alt={`${name}: vista principal del catálogo`} width={1200} height={800} className="aiOriginalPhoto" quality={100} sizes="(max-width: 900px) 90vw, 58vh"/> : ready ? <div className="aiFrameCanvas aiFixedFrame" key={tile}><div className="aiShoeSprite aiHdFrame" role="img" aria-label={`${name}: ${label}, generado con IA`} style={frameStyle(tile)}/></div>
        : <p>{failed ? "No se pudo cargar la vista. Puedes abrir las fotografías." : "Cargando vista ilustrativa…"}</p>}

    </div>
    <div className="galleryCaption"><b>{label}</b><small>Elige una vista del calzado</small></div>
    <div className="aiPositionViews" aria-label="Cuatro vistas del calzado">{positions.map((item, index) => <button type="button" key={item.label} aria-pressed={position === index} onClick={() => setPosition(index)}>{item.tile === 0 ? <span className="aiSoleThumb aiOriginalThumb" aria-hidden="true" style={{backgroundImage: `url(${original})`, backgroundPosition: "center"}}/> : <span className="aiSoleThumb aiContainedThumb" aria-hidden="true"><span className="aiHdThumb" style={frameStyle(item.tile)}/></span>}<span>{index + 1}. {item.label}</span></button>)}</div>
  </section>;
}
