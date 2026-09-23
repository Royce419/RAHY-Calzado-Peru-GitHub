// Model 083 was labelled Beige. Keep its inventory identity stable when renaming it Arena.
const is083 = (id: number) => id === 30 || (id >= 2600 && id < 2620);

export function catalogColorName(productId: number, color: string): string {
  return is083(productId) && color === "Beige" ? "Arena" : color;
}

export function inventoryColorKey(productId: number, color: string): string {
  return is083(productId) && color === "Arena" ? "Beige" : color;
}
