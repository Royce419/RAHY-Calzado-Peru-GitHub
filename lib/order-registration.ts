/**
 * FUNCIÓN PRINCIPAL: Comparación de calzados para detectar duplicados y cálculo de disponibilidad descontando el borrador.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export type RegistrationItem = {productId:number; color:string; size:number; quantity:number};

export function registrationItemsKey(value: unknown): string {
  try {
    const items = typeof value === "string" ? JSON.parse(value) : value;
    if (!Array.isArray(items) || !items.length) return "";
    const quantities = new Map<string,number>();
    for (const item of items) {
      if (!item || !Number.isInteger(Number(item.productId)) || !item.color || !Number.isFinite(Number(item.size)) || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) return "";
      const key = JSON.stringify([Number(item.productId), String(item.color), Number(item.size)]);
      quantities.set(key, (quantities.get(key) || 0) + Number(item.quantity));
    }
    return JSON.stringify([...quantities].sort(([a],[b])=>a.localeCompare(b)));
  } catch { return ""; }
}

export function availableForRegistration(stock:number, item:Omit<RegistrationItem,"quantity">, draft:RegistrationItem[]) {
  return Math.max(0, stock - draft.filter(entry=>entry.productId===item.productId && entry.color===item.color && entry.size===item.size).reduce((sum,entry)=>sum+entry.quantity,0));
}
