/**
 * FUNCIÓN PRINCIPAL: Validación compartida de tallas enteras y medias tallas.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export function isValidShoeSize(value: unknown): boolean {
  if (typeof value !== "number" && typeof value !== "string") return false;
  const size = Number(value);
  return Number.isFinite(size) && size >= 30 && size <= 50 && Number.isInteger(size * 2);
}
