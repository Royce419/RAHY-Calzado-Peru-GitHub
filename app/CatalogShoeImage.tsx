"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import imageBounds from "../lib/catalog-image-bounds.json";
import { catalogDisplayImage } from "../lib/catalog-display-image";
import { chelse050Colors } from "../lib/chelse-050-colors";

const bounds: Record<string, number[]> = imageBounds;
// All Holton colors use Plomo's visible width, height and sole baseline.
const holtonProfiles = new Set([13, 2260, 2261, 2262, 2263, 2264, 2265]
  .map(id => `/catalog/holton-perfil-v2/${id}.webp`));
const holtonReferenceRatio = bounds["/catalog/holton-perfil-v2/2262.webp"][4];
// Only Expies variants share Arena's display proportions.
const expiesProfiles = new Set([14, 2280, 2281, 2282, 2283, 2284, 2285]
  .map(id => `/catalog/hombre-perfil/${id}.webp`));
const expiesReferenceRatio = bounds["/catalog/hombre-perfil/14.webp"][4];
const chelse084Profiles = new Set([6, 2120, 2121, 2122, 2123, 2124, 2125]
  .map(id => catalogDisplayImage(`/catalog/hombre-perfil/${id}.webp`)));
const compactChelseProfiles = new Set([...chelse084Profiles, ...chelse050Colors.map(color => catalogDisplayImage(color.image))]);
// MAXUS 886 D and BLEZZ 852 D are longer boots: give them RAPTOR CARUBI's frame by adding
// white space above the shoe (never stretching it), so all three show at the same width
// with the sole on the same line at every screen size.
const raptorCarubiRatio = bounds["/catalog/raptor-pro-dama/lila.webp"][4];
const raptorCarubiFramed = /^\/catalog\/(maxus-886|blezz-852)-dama\//;
function frameLikeRaptorCarubi([x, y, width, height]: number[]): number[] {
  const framedHeight = Math.min(1, width / raptorCarubiRatio);
  const framedTop = Math.max(0, Math.min(y + height - framedHeight, 1 - framedHeight));
  return [x, framedTop, width, framedHeight, width / framedHeight];
}

/** Fit the visible shoe, including its original margins, into a common display area. */
export default function CatalogShoeImage({ src: source, alt, unoptimized = false, priority = false, sizes }: {
  src: string; alt: string; unoptimized?: boolean; priority?: boolean; sizes?: string;
}) {
  const src = catalogDisplayImage(source);
  const [lastLoaded, setLastLoaded] = useState<{src: string; alt: string; unoptimized: boolean} | null>(null);
  if (priority) {
    const retainPrevious = lastLoaded !== null && lastLoaded.src !== src;
    return <div className="catalogShoeSwap">
      {retainPrevious && <div className="catalogShoePrevious" aria-hidden="true">
        <ShoeImage {...lastLoaded} priority sizes={sizes} initialLoaded />
      </div>}
      <ShoeImage key={src} src={src} alt={alt} unoptimized={unoptimized} priority sizes={sizes}
        retainPrevious={retainPrevious}
        onReady={() => setLastLoaded({src, alt, unoptimized})} />
    </div>;
  }
  // A new source needs a new image element: browsers retain the old bitmap
  // while downloading a replacement, which would receive the new crop.
  return <ShoeImage key={src} src={src} alt={alt} unoptimized={unoptimized} priority={priority} sizes={sizes} />;
}

function ShoeImage({ src, alt, unoptimized, priority, sizes, retainPrevious = false, initialLoaded = false, onReady }: {
  src: string; alt: string; unoptimized: boolean; priority: boolean;
  sizes?: string; retainPrevious?: boolean; initialLoaded?: boolean; onReady?: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(initialLoaded ? "loaded" : "loading");
  const [useOriginal, setUseOriginal] = useState(unoptimized);
  const [attempt, setAttempt] = useState(0);
  const key = src.split("?")[0];
  const measured = bounds[key] && raptorCarubiFramed.test(key) ? frameLikeRaptorCarubi(bounds[key]) : bounds[key];
  const uniformHolton = holtonProfiles.has(key);
  const uniformExpies = expiesProfiles.has(key);
  const [x, y, width, height, ratio] = measured ?? [0, 0, 1, 1, 1];
  const displayRatio = uniformHolton ? holtonReferenceRatio : uniformExpies ? expiesReferenceRatio : ratio;
  return (
    <div className={`catalogShoeFrame${compactChelseProfiles.has(key) ? " catalogChelseCompact" : ""}`} aria-busy={status === "loading"} style={{ "--shoe-ratio": displayRatio,
      ...(retainPrevious && status !== "loaded" ? {background: "transparent"} : {}),
    } as CSSProperties}>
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
            onLoad={() => { setStatus("loaded"); onReady?.(); }}
            onError={() => {
              if (!useOriginal) setUseOriginal(true);
              else setStatus("error");
            }}
            sizes={sizes ?? (priority ? "(max-width: 900px) 100vw, 55vw" : "(max-width: 540px) 90vw, (max-width: 900px) 50vw, 25vw")}
            style={{ visibility: status === "loaded" ? "visible" : "hidden", "--source-width": `${100 / width}%`, "--source-height": `${100 / height}%`,
              "--source-left": `${-100 * x / width}%`, "--source-top": `${-100 * y / height}%` } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}
