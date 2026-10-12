"use client";

import { useEffect, useState } from "react";
import CatalogShoeImage from "../CatalogShoeImage";

type Shoe = { id: string; name: string; image: string; category: string };

export default function MenuShoeCarousel({ shoes, onSelect }: { shoes: Shoe[]; onSelect: (id: string) => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (paused || hovered || focused || shoes.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex(value => (value + 1) % shoes.length), 3200);
    return () => window.clearInterval(timer);
  }, [paused, hovered, focused, shoes.length]);
  if (!shoes.length) return null;
  const shoe = shoes[index % shoes.length];
  function move(step: number) { setIndex(value => (value + step + shoes.length) % shoes.length); }
  return <section className="megaMenuCarousel" aria-label="Calzados destacados" aria-roledescription="carrusel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}>
    <button className="megaMenuFeature" type="button" onClick={() => onSelect(shoe.id)} aria-label={`Ver ${shoe.name}`}>
      <div className="megaMenuSlide" key={shoe.id}><CatalogShoeImage src={shoe.image} alt={shoe.name} priority/><span><small>{shoe.category}</small><b>{shoe.name}</b><small>VER MODELO →</small></span></div>
    </button>
    <div className="megaCarouselControls"><button type="button" onClick={() => move(-1)} aria-label="Calzado anterior">←</button><span>{index % shoes.length + 1} / {shoes.length}</span><button type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? "Reanudar cambios de calzado" : "Pausar cambios de calzado"}>{paused ? "▶" : "Ⅱ"}</button><button type="button" onClick={() => move(1)} aria-label="Siguiente calzado">→</button></div>
    <div className="megaCarouselDots">{shoes.map((item, position) => <button type="button" key={item.id} aria-label={`Mostrar ${item.name}`} aria-pressed={position === index % shoes.length} onClick={() => setIndex(position)}/>)}</div>
  </section>;
}
