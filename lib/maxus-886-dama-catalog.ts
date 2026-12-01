/** Datos compartidos de MAXUS CARUBI dama, código 886 D. */
export const maxus886DamaCatalog = {
  id: 193,
  code: "886 D",
  model: "MAXUS CARUBI",
  price: 119,
  originalPrice: 229,
  colors: [
    { name: "Gris y lila", hex: "#9b6fc0", file: "lila" },
    { name: "Gris y rosado", hex: "#e39aa8", file: "rosado" },
    { name: "Negro", hex: "#242424", file: "negro" },
    { name: "Marrón y naranja", hex: "#4f3326", file: "marron" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/maxus-886-dama/${file}.webp` })),
};
