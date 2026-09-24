import Image from "next/image";
import type { CSSProperties } from "react";
import imageBounds from "../lib/catalog-image-bounds.json";
import { catalogDisplayImage } from "../lib/catalog-display-image";

const bounds: Record<string, number[]> = imageBounds;

/** Fit the visible shoe, including its original margins, into a common display area. */
export default function CatalogShoeImage({ src, alt, unoptimized = false, priority = false }: {
  src: string; alt: string; unoptimized?: boolean; priority?: boolean;
}) {
  src = catalogDisplayImage(src);
  const key = src.split("?")[0];
  const measured = bounds[key];
  const [x, y, width, height, ratio] = measured ?? [0, 0, 1, 1, 1];
  return (
    <div className="catalogShoeFrame" style={{ "--shoe-ratio": ratio } as CSSProperties}>
      <div className={`catalogShoeCrop${measured ? "" : " catalogShoeUnmeasured"}`}>
        <Image src={src} alt={alt} width={760} height={760} loading={priority ? undefined : "lazy"} priority={priority}
          unoptimized={unoptimized}
          sizes={priority ? "(max-width: 900px) 100vw, 55vw" : "(max-width: 540px) 90vw, (max-width: 900px) 50vw, 25vw"}
          style={{ "--source-width": `${100 / width}%`, "--source-height": `${100 / height}%`,
            "--source-left": `${-100 * x / width}%`, "--source-top": `${-100 * y / height}%` } as CSSProperties} />
      </div>
    </div>
  );
}
