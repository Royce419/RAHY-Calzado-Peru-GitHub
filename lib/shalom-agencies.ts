import directory from "./data/shalom-agencies.json" with { type: "json" };
export type ShalomAgency = typeof directory.agencies[number];
export const shalomAgencies = directory.agencies;
export function agencyValue(agency: ShalomAgency) {
  return `${agency.name} · ${agency.location}`.slice(0, 160);
}
function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
export function searchAgencies(query: string) {
  const terms = normalize(query).split(" ").filter(Boolean);
  return shalomAgencies.filter(agency => {
    const text = normalize(`${agency.name} ${agency.location} ${agency.address}`);
    return terms.every(term => text.includes(term));
  });
}
export function hasAgencyCoordinates(agency: ShalomAgency) {
  return Number.isFinite(agency.latitude) && Number.isFinite(agency.longitude)
    && agency.latitude < 0 && agency.latitude > -19 && agency.longitude < -68 && agency.longitude > -82;
}
