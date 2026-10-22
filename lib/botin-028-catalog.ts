/** Botín para dama, código 028 D. Fotos aportadas por el propietario. */
export const botin028DamaCatalog = {
  id: 188,
  code: "028 D",
  model: "BOTÍN 028 D",
  price: 159,
  originalPrice: 179,
  colors: [
    { name: "Amarillo", hex: "#dca520", file: "01-amarillo" },
    { name: "Habano", hex: "#9f622c", file: "02-habano" },
    { name: "Negro", hex: "#111111", file: "03-negro" },
    { name: "Marrón olivo", hex: "#5a4e31", file: "04-olivo" },
    { name: "Marrón", hex: "#643d28", file: "05-marron" },
    { name: "Beige", hex: "#b8a68c", file: "06-beige" },
    { name: "Gris", hex: "#656970", file: "07-gris" },
  ].map(({name, hex, file}) => ({name, hex, image: `/catalog/botin-028/${file}.webp`})),
};

/** Versión para hombre: precio web y descuento indicados por el propietario. */
export const botin028HombreCatalog = {
  ...botin028DamaCatalog,
  id: 189,
  code: "028",
  model: "BOTÍN 028",
  price: 159,
  originalPrice: 179,
};
