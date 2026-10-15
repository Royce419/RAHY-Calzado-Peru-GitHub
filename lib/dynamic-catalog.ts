/**
 * FUNCIÓN PRINCIPAL: Tipos, transformación y validación de calzados publicados desde administración.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import type { ManualCatalogProduct } from "./manual-order-catalog";

export const DYNAMIC_CATALOG_START = 1_000_000;
export const catalogCategories = ["Industriales", "Soldadores", "Dieléctricos", "Construcción", "Zapatillas industriales", "Templarios", "Sport", "Botines", "Casuales", "Trekking", "Industrial dama", "Trekking dama"] as const;
export type PublishedProduct = ManualCatalogProduct & { originalPrice: number; description: string };
export type CatalogDraft = Omit<PublishedProduct, "id" | "image" | "colors"> & { photos: { index: number; name: string; hex: string }[] };

function required(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error(`Revisa ${label}.`);
  return value.trim();
}
function money(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) throw new Error("Los precios deben ser mayores que cero y tener hasta dos decimales.");
  return Math.round(Number(raw) * 100) / 100;
}
export function parseCatalogBatch(value: unknown, photoCount: number): CatalogDraft[] {
  const input = value as { mode?: unknown; products?: unknown; whiteBackgroundConfirmed?: unknown };
  if (!input || input.whiteBackgroundConfirmed !== true) throw new Error("Confirma que las fotos tienen fondo blanco y muestran el calzado completo.");
  if (!["single", "multiple"].includes(String(input.mode)) || !Array.isArray(input.products) || !input.products.length || photoCount < 1 || photoCount > 20) throw new Error("Adjunta entre 1 y 20 fotos y elige cómo agrupar los modelos.");
  if ((input.mode === "single" && input.products.length !== 1) || (input.mode === "multiple" && input.products.length !== photoCount)) throw new Error("Revisa la agrupación de los calzados.");
  const used = new Set<number>(), codes = new Set<string>();
  const result = input.products.map((raw): CatalogDraft => {
    if (!raw || typeof raw !== "object") throw new Error("Revisa los datos del modelo.");
    const p = raw as Record<string, unknown>;
    const model = required(p.model, "el nombre", 120), code = required(p.code, "el código", 30);
    if (!/^[\p{L}\p{N} ._-]+$/u.test(code)) throw new Error("El código solo admite letras, números, espacios, puntos y guiones.");
    if (codes.has(`${p.gender}:${code.toUpperCase()}`)) throw new Error("Usa un código distinto para cada modelo del lote.");
    codes.add(`${p.gender}:${code.toUpperCase()}`);
    if (p.gender !== "Hombre" && p.gender !== "Dama") throw new Error("Selecciona Hombre o Dama.");
    if (!catalogCategories.includes(p.category as typeof catalogCategories[number])) throw new Error("Selecciona una categoría.");
    const price = money(p.price), originalPrice = money(p.originalPrice);
    if (price > originalPrice) throw new Error("El precio con descuento no puede superar el precio real.");
    if (!Array.isArray(p.photos) || !p.photos.length || (input.mode === "multiple" && p.photos.length !== 1)) throw new Error("Cada modelo necesita su foto.");
    const colors = new Set<string>();
    const photos = p.photos.map((photo: { index: number; name: unknown; hex: unknown }) => {
      if (!photo || !Number.isInteger(photo.index) || photo.index < 0 || photo.index >= photoCount || used.has(photo.index)) throw new Error("Cada foto debe pertenecer a un solo modelo.");
      used.add(photo.index);
      const name = required(photo.name, "el color de cada foto", 60);
      if (colors.has(name.toLocaleLowerCase("es"))) throw new Error("Usa un nombre de color diferente para cada variante del modelo.");
      colors.add(name.toLocaleLowerCase("es"));
      if (typeof photo.hex !== "string" || !/^#[0-9a-f]{6}$/i.test(photo.hex)) throw new Error("Selecciona el tono de cada color.");
      return { index: photo.index, name, hex: photo.hex };
    });
    const description = typeof p.description === "string" ? p.description.trim() : "";
    if (description.length > 1000) throw new Error("La descripción admite hasta 1000 caracteres.");
    return { model, code, gender: p.gender, category: String(p.category), price, originalPrice, description, photos };
  });
  if (used.size !== photoCount) throw new Error("Hay fotos sin asignar a un modelo.");
  return result;
}
