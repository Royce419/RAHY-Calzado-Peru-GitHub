/** BOTIN VERSAGE 556: datos compartidos por tienda, pedidos y búsqueda por foto. */
export const botinVersage556Catalog = {
  id: 184,
  code: "556",
  model: "BOTIN VERSAGE",
  price: 169,
  originalPrice: 189,
  colors: [
    { name: "Habano", hex: "#a77542", file: "habano" },
    { name: "Marrón oscuro", hex: "#513b2f", file: "marron-oscuro" },
    { name: "Amarillo", hex: "#d5a02d", file: "amarillo" },
    { name: "Plomo", hex: "#69655c", file: "plomo" },
    { name: "Verde olivo", hex: "#736447", file: "verde-olivo" },
    { name: "Negro", hex: "#25292b", file: "negro" },
    { name: "Marrón", hex: "#774e37", file: "marron" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/botin-versage-556/${file}.webp` })),
};
