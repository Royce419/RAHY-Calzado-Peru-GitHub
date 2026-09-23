/** Accent-insensitive, multi-field search. Every term must match. No database calls. */
export function normalizeCatalogSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
export function catalogSearchScore(query: string, code: string, name: string, fields: string[]): number {
  const normalized = normalizeCatalogSearch(query);
  if (!normalized) return query.trim() ? -1 : 0;
  const terms = normalized.split(/\s+/);
  const haystack = normalizeCatalogSearch([code, name, ...fields].join(" "));
  if (!terms.every(term => haystack.includes(term))) return -1;
  const normalizedCode = normalizeCatalogSearch(code);
  const normalizedName = normalizeCatalogSearch(name);
  return (normalized === normalizedCode ? 100 : terms.includes(normalizedCode) ? 50 : 0)
    + (normalized === normalizedName ? 40 : normalizedName.includes(normalized) ? 20 : 0);
}
