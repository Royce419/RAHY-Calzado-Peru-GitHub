const DAY_MS = 24 * 60 * 60 * 1000;
const PERU_MIDNIGHT_UTC_OFFSET_MS = 5 * 60 * 60 * 1000;
const ROTATION_ANCHOR_DAY = Date.UTC(2026, 10, 12) / DAY_MS;
const peruDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export type FeaturedRotationCandidate = {
  featured?: boolean;
  gender: "Hombre" | "Dama";
  key: string;
};

function peruDayOrdinal(now: number) {
  const parts = Object.fromEntries(
    peruDate.formatToParts(new Date(now)).map((part) => [part.type, part.value]),
  );
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY_MS;
}

export function featuredRotationIndex(now = Date.now()) {
  return Math.floor((peruDayOrdinal(now) - ROTATION_ANCHOR_DAY) / 3);
}

export function millisecondsUntilFeaturedRotation(now = Date.now()) {
  const currentDay = peruDayOrdinal(now);
  const elapsedDays = currentDay - ROTATION_ANCHOR_DAY;
  const cycleDay = ((elapsedDays % 3) + 3) % 3;
  const nextBoundary = (currentDay + (3 - cycleDay)) * DAY_MS + PERU_MIDNIGHT_UTC_OFFSET_MS;
  return Math.max(1_000, nextBoundary - now);
}

function circularSlice<T>(items: T[], start: number, count: number) {
  if (!items.length || count <= 0) return [];
  const amount = Math.min(count, items.length);
  return Array.from({length: amount}, (_, index) => items[(start + index) % items.length]);
}

export function rotatingFeaturedSelection<T extends FeaturedRotationCandidate>(items: T[], rotation: number) {
  const unique = [...new Map(items.map((item) => [item.key, item])).values()];
  const prioritized = (gender: T["gender"]) => unique
    .filter((item) => item.gender === gender)
    .sort((left, right) => Number(Boolean(right.featured)) - Number(Boolean(left.featured)));
  const men = prioritized("Hombre");
  const women = prioritized("Dama");
  const normalizedRotation = Math.max(0, rotation);
  const womenFirst = normalizedRotation % 2 === 1;
  const menCount = womenFirst ? 2 : 3;
  const womenCount = 5 - menCount;
  const menSelection = circularSlice(men, (normalizedRotation * 3) % Math.max(1, men.length), menCount);
  const womenSelection = circularSlice(women, (normalizedRotation * 3) % Math.max(1, women.length), womenCount);
  const selected: T[] = [];
  const first = womenFirst ? womenSelection : menSelection;
  const second = womenFirst ? menSelection : womenSelection;
  for (let index = 0; selected.length < 5 && (index < first.length || index < second.length); index++) {
    if (first[index]) selected.push(first[index]);
    if (second[index] && selected.length < 5) selected.push(second[index]);
  }
  if (selected.length < 5) {
    for (const item of unique) {
      if (selected.some((current) => current.key === item.key)) continue;
      selected.push(item);
      if (selected.length === 5) break;
    }
  }
  return selected;
}
