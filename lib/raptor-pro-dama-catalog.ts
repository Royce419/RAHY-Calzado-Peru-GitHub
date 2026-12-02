/** Datos compartidos de RAPTOR CARUBI dama, código 850 D. */
export const raptorProDamaCatalog = {
  id: 180,
  code: "850 D",
  model: "RAPTOR CARUBI",
  price: 119,
  originalPrice: 229,
  colors: [
    { name: "Habano", hex: "#a16a34", file: "habano" },
    { name: "Gris y lila", hex: "#a981b5", file: "lila" },
    { name: "Gris y rosado", hex: "#d798a1", file: "rosado" },
    { name: "Negro", hex: "#242424", file: "negro" },
    { name: "Marrón", hex: "#705348", file: "marron" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/raptor-pro-dama/${file}.webp` })),
};
