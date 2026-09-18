/** ECOT 485: diseño adicional, independiente del ECOT 325. */
export const ecot485Catalog = {
  id: 181,
  code: "485",
  model: "ECOT",
  price: 169,
  originalPrice: 179,
  colors: [
    { name: "Plomo", hex: "#555451", file: "plomo" },
    { name: "Amarillo", hex: "#d9a037", file: "amarillo" },
    { name: "Verde olivo", hex: "#918044", file: "olivo" },
    { name: "Beige", hex: "#ceb28b", file: "beige" },
    { name: "Habano", hex: "#a87545", file: "habano" },
    { name: "Marrón", hex: "#865341", file: "marron" },
    { name: "Beige caña baja", hex: "#d6bd95", file: "beige-cana-baja" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/ecot-485/${file}.png` })),
};
