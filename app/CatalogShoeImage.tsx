"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import imageBounds from "../lib/catalog-image-bounds.json";
import { catalogDisplayImage } from "../lib/catalog-display-image";

const bounds: Record<string, number[]> = imageBounds;
// All Holton colors use Plomo's visible width, height and sole baseline.
const holtonProfiles = new Set([13, 2260, 2261, 2262, 2263, 2264, 2265]
  .map(id => `/catalog/holton-perfil-v2/${id}.webp`));
const holtonReferenceRatio = bounds["/catalog/holton-perfil-v2/2262.webp"][4];
// Only Expies variants share Arena's display proportions.
const expiesProfiles = new Set([14, 2280, 2281, 2282, 2283, 2284, 2285]
  .map(id => `/catalog/hombre-perfil/${id}.webp`));
const expiesReferenceRatio = bounds["/catalog/hombre-perfil/14.webp"][4];

/** Fit the visible shoe, including its original margins, into a common display area. */
export default function CatalogShoeImage({ src, alt, unoptimized = false, priority = false }: {
  src: string; alt: string; unoptimized?: boolean; priority?: boolean;
}) {
  src = catalogDisplayImage(src);
  // A new source needs a new image element: browsers retain the old bitmap
  // while downloading a replacement, which would receive the new crop.
  return <ShoeImage key={src} src={src} alt={alt} unoptimized={unoptimized} priority={priority} />;
}

function ShoeImage({ src, alt, unoptimized, priority }: {
  src: string; alt: string; unoptimized: boolean; priority: boolean;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [useOriginal, setUseOriginal] = useState(unoptimized);
  const [attempt, setAttempt] = useState(0);
  const key = src.split("?")[0];
  const measured = bounds[key];
  const uniformHolton = holtonProfiles.has(key);
  const uniformExpies = expiesProfiles.has(key);
  const [x, y, width, height, ratio] = measured ?? [0, 0, 1, 1, 1];
  const displayRatio = uniformHolton ? holtonReferenceRatio : uniformExpies ? expiesReferenceRatio : ratio;
  return (
    <div className="catalogShoeFrame" aria-busy={status === "loading"} style={{ "--shoe-ratio": displayRatio } as CSSProperties}>
      {status === "loading" && priority && <span className="catalogImageStatus" role="status">Cargando imagen…</span>}
      {status === "error" && !priority && <span className="catalogImageStatus">Imagen no disponible</span>}
      {status === "error" && priority && <button className="catalogImageStatus" type="button" onClick={(event) => {
        event.stopPropagation();
        setStatus("loading");
        setAttempt(value => value + 1);
      }}>Reintentar imagen</button>}
      <div className={uniformHolton ? "catalogHoltonBox" : "catalogShoeContents"}>
        <div className={`catalogShoeCrop${measured ? "" : " catalogShoeUnmeasured"}`}>
          <Image key={`${useOriginal}-${attempt}`} src={src} alt={alt} width={760} height={760} loading={priority ? undefined : "lazy"} priority={priority}
            unoptimized={useOriginal}
            onLoad={() => setStatus("loaded")}
            onError={() => {
              if (!useOriginal) setUseOriginal(true);
              else setStatus("error");
            }}
            sizes={priority ? "(max-width: 900px) 100vw, 55vw" : "(max-width: 540px) 90vw, (max-width: 900px) 50vw, 25vw"}
            style={{ visibility: status === "loaded" ? "visible" : "hidden", "--source-width": `${100 / width}%`, "--source-height": `${100 / height}%`,
              "--source-left": `${-100 * x / width}%`, "--source-top": `${-100 * y / height}%` } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}
