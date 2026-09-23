/** Shoe area in the CAT catalog sheets; omit the logo, pricing and specifications from embeddings. */
export function catalogReferenceBox(image: string): [number, number, number, number] | undefined {
  return /^\/catalog\/cat-original\/page-\d+\.jpg$/.test(image.split('?')[0])
    ? [0.055, 0.165, 0.545, 0.735] : undefined;
}
