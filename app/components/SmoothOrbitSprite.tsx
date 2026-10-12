"use client";

import { useEffect, useRef, useState } from "react";
import { orbitFramePosition, orbitFrame, smoothOrbitStep } from "../../lib/ai-shoe-orbit";

export default function SmoothOrbitSprite({ angle, elevation, atlas, label }: { angle: number; elevation: number; atlas: string; label: string }) {
  const target = useRef({ angle, elevation });
  const [tile, setTile] = useState(() => orbitFrame(angle, elevation));
  useEffect(() => { target.current = { angle, elevation }; }, [angle, elevation]);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = target.current;
    let frame: number;
    let previous = performance.now();
    let displayed = orbitFrame(current.angle, current.elevation);
    function tick(now: number) {
      current = reduced ? target.current : smoothOrbitStep(current, target.current, Math.min(64, now - previous));
      previous = now;
      const next = orbitFrame(current.angle, current.elevation);
      if (next !== displayed) {
        displayed = next;
        setTile(next);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div className="aiSmoothOrbit" role="img" aria-label={label}>
    <div className="aiShoeSprite aiOrbitFrame" aria-hidden="true" style={{backgroundImage:`url(${atlas})`,backgroundPosition:orbitFramePosition(tile)}}/>
  </div>;
}
