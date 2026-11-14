/**
 * FUNCIÓN PRINCIPAL: Datos compartidos del modelo TUNDRA, código 020, sus precios y variantes.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
export const tundraCatalog = {
  id: 178,
  code: "020",
  model: "TUNDRA",
  price: 189,
  originalPrice: 199,
  colors: [
    { name: "Verde olivo", hex: "#827447", file: "olivo" },
    { name: "Marrón", hex: "#62412d", file: "marron" },
    { name: "Amarillo", hex: "#e5a511", file: "amarillo" },
    { name: "Habano", hex: "#a76c35", file: "habano" },
    { name: "Taupe", hex: "#81705b", file: "taupe" },
    { name: "Nuez", hex: "#94704d", file: "nuez" },
  ].map(({ name, hex, file }) => ({ name, hex, image: `/catalog/tundra/${file}.webp` })),
};
