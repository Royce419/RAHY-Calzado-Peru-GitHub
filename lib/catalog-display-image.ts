import profileImages from "./catalog-profile-images.json";

const profiles: Record<string, string> = profileImages;

/** Use the reviewed catalog view while keeping the original product identity. */
export function catalogDisplayImage(src: string): string {
  return profiles[src.split("?")[0]] ?? src;
}
