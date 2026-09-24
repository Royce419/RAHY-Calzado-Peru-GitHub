/** K3: datos compartidos por tienda, pedidos y búsqueda por foto. */
export const k3Catalog = {
  id: 186,
  code: "K3",
  model: "K3",
  price: 169,
  originalPrice: 189,
  colors: [
    { name: "Habano", hex: "#b17a40", file: "habano" },
    { name: "Marrón oscuro", hex: "#4e3830", file: "marron-oscuro" },
    { name: "Caramelo", hex: "#995b32", file: "caramelo" },
    { name: "Marrón", hex: "#62402e", file: "marron" },
    { name: "Negro", hex: "#252525", file: "negro" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/k3/${file}.webp` })),
};
