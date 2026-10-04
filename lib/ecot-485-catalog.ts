/** ECOT 485: diseño adicional, independiente del ECOT 325. */
export const ecot485Catalog = {
  id: 181,
  code: "485",
  model: "ECOT",
  price: 169,
  originalPrice: 179,
  colors: [
    { name: "AZUL", hex: "#252e46", file: "azul" },
    { name: "NEGRO", hex: "#242424", file: "negro" },
    { name: "MADERA", hex: "#c4a077", file: "madera" },
    { name: "HABANO", hex: "#976330", file: "habano" },
    { name: "AMARILLO", hex: "#d9a037", file: "amarillo" },
    { name: "MARRÓN", hex: "#694535", file: "marron" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/ecot/${file}.webp` })),
};
