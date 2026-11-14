/** MAXUS 900: botín para hombre con punta de acero. */
export const maxusCatalog = {
  id: 182,
  code: "900",
  model: "MAXUS",
  price: 210,
  originalPrice: 220,
  colors: [
    { name: "Negro con malla", hex: "#252525", file: "negro-malla" },
    { name: "Plomo con malla", hex: "#776f63", file: "plomo-malla" },
    { name: "Plomo liso", hex: "#817566", file: "plomo-liso" },
    { name: "Marrón liso", hex: "#975b36", file: "marron-liso" },
    { name: "Negro liso", hex: "#202020", file: "negro-liso" },
    { name: "Marrón con malla naranja", hex: "#654536", file: "marron-malla" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/maxus-900/${file}.webp` })),
};
