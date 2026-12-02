/** Datos compartidos de BLEZZ CARUBI dama, código 852 D. */
export const blezz852DamaCatalog = {
  id: 194,
  code: "852 D",
  model: "BLEZZ CARUBI",
  price: 119,
  originalPrice: 229,
  colors: [
    { name: "Gris y morado", hex: "#7d4a72", file: "morado-studio" },
    { name: "Negro", hex: "#242424", file: "negro-studio" },
    { name: "Beige y celeste", hex: "#6fb3cf", file: "celeste-studio" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/blezz-852-dama/${file}.webp` })),
};
