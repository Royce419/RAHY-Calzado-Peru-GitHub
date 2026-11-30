/** Accent-insensitive, multi-field search. Every term must match. No database calls. */
export function normalizeCatalogSearch(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Returns the exact catalog code explicitly present in the query, if any.
 * Only codes with digits (084, 850 D, P311740) act as exact filters: word codes such as
 * CROSS or AJÁ are also model names, so "cross dama" must still reach CROSS D.
 */
export function catalogSearchCode(query: string, codes: string[]): string | null {
  const normalizedQuery = normalizeCatalogSearch(query);
  if (!normalizedQuery) return null;
  const paddedQuery = ` ${normalizedQuery} `;
  return Array.from(new Set(codes.map(normalizeCatalogSearch).filter(code => /\d/.test(code))))
    .sort((a, b) => b.length - a.length)
    .find(code => paddedQuery.includes(` ${code} `)) ?? null;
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
