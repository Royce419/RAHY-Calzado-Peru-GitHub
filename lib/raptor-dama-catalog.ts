/** Datos compartidos de RAPTOR dama, código 070 D. */
export const raptorDamaCatalog = {
  id: 179,
  code: "070 D",
  model: "RAPTOR",
  price: 209,
  originalPrice: 219,
  colors: [
    { name: "Plomo", hex: "#606b70", file: "plomo" },
    { name: "Habano", hex: "#a46c36", file: "habano" },
    { name: "Marrón", hex: "#795443", file: "marron" },
    { name: "Negro", hex: "#242424", file: "negro" },
    { name: "Amarillo", hex: "#dfa72e", file: "amarillo" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/raptor-dama/${file}.webp` })),
};
