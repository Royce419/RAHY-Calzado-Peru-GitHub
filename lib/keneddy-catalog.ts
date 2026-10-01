/** KENEDDY: datos compartidos por tienda, pedidos y búsqueda por foto. */
export const keneddyCatalog = {
  id: 185,
  code: "KENEDDY",
  model: "KENEDDY",
  price: 179,
  originalPrice: 199,
  colors: [
    { name: "Negro", hex: "#252525", file: "negro" },
    { name: "Marrón", hex: "#77513b", file: "marron" },
    { name: "Olivo", hex: "#655b43", file: "olivo" },
    { name: "Habano Cerato", hex: "#c18433", file: "amarillo" },
    { name: "Caramelo", hex: "#a6622e", file: "caramelo" },
    { name: "Marrón oscuro", hex: "#4e3830", file: "marron-oscuro" },
    { name: "Habano", hex: "#b58a58", file: "habano" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/keneddy-perfil/${file}.webp` })),
};
