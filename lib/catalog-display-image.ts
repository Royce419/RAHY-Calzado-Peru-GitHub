import profileImages from "./catalog-profile-images.json";

const profiles: Record<string, string> = profileImages;

/** Use the reviewed catalog view while keeping the original product identity. */
export function catalogDisplayImage(src: string): string {
  return profiles[src.split("?")[0]] ?? src;
}

export function catalogHasProfile(src: string): boolean {
  return Boolean(profiles[src.split("?")[0]]) || /^\/catalog\/(infi|k3|keneddy-perfil|tim-aja-d|tim-tbr-dama-perfil|oufusen|ecot)\//.test(src);
}
