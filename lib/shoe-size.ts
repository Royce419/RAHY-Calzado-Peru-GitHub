export function isValidShoeSize(value: unknown): boolean {
  const size = Number(value);
  return Number.isFinite(size) && size >= 30 && size <= 50 && Number.isInteger(size * 2);
}
