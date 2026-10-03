/** Oufusen 430: fotos y colores compartidos por tienda y pedidos. */
export const oufusenCatalog = {
  id: 25,
  colors: [
    { name: "CASTAÑO", hex: "#514239", file: "castano" },
    { name: "AZUL", hex: "#253b59", file: "azul" },
    { name: "HABANO", hex: "#9a6a45", file: "habano" },
    { name: "HUESO", hex: "#d8cfbb", file: "hueso" },
    { name: "AMARILLO", hex: "#e5ae21", file: "amarillo" },
    { name: "NEGRO ROJO", hex: "#db3345", file: "negro-rojo" },
    { name: "NEGRO HUESO", hex: "#242424", file: "negro-hueso" },
    { name: "VERDE", hex: "#697052", file: "verde" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/oufusen/${file}.webp` })),
};
