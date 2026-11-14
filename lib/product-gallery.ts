import { catalogDisplayImage } from "./catalog-display-image";

export type ProductView = { image: string; label: string; detail?: boolean };

// Reviewed pairs belonging to the exact same model and color.
const reviewedPairs = [
  { original: "/catalog/maxus-900/negro-malla.webp", profile: "/catalog/perfil/182.webp" },
  { original: "/catalog/raptor-pro-dama/lila.webp", profile: "/catalog/dama-perfil/7600.webp" },
];

export function productGalleryViews(source: string): ProductView[] {
  const path = source.split("?")[0];
  const pair = reviewedPairs.find(item => item.original === path || item.profile === path);
  if (!pair) return [{ image: catalogDisplayImage(source), label: "Vista del modelo" }];
  return [
    { image: pair.profile, label: "Perfil" },
    { image: pair.original, label: "Vista en perspectiva" },
    { image: pair.profile, label: "Borde de suela · ampliación", detail: true },
  ];
}
