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
    ["Negro y amarillo multicolor", "Negro y amarillo multicolor", "#e5ae21"],
    ["Blanco y negro", "Blanco y negro", "#e7e4df"],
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
  return intruderDamaPhotos.get(image);
}

function intruderDamaGroup(productId: number) {
  const baseId = productId >= 3000 && productId < 4000 ? Math.floor((productId - 3000) / 20) : productId;
  return intruderDamaGroups[baseId];
}

// Model 083 was labelled Beige. Keep its inventory identity stable when renaming it Arena.
const is083 = (id: number) => id === 30 || (id >= 2600 && id < 2620);

export function catalogColorName(productId: number, color: string): string {
  const renamed = intruderDamaGroup(productId)?.colors.find(([original]) => original === color);
  return renamed?.[1] ?? (is083(productId) && color === "Beige" ? "Arena" : color);
}

export function inventoryColorKey(productId: number, color: string): string {
  const renamed = intruderDamaGroup(productId)?.colors.find(([, name]) => name === color);
  return renamed?.[0] ?? (is083(productId) && color === "Arena" ? "Beige" : color);
}
