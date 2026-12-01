/** Datos compartidos de RAPTOR CARUBI dama, código 851 D. */
export const raptor851DamaCatalog = {
  id: 192,
  code: "851 D",
  model: "RAPTOR CARUBI",
  price: 119,
  originalPrice: 229,
  colors: [
    { name: "Gris y lila", hex: "#a981b5", file: "lila" },
    { name: "Gris y rosado", hex: "#d798a1", file: "rosado" },
    { name: "Negro", hex: "#242424", file: "negro" },
    { name: "Marrón", hex: "#5e3e2e", file: "marron" },
    { name: "Habano", hex: "#a16a34", file: "habano" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/raptor-851-dama/${file}.webp` })),
};
