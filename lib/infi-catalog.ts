/** INFI: precios y fotos compartidos por tienda y pedidos. */
export const infiCatalog = {
  id: 190,
  code: "INFI",
  model: "INFI",
  price: 119,
  originalPrice: 229,
  colors: [
    { name: "Azul", hex: "#2464ad", file: "azul" },
    { name: "Caramelo", hex: "#a16b38", file: "caramelo" },
    { name: "Negro", hex: "#252525", file: "negro" },
    { name: "Gris", hex: "#a5a399", file: "gris" },
    { name: "Marrón", hex: "#624a3e", file: "marron" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/infi/${file}.webp` })),
};

/** Identidad propia para conservar el inventario y los pedidos de dama. */
export const infiDamaCatalog = { ...infiCatalog, id: 191 };
