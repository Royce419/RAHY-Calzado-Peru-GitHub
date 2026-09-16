import Image from "next/image";
import type { CSSProperties } from "react";
import imageBounds from "../lib/catalog-image-bounds.json";

const bounds: Record<string, number[]> = imageBounds;

/** Fit the visible shoe, including its original margins, into a common display area. */
export default function CatalogShoeImage({ src, alt, unoptimized = false }: {
  src: string; alt: string; unoptimized?: boolean;
}) {
  const measured = bounds[src.split("?")[0]];
  const [x, y, width, height, ratio] = measured ?? [0, 0, 1, 1, 1];
  return (
    <div className="catalogShoeFrame" style={{ "--shoe-ratio": ratio } as CSSProperties}>
      <div className={`catalogShoeCrop${measured ? "" : " catalogShoeUnmeasured"}`}>
        <Image src={src} alt={alt} width={760} height={760} loading="lazy"
          unoptimized={unoptimized}
          sizes="(max-width: 540px) 90vw, (max-width: 900px) 50vw, 25vw"
          style={{ "--source-width": `${100 / width}%`, "--source-height": `${100 / height}%`,
            left: `${-100 * x / width}%`, top: `${-100 * y / height}%` } as CSSProperties} />
      </div>
    </div>
  );
}
