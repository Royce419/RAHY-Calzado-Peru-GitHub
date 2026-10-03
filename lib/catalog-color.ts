import { intruderBlancoRojo } from "./intruder-blanco-rojo";
// Intruder Dama: names belong to source photos, not carousel positions.
// Keep the original stock keys so existing quantities and orders still match.
const intruderDamaGroups: Record<number, { page: number; colors: [string, string, string][] }> = {
  37: { page: 20, colors: [
    ["Rosado", "Palo rosa", "#c38492"],
    ["Blanco, gris y naranja", "Blanco, gris y naranja", "#f2744d"],
    ["Negro", "Negro entero", "#242424"],
    ["Negro y amarillo", "Negro y amarillo", "#e5ae21"],
    ["Blanco y lila", "Blanco y lila", "#aaa0bc"],
    ["Amarillo y negro", "Amarillo y negro", "#e5ae21"],
  ] },
  39: { page: 22, colors: [
    ["Blanco y amarillo", "Blanco y amarillo", "#f3f3f1"],
    ["Blanco y negro", "Blanco y negro", "#e7e4df"],
    ["Blanco camuflado", "Blanco camuflado", "#b7b9ba"],
    ["Azul", "Azulino", "#2454aa"],
    ["Blanco, gris y rosado", "Blanco, plomo y rosa", "#ba879f"],
    ["Negro y amarillo", "Negro y amarillo", "#e5ae21"],
  ] },
  40: { page: 23, colors: [
    ["Negro", "Negro entero", "#242424"],
    ["Blanco y rosado", "Blanco rosa camuflado", "#dc719b"],
    ["Camuflado verde", "Verde camuflado", "#59613a"],
    ["Marrón", "Habano", "#865735"],
    ["Amarillo", "Amarillo", "#dda519"],
    ["Blanco, gris y verde", "Blanco, plomo y verde", "#96ad43"],
  ] },
  41: { page: 24, colors: [
    ["Negro y blanco", "Negro hueso", "#242424"],
    ["Blanco, negro y naranja", "Blanco, negro y naranja", "#f2744d"],
    ["Blanco, gris y rosado", "Blanco y palo rosa", "#c38492"],
    ["Negro y amarillo multicolor", "Negro Transformer", "#e5ae21"],
    ["Blanco y negro", "Blanco Transformer", "#e7e4df"],
  ] },
  43: { page: 26, colors: [
    ["Marrón y verde olivo", "Marrón y verde olivo", "#776446"],
    ["Blanco y amarillo", "Blanco y amarillo", "#e5ae21"],
    ["Marrón", "Marrón", "#915f3e"],
  ] },
};

const intruderDamaPhotos = new Map<string, { name: string; hex: string }>(Object.values(intruderDamaGroups).flatMap(({ page, colors }) =>
  colors.map(([, name, hex], index) => [`/catalog/dama-sport-white/p${page}-v${index + 1}.webp`, { name, hex }] as const)));

export function intruderDamaPhotoColor(image: string) {
  if (image === intruderBlancoRojo.image) return intruderBlancoRojo;
  return intruderDamaPhotos.get(image);
}

const flexDamaColors: [string, string, string][] = [
  ["Amarillo", "Amarillo", "#d99e3b"],
  ["Azul marino", "Azul", "#292d3d"],
  ["Marrón y verde olivo", "Verde", "#584936"],
  ["Gris claro", "Hueso", "#d8d2c7"],
  ["Negro", "Negro", "#2a2b2d"],
  ["Habano", "Habano", "#88572f"],
  ["Rosado", "Palo rosa", "#c38492"],
];
const flexDamaPhotos = new Map<string, { name: string; hex: string }>(flexDamaColors.map(([, name, hex], index) =>
  [`/catalog/dama-sport-white/p25-v${index + 1}.webp`, { name, hex }]));

export function flexDamaPhotoColor(image: string) {
  return flexDamaPhotos.get(image);
}

const crossDamaColors: [string, string, string][] = [
  ["Amarillo", "Amarillo", "#cb8d33"],
  ["Negro", "Negro", "#262626"],
  ["Marrón", "Castaño", "#864d31"],
  ["Plomo", "Plomo", "#695950"],
  ["Verde olivo", "Verde", "#715e47"],
];
const crossDamaPhotos = new Map<string, { name: string; hex: string }>(crossDamaColors.map(([, name, hex], index) =>
  [`/catalog/dama-sport-white/p27-v${index + 1}.webp`, { name, hex }]));

export function crossDamaPhotoColor(image: string) {
  return crossDamaPhotos.get(image);
}

