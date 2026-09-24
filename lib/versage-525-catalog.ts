/** VERSAGE 525: datos compartidos por tienda, pedidos y búsqueda por foto. */
export const versage525Catalog = {
  id: 183,
  code: "525",
  model: "VERSAGE",
  price: 159,
  originalPrice: 179,
  colors: [
    { name: "Amarillo", hex: "#d69b26", file: "amarillo" },
    { name: "Olivo y marrón", hex: "#786a48", file: "olivo-marron" },
    { name: "Negro", hex: "#27292a", file: "negro" },
    { name: "Habano", hex: "#a8753e", file: "habano" },
    { name: "Plomo", hex: "#928b7f", file: "plomo" },
    { name: "Arena", hex: "#c4b59b", file: "arena" },
    { name: "Verde olivo", hex: "#777346", file: "verde-olivo" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/versage-525/${file}.webp` })),
};