const timAjaDColors: [string, string, string][] = [
  ["Rosado", "Rosado", "#cb8480"],
  ["Plomo", "Plomo crepé", "#95847c"],
  ["Beige y rosado", "Hueso rosa", "#b69e8a"],
  ["Negro naranja", "Negro naranja", "#ed6525"],
  ["Plomo suela negra", "Plomo", "#81796f"],
  ["Plomo lila", "Plomo lila", "#aa8ab8"],
  ["Negro hade", "Negro hade", "#55cec1"],
  ["Negro rosa", "Negro rosa", "#cf2472"],
];
export const timAjaDImages = [
  ...Array.from({length:3}, (_,index) => `/catalog/dama-sport-white/p28-v${index+1}.webp`),
  ...["negro-naranja", "plomo", "plomo-lila", "negro-hade", "negro-rosa"].map(name => `/catalog/tim-aja-d/${name}.webp`),
];
const timAjaDPhotos = new Map<string, { name: string; hex: string }>(timAjaDColors.map(([, name, hex], index) =>
  [timAjaDImages[index], { name, hex }]));

export function timAjaDPhotoColor(image: string) {
  return timAjaDPhotos.get(image);
}

// Preserve stock and historical order keys when changing the visible labels.
const hombreColorRenames: Record<number, { colors: [string, string, string][] }> = {
  33: { colors: [
    ["Verde olivo", "Olivo", "#5e543b"],
    ["Habano", "Habano", "#7d5230"],
    ["Amarillo", "Jamaica", "#e6a920"],
    ["Negro", "Negro plomo", "#292a2a"],
    ["Marrón oscuro", "Marrón", "#3c2e25"],
  ] },
  34: { colors: [
    ["Plomo, azul y naranja", "Plomo crepe", "#65605c"],
    ["Marrón y negro", "Vizcacha", "#695a51"],
    ["Negro", "Negro entero", "#2e2f2f"],
    ["Amarillo y negro", "Habano y negro", "#9d6635"],
    ["Negro y naranja", "Negro naranja", "#343333"],
  ] },
  185: { colors: [["Amarillo", "Habano Cerato", "#c18433"]] },
  184: { colors: [["Marrón oscuro", "Marrón Liso", "#513b2f"]] },
  183: { colors: [["Olivo y marrón", "Verde", "#786a48"]] },
};

export const timAjaIColors = hombreColorRenames[33].colors.map(([, name, hex]) => ({ name, hex }));
export const timAjaIIColors = hombreColorRenames[34].colors.map(([, name, hex]) => ({ name, hex }));
export const timAjaIIIColors = [
  { name: "Negro plomo", hex: "#3d3d3d" },
  { name: "Hueso", hex: "#d1c2b1" },
  { name: "Habano Cerato", hex: "#745342" },
  { name: "Verde", hex: "#49442e" },
  { name: "Amarillo", hex: "#c08a3a" },
  { name: "Habano Cerato", hex: "#875737" },
];

function renamedColorGroup(productId: number) {
  const hombreId = (productId >= 2660 && productId < 2700) || (productId >= 5660 && productId < 5720) ? Math.floor((productId - 2000) / 20) : productId;
  if (hombreColorRenames[hombreId]) return hombreColorRenames[hombreId];
  const baseId = productId >= 3000 && productId < 4000 ? Math.floor((productId - 3000) / 20) : productId;
  if (baseId === 45) return { colors: timAjaDColors };
  if (baseId === 44) return { colors: crossDamaColors };
  return baseId === 42 ? { colors: flexDamaColors } : intruderDamaGroups[baseId];
}

// Model 083 was labelled Beige. Keep its inventory identity stable when renaming it Arena.
const is083 = (id: number) => id === 30 || (id >= 2600 && id < 2620);

export function catalogColorName(productId: number, color: string, image?: string): string {
  const photoColor = image && timAjaDPhotoColor(image);
  if (photoColor) return photoColor.name;
  const renamed = renamedColorGroup(productId)?.colors.find(([original]) => original === color);
  return renamed?.[1] ?? (is083(productId) && color === "Beige" ? "Arena" : color);
}

export function inventoryColorKey(productId: number, color: string): string {
  const renamed = renamedColorGroup(productId)?.colors.find(([, name]) => name === color);
  return renamed?.[0] ?? (is083(productId) && color === "Arena" ? "Beige" : color);
}

// Form values use current labels; stored inventory still uses historical keys.
// In TIM AJA D the old stock key "Plomo" belongs to "Plomo crepé".
export function catalogInputColorName(productId: number, color: string): string {
  return renamedColorGroup(productId)?.colors.some(([,name]) => name === color)
    ? color : catalogColorName(productId, color);
}

export function orderColorName(productId: number, color: string, image?: string): string {
  return (image && timAjaDPhotoColor(image)?.name) || catalogColorName(productId, color);
}
